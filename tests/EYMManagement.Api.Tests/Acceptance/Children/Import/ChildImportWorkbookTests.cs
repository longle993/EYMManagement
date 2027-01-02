using System.IO.Compression;
using System.Net;
using System.Xml.Linq;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;
using static EYMManagement.Api.Tests.Acceptance.ChildImportPreviewTests;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class ChildImportWorkbookTests
{
    [Fact]
    public async Task Desktop_Excel_saved_calculation_chain_allows_a_skipped_formula_but_never_an_effective_formula()
    {
        using var resource = typeof(ChildImportWorkbookTests).Assembly.GetManifestResourceStream("excel-saved-calc-chain.xlsx");
        Assert.NotNull(resource);
        using var bytes = new MemoryStream();
        await resource.CopyToAsync(bytes);
        using (var zip = new ZipArchive(new MemoryStream(bytes.ToArray())))
        {
            var chain = zip.GetEntry("xl/calcChain.xml");
            Assert.NotNull(chain);
            using var part = chain.Open();
            Assert.Equal(new[] { "A1", "A2", "B4" }, XDocument.Load(part).Descendants(Sheet + "c")
                .Select(cell => (string?)cell.Attribute("r")).OrderBy(cell => cell, StringComparer.Ordinal));
        }
        using var fixture = new CatalogApiFactory();
        var template = BasicDeploymentTemplate();
        template.Root!.Element("layout")!.SetAttributeValue("sheet", "Children");
        string[] headers = ["Child ID", "Surname and middle name", "Given name", "Date of birth"];
        foreach (var (column, header) in template.Root!.Element("columns")!.Elements("column").Zip(headers))
            column.SetAttributeValue("header", header);
        using var host = WithImportBundle(fixture, DeploymentBundle(template));
        using var client = await AuthorizedAsync(fixture, host: host);
        using var db = CatalogApiFactory.OpenCatalogConnection(fixture);
        FeatureSql.Execute(db, """
            INSERT INTO Children (Id, SurnameAndMiddleName, GivenName, DateOfBirth, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES (@id, 'Existing', 'Child', '2014-02-03', 'Active', '2026-01-01', '2026-01-01', 'Synthetic seed', 'Synthetic seed');
            """, ("@id", FeatureTestApi.UnknownId));
        var before = Snapshot(db);
        using var rejectsFormula = await Preview(client, bytes.ToArray(), query: "report=detailed&mode=overwrite");
        var invalid = await Json(rejectsFormula, HttpStatusCode.UnprocessableEntity, "Mapped formula on a row that would be overwritten");
        Summary(invalid, 1, 0, 0, 1);
        Assert.Equal(new[] { (4, "B") }, Locations(invalid.GetProperty("errors").EnumerateArray()));
        Assert.Equal(before, Snapshot(db));

        using var upload = await Preview(client, bytes.ToArray());
        var report = await Json(upload, HttpStatusCode.OK, "Excel-saved workbook with a formula on a matched skip");
        Summary(report, 1, 0, 1, 0);
        Assert.Equal(before, Snapshot(db));
        using var confirm = await Confirm(client, bytes.ToArray(), Token(report));
        Counts(await Json(confirm, HttpStatusCode.OK, "Confirm one skip and one create on the configured sheet"), 1, 0, 1);
        Assert.Contains(Assert.Single(before), Snapshot(db));
        Assert.Equal(2, Snapshot(db).Count);
        Assert.Equal("Fixture|Chain", Assert.Single(CatalogSql.ReadStrings(db,
            "SELECT CONCAT(SurnameAndMiddleName, '|', GivenName) FROM Children WHERE Id <> @id",
            command => command.Parameters.AddWithValue("@id", FeatureTestApi.UnknownId))));
    }

    [Theory]
    [InlineData("wrong sheet")]
    [InlineData("wrong heading")]
    [InlineData("non ZIP")]
    [InlineData("external relationship")]
    [InlineData("unexpected part")]
    [InlineData("worksheet DTD")]
    [InlineData("duplicate path")]
    [InlineData("oversized XML")]
    [InlineData("malformed selected row")]
    public async Task Invalid_workbook_layout_or_package_has_safe_422_and_no_confirmation(string input)
    {
        var bytes = input switch
        {
            "wrong sheet" => Workbook("Other", 3, BasicHeaders, NewRow()),
            "wrong heading" => Workbook("Thiếu nhi", 3, ["Mã thiếu nhi", "Họ và tên đệm", "Unexpected", "Ngày sinh"], NewRow()),
            "non ZIP" => "synthetic non-XLSX data"u8.ToArray(),
            "external relationship" => Workbook("Thiếu nhi", 3, BasicHeaders, NewRow(), alter: parts =>
            {
                var links = XDocument.Parse(parts["xl/_rels/workbook.xml.rels"]);
                links.Root!.Add(Rel("rId9", "worksheet", "https://example.invalid/workbook.xml", external: true));
                parts["xl/_rels/workbook.xml.rels"] = links.ToString();
            }),
            "unexpected part" => Workbook("Thiếu nhi", 3, BasicHeaders, NewRow(),
                alter: parts => parts.Add("xl/unexpected.xml", "<synthetic/>")),
            "worksheet DTD" => Workbook("Thiếu nhi", 3, BasicHeaders, NewRow(), alter: parts =>
                parts["xl/worksheets/sheet1.xml"] = "<!DOCTYPE worksheet [<!ENTITY token 'Synthetic'>]>" +
                    parts["xl/worksheets/sheet1.xml"]),
            "duplicate path" => Workbook("Thiếu nhi", 3, BasicHeaders, NewRow(),
                alter: parts => parts.Add("xl/WORKBOOK.xml", parts["xl/workbook.xml"])),
            "oversized XML" => Workbook("Thiếu nhi", 3, BasicHeaders, NewRow(),
                alter: parts => parts["xl/worksheets/sheet1.xml"] += new string(' ', 16 * 1024 * 1024)),
            "malformed selected row" => Basic([..NewRow(), Text("B4", "Duplicate coordinate")]),
            _ => throw new ArgumentOutOfRangeException(nameof(input))
        };
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        using var detail = await Preview(client, bytes);
        var report = await Json(detail, HttpStatusCode.UnprocessableEntity, $"Reject {input}");
        Assert.False(report.GetProperty("valid").GetBoolean());
        Assert.False(report.TryGetProperty("previewToken", out _));
        Assert.False(report.TryGetProperty("expiresAtUtc", out _));
        Assert.False(report.GetProperty("summary").GetProperty("countsComplete").GetBoolean());
        var issues = report.GetProperty("errors").EnumerateArray().ToArray();
        Assert.NotEmpty(issues);
        Assert.Equal(issues.Length, report.GetProperty("summary").GetProperty("errors").GetInt32());
        if (input == "wrong sheet")
        {
            var issue = Assert.Single(issues);
            Assert.False(issue.TryGetProperty("row", out _));
            Assert.False(issue.TryGetProperty("column", out _));
        }
        if (input == "wrong heading")
            Assert.Equal(new[] { (3, "C") }, Locations(issues));

        using var summary = await Preview(client, bytes, query: "report=summary-only");
        var abbreviated = await Json(summary, HttpStatusCode.UnprocessableEntity, $"Summarize {input}");
        Assert.True(System.Text.Json.JsonElement.DeepEquals(report.GetProperty("summary"), abbreviated.GetProperty("summary")));
        Assert.False(abbreviated.TryGetProperty("errors", out _));
        Assert.DoesNotContain("example.invalid", report.GetRawText());
        Assert.DoesNotContain("Unexpected", report.GetRawText(), StringComparison.Ordinal);
        using var db = CatalogApiFactory.OpenCatalogConnection(fixture);
        Assert.Empty(Snapshot(db));
        Assert.Equal(0, Receipts(db));
    }

    [Theory]
    [InlineData("basic", "Thiếu nhi", 3, @"yyyy\-mm\-dd")]
    [InlineData("family-details", "Thông tin gia đình", 5, @"yyyy\-mm\-dd")]
    [InlineData("basic", "Thiếu nhi", 3, @"yyyy\/mm\/dd")]
    [InlineData("basic", "Thiếu nhi", 3, @"  yyyy\-mm\-dd  ")]
    [InlineData("family-details", "Thông tin gia đình", 5, "yyyy-mm-dd")]
    public async Task Excel_saved_numeric_DOB_previews_and_confirms_identical_bytes(
        string template, string sheet, int header, string format)
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        await Seed(client, given: "Existing");
        using var db = CatalogApiFactory.OpenCatalogConnection(fixture);
        var before = Snapshot(db);
        var versions = RowVersions(db);
        var row = header + 1;
        var basic = template == "basic";
        var bytes = Workbook(sheet, header, basic ? BasicHeaders : FamilyHeaders,
            [Text($"{(basic ? 'B' : 'A')}{row}", "Fixture"), Text($"{(basic ? 'C' : 'B')}{row}", "Typed"),
             Typed($"D{row}", "n", "40972", 2)], alter: CustomDateFormat(format));

        using var response = await Preview(client, bytes, template);
        var report = await Json(response, HttpStatusCode.OK, $"Preview independent numeric DOB at D{row}");
        Summary(report, 1, 0, 0, 0);
        Assert.Empty(report.GetProperty("errors").EnumerateArray());
        Assert.Equal(before, Snapshot(db));
        Assert.Equal(versions, RowVersions(db));
        Assert.Equal(0, Receipts(db));
        using var confirmed = await Confirm(client, bytes, Token(report), template);
        Counts(await Json(confirmed, HttpStatusCode.OK, "Confirm exact workbook bytes"), 1, 0, 0);
        Assert.Equal("2012-03-04", Assert.Single(CatalogSql.ReadStrings(db,
            "SELECT CONVERT(varchar(10), DateOfBirth, 23) FROM Children WHERE GivenName = 'Typed'")));
        Assert.Equal(1, Receipts(db));
    }

    [Theory]
    [InlineData("2014-02-03")]
    [InlineData("2014-02-03T00:00:00")]
    [InlineData("2014-02-03T00:00:00.000")]
    public async Task Typed_date_only_or_offsetless_midnight_saves_the_calendar_date(string value)
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        var bytes = Basic(Text("B4", "Fixture"), Text("C4", "Typed"), Typed("D4", "d", value));
        var token = await PreviewToken(client, bytes);
        using var confirmed = await Confirm(client, bytes, token);
        Counts(await Json(confirmed, HttpStatusCode.OK, "Confirm typed calendar date"), 1, 0, 0);
        using var db = CatalogApiFactory.OpenCatalogConnection(fixture);
        Assert.Equal(Dob, Assert.Single(CatalogSql.ReadStrings(db,
            "SELECT CONVERT(varchar(10), DateOfBirth, 23) FROM Children")));
    }

    [Theory]
    [InlineData(false, "2958466", 1, null)]
    [InlineData(true, "2957004", 1, null)]
    [InlineData(false, "2147483648", 1, null)]
    [InlineData(true, "2147483648", 1, null)]
    [InlineData(false, "-1", 1, null)]
    [InlineData(true, "-1", 1, null)]
    [InlineData(false, "40972", 2, null)]
    [InlineData(false, "40972", 2, "0.00")]
    [InlineData(false, "40972", 2, @"\yyyy-mm-dd")]
    [InlineData(false, "40972", 2, "yyyy-mm-dd;General")]
    [InlineData(false, "40972", 2, null, 1000)]
    [InlineData(false, "40972", 2, "0.00", 1000)]
    public async Task Numeric_DOB_with_invalid_epoch_value_or_format_reports_the_configured_cell(
        bool epoch1904, string serial, int style, string? format, int formatId = 164)
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        var bytes = Workbook("Thông tin gia đình", 5, FamilyHeaders,
            [Text("A6", "Fixture"), Text("B6", "Date"), Typed("D6", "n", serial, style)],
            date1904: epoch1904, alter: style == 2 ? CustomDateFormat(format, formatId) : null);
        using var response = await Preview(client, bytes, "family-details");
        var report = await Json(response, HttpStatusCode.UnprocessableEntity, "Reject numeric DOB");
        Summary(report, 0, 0, 0, 1);
        var issue = Assert.Single(report.GetProperty("errors").EnumerateArray());
        Assert.Equal("invalid_cell", issue.GetProperty("code").GetString());
        Assert.Equal(6, issue.GetProperty("row").GetInt32());
        Assert.Equal("D", issue.GetProperty("column").GetString());
        using var db = CatalogApiFactory.OpenCatalogConnection(fixture);
        Assert.Empty(Snapshot(db));
        Assert.Equal(0, Receipts(db));
    }

    [Theory]
    [InlineData("2014-02-03\n")]
    [InlineData("2014-02-03T00:00:00.000\n")]
    public async Task Typed_DOB_requires_a_full_value_match(string value)
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        var bytes = Basic(Text("B4", "Fixture"), Text("C4", "Typed"), Typed("D4", "d", value));
        using var upload = await Preview(client, bytes);
        var report = await Json(upload, HttpStatusCode.UnprocessableEntity, "Reject trailing text in typed DOB");
        Summary(report, 0, 0, 0, 1);
        var issue = Assert.Single(report.GetProperty("errors").EnumerateArray());
        Assert.Equal("invalid_cell", issue.GetProperty("code").GetString());
        Assert.Equal(new[] { (4, "D") }, Locations(report.GetProperty("errors").EnumerateArray()));
        using var db = CatalogApiFactory.OpenCatalogConnection(fixture);
        Assert.Empty(Snapshot(db));
        Assert.Equal(0, Receipts(db));
    }

    [Fact]
    public async Task Preflight_checks_plain_part_content_types_before_opening_the_workbook()
    {
        const string preflightName = "EYMManagement.Infrastructure.Catalog.Children.Import.ChildImportPackagePreflight";
        var preflight = typeof(EYMManagement.Infrastructure.Persistence.CatalogDbContext).Assembly.GetType(preflightName);
        Assert.NotNull(preflight);
        var method = preflight.GetMethod("TryAccept", System.Reflection.BindingFlags.Static |
            System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Public);
        Assert.NotNull(method);
        var accepts = method.CreateDelegate<Func<Stream, CancellationToken, bool>>();
        using var valid = new MemoryStream(Basic(NewRow()));
        Assert.True(accepts(valid, CancellationToken.None));
        using var aborted = new CancellationTokenSource();
        aborted.Cancel();
        Assert.ThrowsAny<OperationCanceledException>(() => accepts(valid, aborted.Token));

        const string worksheet = "/xl/worksheets/sheet1.xml";
        var bytes = Workbook("Thiếu nhi", 3, BasicHeaders, NewRow(), alter: parts =>
        {
            const string manifest = "[Content_Types].xml";
            var document = XDocument.Parse(parts[manifest]);
            var declaration = document.Root!.Elements().Single(element =>
                (string?)element.Attribute("PartName") == worksheet);
            declaration.SetAttributeValue("ContentType", "application/xml");
            parts[manifest] = document.ToString();
        });
        using var wrongType = new MemoryStream(bytes);
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        using var rejected = await Preview(client, bytes);
        var report = await Json(rejected, HttpStatusCode.UnprocessableEntity, "Reject ordinary worksheet with mismatched declaration");
        Summary(report, 0, 0, 0, 1, complete: false);
        var issue = Assert.Single(report.GetProperty("errors").EnumerateArray());
        Assert.Equal("invalid_package", issue.GetProperty("code").GetString());
        Assert.False(issue.TryGetProperty("row", out _));
        Assert.False(issue.TryGetProperty("column", out _));
        Assert.DoesNotContain(worksheet, report.GetRawText());
        using var db = CatalogApiFactory.OpenCatalogConnection(fixture);
        Assert.Empty(Snapshot(db));
        Assert.Equal(0, Receipts(db));
        Assert.False(accepts(wrongType, CancellationToken.None), "The invalid declaration must be caught in preflight itself.");
    }

    [Fact]
    public void Preflight_with_small_test_limits_counts_XML_depth_and_empty_row_records_independently()
    {
        const string preflightName = "EYMManagement.Infrastructure.Catalog.Children.Import.ChildImportPackagePreflight";
        var preflight = typeof(EYMManagement.Infrastructure.Persistence.CatalogDbContext).Assembly.GetType(preflightName);
        Assert.NotNull(preflight);
        var method = preflight.GetMethod("TryAcceptWithLimits", System.Reflection.BindingFlags.Static |
            System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Public, null,
            [typeof(Stream), typeof(int), typeof(int), typeof(CancellationToken)], null);
        Assert.True(method is not null, "Expected a testable preflight binding for XML depth and physical row records.");
        var accepts = method!.CreateDelegate<Func<Stream, int, int, CancellationToken, bool>>();

        var bytes = Workbook("Thiếu nhi", 3, BasicHeaders, NewRow(), alter: parts =>
        {
            const string path = "xl/worksheets/sheet1.xml";
            var worksheet = XElement.Parse(parts[path]);
            worksheet.Element(Sheet + "sheetData")!.Add(new XElement(Sheet + "row", new XAttribute("r", 5)));
            parts[path] = worksheet.ToString();
        });
        using var package = new MemoryStream(bytes);
        Assert.True(accepts(package, 8, 3, CancellationToken.None));
        Assert.False(accepts(package, 8, 2, CancellationToken.None));
        Assert.False(accepts(package, 3, 3, CancellationToken.None));
    }

    [Theory]
    [InlineData("A6", "A")]
    [InlineData("B6", "B")]
    [InlineData("E6", "E")]
    public async Task Typed_dates_cannot_supply_an_effective_name_or_phone(string coordinate, string column)
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        var cells = new[] { Text("A6", "Fixture"), Text("B6", "Date"), Text("D6", Dob), Text("E6", Phone) };
        var bytes = Family(cells.Select(cell => (string?)cell.Attribute("r") == coordinate
            ? Typed(coordinate, "d", Dob) : cell).ToArray());
        using var response = await Preview(client, bytes, "family-details");
        var report = await Json(response, HttpStatusCode.UnprocessableEntity, "Reject typed dates in non-date columns");
        Summary(report, 0, 0, 0, 1);
        Assert.Equal(new[] { (6, column) }, Locations(report.GetProperty("errors").EnumerateArray()));
        Assert.Equal("invalid_cell", Assert.Single(report.GetProperty("errors").EnumerateArray()).GetProperty("code").GetString());
    }

    [Theory]
    [InlineData("heading", "invalid_header", 3, "D")]
    [InlineData("key", "invalid_cell", 4, "A")]
    [InlineData("shared", "invalid_cell", 4, "D")]
    public async Task Typed_heading_or_key_and_shared_timestamp_are_rejected_at_the_cell(
        string input, string code, int row, string column)
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        var id = await Seed(client);
        using var db = CatalogApiFactory.OpenCatalogConnection(fixture);
        var before = Snapshot(db);
        var versions = RowVersions(db);
        var receipts = Receipts(db);
        var bytes = input switch
        {
            "heading" => Workbook("Thiếu nhi", 3, BasicHeaders, NewRow(), alter: parts =>
            {
                const string path = "xl/worksheets/sheet1.xml";
                var sheet = XElement.Parse(parts[path]);
                sheet.Descendants(Sheet + "c").Single(cell => (string?)cell.Attribute("r") == "D3")
                    .ReplaceWith(Typed("D3", "d", BasicHeaders[3]));
                parts[path] = sheet.ToString();
            }),
            "key" => Basic([Typed("A4", "d", id.ToString("D")), .. NewRow()]),
            _ => Workbook("Thiếu nhi", 3, BasicHeaders,
                [.. NewRow().Take(2), Typed("D4", "s", "0")], alter: SharedString(Dob + "T00:00:00"))
        };
        using var response = await Preview(client, bytes);
        Assert.Equal(before, Snapshot(db));
        Assert.Equal(versions, RowVersions(db));
        Assert.Equal(receipts, Receipts(db));
        var report = await Json(response, HttpStatusCode.UnprocessableEntity, "Reject wrong cell type at its coordinate");
        var issue = Assert.Single(report.GetProperty("errors").EnumerateArray());
        Assert.Equal(code, issue.GetProperty("code").GetString());
        Assert.Equal(new[] { (row, column) }, Locations(report.GetProperty("errors").EnumerateArray()));
        Assert.False(report.TryGetProperty("previewToken", out var token) && token.ValueKind != System.Text.Json.JsonValueKind.Null);
    }

    [Fact]
    public async Task Non_overwrite_skips_an_invalid_typed_DOB_and_applies_the_valid_sibling()
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        var id = await Seed(client, given: "Existing");
        using var db = CatalogApiFactory.OpenCatalogConnection(fixture);
        var previous = Assert.Single(Snapshot(db));
        var version = Assert.Single(RowVersions(db));
        var bytes = Basic([Text("A4", id.ToString("D")), Typed("D4", "d", "2014-02-03T01:00:00"), .. NewRow(5)]);
        using var preview = await Preview(client, bytes);
        var report = await Json(preview, HttpStatusCode.OK, "Preview matched skip and valid sibling");
        Summary(report, 1, 0, 1, 0);
        Assert.Empty(report.GetProperty("errors").EnumerateArray());
        Assert.Equal(previous, Assert.Single(Snapshot(db)));
        Assert.Equal(version, Assert.Single(RowVersions(db)));
        using var confirm = await Confirm(client, bytes, Token(report));
        Counts(await Json(confirm, HttpStatusCode.OK, "Confirm matched skip and valid sibling"), 1, 0, 1);
        Assert.Contains(previous, Snapshot(db));
        Assert.Contains(version, RowVersions(db));
        Assert.Equal(2, Snapshot(db).Count);
        Assert.Equal(1, Receipts(db));
    }

    [Theory]
    [InlineData(false, "1", "1900-01-01")]
    [InlineData(false, "59", "1900-02-28")]
    [InlineData(true, "0", "1904-01-01")]
    [InlineData(true, "60", "1904-03-01")]
    [InlineData(false, "41673", "2014-02-03")]
    [InlineData(true, "40211", "2014-02-03")]
    [InlineData(false, "61", "1900-03-01")]
    public async Task Typed_numeric_dates_respect_supported_styles_and_workbook_epoch(bool epoch1904, string serial, string expected)
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        var bytes = Workbook("Thiếu nhi", 3, BasicHeaders,
            [Text("B4", "Fixture"), Text("C4", "Date"), Typed("D4", "n", serial, 1)], date1904: epoch1904);
        var token = await PreviewToken(client, bytes);
        using var confirmed = await Confirm(client, bytes, token);
        Counts(await Json(confirmed, HttpStatusCode.OK, "Confirm typed date"), 1, 0, 0);
        using var db = CatalogApiFactory.OpenCatalogConnection(fixture);
        Assert.Equal(expected, Assert.Single(CatalogSql.ReadStrings(db, "SELECT CONVERT(varchar(10), DateOfBirth, 23) FROM Children")));
    }

    [Theory]
    [InlineData("60", "n", 1)]
    [InlineData("41673.5", "n", 1)]
    [InlineData("41673", "n", 0)]
    [InlineData("TRUE", "b", 0)]
    [InlineData("03/02/2014", "inlineStr", 0)]
    [InlineData("2014-02-03T00:00:00Z", "d", 0)]
    [InlineData("2014-02-03T00:00:00+07:00", "d", 0)]
    [InlineData("2014-02-03T01:00:00", "d", 0)]
    [InlineData("2014-02-03T24:00:00", "d", 0)]
    [InlineData("2014-02-03T00:00:00.001", "d", 0)]
    [InlineData("2014-02-30", "d", 0)]
    [InlineData(" 2014-02-03 ", "d", 0)]
    [InlineData("2014-02-03T00:00:00", "inlineStr", 0)]
    public async Task Unsupported_effective_date_cells_report_the_physical_location(string value, string type, int style)
    {
        using var fixture = new CatalogApiFactory();
        using var client = await AuthorizedAsync(fixture);
        var bytes = Basic(Text("B8", "Fixture"), Text("C8", "Date"), type == "inlineStr"
            ? Text("D8", value) : Typed("D8", type, value, style));
        using var response = await Preview(client, bytes);
        var result = await Json(response, HttpStatusCode.UnprocessableEntity, "Reject unsupported date");
        Summary(result, 0, 0, 0, 1);
        Assert.Equal(new[] { (8, "D") }, Locations(result.GetProperty("errors").EnumerateArray()));
    }
}
