using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using System.Net;
using System.Xml.Linq;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;
using static EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.WorkbookFixture;

namespace EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel;

public sealed class ExportTests
{
    [Fact]
    public async Task Catechist_default_omits_birth_dates_while_roster_exports_all_rows_and_explicit_fields()
    {
        using var host = new CatalogApiFactory();
        using var client = await WorkbookClient(host, Catechists, "EXPORT");
        var first = await FeatureTestApi.CreatePersonAsync(client, Catechists,
            FeatureTestApi.PersonBody(Catechists, "First saint", "Fixture", "Zed", "1990-12-31"));
        var second = await FeatureTestApi.CreatePersonAsync(client, Catechists,
            FeatureTestApi.PersonBody(Catechists, "Second saint", "Fixture", "An", "1899-12-30"));
        var names = await Download(client, Catechists, "names");
        var nameRows = Rows(names);
        Assert.Equal(2, nameRows.Length);
        Assert.Equal(3, nameRows[0].Length);
        Assert.Contains("An", Values(names, nameRows[0]));
        Assert.Contains("Zed", Values(names, nameRows[1]));
        Assert.DoesNotContain("1990-12-31", nameRows.SelectMany(row => Values(names, row)));
        Assert.DoesNotContain("1899-12-30", nameRows.SelectMany(row => Values(names, row)));
        var roster = await Download(client, Catechists, "roster");
        var rosterRows = Rows(roster);
        Assert.Equal(2, rosterRows.Length);
        Assert.Equal(5, rosterRows[0].Length);
        Assert.Contains(second.GetProperty("id").GetGuid().ToString(), Values(roster, rosterRows[0]));
        Assert.Contains("1899-12-30", Values(roster, rosterRows[0]));
        Assert.Contains(first.GetProperty("id").GetGuid().ToString(), Values(roster, rosterRows[1]));
        var date = Assert.Single(rosterRows[1], cell =>
            (string?)cell.Attribute("t") is not ("s" or "inlineStr") && cell.Element(Sheet + "v") is not null);
        roster.Date(date.Attribute("r")!.Value, new DateTime(1990, 12, 31));
    }

    [Fact]
    public async Task Classroom_export_projects_labels_or_IDs_filters_year_and_preserves_literal_codes()
    {
        using var host = new CatalogApiFactory();
        using var client = await WorkbookClient(host, Classrooms, "EXPORT");
        var yearOne = await FeatureTestApi.CreateYearAsync(client, 2026);
        var yearTwo = await FeatureTestApi.CreateYearAsync(client, 2027);
        var division = await FeatureTestApi.CreateDivisionAsync(client, "Fixture division");
        var room = await FeatureTestApi.CreateClassroomAsync(client, yearOne, "001", division);
        await FeatureTestApi.CreateClassroomAsync(client, yearTwo, "002", division);
        var all = await Download(client, Classrooms, "directory");
        Assert.Equal(2, Rows(all).Length);
        var filtered = await Download(client, Classrooms, "directory", $"?academicYearId={yearOne}");
        var directory = Assert.Single(Rows(filtered));
        Assert.Equal(4, directory.Length);
        Assert.Contains("Year 2026", Values(filtered, directory));
        Assert.Contains("Fixture division", Values(filtered, directory));
        var code = Assert.Single(directory, cell => filtered.Value(cell) == "001");
        filtered.Literal(code.Attribute("r")!.Value, "001");
        var roster = await Download(client, Classrooms, "roster", $"?academicYearId={yearOne}");
        var rosterValues = Values(roster, Assert.Single(Rows(roster)));
        Assert.Contains(room.ToString(), rosterValues);
        Assert.Contains(yearOne.ToString(), rosterValues);
        Assert.Contains(division.ToString(), rosterValues);
        Assert.Empty(Rows(await Download(client, Classrooms, "roster", $"?academicYearId={Guid.NewGuid()}")));

        foreach (var filter in new[] { "?academicYearId=", "?academicYearId=invalid",
                     $"?academicYearId={Guid.Empty}", $"?academicYearId={yearOne}&academicYearId={yearTwo}" })
        {
            using var response = await client.GetAsync($"{ExportPath(Classrooms)}/directory/workbook{filter}");
            await AssertProblemAsync(response, HttpStatusCode.BadRequest, "invalid_excel_request");
        }
    }

    private static async Task<ChildExportWorkbookAssertions> Download(HttpClient client, string screen,
        string template, string query = "")
    {
        using var response = await client.GetAsync($"{ExportPath(screen)}/{template}/workbook{query}");
        await FeatureTestApi.RequireAsync(response, HttpStatusCode.OK, $"Download {screen} {template}");
        Assert.Equal(Media, response.Content.Headers.ContentType?.MediaType);
        Assert.Equal("attachment", response.Content.Headers.ContentDisposition?.DispositionType);
        Assert.True(response.Headers.CacheControl?.NoStore);
        return new ChildExportWorkbookAssertions(await response.Content.ReadAsByteArrayAsync());
    }

    private static XElement[][] Rows(ChildExportWorkbookAssertions workbook) => workbook.Worksheet
        .Descendants(Sheet + "row").Where(row => (int)row.Attribute("r")! > Header(workbook))
        .Select(row => row.Elements(Sheet + "c").ToArray()).ToArray();

    private static string?[] Values(ChildExportWorkbookAssertions workbook, XElement[] row) =>
        row.Select(workbook.Value).ToArray();
    [Theory]
    [InlineData("cell")]
    [InlineData("quota")]
    [InlineData("lease")]
    public async Task Export_failure_releases_private_stage_and_both_admission_slots(string failure)
    {
        using var fixture = new CatalogApiFactory();
        using var stage = new ChildExcelTransportTests.WorkspaceProbe
        {
            OutputLimit = failure == "quota" ? 1024 : 512L * 1024 * 1024
        };
        var leaseOffered = false;
        var failLease = failure == "lease";
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            stage.Configure(services);
            services.AddKeyedSingleton<Func<HttpContext, IResult, IResult>>(
                ChildExcelTransportTests.WorkspaceProbe.ResultFilterKey, (_, _) => (context, result) =>
                {
                    if (failLease)
                    {
                        leaseOffered = true;
                        Assert.Equal(1, ChildExcelTransportTests.WorkspaceProbe.Usage(context.RequestServices).Artifacts);
                        throw new InvalidOperationException("fixture response failure");
                    }

                    return result;
                });
        }));
        using var client = await WorkbookClient(fixture, Classrooms, "EXPORT", host);
        var year = await FeatureTestApi.CreateYearAsync(client, 2026);
        var division = await FeatureTestApi.CreateDivisionAsync(client, "Fixture division");
        var id = await FeatureTestApi.CreateClassroomAsync(client, year, "A1", division);
        using var database = CatalogApiFactory.OpenCatalogConnection(fixture);
        if (failure == "cell")
            FeatureSql.Execute(database, "UPDATE Classrooms SET Name = REPLICATE(CONVERT(nvarchar(max), 'A'), 32768) WHERE Id = @id", ("@id", id));
        var route = $"{ExportPath(Classrooms)}/directory/workbook";
        using var failed = await client.GetAsync(route);
        var (status, code) = failure switch
        {
            "cell" => (HttpStatusCode.UnprocessableEntity, "export_capacity_exceeded"),
            "quota" => (HttpStatusCode.ServiceUnavailable, "storage_busy"),
            _ => (HttpStatusCode.InternalServerError, "server_error")
        };
        await AssertProblemAsync(failed, status, code, "fixture response failure", stage.Root);
        Assert.Null(failed.Content.Headers.ContentDisposition);
        Assert.Equal(failure == "lease", leaseOffered);
        stage.RequireCapability();
        await stage.AssertDrained(host.Services);
        if (failure == "quota")
            return;

        failLease = false;
        if (failure == "cell")
            FeatureSql.Execute(database, "UPDATE Classrooms SET Name = 'Recovered' WHERE Id = @id", ("@id", id));
        var recovered = await Download(client, Classrooms, "directory");
        Assert.Single(Rows(recovered));
        await stage.AssertDrained(host.Services);
    }

}
