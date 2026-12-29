using System.Net;
using System.Xml.Linq;
using Microsoft.AspNetCore.Mvc.Testing;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;

namespace EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel;

internal static class WorkbookFixture
{
    internal const string Catechists = "catechists";
    internal const string Classrooms = "classrooms";

    internal static string ImportPath(string screen) => $"/api/catalog/{screen}/import/templates";
    internal static string ExportPath(string screen) => $"/api/catalog/{screen}/export/templates";
    internal static string Function(string screen) => screen == Catechists ? "CATECHIST" : "CLASS";

    internal static async Task<HttpClient> WorkbookClient(CatalogApiFactory fixture, string screen,
        string action, WebApplicationFactory<Program>? host = null, bool kestrel = false)
    {
        var client = kestrel ? host!.CreateClient() : fixture.CreateAuthorizedClient(host ?? fixture);
        try
        {
            if (kestrel)
                await AuthorizeKestrelClientAsync(fixture, host!, client);
            using var grant = await client.PutAsync(Grant(fixture.AdministratorId(), Function(screen), action), null);
            if (grant.StatusCode != HttpStatusCode.NotFound)
                await FeatureTestApi.RequireAsync(grant, HttpStatusCode.NoContent, "Grant workbook permission");
            return client;
        }
        catch
        {
            client.Dispose();
            throw;
        }
    }

    internal static async Task<byte[]> Blank(HttpClient client, string screen, string template = "basic")
    {
        using var response = await client.GetAsync($"{ImportPath(screen)}/{template}/blank");
        await FeatureTestApi.RequireAsync(response, HttpStatusCode.OK, "Download new-screen import workbook");
        Assert.Equal(Media, response.Content.Headers.ContentType?.MediaType);
        return await response.Content.ReadAsByteArrayAsync();
    }

    internal static int Header(ChildExportWorkbookAssertions workbook) => (int)workbook.Worksheet
        .Descendants(Sheet + "row").First(row => row.Elements(Sheet + "c")
            .Count(cell => !string.IsNullOrWhiteSpace(workbook.Value(cell))) >= 3).Attribute("r")!;

    internal static XElement Field(byte[] blank, int rowOffset, string header, string value)
    {
        var book = new ChildExportWorkbookAssertions(blank);
        var headerRow = Header(book);
        var heading = Assert.Single(book.Worksheet.Descendants(Sheet + "row")
            .Single(row => (int)row.Attribute("r")! == headerRow).Elements(Sheet + "c"),
            cell => string.Equals(book.Value(cell), header, StringComparison.OrdinalIgnoreCase));
        var column = new string(heading.Attribute("r")!.Value.TakeWhile(char.IsAsciiLetter).ToArray());
        return Text($"{column}{headerRow + rowOffset}", value);
    }

    internal static XElement[] Person(byte[] blank, int row, string surname = "Fixture", string given = "Person",
        string dob = "1997-01-02") =>
        [Field(blank, row, "Surname and middle name", surname), Field(blank, row, "Given name", given),
            Field(blank, row, "Date of birth", dob)];

    internal static XElement[] Classroom(byte[] blank, int row, Guid year, string code, string name, Guid division) =>
        [Field(blank, row, "Academic year ID", year.ToString()), Field(blank, row, "Class code", code),
            Field(blank, row, "Classroom name", name), Field(blank, row, "Division ID", division.ToString())];

    internal static Task<HttpResponseMessage> Review(HttpClient client, string screen, byte[] workbook,
        string report = "detailed", string? mode = null, string template = "basic") =>
        Upload(client, $"{ImportPath(screen)}/{template}/preview?report={report}" + (mode is null ? "" : $"&mode={mode}"),
            workbook, Media);

    internal static Task<HttpResponseMessage> Apply(HttpClient client, string screen, byte[] workbook, string? token,
        string mode = NonOverwrite, string template = "basic") =>
        Upload(client, $"{ImportPath(screen)}/{template}/confirm?mode={mode}", workbook, Media, token);

    internal static async Task<string> ReviewToken(HttpClient client, string screen, byte[] workbook,
        string? mode = null, string template = "basic")
    {
        using var response = await Review(client, screen, workbook, mode: mode, template: template);
        return Token(await Json(response, HttpStatusCode.OK, "Preview new-screen workbook"));
    }
}
