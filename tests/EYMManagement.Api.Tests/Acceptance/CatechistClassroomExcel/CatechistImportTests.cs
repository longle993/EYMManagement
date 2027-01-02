using System.Net;
using System.Net.Http.Json;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;
using static EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.WorkbookFixture;

namespace EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel;

public sealed class CatechistImportTests
{
    [Theory]
    [InlineData(NonOverwrite)]
    [InlineData(Overwrite)]
    public async Task New_and_matched_rows_preserve_preview_state_and_respect_effective_mode(string mode)
    {
        using var host = new CatalogApiFactory();
        using var client = await WorkbookClient(host, Catechists, "IMPORT");
        var original = await FeatureTestApi.CreatePersonAsync(client, Catechists,
            FeatureTestApi.PersonBody(Catechists, "Original saint", "Fixture", "Original", "1997-01-02"));
        var id = original.GetProperty("id").GetGuid();
        var blank = await Blank(client, Catechists);
        var bytes = WithCells(blank, [Field(blank, 1, "Mã giáo lý viên", id.ToString()),
            Field(blank, 1, "Tên", "Changed"), .. Person(blank, 3, given: "Original")]);
        using var preview = await Review(client, Catechists, bytes, mode: mode);
        var report = await Json(preview, HttpStatusCode.OK, "Preview creates and matched rows");
        Summary(report, 1, mode == Overwrite ? 1 : 0, mode == NonOverwrite ? 1 : 0, 0);
        var before = await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Collection(Catechists));
        Assert.True(System.Text.Json.JsonElement.DeepEquals(original, Assert.Single(before)));
        using var confirm = await Apply(client, Catechists, bytes, Token(report), mode);
        Counts(await Json(confirm, HttpStatusCode.OK, "Confirm Catechist workbook"), 1,
            mode == Overwrite ? 1 : 0, mode == NonOverwrite ? 1 : 0);
        var after = await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Collection(Catechists));
        Assert.Equal(2, after.Length);
        var existing = Assert.Single(after, row => row.GetProperty("id").GetGuid() == id);
        Assert.Equal(mode == Overwrite ? "Changed" : "Original", existing.GetProperty("givenName").GetString());
        Assert.Equal("Original saint", existing.GetProperty("saintName").GetString());
        Assert.Equal("1997-01-02", existing.GetProperty("dateOfBirth").GetString());
        var created = Assert.Single(after, row => row.GetProperty("id").GetGuid() != id);
        Assert.NotEqual(Guid.Empty, created.GetProperty("id").GetGuid());
        Assert.Equal("Original", created.GetProperty("givenName").GetString());
    }

    [Fact]
    public async Task Non_overwrite_skips_invalid_ignored_values_and_roster_overwrite_can_clear_saint_name()
    {
        using var host = new CatalogApiFactory();
        using var client = await WorkbookClient(host, Catechists, "IMPORT");
        var id = (await FeatureTestApi.CreatePersonAsync(client, Catechists,
            FeatureTestApi.PersonBody(Catechists, "Optional saint"))).GetProperty("id").GetGuid();
        var blank = await Blank(client, Catechists, "roster");
        var bad = WithCells(blank, Field(blank, 1, "Mã giáo lý viên", id.ToString()),
            Field(blank, 1, "Ngày sinh", "invalid date"));
        using var preview = await Review(client, Catechists, bad, template: "roster");
        var report = await Json(preview, HttpStatusCode.OK, "Ignored data on skipped row");
        Summary(report, 0, 0, 1, 0);
        using var skip = await Apply(client, Catechists, bad, Token(report), template: "roster");
        Counts(await Json(skip, HttpStatusCode.OK, "Skip existing Catechist"), 0, 0, 1);

        var change = WithCells(blank, Field(blank, 1, "Mã giáo lý viên", id.ToString()),
            Field(blank, 1, "Tên thánh", ""));
        var token = await ReviewToken(client, Catechists, change, Overwrite, "roster");
        using var applied = await Apply(client, Catechists, change, token, Overwrite, "roster");
        Counts(await Json(applied, HttpStatusCode.OK, "Clear mapped optional name"), 0, 1, 0);
        using var detail = await client.GetAsync($"/api/catalog/catechists/{id}");
        var person = await Json(detail, HttpStatusCode.OK, "Read cleared field");
        Assert.Equal(System.Text.Json.JsonValueKind.Null, person.GetProperty("saintName").ValueKind);
    }

    [Theory]
    [InlineData(NonOverwrite)]
    [InlineData(Overwrite)]
    public async Task Invalid_and_duplicate_keys_block_whole_batch_and_report_real_cells(string mode)
    {
        using var host = new CatalogApiFactory();
        using var client = await WorkbookClient(host, Catechists, "IMPORT");
        var existing = await FeatureTestApi.CreatePersonIdAsync(client, Catechists);
        var blank = await Blank(client, Catechists);
        var keyCells = new[] { Field(blank, 1, "Mã giáo lý viên", "invalid"),
            Field(blank, 2, "Mã giáo lý viên", Guid.NewGuid().ToString()),
            Field(blank, 3, "Mã giáo lý viên", existing.ToString()),
            Field(blank, 4, "Mã giáo lý viên", $" {existing:D} ") };
        var bytes = WithCells(blank, [..keyCells, .. Person(blank, 5)]);
        using var detailed = await Review(client, Catechists, bytes, mode: mode);
        var report = await Json(detailed, HttpStatusCode.UnprocessableEntity, "Invalid IDs");
        Assert.False(report.GetProperty("valid").GetBoolean());
        Assert.False(report.TryGetProperty("previewToken", out _));
        Assert.Equal(4, report.GetProperty("errors").GetArrayLength());
        Assert.Equal(4, report.GetProperty("errors").EnumerateArray().Select(issue => issue.GetProperty("row").GetInt32()).Distinct().Count());
        Assert.All(report.GetProperty("errors").EnumerateArray(), issue => Assert.True(issue.TryGetProperty("column", out _)));
        using var summary = await Review(client, Catechists, bytes, "summary-only", mode);
        var brief = await Json(summary, HttpStatusCode.UnprocessableEntity, "Summary of invalid IDs");
        Assert.False(brief.TryGetProperty("errors", out _));
        Assert.True(System.Text.Json.JsonElement.DeepEquals(report.GetProperty("summary"), brief.GetProperty("summary")));
        using var confirmation = await Apply(client, Catechists, bytes, null, mode);
        await AssertProblemAsync(confirmation, HttpStatusCode.Conflict, "import_preview_required");
        Assert.Single(await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Collection(Catechists)));
    }

    [Theory]
    [InlineData("", "Fixture", "1997-01-02")]
    [InlineData("Fixture", "", "")]
    [InlineData("Fixture", "Record", "2030-07-99")]
    [InlineData("Fixture", "Record", "2099-01-01")]
    public async Task Required_names_and_valid_nonfuture_birth_date_are_enforced(string surname, string given, string dob)
    {
        using var host = new CatalogApiFactory();
        using var client = await WorkbookClient(host, Catechists, "IMPORT");
        var blank = await Blank(client, Catechists);
        var bytes = WithCells(blank, [.. Person(blank, 1), .. Person(blank, 2, surname, given, dob)]);
        using var preview = await Review(client, Catechists, bytes);
        var report = await Json(preview, HttpStatusCode.UnprocessableEntity, "Invalid person data");
        Assert.False(report.GetProperty("valid").GetBoolean());
        Assert.All(report.GetProperty("errors").EnumerateArray(), issue => Assert.True(issue.TryGetProperty("row", out _)));
        Assert.Empty(await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Collection(Catechists)));
    }
}
