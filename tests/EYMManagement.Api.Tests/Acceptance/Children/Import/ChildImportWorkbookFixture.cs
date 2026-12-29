using System.Globalization;
using System.IO.Compression;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Reflection;
using System.Text;
using System.Text.Json;
using System.Xml.Linq;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;

namespace EYMManagement.Api.Tests.Acceptance;

internal static class ChildImportWorkbookFixture
{
    internal const string Media = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    internal const string Children = FeatureTestApi.Children;
    internal const string Import = Children + "/import/templates";
    internal const string Export = Children + "/export/templates";
    internal const string NonOverwrite = "non-overwrite";
    internal const string Overwrite = "overwrite";
    internal const string Dob = "2014-02-03";
    internal const string Phone = "0901234567";
    internal static readonly XNamespace Sheet = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    internal static readonly XNamespace Relationship = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    internal static readonly XNamespace Opc = "http://schemas.openxmlformats.org/package/2006/relationships";
    internal static readonly XNamespace ContentTypes = "http://schemas.openxmlformats.org/package/2006/content-types";

    internal static readonly string[] BasicHeaders = ["Child ID", "Surname and middle name", "Given name", "Date of birth"];
    internal static readonly string[] FamilyHeaders = ["Surname and middle name", "Given name", "Saint name", "Date of birth", "Parent phone", "Child ID"];

    internal static WebApplicationFactory<Program> WithImportBundle(CatalogApiFactory fixture,
        IReadOnlyList<ReadOnlyMemory<byte>> templates, Action<IServiceCollection>? configure = null) =>
        fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            const string bundleName = "EYMManagement.Infrastructure.Catalog.Children.Import.ChildImportDeploymentBundle";
            var bundleType = typeof(CatalogDbContext).Assembly.GetType(bundleName);
            if (bundleType is not null)
            {
                Assert.Contains(services, descriptor => descriptor.ServiceType == bundleType);
                var constructor = bundleType.GetConstructor(BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic,
                    binder: null, [typeof(IReadOnlyList<ReadOnlyMemory<byte>>)], modifiers: null);
                Assert.NotNull(constructor);
                services.RemoveAll(bundleType);
                services.AddSingleton(bundleType, _ => constructor.Invoke([templates]));
            }
            // The predecessor starts without the seam. The behavioral assertions still run and fail.
            configure?.Invoke(services);
        }));

    internal static XDocument BasicDeploymentTemplate() => XDocument.Parse("""
        <importTemplate schemaVersion="1" screen="children" id="basic" label="Synthetic basic deployment" isDefault="true">
          <layout sheet="Children" headerRow="3" fontFamily="Calibri" fontSize="11" bold="false" italic="false">
            <title>Children import</title><subtitle>Basic details</subtitle>
          </layout>
          <columns>
            <column index="1" field="childId" header="Child ID"/>
            <column index="2" field="surnameAndMiddleName" header="Surname and middle name"/>
            <column index="3" field="givenName" header="Given name"/>
            <column index="4" field="dateOfBirth" header="Date of birth"/>
          </columns>
          <writeModes keyField="childId" default="non-overwrite"><mode>non-overwrite</mode><mode>overwrite</mode></writeModes>
        </importTemplate>
        """);

    internal static IReadOnlyList<ReadOnlyMemory<byte>> DeploymentBundle(XDocument basic,
        SaveOptions serialization = SaveOptions.DisableFormatting) =>
        [
            Encoding.UTF8.GetBytes(basic.ToString(serialization)),
            """
            <importTemplate schemaVersion="1" screen="children" id="family-details" label="Synthetic family deployment" isDefault="false">
              <layout sheet="Family Details" headerRow="5" fontFamily="Arial" fontSize="12" bold="true" italic="true">
                <title>Children import</title><subtitle>Family details</subtitle>
              </layout>
              <columns>
                <column index="1" field="surnameAndMiddleName" header="Surname and middle name"/>
                <column index="2" field="givenName" header="Given name"/>
                <column index="3" field="saintName" header="Saint name"/>
                <column index="4" field="dateOfBirth" header="Date of birth"/>
                <column index="5" field="parentPhone" header="Parent phone" blank="clear"/>
                <column index="6" field="childId" header="Child ID"/>
              </columns>
              <writeModes keyField="childId" default="non-overwrite"><mode>non-overwrite</mode><mode>overwrite</mode></writeModes>
            </importTemplate>
            """u8.ToArray()
        ];

    internal static async Task<JsonElement> PublishedBasic(HttpClient client)
    {
        using var response = await client.GetAsync(Import);
        var inventory = await Json(response, HttpStatusCode.OK, "Read published Import templates");
        return Assert.Single(inventory.GetProperty("items").EnumerateArray(),
            item => item.GetProperty("id").GetString() == "basic");
    }

    internal static byte[] Basic(params XElement[] cells) => Workbook("Children", 3, BasicHeaders, cells);
    internal static byte[] Family(params XElement[] cells) => Workbook("Family Details", 5, FamilyHeaders, cells);
    internal static XElement Text(string coordinate, string value) => new(Sheet + "c",
        new XAttribute("r", coordinate), new XAttribute("t", "inlineStr"),
        new XElement(Sheet + "is", new XElement(Sheet + "t", new XAttribute(XNamespace.Xml + "space", "preserve"), value)));
    internal static XElement Typed(string coordinate, string type, string value, int? style = null) => new(Sheet + "c",
        new XAttribute("r", coordinate), new XAttribute("t", type), style.HasValue ? new XAttribute("s", style) : null,
        new XElement(Sheet + "v", value));
    internal static XElement Formula(string coordinate) => new(Sheet + "c", new XAttribute("r", coordinate),
        new XElement(Sheet + "f", "1+1"), new XElement(Sheet + "v", 2));
    internal static XElement[] NewRow(int row = 4, string surname = "Synthetic", string given = "Example", string dob = Dob) =>
        [Text($"B{row}", surname), Text($"C{row}", given), Text($"D{row}", dob)];

    internal static byte[] Workbook(string sheet, int header, string[] headings, IEnumerable<XElement> cells,
        bool date1904 = false, Action<Dictionary<string, string>>? alter = null)
    {
        var headers = headings.Select((heading, index) => Text($"{(char)('A' + index)}{header}", heading));
        var rows = headers.Concat(cells).GroupBy(cell => int.Parse(
            cell.Attribute("r")!.Value.TrimStart("ABCDEFGHIJKLMNOPQRSTUVWXYZ".ToCharArray()), CultureInfo.InvariantCulture));
        var sheetData = new XElement(Sheet + "sheetData", rows.OrderBy(row => row.Key).Select(row =>
            new XElement(Sheet + "row", new XAttribute("r", row.Key), row)));
        var parts = new Dictionary<string, string>(StringComparer.Ordinal)
        {
            ["[Content_Types].xml"] = new XElement(ContentTypes + "Types",
                new XElement(ContentTypes + "Default", new XAttribute("Extension", "rels"),
                    new XAttribute("ContentType", "application/vnd.openxmlformats-package.relationships+xml")),
                new XElement(ContentTypes + "Default", new XAttribute("Extension", "xml"), new XAttribute("ContentType", "application/xml")),
                Override("/xl/workbook.xml", "sheet.main"), Override("/xl/worksheets/sheet1.xml", "worksheet"),
                Override("/xl/styles.xml", "styles")).ToString(),
            ["_rels/.rels"] = new XElement(Opc + "Relationships", Rel("rId1", "officeDocument", "xl/workbook.xml")).ToString(),
            ["xl/_rels/workbook.xml.rels"] = new XElement(Opc + "Relationships",
                Rel("rId1", "worksheet", "worksheets/sheet1.xml"), Rel("rId2", "styles", "styles.xml")).ToString(),
            ["xl/workbook.xml"] = new XElement(Sheet + "workbook",
                new XElement(Sheet + "workbookPr", new XAttribute("date1904", date1904 ? "1" : "0")),
                new XElement(Sheet + "sheets", new XElement(Sheet + "sheet", new XAttribute("name", sheet),
                    new XAttribute("sheetId", "1"), new XAttribute(Relationship + "id", "rId1")))).ToString(),
            ["xl/worksheets/sheet1.xml"] = new XElement(Sheet + "worksheet", sheetData).ToString(),
            ["xl/styles.xml"] = """
                <styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
                  <fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>
                  <fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
                  <borders count="1"><border/></borders>
                  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
                  <cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>
                </styleSheet>
                """
        };
        alter?.Invoke(parts);
        return Zip(parts);
    }

    internal static Action<Dictionary<string, string>> SharedString(string value) => parts =>
    {
        const string path = "xl/sharedStrings.xml";
        parts[path] = new XElement(Sheet + "sst",
            new XElement(Sheet + "si", new XElement(Sheet + "t", value))).ToString();
        var types = XElement.Parse(parts["[Content_Types].xml"]);
        types.Add(new XElement(ContentTypes + "Override", new XAttribute("PartName", "/" + path),
            new XAttribute("ContentType", "application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml")));
        parts["[Content_Types].xml"] = types.ToString();
        const string relationships = "xl/_rels/workbook.xml.rels";
        var rels = XElement.Parse(parts[relationships]);
        rels.Add(Rel("rId3", "sharedStrings", "sharedStrings.xml"));
        parts[relationships] = rels.ToString();
    };

    internal static Action<Dictionary<string, string>> CustomDateFormat(string? format, int formatId = 164) => parts =>
    {
        var styles = XDocument.Parse(parts["xl/styles.xml"]);
        var root = styles.Root!;
        var xfs = root.Element(Sheet + "cellXfs")!;
        xfs.SetAttributeValue("count", 3);
        var xf = new XElement(xfs.Elements().Last());
        xf.SetAttributeValue("numFmtId", formatId);
        xfs.Add(xf);
        if (format is not null)
            root.AddFirst(new XElement(Sheet + "numFmts", new XAttribute("count", 1),
                new XElement(Sheet + "numFmt", new XAttribute("numFmtId", formatId), new XAttribute("formatCode", format))));
        parts["xl/styles.xml"] = styles.ToString(SaveOptions.DisableFormatting);
    };

    internal static List<string> RowVersions(SqlConnection db) => CatalogSql.ReadStrings(db, """
        SELECT CONVERT(varchar(16), CONVERT(binary(8), Version), 2) FROM Children ORDER BY Id
        """);

    private static XElement Override(string path, string kind) => new(ContentTypes + "Override",
        new XAttribute("PartName", path), new XAttribute("ContentType", $"application/vnd.openxmlformats-officedocument.spreadsheetml.{kind}+xml"));
    internal static XElement Rel(string id, string kind, string path, bool external = false) => new(Opc + "Relationship",
        new XAttribute("Id", id), new XAttribute("Type", Relationship.NamespaceName + "/" + kind), new XAttribute("Target", path),
        external ? new XAttribute("TargetMode", "External") : null);

    internal static byte[] Zip(IEnumerable<KeyValuePair<string, string>> parts)
    {
        using var output = new MemoryStream();
        using (var zip = new ZipArchive(output, ZipArchiveMode.Create, leaveOpen: true))
        {
            foreach (var part in parts)
            {
                var entry = zip.CreateEntry(part.Key);
                entry.LastWriteTime = new DateTimeOffset(2020, 1, 1, 0, 0, 0, TimeSpan.Zero);
                using var writer = new StreamWriter(entry.Open(), new UTF8Encoding(false));
                writer.Write(part.Value);
            }
        }
        return output.ToArray();
    }

    internal static byte[] WithCells(byte[] blank, params XElement[] cells)
    {
        using var archive = new ZipArchive(new MemoryStream(blank));
        var parts = archive.Entries.ToDictionary(entry => entry.FullName, entry =>
        {
            using var reader = new StreamReader(entry.Open());
            return reader.ReadToEnd();
        });
        var sheetName = ChildExportWorkbookAssertions.SheetPath(parts);
        var xml = XDocument.Parse(parts[sheetName], LoadOptions.PreserveWhitespace);
        var data = xml.Root!.Element(Sheet + "sheetData")!;
        foreach (var cellsByRow in cells.GroupBy(cell => (int?)int.Parse(
            cell.Attribute("r")!.Value.TrimStart("ABCDEFGHIJKLMNOPQRSTUVWXYZ".ToCharArray()), CultureInfo.InvariantCulture)))
            data.Add(new XElement(Sheet + "row", new XAttribute("r", cellsByRow.Key!.Value), cellsByRow));
        parts[sheetName] = xml.ToString(SaveOptions.DisableFormatting);
        return Zip(parts);
    }

    internal static async Task<HttpClient> AuthorizedAsync(CatalogApiFactory fixture, string direction = "IMPORT", Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactory<Program>? host = null)
    {
        var client = fixture.CreateAuthorizedClient(host ?? fixture);
        try
        {
            using var grant = await client.PutAsync(Grant(fixture.AdministratorId(), "CHILD", direction), null);
            // The frozen predecessor lacks the pair. Let HTTP reveal missing-route red; a dedicated test
            // requires the grant to succeed. Once a route exists, a missing grant fails its 200 assertion.
            if (grant.StatusCode == HttpStatusCode.NotFound)
                await AssertProblemAsync(grant, HttpStatusCode.NotFound, "resource_not_found");
            else
                await FeatureTestApi.RequireAsync(grant, HttpStatusCode.NoContent, $"Grant CHILD:{direction}");
            return client;
        }
        catch
        {
            client.Dispose();
            throw;
        }
    }

    internal static Task<HttpClient> AuthorizedKestrelAsync(CatalogApiFactory fixture,
        WebApplicationFactory<Program> host, params string[] directions)
        => AuthorizeWorkbookClientAsync(fixture, host, host.CreateClient(), directions);

    internal static async Task<HttpClient> AuthorizeWorkbookClientAsync(CatalogApiFactory fixture,
        WebApplicationFactory<Program> host, HttpClient client, params string[] directions)
    {
        try
        {
            await AuthorizeKestrelClientAsync(fixture, host, client);
            foreach (var direction in directions)
            {
                using var grant = await client.PutAsync(Grant(fixture.AdministratorId(), "CHILD", direction), null);
                await FeatureTestApi.RequireAsync(grant, HttpStatusCode.NoContent, $"Grant Kestrel CHILD:{direction}");
            }
            return client;
        }
        catch
        {
            client.Dispose();
            throw;
        }
    }

    internal static Task<HttpResponseMessage> Preview(HttpClient client, byte[] bytes, string id = "basic",
        string query = "report=detailed", string media = Media, string? encoding = null) =>
        Upload(client, $"{Import}/{id}/preview?{query}", bytes, media, encoding: encoding);

    internal static Task<HttpResponseMessage> Confirm(HttpClient client, byte[] bytes, string? token,
        string id = "basic", string mode = NonOverwrite, CancellationToken cancellation = default) =>
        Upload(client, $"{Import}/{id}/confirm?mode={mode}", bytes, Media, token, cancellation: cancellation);

    internal static async Task<HttpResponseMessage> Upload(HttpClient client, string url, byte[] bytes, string media,
        string? token = null, string? encoding = null, CancellationToken cancellation = default)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, url) { Content = new ByteArrayContent(bytes) };
        request.Content.Headers.ContentType = MediaTypeHeaderValue.Parse(media);
        if (token is not null)
            request.Headers.Add("X-Import-Preview", token);
        if (encoding is not null)
            request.Content.Headers.ContentEncoding.Add(encoding);
        return await client.SendAsync(request, cancellation);
    }

    internal static async Task<JsonElement> Json(HttpResponseMessage response, HttpStatusCode status, string operation)
    {
        await FeatureTestApi.RequireAsync(response, status, operation);
        return await FeatureTestApi.ReadJsonAsync(response);
    }

    internal static void Summary(JsonElement report, int creates, int updates, int skips, int errors, bool complete = true)
    {
        var summary = report.GetProperty("summary");
        Assert.Equal(creates, summary.GetProperty("creates").GetInt32());
        Assert.Equal(updates, summary.GetProperty("updates").GetInt32());
        Assert.Equal(skips, summary.GetProperty("skips").GetInt32());
        Assert.Equal(errors, summary.GetProperty("errors").GetInt32());
        Assert.Equal(complete, summary.GetProperty("countsComplete").GetBoolean());
        Assert.Equal(errors == 0, report.GetProperty("valid").GetBoolean());
        Assert.Equal(errors == 0, report.TryGetProperty("previewToken", out _));
        Assert.Equal(errors == 0, report.TryGetProperty("expiresAtUtc", out _));
    }

    internal static string Token(JsonElement report) => report.GetProperty("previewToken").GetString()!;
    internal static async Task<string> PreviewToken(HttpClient client, byte[] workbook, string id = "basic",
        string mode = NonOverwrite)
    {
        using var response = await Preview(client, workbook, id, $"report=detailed&mode={mode}");
        return Token(await Json(response, HttpStatusCode.OK, "Preview"));
    }

    internal static void Counts(JsonElement result, int created, int updated, int skipped)
    {
        Assert.Equal(created, result.GetProperty("created").GetInt32());
        Assert.Equal(updated, result.GetProperty("updated").GetInt32());
        Assert.Equal(skipped, result.GetProperty("skipped").GetInt32());
    }

    internal static async Task<Guid> Seed(HttpClient client, string surname = "Synthetic", string given = "Example",
        string dob = Dob, string? saint = "Sample Saint", string? phone = Phone)
    {
        using var response = await client.PostAsJsonAsync(Children,
            FeatureTestApi.PersonBody("children", saint, surname, given, dob, phone));
        return (await Json(response, HttpStatusCode.Created, "Seed Child through existing JSON API")).GetProperty("id").GetGuid();
    }

    internal static List<string> Snapshot(SqlConnection db) => CatalogSql.ReadStrings(db, """
        SELECT CONCAT(Id, '|', COALESCE(SaintName, '<null>'), '|', SurnameAndMiddleName, '|', GivenName, '|',
            DateOfBirth, '|', COALESCE(ParentPhone, '<null>'), '|', Status, '|', CreatedAt, '|', UpdatedAt, '|', CreatedBy, '|', UpdatedBy)
        FROM Children ORDER BY Id
        """);

    internal static int Receipts(SqlConnection db)
    {
        using var cmd = db.CreateCommand();
        cmd.CommandText = "SELECT COUNT(*) FROM ChildImportReceipts";
        return (int)cmd.ExecuteScalar()!;
    }
}
