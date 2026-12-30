using System.Collections.Concurrent;
using System.Data.Common;
using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Serilog.Core;
using Serilog.Events;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;

namespace EYMManagement.Api.Tests.Acceptance.BackendOperations;

public sealed class AccessLifecycleTests
{
    private const string Me = "/api/access/me";
    private const string Refresh = "/api/access/session/refresh";
    private const string Children = "/api/catalog/children";
    private const string ReplacementPassword = "synthetic replacement fixture password";

    [Fact]
    public async Task Password_reset_rejects_http_before_json_binding_and_preserves_credentials_on_failure()
    {
        using var fixture = new CatalogApiFactory();
        var logs = new CapturingSink();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<Serilog.ILogger>();
            services.AddSingleton<Serilog.ILogger>(_ => new Serilog.LoggerConfiguration().WriteTo.Sink(logs).CreateLogger());
        }));
        using var admin = fixture.CreateAuthorizedClient(host);
        const string username = "reset-transport-user";
        var userId = await RegisterAsync(admin, username);
        var path = Reset(userId);
        using var user = OpenClient(host);
        await AuthenticateAsync(user, username);

        var malformed = $"{{\"password\":\"{ReplacementPassword}\"";
        using var insecure = await admin.PostAsync(new Uri($"http://localhost{path}"),
            new StringContent(malformed, Encoding.UTF8, "application/json"));
        await AssertProblemAsync(insecure, HttpStatusCode.Forbidden, "forbidden");
        using var secure = await admin.PostAsync(path, new StringContent(malformed, Encoding.UTF8, "application/json"));
        await AssertProblemAsync(secure, HttpStatusCode.BadRequest, "binding_failed");
        using var insecureValid = await admin.PostAsJsonAsync(new Uri($"http://localhost{path}"),
            new { password = ReplacementPassword });
        await AssertProblemAsync(insecureValid, HttpStatusCode.Forbidden, "forbidden");
        const string rejectedPassword = "short";
        using var invalid = await admin.PostAsJsonAsync(path, new { password = rejectedPassword });
        await AssertProblemAsync(invalid, HttpStatusCode.BadRequest, "validation_failed");

        using var current = await user.GetAsync(Me);
        Assert.Equal(HttpStatusCode.OK, current.StatusCode);
        using var oldPassword = OpenClient(host);
        await AuthenticateAsync(oldPassword, username);
        using var failedReplacementClient = OpenClient(host);
        using var failedReplacement = await SignInAsync(failedReplacementClient, username, ReplacementPassword);
        Assert.Equal(HttpStatusCode.Unauthorized, failedReplacement.StatusCode);

        using var replaced = await admin.PostAsJsonAsync(path, new { password = ReplacementPassword });
        await AssertNoContentAsync(replaced);
        Assert.Contains(logs.Events, log =>
            log.Properties.TryGetValue("Path", out var template) &&
            template.ToString().Contains("/reset-password", StringComparison.Ordinal));
        Assert.All(logs.Events, entry =>
            Assert.False(entry.RenderMessage().Contains(ReplacementPassword, StringComparison.Ordinal),
                "The synthetic password appeared in application diagnostics."));
    }

    [Fact]
    public async Task Password_reset_invalidates_old_password_bearer_and_renewal_sessions()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        const string username = "reset-session-user";
        var userId = await RegisterAsync(admin, username);
        using var first = OpenClient(fixture);
        using var second = OpenClient(fixture);
        var firstCookie = await SignInWithCookieAsync(first, username);
        var secondCookie = await SignInWithCookieAsync(second, username);

        await ExpectAsync(admin.PostAsJsonAsync(Reset(userId), new { password = ReplacementPassword }),
            HttpStatusCode.NoContent);
        foreach (var (client, cookie) in new[] { (first, firstCookie), (second, secondCookie) })
        {
            using var oldBearer = await client.GetAsync(Me);
            await AssertProblemAsync(oldBearer, HttpStatusCode.Unauthorized, "unauthenticated");
            using var refresh = new HttpRequestMessage(HttpMethod.Post, Refresh);
            refresh.Headers.Add("Origin", LoginOrigin);
            refresh.Headers.Add("Cookie", cookie);
            using var freshClient = OpenClient(fixture);
            using var denied = await freshClient.SendAsync(refresh);
            await AssertProblemAsync(denied, HttpStatusCode.Unauthorized, "unauthenticated");
        }

        using var user = OpenClient(fixture);
        using var oldPassword = await SignInAsync(user, username);
        Assert.Equal(HttpStatusCode.Unauthorized, oldPassword.StatusCode);
        await AuthenticateAsync(user, username, ReplacementPassword);
        await ExpectAsync(user.GetAsync(Me), HttpStatusCode.OK);
    }

    [Fact]
    public async Task New_administration_routes_reject_anonymous_and_non_admin_callers_for_known_or_unknown_targets()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        const string username = "retire-unauthorized-user";
        var userId = await RegisterAsync(admin, username);
        var role = await CreateRoleAsync(admin, "Authorization test role");
        await ExpectAsync(admin.PutAsync(Membership(userId, role), null), HttpStatusCode.NoContent);
        using var anonymous = OpenClient(fixture);
        using var user = OpenClient(fixture);
        await AuthenticateAsync(user, username);
        foreach (var target in new[] { userId, Guid.NewGuid() })
        {
            foreach (var (client, status, code) in new[]
                     {
                         (anonymous, HttpStatusCode.Unauthorized, "unauthenticated"),
                         (user, HttpStatusCode.Forbidden, "forbidden"),
                     })
            {
                using var reset = await client.PostAsJsonAsync(Reset(target), new { password = ReplacementPassword });
                await AssertProblemAsync(reset, status, code);
                using var deleteUser = await client.DeleteAsync($"{Users}/{target}");
                await AssertProblemAsync(deleteUser, status, code);
                using var deleteRole = await client.DeleteAsync($"{Roles}/{(target == userId ? role : Guid.NewGuid())}");
                await AssertProblemAsync(deleteRole, status, code);
                using var deleteMembership = await client.DeleteAsync(Membership(target, role));
                await AssertProblemAsync(deleteMembership, status, code);
            }
        }

        await ExpectAsync(user.GetAsync(Me), HttpStatusCode.OK);
        await ExpectAsync(admin.GetAsync($"{Roles}/{role}"), HttpStatusCode.OK);
        using var db = OpenCatalogConnection(fixture);
        Assert.Equal("Active", Scalar(db, "SELECT Status FROM dbo.AccessUserRole WHERE UserId = @id", userId));
    }

    [Fact]
    public async Task Retiring_roles_and_accounts_preserves_independent_grants_names_and_audited_links()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        const string username = "retired-fixture-user";
        const string retiredRoleName = "Retired test role";
        var userId = await RegisterAsync(admin, username);
        var retired = await CreateRoleAsync(admin, retiredRoleName);
        var retained = await CreateRoleAsync(admin, "Retained test role");
        foreach (var role in new[] { retired, retained })
        {
            await ExpectAsync(admin.PutAsync(Membership(userId, role), null), HttpStatusCode.NoContent);
            await ExpectAsync(admin.PutAsync(Grant(role, "CHILD", "VIEW"), null), HttpStatusCode.NoContent);
        }
        var catechist = await FeatureTestApi.CreatePersonIdAsync(admin, "catechists", "Retired link");
        await ExpectAsync(admin.PutAsync($"{Users}/{userId}/catechists/{catechist}", null), HttpStatusCode.NoContent);
        using var user = OpenClient(fixture);
        await AuthenticateAsync(user, username);
        await ExpectAsync(user.GetAsync(Children), HttpStatusCode.OK);

        await ExpectAsync(admin.DeleteAsync($"{Roles}/{retired}"), HttpStatusCode.NoContent);
        await ExpectAsync(admin.DeleteAsync($"{Roles}/{retired}"), HttpStatusCode.NoContent);
        await ExpectAsync(admin.GetAsync($"{Roles}/{retired}"), HttpStatusCode.NotFound);
        await ExpectAsync(admin.PutAsync(Membership(userId, retired), null), HttpStatusCode.NotFound);
        await ExpectAsync(admin.PutAsync(Grant(retired, "CHILD", "VIEW"), null), HttpStatusCode.NotFound);
        await ExpectAsync(admin.DeleteAsync(Grant(retired, "CHILD", "VIEW")), HttpStatusCode.NotFound);
        await ExpectAsync(user.GetAsync(Children), HttpStatusCode.OK);
        await ExpectAsync(admin.DeleteAsync(Membership(userId, retained)), HttpStatusCode.NoContent);
        await ExpectAsync(admin.DeleteAsync(Membership(userId, retained)), HttpStatusCode.NoContent);
        using (var denied = await user.GetAsync(Children))
            await AssertProblemAsync(denied, HttpStatusCode.Forbidden, "forbidden");
        await ExpectAsync(admin.PutAsync(Membership(userId, retained), null), HttpStatusCode.NoContent);
        await ExpectAsync(user.GetAsync(Children), HttpStatusCode.OK);

        await ExpectAsync(admin.DeleteAsync($"{Users}/{userId}"), HttpStatusCode.NoContent);
        await ExpectAsync(admin.DeleteAsync($"{Users}/{userId}"), HttpStatusCode.NoContent);
        await ExpectAsync(admin.PutAsync(Membership(userId, retained), null), HttpStatusCode.NotFound);
        await ExpectAsync(admin.PostAsJsonAsync(Reset(userId), new { password = ReplacementPassword }), HttpStatusCode.Conflict);
        await ExpectAsync(user.GetAsync(Me), HttpStatusCode.Unauthorized);
        await ExpectAsync(SignInAsync(user, username), HttpStatusCode.Unauthorized);
        using var reusedRole = await admin.PostAsJsonAsync(Roles, new { name = retiredRoleName.ToUpperInvariant() });
        await AssertProblemAsync(reusedRole, HttpStatusCode.Conflict, "duplicate_role_name");
        using var reusedUser = await admin.PostAsJsonAsync(Users,
            new { username = username.ToUpperInvariant(), password = FixturePassword });
        await AssertProblemAsync(reusedUser, HttpStatusCode.Conflict, "duplicate_username");

        using var db = OpenCatalogConnection(fixture);
        Assert.Equal(fixture.AccountId(BootstrapUsername).ToString("D"),
            Scalar(db, "SELECT UpdatedBy FROM dbo.AccessUser WHERE Id = @id AND Status = 'Inactive'", userId));
        Assert.Equal("Inactive", Scalar(db, "SELECT Status FROM dbo.Roles WHERE Id = @id", retired));
        Assert.Equal(catechist, Scalar(db, "SELECT CatechistId FROM dbo.AccountCatechistLinks WHERE AccountId = @id", userId));
        Assert.Equal(2, Scalar(db, "SELECT COUNT(*) FROM dbo.AccessUserRole WHERE UserId = @id", userId));
    }

    [Fact]
    public async Task Concurrent_retirement_and_membership_removal_cannot_remove_the_final_active_administrator()
    {
        using var fixture = new CatalogApiFactory();
        using var first = fixture.CreateAuthorizedClient();
        var firstUser = fixture.AccountId(BootstrapUsername);
        var role = fixture.AdministratorId();
        using var protectedRole = await first.DeleteAsync($"{Roles}/{role}");
        await AssertProblemAsync(protectedRole, HttpStatusCode.Conflict, "administrator_role_protected");
        using var lastMembership = await first.DeleteAsync(Membership(firstUser, role));
        await AssertProblemAsync(lastMembership, HttpStatusCode.Conflict, "last_active_administrator");
        using var lastAccount = await first.DeleteAsync($"{Users}/{firstUser}");
        await AssertProblemAsync(lastAccount, HttpStatusCode.Conflict, "last_active_administrator");

        const string secondUsername = "replacement-admin";
        using var second = fixture.CreateAuthorizedClient(secondUsername);
        var secondUser = fixture.AccountId(secondUsername);
        var responses = await Task.WhenAll(
            first.DeleteAsync($"{Users}/{firstUser}"),
            second.DeleteAsync(Membership(secondUser, role)));
        using var account = responses[0];
        using var membership = responses[1];
        var winner = account.StatusCode == HttpStatusCode.NoContent ? second : first;
        var rejected = account.StatusCode == HttpStatusCode.NoContent ? membership : account;
        await AssertProblemAsync(rejected, HttpStatusCode.Conflict, "last_active_administrator");
        Assert.Single(responses, result => result.StatusCode == HttpStatusCode.NoContent);
        await ExpectAsync(winner.GetAsync(Roles), HttpStatusCode.OK);
        using var db = OpenCatalogConnection(fixture);
        Assert.Equal(1, Scalar(db, """
            SELECT COUNT(*) FROM dbo.AccessUserRole AS membership
            JOIN dbo.AccessUser AS account ON account.Id = membership.UserId
            WHERE membership.RoleId = @id AND membership.Status = 'Active' AND account.Status = 'Active'
            """, role));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Queued_access_mutation_rechecks_administrator_membership_under_the_writer_gate(bool grant)
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        var pause = new PauseWriterStart();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(pause))));
        const string username = "queued-administrator";
        using var queued = fixture.CreateAuthorizedClient(host, username);
        var userId = fixture.AccountId(username);
        var adminRole = fixture.AdministratorId();
        var targetRole = await CreateRoleAsync(admin, "Queued target role");
        pause.Armed = true;
        var pending = grant
            ? queued.PutAsync(Grant(targetRole, "CHILD", "VIEW"), null)
            : queued.PutAsync(Membership(userId, adminRole), null);
        try
        {
            await pause.Entered.Task.WaitAsync(TimeSpan.FromSeconds(10));
            await ExpectAsync(admin.DeleteAsync(Membership(userId, adminRole)), HttpStatusCode.NoContent);
        }
        finally
        {
            pause.Release.TrySetResult();
        }

        using var response = await pending.WaitAsync(TimeSpan.FromSeconds(10));
        await AssertProblemAsync(response, HttpStatusCode.Forbidden, "forbidden");
        using var role = await admin.GetAsync($"{Roles}/{targetRole}");
        Assert.Equal(HttpStatusCode.OK, role.StatusCode);
        Assert.Empty((await role.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("grantedPermissions").EnumerateArray());
        await ExpectAsync(queued.GetAsync(Roles), HttpStatusCode.Forbidden);
    }

    private static string Reset(Guid id) => $"{Users}/{id}/reset-password";

    private static async Task<Guid> CreateRoleAsync(HttpClient admin, string name)
    {
        using var result = await admin.PostAsJsonAsync(Roles, new { name });
        Assert.Equal(HttpStatusCode.Created, result.StatusCode);
        return (await result.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    private static async Task<string> SignInWithCookieAsync(HttpClient client, string username)
    {
        using var login = await SignInAsync(client, username);
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        var token = (await login.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("accessToken").GetString();
        Assert.False(string.IsNullOrWhiteSpace(token));
        UseBearer(client, token!);
        var cookie = Assert.Single(login.Headers.GetValues("Set-Cookie"));
        Assert.StartsWith("__Host-EymRefresh=", cookie, StringComparison.Ordinal);
        return cookie.Split(';')[0];
    }

    private static async Task AssertProblemAsync(HttpResponseMessage response, HttpStatusCode status, string code)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var body = await response.Content.ReadAsStringAsync();
        Assert.False(body.Contains(ReplacementPassword, StringComparison.Ordinal), "The synthetic password appeared in the response.");
        using var problem = JsonDocument.Parse(body);
        Assert.Equal(code, problem.RootElement.GetProperty("code").GetString());
    }

    private static async Task AssertNoContentAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        Assert.Empty(await response.Content.ReadAsByteArrayAsync());
    }

    private static async Task ExpectAsync(Task<HttpResponseMessage> request, HttpStatusCode status)
    {
        using var response = await request;
        Assert.Equal(status, response.StatusCode);
    }

    private static object? Scalar(DbConnection connection, string statement, Guid id)
    {
        using var command = connection.CreateCommand();
        command.CommandText = statement;
        var parameter = command.CreateParameter();
        parameter.ParameterName = "@id";
        parameter.Value = id;
        command.Parameters.Add(parameter);
        return command.ExecuteScalar();
    }

    private sealed class CapturingSink : ILogEventSink
    {
        internal ConcurrentQueue<LogEvent> Events { get; } = new();
        public void Emit(LogEvent logEvent) => Events.Enqueue(logEvent);
    }

    private sealed class PauseWriterStart : DbTransactionInterceptor
    {
        internal bool Armed { get; set; }
        internal TaskCompletionSource Entered { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        internal TaskCompletionSource Release { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public override async ValueTask<DbTransaction> TransactionStartedAsync(
            DbConnection connection, TransactionEndEventData eventData, DbTransaction result, CancellationToken cancellationToken = default)
        {
            if (Armed)
            {
                Armed = false;
                Entered.TrySetResult();
                await Release.Task.WaitAsync(TimeSpan.FromSeconds(10), cancellationToken);
            }
            return result;
        }
    }
}
