using System.Globalization;
using System.IO.Compression;
using System.Net;
using System.Xml.Linq;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;

namespace EYMManagement.Api.Tests.Acceptance;

internal sealed class ChildExportWorkbookAssertions(byte[] bytes)
{
    internal Dictionary<string, string> Parts { get; } = ReadParts(bytes);

    private static Dictionary<string, string> ReadParts(byte[] data)
    {
        using var zip = new ZipArchive(new MemoryStream(data));
        return zip.Entries.ToDictionary(entry => entry.FullName, entry =>
        {
            using var reader = new StreamReader(entry.Open());
            return reader.ReadToEnd();
        }, StringComparer.Ordinal);
    }

    private XDocument Workbook => XDocument.Parse(Parts["xl/workbook.xml"]);
    private XDocument Styles => XDocument.Parse(Parts["xl/styles.xml"]);
    internal XDocument Worksheet => XDocument.Parse(Parts[SheetPath(Parts)]);
    internal IEnumerable<XElement> DataCells(int header) =>
        Worksheet.Descendants(Sheet + "row")
            .Where(row => (int)row.Attribute("r")! > header)
            .SelectMany(row => row.Elements(Sheet + "c"));

    internal static string SheetPath(Dictionary<string, string> parts)
    {
        var she = Assert.Single(XDocument.Parse(parts["xl/workbook.xml"]).Descendants(Sheet + "sheet"));
        var id = (string?)she.Attribute(Relationship + "id");
        var contents = XDocument.Parse(parts["xl/_rels/workbook.xml.rels"]);
        var link = Assert.Single(contents.Descendants(Opc + "Relationship"), x => (string?)x.Attribute("Id") == id);
        Assert.Null(link.Attribute("TargetMode"));
        var resolved = new Uri(new Uri("https://workbook.invalid/xl/workbook.xml"), (string)link.Attribute("Target")!);
        Assert.Equal("workbook.invalid", resolved.Host);
        return resolved.AbsolutePath.TrimStart('/');
    }

    internal XElement Cell(string coordinate) => Assert.Single(Worksheet.Descendants(Sheet + "c"),
        x => (string?)x.Attribute("r") == coordinate);

    internal string? Value(XElement? cell)
    {
        if (cell is null)
            return null;
        var value = cell.Element(Sheet + "v")?.Value;
        switch ((string?)cell.Attribute("t"))
        {
            case "inlineStr":
                return ReadString(cell.Element(Sheet + "is")!);
            case "s":
                var relation = Assert.Single(XDocument.Parse(Parts["xl/_rels/workbook.xml.rels"])
                    .Descendants(Opc + "Relationship"), x => ((string)x.Attribute("Type")!).EndsWith("/sharedStrings", StringComparison.Ordinal));
                var path = new Uri(new Uri("https://workbook.invalid/xl/workbook.xml"), (string)relation.Attribute("Target")!)
                    .AbsolutePath.TrimStart('/');
                return ReadString(XDocument.Parse(Parts[path]).Descendants(Sheet + "si")
                    .ElementAt(int.Parse(value!, CultureInfo.InvariantCulture)));
            default:
                return value;
        }
    }

    private static string ReadString(XElement stringNode) => string.Concat(stringNode.Elements()
        .SelectMany(node => node.Name == Sheet + "t" ? new[] { node } : node.Elements(Sheet + "t"))
        .Select(text => text.Value));

    internal void Literal(string coordinate, string? expected)
    {
        var cell = Worksheet.Descendants(Sheet + "c").SingleOrDefault(x => (string?)x.Attribute("r") == coordinate);
        if (expected is null)
        {
            Assert.True(string.IsNullOrEmpty(Value(cell)), $"Expected blank cell {coordinate}.");
            return;
        }
        Assert.NotNull(cell);
        Assert.Contains((string?)cell.Attribute("t"), new[] { "inlineStr", "s" });
        Assert.Null(cell.Element(Sheet + "f"));
        Assert.Equal(expected, Value(cell));
    }

    internal void Date(string coordinate, DateTime expected)
    {
        var cell = Cell(coordinate);
        Assert.Contains((string?)cell.Attribute("t"), new string?[] { null, "n" });
        var expectedSerial = (expected - new DateTime(1899, 12, 31)).Days;
        if (expected >= new DateTime(1900, 3, 1))
            expectedSerial++;
        Assert.Equal(expectedSerial, double.Parse(Value(cell)!, CultureInfo.InvariantCulture));
        AssertDateFormat(Style(cell));
    }

    internal void Layout(string name, string title, string subtitle, int header, string font, int size,
        bool bold, bool italic, string[] headings)
    {
        Assert.Equal(name, (string?)Assert.Single(Workbook.Descendants(Sheet + "sheet")).Attribute("name"));
        Literal("A1", title);
        Literal("A2", subtitle);
        AssertFont(Style(Cell("A1")), font, size, bold, italic);
        AssertFont(Style(Cell("A2")), font, size, bold, italic);
        for (var index = 0; index < headings.Length; index++)
        {
            var coordinate = $"{(char)('A' + index)}{header}";
            Literal(coordinate, headings[index]);
            AssertFont(Style(Cell(coordinate)), font, size, bold, italic);
        }

        Assert.Equal(headings.Length, Worksheet.Descendants(Sheet + "row")
            .Single(x => (int)x.Attribute("r")! == header).Elements(Sheet + "c").Count(x => !string.IsNullOrEmpty(Value(x))));
        Assert.Empty(Worksheet.Descendants(Sheet + "f"));
        Assert.Empty(Worksheet.Descendants(Sheet + "hyperlink"));
        Assert.All(Parts.Where(part => part.Key.EndsWith(".rels", StringComparison.Ordinal)),
            part => Assert.DoesNotContain(XDocument.Parse(part.Value).Descendants(Opc + "Relationship"),
                node => (string?)node.Attribute("TargetMode") == "External"));
    }

    internal void ExactCoordinates(IEnumerable<string> coordinates)
    {
        Assert.Equal(coordinates.Order(StringComparer.Ordinal), Worksheet.Descendants(Sheet + "c")
            .Select(cell => cell.Attribute("r")!.Value).Order(StringComparer.Ordinal));
    }

    internal void DataFont(int header, string font, int size, bool bold, bool italic)
    {
        foreach (var cell in DataCells(header).Where(cell => !string.IsNullOrEmpty(Value(cell))))
            AssertFont(Style(cell), font, size, bold, italic);
    }

    internal void VisibleColumns(params int[] mapped)
    {
        var columns = Worksheet.Descendants(Sheet + "col").ToArray();
        foreach (var index in mapped)
        {
            var column = Assert.Single(columns, node =>
                (int)node.Attribute("min")! <= index && (int)node.Attribute("max")! >= index);
            Assert.True((double?)column.Attribute("width") is > 0 and <= 255,
                $"Mapped column {index} must have an explicit positive Excel width.");
            Assert.Contains((string?)column.Attribute("customWidth"), new[] { "1", "true" });
            Assert.Contains((string?)column.Attribute("hidden"), new string?[] { null, "0", "false" });
        }

        Assert.All(columns, column =>
        {
            var min = (int)column.Attribute("min")!;
            var max = (int)column.Attribute("max")!;
            Assert.All(Enumerable.Range(min, max - min + 1), index => Assert.Contains(index, mapped));
        });
    }

    internal void ColumnStyle(int index, string font, int size, bool bold, bool italic, string kind)
    {
        var column = Assert.Single(Worksheet.Descendants(Sheet + "col"), x =>
            (int)x.Attribute("min")! <= index && (int)x.Attribute("max")! >= index);
        var style = StyleByIndex((int?)column.Attribute("style") ?? 0);
        AssertFont(style, font, size, bold, italic);
        if (kind == "text")
            Assert.Equal(49, (int?)style.Attribute("numFmtId"));
        if (kind == "date")
            AssertDateFormat(style);
    }

    private void AssertDateFormat(XElement style)
    {
        var id = (int?)style.Attribute("numFmtId") ?? 0;
        if (id is 14 or 15 or 16 or 17 or 22)
            return;
        var pattern = (string?)Assert.Single(Styles.Descendants(Sheet + "numFmt"), x => (int)x.Attribute("numFmtId")! == id)
            .Attribute("formatCode");
        Assert.Contains(pattern?.ToLowerInvariant(), new[] { "yyyy-mm-dd", "yyyy/mm/dd", "d/m/yyyy", "dd/mm/yyyy",
            "m/d/yyyy", "mm/dd/yyyy", "d-mmm-yy", "dd-mmm-yyyy" });
    }

    private XElement Style(XElement cell) => StyleByIndex((int?)cell.Attribute("s") ?? 0);
    private XElement StyleByIndex(int style) => Styles.Root!.Element(Sheet + "cellXfs")!.Elements(Sheet + "xf").ElementAt(style);

    private void AssertFont(XElement style, string expectedFamily, int expectedSize, bool bold, bool italic)
    {
        var font = Styles.Root!.Element(Sheet + "fonts")!.Elements(Sheet + "font")
            .ElementAt((int?)style.Attribute("fontId") ?? 0);
        Assert.Equal(expectedFamily, (string?)font.Element(Sheet + "name")?.Attribute("val"));
        Assert.Equal((double?)expectedSize, (double?)font.Element(Sheet + "sz")?.Attribute("val"));
        Assert.Equal(bold, Enabled(font.Element(Sheet + "b")));
        Assert.Equal(italic, Enabled(font.Element(Sheet + "i")));
    }

    private static bool Enabled(XElement? flag) => flag is not null && (string?)flag.Attribute("val") is not ("0" or "false");

    internal static async Task<byte[]> Download(HttpClient client, string path, string template)
    {
        using var request = new HttpRequestMessage(HttpMethod.Get, path);
        request.Headers.Range = new System.Net.Http.Headers.RangeHeaderValue(0, 7);
        using var response = await client.SendAsync(request);
        await FeatureTestApi.RequireAsync(response, HttpStatusCode.OK, $"Download {path}");
        Assert.True(response.Headers.CacheControl?.NoStore);
        Assert.Equal(Media, response.Content.Headers.ContentType?.MediaType);
        var disposition = response.Content.Headers.ContentDisposition;
        Assert.Equal("attachment", disposition?.DispositionType);
        var filename = (disposition?.FileNameStar ?? disposition?.FileName)?.Trim('"');
        Assert.Matches("^[a-z0-9-]+\\.xlsx$", filename ?? "");
        Assert.Null(response.Content.Headers.ContentRange);
        return await response.Content.ReadAsByteArrayAsync();
    }
}
