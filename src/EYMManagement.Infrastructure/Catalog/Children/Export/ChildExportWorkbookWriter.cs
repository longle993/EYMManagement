using System.Globalization;
using System.IO.Compression;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Spreadsheet;
using EYMManagement.Application.Catalog;
using EYMManagement.Infrastructure.Catalog.Children.Workbook;

namespace EYMManagement.Infrastructure.Catalog.Children.Export;

internal sealed class ChildExportWorkbookWriter : IChildExportWorkbookWriter
{
    public async Task WriteAsync(PublishedExportTemplate template, IAsyncEnumerable<ExportRow> rows, Stream destination, CancellationToken ct)
    {
        ZipArchive? zip = null;
        Exception? failure = null;
        try
        {
            zip = new ZipArchive(destination, ZipArchiveMode.Create, leaveOpen: true);
            var entry = zip.CreateEntry("xl/worksheets/sheet1.xml", CompressionLevel.Optimal);
            await using (var sheet = entry.Open())
            using (var writer = OpenXmlWriter.Create(sheet))
                await WriteSheetAsync(writer, template, rows, ct);
            WritePackage(zip, template);
            if (destination is StageStream staged)
                staged.BeforeZipClose();
            zip.Dispose();
            zip = null;
        }
        catch (Exception exception)
        {
            failure = exception;
            throw;
        }
        finally
        {
            if (zip is not null)
            {
                try
                {
                    zip.Dispose();
                }
                catch (Exception) when (failure is not null)
                {
                }
            }
        }
    }

    private static void WritePackage(ZipArchive zip, PublishedExportTemplate template)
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
              <sheets><sheet name="{WorkbookStyles.Escape(template.Layout.Sheet)}" sheetId="1" r:id="rId1"/></sheets>
            </workbook>
            """);
        Write(zip, "xl/styles.xml", WorkbookStyles.Stylesheet(
            template.Layout.FontFamily, template.Layout.FontSize, template.Layout.Bold, template.Layout.Italic));
    }

    private static async Task WriteSheetAsync(OpenXmlWriter writer, PublishedExportTemplate template, IAsyncEnumerable<ExportRow> rows, CancellationToken ct)
    {
        var left = WorkbookFile.Leftmost(template.Columns.Select(column => column.Index));
        writer.WriteStartElement(new Worksheet());
        WorkbookFile.MappedColumns(writer, template.Columns.Select(column =>
        {
            var date = column.Field == ChildExportField.DateOfBirth;
            var text = column.Field is ChildExportField.ChildId or ChildExportField.ParentPhone;
            return (column.Index, date ? 1u : text ? 2u : 0u);
        }).ToArray());
        writer.WriteStartElement(new SheetData());
        Heading(writer, 1, left, template.Layout.Title);
        Heading(writer, 2, left, template.Layout.Subtitle);
        writer.WriteStartElement(new Row { RowIndex = (uint)template.Layout.HeaderRow });
        foreach (var column in template.Columns)
            WorkbookFile.Text(writer, $"{WorkbookFile.ColumnName(column.Index)}{template.Layout.HeaderRow}", column.Header, 0);
        writer.WriteEndElement();
        var index = 0;
        await foreach (var row in rows.WithCancellation(ct))
        {
            var rowNumber = template.Layout.HeaderRow + 1 + index;
            if (rowNumber > 1048576)
                throw new CatalogException("export_capacity_exceeded");
            writer.WriteStartElement(new Row { RowIndex = (uint)rowNumber });
            for (var column = 0; column < template.Columns.Count; column++)
                WriteValue(writer, template.Columns[column], row.Cells[column], rowNumber);
            writer.WriteEndElement();
            index++;
        }

        writer.WriteEndElement();
        writer.WriteEndElement();
    }

    private static void Heading(OpenXmlWriter writer, int row, int column, string value)
    {
        writer.WriteStartElement(new Row { RowIndex = (uint)row });
        WorkbookFile.Text(writer, $"{WorkbookFile.ColumnName(column)}{row}", value, 0);
        writer.WriteEndElement();
    }

    private static void WriteValue(OpenXmlWriter writer, ChildExportColumn column, ExportValue value, int row)
    {
        var coordinate = $"{WorkbookFile.ColumnName(column.Index)}{row}";
        if (column.Field == ChildExportField.DateOfBirth && value.Date is DateOnly date)
        {
            if (date.Year < 1900)
                WorkbookFile.Text(writer, coordinate, date.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), 2);
            else
                WorkbookFile.Number(writer, coordinate, ExcelSerial(date), 1);
            return;
        }

        if (string.IsNullOrEmpty(value.Text))
            return;
        if (value.Text.Length > 32767 || InvalidXml(value.Text))
            throw new CatalogException("export_capacity_exceeded");
        WorkbookFile.Text(writer, coordinate, value.Text, column.Field is ChildExportField.ChildId or ChildExportField.ParentPhone ? 2u : 0u);
    }

    private static string ExcelSerial(DateOnly date)
    {
        var origin = date < new DateOnly(1900, 3, 1) ? new DateOnly(1899, 12, 31) : new DateOnly(1899, 12, 30);
        return (date.DayNumber - origin.DayNumber).ToString(CultureInfo.InvariantCulture);
    }

    private static bool InvalidXml(string value)
    {
        for (var index = 0; index < value.Length; index++)
        {
            var character = value[index];
            if (char.IsHighSurrogate(character))
            {
                if (index + 1 >= value.Length || !char.IsLowSurrogate(value[index + 1]))
                    return true;
                index++;
                continue;
            }

            if (char.IsLowSurrogate(character) || character is not ('\t' or '\n' or '\r') && character < 0x20 ||
                character is '\uFFFE' or '\uFFFF')
                return true;
        }

        return false;
    }

    private static void Write(ZipArchive zip, string name, string xml)
    {
        var entry = zip.CreateEntry(name, CompressionLevel.Optimal);
        using var stream = entry.Open();
        using var writer = new StreamWriter(stream, new System.Text.UTF8Encoding(false));
        writer.Write(xml);
    }
}
