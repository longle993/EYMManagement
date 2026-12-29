using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EYMManagement.Api.Tests.Acceptance;
using EYMManagement.Application.Access;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;

namespace EYMManagement.Api.Tests.WebAccess;

public sealed class AccessMeTests
{
    private const string Me = "/api/access/me";
    private const string Classrooms = "/api/catalog/classrooms";

    [Fact]
    public async Task Anonymous_access_me_returns_401_with_bearer_challenge_and_no_store()
    {
        using var fixture = new CatalogApiFactory();
        using var anonymous = OpenClient(fixture);

        using var response = await anonymous.GetAsync(Me);

        await AssertProblemAsync(response, HttpStatusCode.Unauthorized, "unauthenticated");
        Assert.Contains(response.Headers.WwwAuthenticate, header => header.Scheme == "Bearer");
        Assert.True(response.Headers.CacheControl?.NoStore, "GET /api/access/me 401 must include Cache-Control: no-store.");
    }

    [Fact]
    public async Task Access_me_returns_principal_derived_identity_allowlisted_fields_and_no_store()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        var memberId = await RegisterAsync(admin, "me.viewer");
        var roleId = await CreateRoleAsync(admin, "Classroom Reader");
        await AssignAsync(admin, memberId, roleId);
        await SetGrantAsync(admin, roleId, CatalogFunctions.Class, CatalogActions.View, enabled: true);

        using var member = OpenClient(fixture);
        await AuthenticateAsync(member, "me.viewer");

        // Passing another username or userId in query string must never switch the principal.
        using var response = await member.GetAsync($"{Me}?username={BootstrapUsername}&userId={fixture.AccountId(BootstrapUsername)}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore, "GET /api/access/me 200 must include Cache-Control: no-store.");
        Assert.False(response.Headers.Contains("Set-Cookie"));

        var body = await FeatureTestApi.ReadJsonAsync(response);
        Assert.Equal(
            new[] { "isAdministrator", "permissions", "username" },
            body.EnumerateObject().Select(p => p.Name).Order().ToArray());
        Assert.Equal("me.viewer", body.GetProperty("username").GetString());
        Assert.False(body.GetProperty("isAdministrator").GetBoolean());

        var permissions = ReadPermissions(body.GetProperty("permissions"));
        Assert.Equal([new PermissionKey(CatalogFunctions.Class, CatalogActions.View)], permissions);
    }

    [Fact]
    public async Task Zero_role_account_receives_empty_permissions_and_non_administrator()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        await RegisterAsync(admin, "zero.role.user");

        using var client = OpenClient(fixture);
        await AuthenticateAsync(client, "zero.role.user");

        using var response = await client.GetAsync(Me);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        var body = await FeatureTestApi.ReadJsonAsync(response);
        Assert.Equal("zero.role.user", body.GetProperty("username").GetString());
        Assert.False(body.GetProperty("isAdministrator").GetBoolean());
        Assert.Empty(ReadPermissions(body.GetProperty("permissions")));
    }

    [Fact]
    public async Task IsAdministrator_remains_true_when_catalog_grants_are_revoked_from_administrator_role()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        var adminRoleId = fixture.AdministratorId();

        await SetGrantAsync(admin, adminRoleId, CatalogFunctions.Class, CatalogActions.View, enabled: false);

        using var response = await admin.GetAsync(Me);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        var body = await FeatureTestApi.ReadJsonAsync(response);
        Assert.Equal(BootstrapUsername, body.GetProperty("username").GetString());
        Assert.True(body.GetProperty("isAdministrator").GetBoolean());
        Assert.DoesNotContain(
            new PermissionKey(CatalogFunctions.Class, CatalogActions.View),
            ReadPermissions(body.GetProperty("permissions")));

        // Revoking CLASS:VIEW from Administrator denies catalog endpoint while Administrator membership stays intact.
        using var deniedCatalog = await admin.GetAsync(Classrooms);
        await AssertProblemAsync(deniedCatalog, HttpStatusCode.Forbidden, "forbidden");
    }

    [Fact]
    public async Task Multi_role_grant_union_deduplicates_and_retains_access_until_last_grant_is_revoked()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        using (var currentYear = await admin.PostAsJsonAsync("/api/catalog/academic-years", new
        {
            name = "2035-2036", startDate = "2035-09-01", endDate = "2036-05-31", isCurrent = true
        }))
            Assert.Equal(HttpStatusCode.Created, currentYear.StatusCode);
        var userId = await RegisterAsync(admin, "dual.role.user");
        var firstRole = await CreateRoleAsync(admin, "Class Viewer One");
        var secondRole = await CreateRoleAsync(admin, "Class Viewer Two");

        await AssignAsync(admin, userId, firstRole);
        await AssignAsync(admin, userId, secondRole);
        await SetGrantAsync(admin, firstRole, CatalogFunctions.Class, CatalogActions.View, enabled: true);
        await SetGrantAsync(admin, secondRole, CatalogFunctions.Class, CatalogActions.View, enabled: true);

        using var userClient = OpenClient(fixture);
        await AuthenticateAsync(userClient, "dual.role.user");

        // Both roles grant CLASS:VIEW -> deduplicated to a single pair in /me and allowed on catalog API.
        var initialPermissions = await FetchMyPermissionsAsync(userClient);
        Assert.Equal([new PermissionKey(CatalogFunctions.Class, CatalogActions.View)], initialPermissions);
        using (var allowedBefore = await userClient.GetAsync(Classrooms))
            Assert.Equal(HttpStatusCode.OK, allowedBefore.StatusCode);

        // Revoke from first role -> access remains via second role without re-login (AC-08).
        await SetGrantAsync(admin, firstRole, CatalogFunctions.Class, CatalogActions.View, enabled: false);
        var afterFirstRevoke = await FetchMyPermissionsAsync(userClient);
        Assert.Equal([new PermissionKey(CatalogFunctions.Class, CatalogActions.View)], afterFirstRevoke);
        using (var allowedAfterFirst = await userClient.GetAsync(Classrooms))
            Assert.Equal(HttpStatusCode.OK, allowedAfterFirst.StatusCode);

        // Revoke from second role -> access removed in /me and denied on catalog API without re-login (AC-08).
        await SetGrantAsync(admin, secondRole, CatalogFunctions.Class, CatalogActions.View, enabled: false);
        var afterSecondRevoke = await FetchMyPermissionsAsync(userClient);
        Assert.Empty(afterSecondRevoke);
        using (var deniedAfterSecond = await userClient.GetAsync(Classrooms))
            await AssertProblemAsync(deniedAfterSecond, HttpStatusCode.Forbidden, "forbidden");
    }

    [Fact]
    public async Task Access_me_excludes_grants_from_inactive_roles()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        var userId = await RegisterAsync(admin, "inactive.role.user");
        var roleId = await CreateRoleAsync(admin, "Dormant Role");
        await AssignAsync(admin, userId, roleId);
        await SetGrantAsync(admin, roleId, CatalogFunctions.Child, CatalogActions.View, enabled: true);

        using var userClient = OpenClient(fixture);
        await AuthenticateAsync(userClient, "inactive.role.user");

        Assert.Contains(
            new PermissionKey(CatalogFunctions.Child, CatalogActions.View),
            await FetchMyPermissionsAsync(userClient));

        using var db = OpenCatalogConnection(fixture);
        Assert.Equal(1, Execute(db, "UPDATE [Roles] SET Status = 'Inactive' WHERE Id = @target", roleId));

        Assert.Empty(await FetchMyPermissionsAsync(userClient));
    }

    private static async Task<PermissionKey[]> FetchMyPermissionsAsync(HttpClient client)
    {
        using var response = await client.GetAsync(Me);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        var body = await FeatureTestApi.ReadJsonAsync(response);
        return ReadPermissions(body.GetProperty("permissions"));
    }

    private static PermissionKey[] ReadPermissions(JsonElement element) =>
        element.EnumerateArray()
            .Select(item =>
            {
                Assert.Equal(
                    new[] { "action", "function" },
                    item.EnumerateObject().Select(p => p.Name).Order().ToArray());
                return new PermissionKey(
                    item.GetProperty("function").GetString()!,
                    item.GetProperty("action").GetString()!);
            })
            .ToArray();
}
