using System.Net;
using System.Text.Json;
using EYMManagement.Api.Tests.Acceptance;
using EYMManagement.Application.Access;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;

namespace EYMManagement.Api.Tests.WebAccess;

public sealed class AccessAdminReadTests
{
    [Fact]
    public async Task Admin_reads_deny_anonymous_and_non_admin_even_with_catalog_grants_and_return_no_store()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        var userId = await RegisterAsync(admin, "catalog.power.user");
        var customRoleId = await CreateRoleAsync(admin, "Catalog Operator");
        await AssignAsync(admin, userId, customRoleId);
        await SetGrantAsync(admin, customRoleId, CatalogFunctions.Class, CatalogActions.View, enabled: true);
        await SetGrantAsync(admin, customRoleId, CatalogFunctions.Child, CatalogActions.View, enabled: true);

        using var nonAdmin = OpenClient(fixture);
        await AuthenticateAsync(nonAdmin, "catalog.power.user");
        using var anonymous = OpenClient(fixture);

        var paths = new[]
        {
            Users,
            $"{Users}?q=fixture&page=1&pageSize=10",
            Roles,
            $"{Roles}?q=admin&page=1&pageSize=10",
            $"{Roles}/{customRoleId}",
            $"{Roles}/{Guid.NewGuid()}",
            $"{Roles}/not-a-guid"
        };

        foreach (var path in paths)
        {
            using var anonResponse = await anonymous.GetAsync(path);
            await AssertProblemAsync(anonResponse, HttpStatusCode.Unauthorized, "unauthenticated", customRoleId.ToString(), "Catalog Operator");
            Assert.Contains(anonResponse.Headers.WwwAuthenticate, h => h.Scheme == "Bearer");
            Assert.True(anonResponse.Headers.CacheControl?.NoStore, $"Anonymous 401 on {path} must have Cache-Control: no-store.");

            using var forbiddenResponse = await nonAdmin.GetAsync(path);
            await AssertProblemAsync(forbiddenResponse, HttpStatusCode.Forbidden, "forbidden", customRoleId.ToString(), "Catalog Operator");
            Assert.True(forbiddenResponse.Headers.CacheControl?.NoStore, $"Forbidden 403 on {path} must have Cache-Control: no-store.");
        }
    }

    [Fact]
    public async Task Admin_users_read_supports_bounded_search_paging_roles_and_excludes_credentials_or_pii()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        var alphaId = await RegisterAsync(admin, "alpha.member");
        var betaId = await RegisterAsync(admin, "beta.member");
        var gammaId = await RegisterAsync(admin, "gamma.member");
        var roleA = await CreateRoleAsync(admin, "Role Alpha");
        var roleB = await CreateRoleAsync(admin, "Role Beta");

        await AssignAsync(admin, alphaId, roleA);
        await AssignAsync(admin, alphaId, roleB);
        await AssignAsync(admin, betaId, roleA);
        // gamma.member intentionally stays with zero roles.

        using var page1 = await admin.GetAsync($"{Users}?page=1&pageSize=2");
        Assert.Equal(HttpStatusCode.OK, page1.StatusCode);
        Assert.True(page1.Headers.CacheControl?.NoStore);
        var page1Json = await FeatureTestApi.ReadJsonAsync(page1);
        Assert.Equal(1, page1Json.GetProperty("page").GetInt32());
        Assert.Equal(2, page1Json.GetProperty("pageSize").GetInt32());
        Assert.Equal(4, page1Json.GetProperty("totalCount").GetInt32());

        var firstItems = page1Json.GetProperty("items").EnumerateArray().ToArray();
        Assert.Equal(2, firstItems.Length);
        Assert.Equal("alpha.member", firstItems[0].GetProperty("username").GetString());
        Assert.Equal("beta.member", firstItems[1].GetProperty("username").GetString());

        // Verify minimal allowlisted properties only (no passwordHash, securityStamp, email, phoneNumber).
        foreach (var item in firstItems)
        {
            Assert.Equal(
                new[] { "catechistId", "id", "roles", "username" },
                item.EnumerateObject().Select(p => p.Name).Order().ToArray());
            foreach (var role in item.GetProperty("roles").EnumerateArray())
            {
                Assert.Equal(
                    new[] { "id", "name" },
                    role.EnumerateObject().Select(p => p.Name).Order().ToArray());
            }
        }

        var alphaRoles = firstItems[0].GetProperty("roles").EnumerateArray()
            .Select(r => r.GetProperty("name").GetString())
            .Order()
            .ToArray();
        Assert.Equal(new[] { "Role Alpha", "Role Beta" }, alphaRoles);

        // Case-insensitive search for gamma.member returns zero roles.
        using var searched = await admin.GetAsync($"{Users}?q=GAMMA&page=1&pageSize=10");
        Assert.Equal(HttpStatusCode.OK, searched.StatusCode);
        Assert.True(searched.Headers.CacheControl?.NoStore);
        var searchedJson = await FeatureTestApi.ReadJsonAsync(searched);
        Assert.Equal(1, searchedJson.GetProperty("totalCount").GetInt32());
        var gammaItem = Assert.Single(searchedJson.GetProperty("items").EnumerateArray());
        Assert.Equal(gammaId, gammaItem.GetProperty("id").GetGuid());
        Assert.Equal("gamma.member", gammaItem.GetProperty("username").GetString());
        Assert.Empty(gammaItem.GetProperty("roles").EnumerateArray());

        // Invalid page / pageSize bounds are rejected with 400 + no-store.
        using var badPage = await admin.GetAsync($"{Users}?page=0&pageSize=10");
        Assert.Equal(HttpStatusCode.BadRequest, badPage.StatusCode);
        Assert.True(badPage.Headers.CacheControl?.NoStore);

        using var badSize = await admin.GetAsync($"{Users}?page=1&pageSize=500");
        Assert.Equal(HttpStatusCode.BadRequest, badSize.StatusCode);
        Assert.True(badSize.Headers.CacheControl?.NoStore);
    }

    [Fact]
    public async Task Admin_roles_list_returns_ordered_paged_minimal_summaries_and_supports_case_insensitive_search()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        await CreateRoleAsync(admin, "Catechist Lead");
        await CreateRoleAsync(admin, "Youth Coordinator");

        using var response = await admin.GetAsync($"{Roles}?page=1&pageSize=2");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        var body = await FeatureTestApi.ReadJsonAsync(response);
        Assert.Equal(3, body.GetProperty("totalCount").GetInt32());
        var items = body.GetProperty("items").EnumerateArray().ToArray();
        Assert.Equal(2, items.Length);
        Assert.Equal("Administrator", items[0].GetProperty("name").GetString());
        Assert.Equal("Catechist Lead", items[1].GetProperty("name").GetString());
        foreach (var item in items)
        {
            Assert.Equal(
                new[] { "id", "name" },
                item.EnumerateObject().Select(p => p.Name).Order().ToArray());
        }

        using var filtered = await admin.GetAsync($"{Roles}?q=youth&page=1&pageSize=10");
        Assert.Equal(HttpStatusCode.OK, filtered.StatusCode);
        var filteredBody = await FeatureTestApi.ReadJsonAsync(filtered);
        var single = Assert.Single(filteredBody.GetProperty("items").EnumerateArray());
        Assert.Equal("Youth Coordinator", single.GetProperty("name").GetString());
    }

    [Fact]
    public async Task Admin_role_detail_returns_target_role_persisted_grants_independently_of_viewing_admin_grants()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        var adminRoleId = fixture.AdministratorId();

        var customRoleId = await CreateRoleAsync(admin, "Class Viewer Only");
        var emptyRoleId = await CreateRoleAsync(admin, "Empty Role");
        await SetGrantAsync(admin, customRoleId, CatalogFunctions.Class, CatalogActions.View, enabled: true);

        // Revoke CLASS:VIEW from Administrator role so viewing Admin no longer holds CLASS:VIEW.
        await SetGrantAsync(admin, adminRoleId, CatalogFunctions.Class, CatalogActions.View, enabled: false);

        // Custom role detail must still report its persisted CLASS:VIEW grant.
        using var customResponse = await admin.GetAsync($"{Roles}/{customRoleId}");
        Assert.Equal(HttpStatusCode.OK, customResponse.StatusCode);
        Assert.True(customResponse.Headers.CacheControl?.NoStore);
        var customJson = await FeatureTestApi.ReadJsonAsync(customResponse);
        Assert.Equal(
            new[] { "grantedPermissions", "id", "name", "supportedPermissions" },
            customJson.EnumerateObject().Select(p => p.Name).Order().ToArray());
        Assert.Equal(customRoleId, customJson.GetProperty("id").GetGuid());
        Assert.Equal("Class Viewer Only", customJson.GetProperty("name").GetString());

        var supported = ReadPermissions(customJson.GetProperty("supportedPermissions"));
        Assert.Equal(CatalogPermissionKeys.Pairs.OrderBy(p => p.Function).ThenBy(p => p.Action),
            supported.OrderBy(p => p.Function).ThenBy(p => p.Action));

        var customGranted = ReadPermissions(customJson.GetProperty("grantedPermissions"));
        Assert.Equal([new PermissionKey(CatalogFunctions.Class, CatalogActions.View)], customGranted);

        // Empty role detail must report zero granted permissions (never inheriting viewing Admin's grants).
        using var emptyResponse = await admin.GetAsync($"{Roles}/{emptyRoleId}");
        Assert.Equal(HttpStatusCode.OK, emptyResponse.StatusCode);
        Assert.True(emptyResponse.Headers.CacheControl?.NoStore);
        var emptyJson = await FeatureTestApi.ReadJsonAsync(emptyResponse);
        Assert.Empty(ReadPermissions(emptyJson.GetProperty("grantedPermissions")));
    }

    [Fact]
    public async Task Admin_role_detail_returns_sanitized_404_for_unknown_role_and_400_for_malformed_id_with_no_store()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        var missingRoleId = Guid.NewGuid();

        using var notFound = await admin.GetAsync($"{Roles}/{missingRoleId}");
        await AssertProblemAsync(notFound, HttpStatusCode.NotFound, "resource_not_found", missingRoleId.ToString());
        Assert.True(notFound.Headers.CacheControl?.NoStore);

        using var badId = await admin.GetAsync($"{Roles}/not-a-guid");
        await AssertProblemAsync(badId, HttpStatusCode.BadRequest, "validation_failed", "not-a-guid");
        Assert.True(badId.Headers.CacheControl?.NoStore);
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
