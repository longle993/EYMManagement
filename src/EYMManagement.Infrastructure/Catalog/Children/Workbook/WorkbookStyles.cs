using System.Globalization;
using System.IO.Compression;
using System.Text;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Spreadsheet;

namespace EYMManagement.Infrastructure.Catalog.Children.Workbook;

internal static class WorkbookStyles
{
    internal static string Stylesheet(string fontFamily, int fontSize, bool bold, bool italic)
    {
        var font = new StringBuilder();
        font.Append("<font>");
        if (bold)
            font.Append("<b/>");
        if (italic)
            font.Append("<i/>");
        font.Append(CultureInfo.InvariantCulture, $"<sz val=\"{fontSize}\"/><name val=\"{Escape(fontFamily)}\"/></font>");
        return $"""
            <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
            <styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
              <fonts count="1">{font}</fonts>
              <fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
              <borders count="1"><border/></borders>
              <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
              <cellXfs count="3">
                <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
                <xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
                <xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
              </cellXfs>
            </styleSheet>
            """;
    }

    internal static string Escape(string value) => value
        .Replace("&", "&amp;", StringComparison.Ordinal)
        .Replace("<", "&lt;", StringComparison.Ordinal)
        .Replace(">", "&gt;", StringComparison.Ordinal)
        .Replace("\"", "&quot;", StringComparison.Ordinal);
}

internal static class WorkbookFile
{
    internal static byte[] Create(string sheet, string styles, Action<OpenXmlWriter> writeWorksheet)
    {
        using var output = new MemoryStream();
        using (var zip = new ZipArchive(output, ZipArchiveMode.Create, leaveOpen: true))
        {
            Write(zip, "[Content_Types].xml", """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
                  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
                  <Default Extension="xml" ContentType="application/xml"/>
                  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
                  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
                  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
                </Types>
                """);
            Write(zip, "_rels/.rels", """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
                  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
                </Relationships>
                """);
            Write(zip, "xl/_rels/workbook.xml.rels", """
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
                  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
                  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
                </Relationships>
                """);
            Write(zip, "xl/workbook.xml", $"""
                <?xml version="1.0" encoding="UTF-8" standalone="yes"?>
                <workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
                  <sheets><sheet name="{WorkbookStyles.Escape(sheet)}" sheetId="1" r:id="rId1"/></sheets>
                </workbook>
                """);
            Write(zip, "xl/styles.xml", styles);
            var entry = zip.CreateEntry("xl/worksheets/sheet1.xml", CompressionLevel.Optimal);
            using var stream = entry.Open();
            using var writer = OpenXmlWriter.Create(stream);
            writeWorksheet(writer);
        }

        return output.ToArray();
    }

    internal static void Text(OpenXmlWriter writer, string coordinate, string value, uint style)
    {
        writer.WriteElement(new Cell
        {
            CellReference = coordinate,
            DataType = CellValues.InlineString,
            StyleIndex = style,
            InlineString = new InlineString(new Text { Text = value, Space = SpaceProcessingModeValues.Preserve })
        });
    }

    internal static void Number(OpenXmlWriter writer, string coordinate, string value, uint style)
    {
        writer.WriteElement(new Cell
        {
            CellReference = coordinate,
            DataType = CellValues.Number,
            StyleIndex = style,
            CellValue = new CellValue(value)
        });
    }

    internal static void MappedColumns(OpenXmlWriter writer, IReadOnlyList<(int Index, uint Style)> columns)
    {
        writer.WriteStartElement(new Columns());
        foreach (var column in columns)
        {
            writer.WriteElement(new Column
            {
                Min = (uint)column.Index,
                Max = (uint)column.Index,
                Width = 18,
                CustomWidth = true,
                Style = column.Style
            });
        }

        writer.WriteEndElement();
    }

    internal static int Leftmost(IEnumerable<int> indexes) => indexes.Min();

    internal static string ColumnName(int column)
    {
        var name = "";
        while (column > 0)
        {
            column--;
            name = (char)('A' + column % 26) + name;
            column /= 26;
        }

        return name;
    }

    private static void Write(ZipArchive zip, string name, string xml)
    {
        var entry = zip.CreateEntry(name, CompressionLevel.Optimal);
        using var stream = entry.Open();
        using var writer = new StreamWriter(stream, new UTF8Encoding(false));
        writer.Write(xml);
    }
}
