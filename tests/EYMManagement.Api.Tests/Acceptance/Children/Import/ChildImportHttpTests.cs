using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class ChildImportHttpTests
{
    [Theory]
    [InlineData("basic", "Thiếu nhi", "Thông tin cơ bản", 3, "Calibri", 11, false)]
    [InlineData("family-details", "Thông tin gia đình", "Thông tin gia đình", 5, "Arial", 12, true)]
    public async Task Published_blank_has_exact_layout_and_can_be_filled_and_previewed(
        string template, string sheet, string subtitle, int header, string font, int size, bool decorated)
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        await Seed(client);
        var bytes = await ChildExportWorkbookAssertions.Download(client, $"{Import}/{template}/blank", template);
        var workbook = new ChildExportWorkbookAssertions(bytes);
        var basic = template == "basic";
        workbook.Layout(sheet, "Nhập danh sách thiếu nhi", subtitle, header, font, size, decorated, decorated,
            basic ? BasicHeaders : FamilyHeaders);
        Assert.DoesNotContain(workbook.DataCells(header), cell => !string.IsNullOrEmpty(workbook.Value(cell)));
        workbook.ColumnStyle(4, font, size, decorated, decorated, "date");
        workbook.ColumnStyle(basic ? 1 : 6, font, size, decorated, decorated, "text");
        if (!basic)
            workbook.ColumnStyle(5, font, size, decorated, decorated, "text");
        var entered = basic ? WithCells(bytes, NewRow()) : WithCells(bytes,
            Text("A6", "Fiction"), Text("B6", "Sample"), Text("C6", "Saint"), Text("D6", Dob), Text("E6", Phone));
        using var preview = await Preview(client, entered, template);
        var report = await Json(preview, HttpStatusCode.OK, $"{template} filled blank preview");
        Summary(report, 1, 0, 0, 0);
        Assert.Empty(report.GetProperty("errors").EnumerateArray());
    }

    [Theory]
    [InlineData("basic", 4)]
    [InlineData("family-details", 6)]
    public async Task Blank_defines_explicit_visible_width_for_every_mapped_column(string template, int mapped)
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        var bytes = await ChildExportWorkbookAssertions.Download(client, $"{Import}/{template}/blank", template);
        new ChildExportWorkbookAssertions(bytes).VisibleColumns(Enumerable.Range(1, mapped).ToArray());
    }

    [Fact]
    public async Task Sparse_blank_places_title_subtitle_and_headers_at_mapped_coordinates()
    {
        using var fixture = new CatalogApiFactory();
        var template = BasicDeploymentTemplate();
        var indices = new[] { 2, 4, 5, 7 };
        var columns = template.Root!.Element("columns")!.Elements().ToArray();
        for (var i = 0; i < columns.Length; i++)
            columns[i].SetAttributeValue("index", indices[i]);
        using var host = WithImportBundle(fixture, DeploymentBundle(template));
        using var client = await AuthorizedAsync(fixture, host: host);
        var bytes = await ChildExportWorkbookAssertions.Download(client, $"{Import}/basic/blank", "basic");
        var workbook = new ChildExportWorkbookAssertions(bytes);
        workbook.Literal("B1", "Nhập danh sách thiếu nhi");
        workbook.Literal("B2", "Thông tin cơ bản");
        for (var i = 0; i < indices.Length; i++)
            workbook.Literal($"{(char)('A' + indices[i] - 1)}3", BasicHeaders[i]);
        workbook.VisibleColumns(indices);
        var filled = WithCells(bytes, Text("D4", "Fixture"), Text("E4", "Sparse"), Text("G4", Dob));
        using var response = await Preview(client, filled);
        Summary(await Json(response, HttpStatusCode.OK, "Preview sparse filled blank"), 1, 0, 0, 0);
    }

    [Fact]
    public async Task Unknown_cross_direction_and_user_supplied_templates_cannot_be_used_or_uploaded()
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        using var exporter = await AuthorizedAsync(fixture, "EXPORT");
        using var imports = await client.GetAsync(Import);
        await FeatureTestApi.RequireAsync(imports, HttpStatusCode.OK, "Import template list route");
        using var exports = await exporter.GetAsync(Export);
        await FeatureTestApi.RequireAsync(exports, HttpStatusCode.OK, "Export template list route");
        foreach (var id in new[] { "names", "unpublished", "Basic", "basic.xml" })
        {
            using var blank = await client.GetAsync($"{Import}/{id}/blank");
            await AssertProblemAsync(blank, HttpStatusCode.NotFound, "template_not_found");
            using var preview = await Preview(client, Basic(), id);
            await AssertProblemAsync(preview, HttpStatusCode.NotFound, "template_not_found");
            using var confirm = await Confirm(client, Basic(), null, id);
            await AssertProblemAsync(confirm, HttpStatusCode.NotFound, "template_not_found");
        }
        foreach (var id in new[] { "basic", "unpublished", "Names", "names.xml" })
        {
            using var export = await exporter.GetAsync($"{Export}/{id}/workbook");
            await AssertProblemAsync(export, HttpStatusCode.NotFound, "template_not_found");
        }
        foreach (var path in new[] { Import, Export })
        {
            using var upload = await client.PostAsync(path, new StringContent("<importTemplate/>", null, "application/xml"));
            Assert.Equal(HttpStatusCode.MethodNotAllowed, upload.StatusCode);
        }
    }

    [Fact]
    public async Task Existing_child_json_rejects_spreadsheet_content_type()
    {
        using var fixture = new CatalogApiFactory();
        using var client = fixture.CreateAuthorizedClient();
        using var response = await Upload(client, Children, Basic(NewRow()), Media);
        Assert.Equal(HttpStatusCode.UnsupportedMediaType, response.StatusCode);
        using var db = CatalogApiFactory.OpenCatalogConnection(fixture);
        Assert.Empty(Snapshot(db));
    }

    [Theory]
    [InlineData("")]
    [InlineData("report=Detailed")]
    [InlineData("report=detailed&report=summary-only")]
    [InlineData("report=detailed&mode=Overwrite")]
    [InlineData("report=detailed&mode=overwrite&mode=non-overwrite")]
    [InlineData("report=detailed&mode=merge")]
    [InlineData("report=detailed&mode=")]
    [InlineData("report=summary-only&mode=")]
    public async Task Options_must_be_canonical_singular_and_explicit(string query)
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        using var result = await Preview(client, Basic(NewRow()), query: query);
        await AssertProblemAsync(result, HttpStatusCode.BadRequest, "invalid_excel_request");
        using var db = CatalogApiFactory.OpenCatalogConnection(fixture);
        Assert.Empty(Snapshot(db));
        Assert.Equal(0, Receipts(db));
    }
}
