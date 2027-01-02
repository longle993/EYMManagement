using System.Net;
using System.Net.Http.Json;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class ChildExcelPermissionTests
{
    [Fact]
    public async Task Fresh_startup_recognizes_Excel_pairs_and_real_access_API_grants_and_revokes_without_default_grants()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        using var db = OpenCatalogConnection(fixture);
        Assert.Equal(14, Count(db, "SELECT COUNT(*) FROM [Function]"));
        Assert.Equal(10, Count(db, "SELECT COUNT(*) FROM [SystemAction]"));
        Assert.Equal(53, Count(db, "SELECT COUNT(*) FROM [ActionInFunction]"));
        Assert.Equal(23, Count(db, "SELECT COUNT(*) FROM [Permission]"));
        Assert.Equal(new[] { "CATECHIST:EXPORT", "CATECHIST:IMPORT", "CHILD:EXPORT", "CHILD:IMPORT", "CLASS:EXPORT", "CLASS:IMPORT" }, CatalogSql.ReadStrings(db, """
            SELECT CONCAT(f.Code, ':', a.Code) FROM [ActionInFunction] p
            JOIN [Function] f ON f.Id = p.FunctionId JOIN [SystemAction] a ON a.Id = p.SystemActionId
            WHERE f.Code IN ('CATECHIST','CHILD','CLASS') AND a.Code IN ('IMPORT','EXPORT') ORDER BY f.Code, a.Code
            """));
        var role = fixture.AdministratorId();
        foreach (var (action, path) in new[] { ("IMPORT", Import), ("EXPORT", Export) })
        {
            using var before = await admin.GetAsync(path);
            await AssertProblemAsync(before, HttpStatusCode.Forbidden, "forbidden");
            await SetGrantAsync(admin, role, "CHILD", action);
            using var after = await admin.GetAsync(path);
            await FeatureTestApi.RequireAsync(after, HttpStatusCode.OK, "Current explicit Excel permission");
            await SetGrantAsync(admin, role, "CHILD", action, false);
            using var revoked = await admin.GetAsync(path);
            await AssertProblemAsync(revoked, HttpStatusCode.Forbidden, "forbidden");
            foreach (var (function, candidate) in new[] { ("DIVISION", action), ("CHILD", action.ToLowerInvariant()) })
            {
                using var invalid = await admin.PutAsync(Grant(role, function, candidate), null);
                Assert.Contains(invalid.StatusCode, new[] { HttpStatusCode.NotFound, HttpStatusCode.BadRequest });
            }
        }
    }

    [Fact]
    public async Task Seeded_restart_repairs_only_missing_definitions_without_credentials_or_resetting_inactive_rows()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        using (var initial = new CatalogApiFactory(database: owner))
        using (var client = OpenClient(initial)) { }
        using var db = new Microsoft.Data.SqlClient.SqlConnection(owner.ConnectionString);
        db.Open();
        var original = CatalogSql.ReadStrings(db, """
            SELECT CONCAT(Id, '|', NormalizedUserName, '|', PasswordHash, '|', SecurityStamp, '|', UpdatedAt)
            FROM [AccessUser]
            """);
        Assert.Equal(8, Execute(db, """
            DELETE p FROM [ActionInFunction] p
            JOIN [SystemAction] a ON a.Id = p.SystemActionId WHERE a.Code IN ('IMPORT','EXPORT')
            """));
        Assert.Equal(1, Execute(db, "DELETE FROM [SystemAction] WHERE Code = 'EXPORT'"));
        db.Close();
        using var repaired = new CatalogApiFactory(database: owner, extraConfiguration: NoCredentials());
        using var repairedClient = OpenClient(repaired);
        db.Open();
        Assert.Equal(53, Count(db, "SELECT COUNT(*) FROM [ActionInFunction]"));
        Assert.Equal(1, Execute(db, "UPDATE [SystemAction] SET Status = 'Inactive' WHERE Code = 'IMPORT'"));
        var actions = CatalogSql.ReadStrings(db, """
            SELECT CONCAT(Id, '|', Code COLLATE Latin1_General_BIN, '|', Status COLLATE Latin1_General_BIN,
                '|', CreatedAt, '|', UpdatedAt, '|', CreatedBy COLLATE Latin1_General_BIN, '|', UpdatedBy COLLATE Latin1_General_BIN)
            FROM [SystemAction] ORDER BY Code
            """);
        db.Close();
        using var restarted = new CatalogApiFactory(database: owner, extraConfiguration: NoCredentials());
        using var restartedClient = OpenClient(restarted);
        db.Open();
        Assert.Equal(actions, CatalogSql.ReadStrings(db, """
            SELECT CONCAT(Id, '|', Code COLLATE Latin1_General_BIN, '|', Status COLLATE Latin1_General_BIN,
                '|', CreatedAt, '|', UpdatedAt, '|', CreatedBy COLLATE Latin1_General_BIN, '|', UpdatedBy COLLATE Latin1_General_BIN)
            FROM [SystemAction] ORDER BY Code
            """));
        Assert.True(original.SequenceEqual(CatalogSql.ReadStrings(db, """
            SELECT CONCAT(Id, '|', NormalizedUserName, '|', PasswordHash, '|', SecurityStamp, '|', UpdatedAt)
            FROM [AccessUser]
            """)), "Excel reconciliation must preserve the prior account and credential state.");
        Assert.Equal(23, Count(db, "SELECT COUNT(*) FROM [Permission]"));

        static Dictionary<string, string?> NoCredentials() => new()
        {
            ["AccessBootstrap:Username"] = null,
            ["AccessBootstrap:Password"] = null
        };
    }

    [Theory]
    [InlineData("anonymous", "IMPORT")]
    [InlineData("anonymous", "EXPORT")]
    [InlineData("no grant", "IMPORT")]
    [InlineData("no grant", "EXPORT")]
    [InlineData("Administrator", "IMPORT")]
    [InlineData("Administrator", "EXPORT")]
    [InlineData("CRUD", "IMPORT")]
    [InlineData("CRUD", "EXPORT")]
    [InlineData("opposite", "IMPORT")]
    [InlineData("opposite", "EXPORT")]
    [InlineData("other screen", "IMPORT")]
    [InlineData("other screen", "EXPORT")]
    public async Task Each_route_denies_a_caller_without_its_exact_grant(string caller, string direction)
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        await Seed(admin);
        using var db = OpenCatalogConnection(fixture);
        var before = Snapshot(db);
        using var ordinary = OpenClient(fixture);
        var client = caller == "Administrator" ? admin : ordinary;
        if (caller is not ("anonymous" or "Administrator"))
        {
            const string username = "fixture-nongrantee";
            var user = await RegisterAsync(admin, username);
            var role = await CreateRoleAsync(admin, "Excel boundary fixture");
            await AssignAsync(admin, user, role);
            if (caller == "CRUD")
            {
                foreach (var action in new[] { "VIEW", "CREATE", "UPDATE", "DELETE" })
                    await SetGrantAsync(admin, role, "CHILD", action);
            }
            if (caller == "other screen")
                await SetGrantAsync(admin, role, "CATECHIST", "VIEW");
            if (caller == "opposite")
            {
                var action = direction == "IMPORT" ? "EXPORT" : "IMPORT";
                using var grant = await admin.PutAsync(Grant(role, "CHILD", action), null);
                if (grant.StatusCode == HttpStatusCode.NotFound)
                    await AssertProblemAsync(grant, HttpStatusCode.NotFound, "resource_not_found");
                else
                {
                    await FeatureTestApi.RequireAsync(grant, HttpStatusCode.NoContent, "Opposite grant");
                    await AuthenticateAsync(ordinary, username);
                    using var permitted = await ordinary.GetAsync(action == "IMPORT" ? Import : Export);
                    await FeatureTestApi.RequireAsync(permitted, HttpStatusCode.OK, "Opposite route is allowed");
                }
            }
            await AuthenticateAsync(ordinary, username);
        }

        var status = caller == "anonymous" ? HttpStatusCode.Unauthorized : HttpStatusCode.Forbidden;
        var code = caller == "anonymous" ? "unauthenticated" : "forbidden";
        var calls = direction == "IMPORT"
            ? new (string Path, Func<Task<HttpResponseMessage>> Run)[]
            {
                (Import, () => client.GetAsync(Import)),
                ("blank", () => client.GetAsync($"{Import}/basic/blank")),
                ("preview", () => Preview(client, Basic(NewRow()))),
                ("confirm", () => Confirm(client, Basic(NewRow()), "synthetic-unusable-credential"))
            }
            : [(Export, () => client.GetAsync(Export)), ("workbook", () => client.GetAsync($"{Export}/names/workbook"))];
        var failures = new List<string>();
        foreach (var (path, run) in calls)
        {
            using var response = await run();
            if (response.StatusCode != status)
            {
                failures.Add($"{direction} {path} expected {(int)status}, returned {(int)response.StatusCode}");
                continue;
            }
            var problem = await AssertProblemAsync(response, status, code, "Sample Saint", Phone, "synthetic-unusable-credential");
            foreach (var property in new[] { "items", "previewToken", "summary" })
                Assert.False(problem.TryGetProperty(property, out _));
            Assert.True(response.Headers.CacheControl?.NoStore, $"No-store on denied route {path}");
            Assert.Null(response.Content.Headers.ContentDisposition);
        }
        Assert.Empty(failures);
        Assert.Equal(before, Snapshot(db));
        Assert.Equal(0, Receipts(db));
    }
}
