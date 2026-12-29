using System.Net;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;
using static EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.WorkbookFixture;

namespace EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel;

public sealed class PermissionTests
{
    [Fact]
    public async Task Startup_adds_four_workbook_pairs_without_default_grants()
    {
        using var host = new CatalogApiFactory();
        using var client = host.CreateAuthorizedClient();
        using var db = OpenCatalogConnection(host);
        Assert.Equal(42, FeatureSql.Count(db, "SELECT COUNT(*) FROM [ActionInFunction]"));
        Assert.Equal(23, FeatureSql.Count(db, "SELECT COUNT(*) FROM [Permission]"));
        Assert.Equal(new[] { "CATECHIST:EXPORT", "CATECHIST:IMPORT", "CHILD:EXPORT", "CHILD:IMPORT", "CLASS:EXPORT", "CLASS:IMPORT" },
            CatalogSql.ReadStrings(db, """
                SELECT CONCAT(f.Code, ':', a.Code) FROM [ActionInFunction] p
                JOIN [Function] f ON f.Id = p.FunctionId JOIN [SystemAction] a ON a.Id = p.SystemActionId
                WHERE f.Code IN ('CATECHIST','CHILD','CLASS') AND a.Code IN ('IMPORT','EXPORT') ORDER BY f.Code, a.Code
                """));
    }

    [Theory]
    [InlineData(Catechists, "IMPORT")]
    [InlineData(Catechists, "EXPORT")]
    [InlineData(Classrooms, "IMPORT")]
    [InlineData(Classrooms, "EXPORT")]
    public async Task All_routes_require_their_exact_screen_and_direction_grant(string screen, string action)
    {
        using var host = new CatalogApiFactory();
        using var admin = host.CreateAuthorizedClient();
        using var anonymous = OpenClient(host);
        var role = host.AdministratorId();
        var import = action == "IMPORT";
        var other = screen == Catechists ? Classrooms : Catechists;
        var route = import ? ImportPath(screen) : ExportPath(screen);
        var alternate = import ? "EXPORT" : "IMPORT";
        await AssertDenied(anonymous, HttpStatusCode.Unauthorized, "unauthenticated");
        await AssertDenied(admin, HttpStatusCode.Forbidden, "forbidden");
        await SetGrantAsync(admin, role, "CHILD", action);
        await SetGrantAsync(admin, role, Function(other), action);
        await SetGrantAsync(admin, role, Function(screen), alternate);
        await AssertDenied(admin, HttpStatusCode.Forbidden, "forbidden");
        await SetGrantAsync(admin, role, Function(screen), action);
        using (var allowed = await admin.GetAsync(route))
            await FeatureTestApi.RequireAsync(allowed, HttpStatusCode.OK, "Exact grant authorizes workbook listing");
        await SetGrantAsync(admin, role, Function(screen), action, false);
        await AssertDenied(admin, HttpStatusCode.Forbidden, "forbidden");

        async Task AssertDenied(HttpClient client, HttpStatusCode status, string code)
        {
            using var root = await client.GetAsync(route);
            await Denied(root);
            using var download = await client.GetAsync($"{route}/unpublished/{(import ? "blank" : "workbook")}");
            await Denied(download);
            if (import)
            {
                using var preview = await Upload(client, $"{route}/unpublished/preview?report=detailed", [], Media);
                await Denied(preview);
                using var confirm = await Upload(client, $"{route}/unpublished/confirm?mode={NonOverwrite}", [], Media);
                await Denied(confirm);
            }

            async Task Denied(HttpResponseMessage response)
            {
                await AssertProblemAsync(response, status, code);
                Assert.True(response.Headers.CacheControl?.NoStore);
            }
        }
    }
}
