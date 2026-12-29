using System.Net;
using System.Net.Http.Json;
using System.Xml.Linq;
using EYMManagement.Api.Tests.Acceptance;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using Microsoft.AspNetCore.TestHost;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.WorkbookFixture;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;
using static EYMManagement.Api.Tests.YearReadAccess.YearReadScopeTests;

namespace EYMManagement.Api.Tests.YearReadAccess;

public sealed class ClassroomExportScopeTests
{
    [Fact]
    public async Task Independent_export_grant_scopes_workbook_contents_and_matches_historical_with_unknown()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();

        var yearA = await CreateYearAsync(admin, "2026-2027", "2026-09-01", "2027-05-31", isCurrent: true);
        var yearB = await CreateYearAsync(admin, "2025-2026", "2025-09-01", "2026-05-31", isCurrent: false);
        var div = await FeatureTestApi.CreateDivisionAsync(admin, "Thiếu Nhi");
        var roomA1 = await CreateClassroomAsync(admin, yearA, "A-01", "Current Alpha", div);
        var roomA2 = await CreateClassroomAsync(admin, yearA, "A-02", "Current Beta", div);
        var roomB1 = await CreateClassroomAsync(admin, yearB, "B-01", "Historical Gamma", div);
        var unknown = Guid.NewGuid();

        // Restricted exporter has ONLY CLASS:EXPORT (no ACADEMIC_YEAR:VIEW, no CLASS:VIEW)
        using var restricted = await CreateScopedClientAsync(
            fixture, admin, "export.restricted",
            (CatalogFunctions.Class, CatalogActions.Export));

        // Unrestricted exporter has CLASS:EXPORT + ACADEMIC_YEAR:CREATE (still no VIEW grants)
        using var manager = await CreateScopedClientAsync(
            fixture, admin, "export.manager",
            (CatalogFunctions.Class, CatalogActions.Export),
            (CatalogFunctions.AcademicYear, CatalogActions.Create));

        var currentMarker = CurrentMarker(yearA);

        // Omitted and explicit current year return only current year's classrooms
        foreach (var query in new[] { "", $"?academicYearId={yearA}" })
        {
            var directory = await DownloadScopedAsync(restricted, "directory", query, currentMarker);
            var dirRows = DataRows(directory);
            Assert.Equal(2, dirRows.Length);
            var allValues = dirRows.SelectMany(row => RowValues(directory, row)).ToArray();
            Assert.Contains("A-01", allValues);
            Assert.Contains("A-02", allValues);
            Assert.DoesNotContain("B-01", allValues);
            Assert.DoesNotContain("Historical Gamma", allValues);
        }

        // Roster template also projects only current year's IDs
        var roster = await DownloadScopedAsync(restricted, "roster", "", currentMarker);
        var rosterValues = DataRows(roster).SelectMany(row => RowValues(roster, row)).ToArray();
        Assert.Contains(roomA1.ToString(), rosterValues);
        Assert.Contains(roomA2.ToString(), rosterValues);
        Assert.DoesNotContain(roomB1.ToString(), rosterValues);
        Assert.DoesNotContain(yearB.ToString(), rosterValues);

        // Historical vs unknown year filter produce identical empty workbooks (header only, zero data rows)
        var historicalBook = await DownloadScopedAsync(restricted, "directory", $"?academicYearId={yearB}", currentMarker);
        var unknownBook = await DownloadScopedAsync(restricted, "directory", $"?academicYearId={unknown}", currentMarker);
        Assert.Empty(DataRows(historicalBook));
        Assert.Empty(DataRows(unknownBook));

        // Unrestricted exporter gets all classrooms when omitted, and historical classroom when filtered
        var allBook = await DownloadScopedAsync(manager, "directory", "", "all");
        var allCodes = DataRows(allBook).SelectMany(row => RowValues(allBook, row)).ToArray();
        Assert.Contains("A-01", allCodes);
        Assert.Contains("A-02", allCodes);
        Assert.Contains("B-01", allCodes);

        var managerHist = await DownloadScopedAsync(manager, "roster", $"?academicYearId={yearB}", "all");
        var managerHistValues = RowValues(managerHist, Assert.Single(DataRows(managerHist)));
        Assert.Contains(roomB1.ToString(), managerHistValues);
        Assert.Contains(yearB.ToString(), managerHistValues);

        // Malformed / repeated filter still returns 400 invalid_excel_request
        foreach (var bad in new[] { "?academicYearId=bad", $"?academicYearId={Guid.Empty}", $"?academicYearId={yearA}&academicYearId={yearB}" })
        {
            using var resp = await restricted.GetAsync($"{ExportPath(Classrooms)}/directory/workbook{bad}");
            await AssertProblemAsync(resp, HttpStatusCode.BadRequest, "invalid_excel_request");
        }
    }

    [Fact]
    public async Task Export_reflects_grant_loss_and_designation_switch_on_existing_session()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();

        var yearA = await CreateYearAsync(admin, "2026-2027", "2026-09-01", "2027-05-31", isCurrent: true);
        var yearB = await CreateYearAsync(admin, "2025-2026", "2025-09-01", "2026-05-31", isCurrent: false);
        var div = await FeatureTestApi.CreateDivisionAsync(admin, "Ấu Nhi");
        await CreateClassroomAsync(admin, yearA, "A-01", "Room A", div);
        await CreateClassroomAsync(admin, yearB, "B-01", "Room B", div);

        var userId = await RegisterAsync(admin, "export.dynamic");
        var roleId = await CreateRoleAsync(admin, "Dynamic Exporter");
        await AssignAsync(admin, userId, roleId);
        await SetGrantAsync(admin, roleId, CatalogFunctions.Class, CatalogActions.Export);
        await SetGrantAsync(admin, roleId, CatalogFunctions.AcademicYear, CatalogActions.Delete);

        using var exporter = OpenClient(fixture);
        await AuthenticateAsync(exporter, "export.dynamic");

        // Starts unrestricted
        var initial = await DownloadScopedAsync(exporter, "directory", "", "all");
        Assert.Equal(2, DataRows(initial).Length);

        // Revoke ACADEMIC_YEAR:DELETE -> narrows immediately to yearA
        await SetGrantAsync(admin, roleId, CatalogFunctions.AcademicYear, CatalogActions.Delete, enabled: false);
        var narrowed = await DownloadScopedAsync(exporter, "directory", "", CurrentMarker(yearA));
        var narrowedValues = RowValues(narrowed, Assert.Single(DataRows(narrowed)));
        Assert.Contains("A-01", narrowedValues);
        Assert.DoesNotContain("B-01", narrowedValues);

        // Switch designation from yearA to yearB -> shifts immediately to yearB
        using (var switchResp = await admin.PutAsJsonAsync($"{FeatureTestApi.Years}/{yearB}", new
        {
            name = "2025-2026", startDate = "2025-09-01", endDate = "2026-05-31", isCurrent = true
        }))
            Assert.Equal(HttpStatusCode.OK, switchResp.StatusCode);

        var switched = await DownloadScopedAsync(exporter, "directory", "", CurrentMarker(yearB));
        var switchedValues = RowValues(switched, Assert.Single(DataRows(switched)));
        Assert.Contains("B-01", switchedValues);
        Assert.DoesNotContain("A-01", switchedValues);
    }

    [Fact]
    public async Task Missing_current_year_blocks_restricted_classroom_export_before_staging_while_templates_and_unrestricted_work()
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new ChildExcelTransportTests.WorkspaceProbe();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(stage.Configure));
        using var admin = fixture.CreateAuthorizedClient(host);

        var yearB = await CreateYearAsync(admin, "2025-2026", "2025-09-01", "2026-05-31", isCurrent: false);
        var div = await FeatureTestApi.CreateDivisionAsync(admin, "Thiếu Nhi");
        await CreateClassroomAsync(admin, yearB, "B-01", "Room B", div);

        var restrictedUser = await RegisterAsync(admin, "export.nocurrent");
        var restrictedRole = await CreateRoleAsync(admin, "Export Only");
        await AssignAsync(admin, restrictedUser, restrictedRole);
        await SetGrantAsync(admin, restrictedRole, CatalogFunctions.Class, CatalogActions.Export);
        await SetGrantAsync(admin, restrictedRole, CatalogFunctions.Catechist, CatalogActions.Export);

        using var restricted = OpenClient(host);
        await AuthenticateAsync(restricted, "export.nocurrent");

        // Restricted classroom export fails with 404 before staging any workbook file
        using (var failed = await restricted.GetAsync($"{ExportPath(Classrooms)}/directory/workbook"))
        {
            await AssertProblemAsync(failed, HttpStatusCode.NotFound, NotSelectedCode);
            Assert.Null(failed.Content.Headers.ContentDisposition);
            Assert.False(failed.Headers.Contains(ScopeHeader));
        }

        stage.RequireCapability();
        Assert.DoesNotContain(stage.Events, e => e.Point == "stage-before-create");
        Assert.Empty(stage.Events);
        await stage.AssertDrained(host.Services);

        // Template list and global catechist export remain outside year read scope
        using (var templates = await restricted.GetAsync(ExportPath(Classrooms)))
            Assert.Equal(HttpStatusCode.OK, templates.StatusCode);

        using (var catechistExport = await restricted.GetAsync($"{ExportPath(Catechists)}/names/workbook"))
            Assert.Equal(HttpStatusCode.OK, catechistExport.StatusCode);

        // Caller missing CLASS:EXPORT gets 403 forbidden
        var noExportUser = await RegisterAsync(admin, "export.denied");
        var noExportRole = await CreateRoleAsync(admin, "No Export");
        await AssignAsync(admin, noExportUser, noExportRole);
        await SetGrantAsync(admin, noExportRole, CatalogFunctions.AcademicYear, CatalogActions.Update);
        using (var deniedClient = OpenClient(host))
        {
            await AuthenticateAsync(deniedClient, "export.denied");
            using var denied = await deniedClient.GetAsync($"{ExportPath(Classrooms)}/directory/workbook");
            await AssertProblemAsync(denied, HttpStatusCode.Forbidden, "forbidden");
        }

        // Unrestricted exporter (with ACADEMIC_YEAR:UPDATE) still exports without a current designation
        await SetGrantAsync(admin, restrictedRole, CatalogFunctions.AcademicYear, CatalogActions.Update);
        var eventsBeforeUnrestricted = stage.Events.Count;
        var managerBook = await DownloadScopedAsync(restricted, "directory", "", "all");
        var rowValues = RowValues(managerBook, Assert.Single(DataRows(managerBook)));
        Assert.Contains("B-01", rowValues);
        Assert.Contains(stage.Events.Skip(eventsBeforeUnrestricted), e => e.Point == "stage-before-create");
        await stage.AssertDrained(host.Services);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Scope_resolution_failure_blocks_restricted_classroom_export_before_staging(bool storageBusy)
    {
        const string scopeFailureMarker = "export-scope-internal-secret";
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();

        var yearA = await CreateYearAsync(admin, "2026-2027", "2026-09-01", "2027-05-31", isCurrent: true);
        var yearB = await CreateYearAsync(admin, "2025-2026", "2025-09-01", "2026-05-31", isCurrent: false);
        var div = await FeatureTestApi.CreateDivisionAsync(admin, "Thiếu Nhi");
        await CreateClassroomAsync(admin, yearA, "A-01", "Room Alpha", div);
        await CreateClassroomAsync(admin, yearB, "B-01", "Room Beta", div);

        using var restricted = await CreateScopedClientAsync(
            fixture, admin, storageBusy ? "export.busy" : "export.error",
            (CatalogFunctions.Class, CatalogActions.Export));
        var token = restricted.DefaultRequestHeaders.Authorization!.Parameter!;

        Func<Exception> failure = storageBusy
            ? () => new CatalogException("storage_busy")
            : () => new InvalidOperationException(scopeFailureMarker);
        var expectedStatus = storageBusy ? HttpStatusCode.ServiceUnavailable : HttpStatusCode.InternalServerError;
        var expectedCode = storageBusy ? "storage_busy" : "server_error";

        using var stage = new ChildExcelTransportTests.WorkspaceProbe();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            ReplacePolicyReaderWithScopeFailure(services, failure);
        }));
        using var failing = OpenClient(host);
        UseBearer(failing, token);

        using (var failed = await failing.GetAsync($"{ExportPath(Classrooms)}/directory/workbook"))
        {
            await AssertProblemAsync(
                failed, expectedStatus, expectedCode,
                scopeFailureMarker, "Room Alpha", "Room Beta", "A-01", "B-01");
            Assert.Null(failed.Content.Headers.ContentDisposition);
            Assert.False(failed.Headers.Contains(ScopeHeader));
        }

        stage.RequireCapability();
        Assert.DoesNotContain(stage.Events, e => e.Point == "stage-before-create");
        Assert.Empty(stage.Events);
        await stage.AssertDrained(host.Services);
    }

    private static async Task<ChildExportWorkbookAssertions> DownloadScopedAsync(
        HttpClient client, string template, string query, string expectedScope)
    {
        using var response = await client.GetAsync($"{ExportPath(Classrooms)}/{template}/workbook{query}");
        AssertScopeHeaders(response, expectedScope);
        Assert.Equal(Media, response.Content.Headers.ContentType?.MediaType);
        Assert.Equal("attachment", response.Content.Headers.ContentDisposition?.DispositionType);
        return new ChildExportWorkbookAssertions(await response.Content.ReadAsByteArrayAsync());
    }

    private static XElement[][] DataRows(ChildExportWorkbookAssertions workbook) => workbook.Worksheet
        .Descendants(Sheet + "row").Where(row => (int)row.Attribute("r")! > Header(workbook))
        .Select(row => row.Elements(Sheet + "c").ToArray()).ToArray();

    private static string?[] RowValues(ChildExportWorkbookAssertions workbook, XElement[] row) =>
        row.Select(workbook.Value).ToArray();
}
