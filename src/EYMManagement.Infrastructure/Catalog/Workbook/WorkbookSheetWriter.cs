using System.Globalization;
using System.IO.Compression;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Spreadsheet;
using EYMManagement.Application.Catalog;
using EYMManagement.Infrastructure.Catalog.Children.Workbook;

namespace EYMManagement.Infrastructure.Catalog.Workbook;

internal sealed class WorkbookSheetWriter : ICatalogWorkbookSheetWriter
{
    public byte[] WriteBlank(CatalogWorkbookTemplate template, CancellationToken ct) =>
        WriteBlank(template.Layout, Columns(template), ct);

    public Task WriteAsync(CatalogWorkbookTemplate template, IAsyncEnumerable<IReadOnlyList<ExportValue>> rows,
        Stream destination, CancellationToken ct) => WriteAsync(template.Layout, Columns(template), rows, destination, ct);

    private static (int Index, string Header, uint Style)[] Columns(CatalogWorkbookTemplate template) =>
        template.Columns.Select(column => (column.Index, column.Header, column.Field switch
        {
            WorkbookField.DateOfBirth => 1u,
            WorkbookField.CatechistId or WorkbookField.ClassroomId or WorkbookField.AcademicYearId or
                WorkbookField.DivisionId or WorkbookField.ClassCode => 2u,
            _ => 0u
        })).ToArray();

    internal static byte[] WriteBlank(ChildImportLayout layout, IReadOnlyList<(int Index, string Header, uint Style)> columns,
        CancellationToken ct = default) =>
        WorkbookFile.Create(layout.Sheet, WorkbookStyles.Stylesheet(layout.FontFamily, layout.FontSize, layout.Bold, layout.Italic),
            writer =>
            {
                ct.ThrowIfCancellationRequested();
                var left = WorkbookFile.Leftmost(columns.Select(column => column.Index));
                writer.WriteStartElement(new Worksheet());
                WorkbookFile.MappedColumns(writer, columns.Select(column => (column.Index, column.Style)).ToArray());
                writer.WriteStartElement(new SheetData());
                Heading(writer, 1, left, layout.Title);
                Heading(writer, 2, left, layout.Subtitle);
                ct.ThrowIfCancellationRequested();
                WriteHeader(writer, layout.HeaderRow, columns);
                writer.WriteEndElement();
                writer.WriteEndElement();
            });

    private static void WriteHeader(OpenXmlWriter writer, int row, IReadOnlyList<(int Index, string Header, uint Style)> columns)
    {
        writer.WriteStartElement(new Row { RowIndex = (uint)row });
        foreach (var column in columns)
            WorkbookFile.Text(writer, $"{WorkbookFile.ColumnName(column.Index)}{row}", column.Header, 0);
        writer.WriteEndElement();
    }

    internal async Task WriteAsync(ChildImportLayout layout, IReadOnlyList<(int Index, string Header, uint Style)> columns, IAsyncEnumerable<IReadOnlyList<ExportValue>> rows, Stream destination, CancellationToken ct)
    {
        ZipArchive? zip = null;
        Exception? failure = null;
        try
        {
            zip = new ZipArchive(destination, ZipArchiveMode.Create, leaveOpen: true);
            var entry = zip.CreateEntry("xl/worksheets/sheet1.xml", CompressionLevel.Optimal);
            await using (var sheet = entry.Open())
            using (var writer = OpenXmlWriter.Create(sheet))
                await WriteSheetAsync(writer, layout, columns, rows, ct);
            WritePackage(zip, layout);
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

    private static void WritePackage(ZipArchive zip, ChildImportLayout layout)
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
              <sheets><sheet name="{WorkbookStyles.Escape(layout.Sheet)}" sheetId="1" r:id="rId1"/></sheets>
            </workbook>
            """);
        Write(zip, "xl/styles.xml", WorkbookStyles.Stylesheet(
            layout.FontFamily, layout.FontSize, layout.Bold, layout.Italic));
    }

    private static async Task WriteSheetAsync(OpenXmlWriter writer, ChildImportLayout layout, IReadOnlyList<(int Index, string Header, uint Style)> columns, IAsyncEnumerable<IReadOnlyList<ExportValue>> rows, CancellationToken ct)
    {
        var left = WorkbookFile.Leftmost(columns.Select(column => column.Index));
        writer.WriteStartElement(new Worksheet());
        WorkbookFile.MappedColumns(writer, columns.Select(column => (column.Index, column.Style)).ToArray());
        writer.WriteStartElement(new SheetData());
        Heading(writer, 1, left, layout.Title);
        Heading(writer, 2, left, layout.Subtitle);
        WriteHeader(writer, layout.HeaderRow, columns);
        var index = 0;
        await foreach (var row in rows.WithCancellation(ct))
        {
            var rowNumber = layout.HeaderRow + 1 + index;
            if (rowNumber > 1048576)
                throw new CatalogException("export_capacity_exceeded");
            writer.WriteStartElement(new Row { RowIndex = (uint)rowNumber });
            for (var column = 0; column < columns.Count; column++)
                WriteValue(writer, columns[column], row[column], rowNumber);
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

    private static void WriteValue(OpenXmlWriter writer, (int Index, string Header, uint Style) column, ExportValue value, int row)
    {
        var coordinate = $"{WorkbookFile.ColumnName(column.Index)}{row}";
        if (column.Style == 1 && value.Date is DateOnly date)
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
        WorkbookFile.Text(writer, coordinate, value.Text, column.Style);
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
