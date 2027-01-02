using System.Globalization;
using System.IO.Compression;
using System.Xml;
using DocumentFormat.OpenXml;
using DocumentFormat.OpenXml.Spreadsheet;
using EYMManagement.Application.Catalog;
using EYMManagement.Infrastructure.Catalog.Children.Workbook;

namespace EYMManagement.Infrastructure.Catalog.Reports;

internal sealed class AttendanceReportWorkbookWriter : IAttendanceReportWorkbookWriter
{
    private const string SheetNamespace = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    private const string PartNamespace = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
    private const string Relationships = "http://schemas.openxmlformats.org/package/2006/relationships";
    private const string Manifest = "http://schemas.openxmlformats.org/package/2006/content-types";
    private const string WorkbookType = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml";
    private const string WorksheetType = "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml";

    public Task WriteAsync(AttendanceReportScope scope, AttendanceReportData data, Stream destination, CancellationToken ct)
    {
        string[] names = ["By Catechist", "By Lesson", "Details"];
        var classes = scope.ShowClassrooms;
        var divisions = scope.ShowDivisions;
        var classHeader = classes ? new[] { "Classrooms" } : [];
        var divisionHeader = divisions ? new[] { "Divisions" } : [];
        var zip = new ZipArchive(destination, ZipArchiveMode.Create, leaveOpen: true);
        Exception? failure = null;
        try
        {
            WriteSheet(zip, 1, scope, data.Catechists,
                ["Catechist", .. classHeader, .. divisionHeader, "Lessons", "Present", "On time", "Late", "Absent",
                    "Excused", "Unexcused", "Attendance rate"],
                row => [row.CatechistName, .. Labels(row), row.TotalLessons, row.Present, row.OnTime, row.Late,
                    row.Absent, row.Excused, row.Unexcused, Rate(row.AttendanceRate)], ct);
            WriteSheet(zip, 2, scope, data.Lessons,
                ["Lesson date", "Schedule", "Start time", "End time", "Expected", "Present", "On time", "Late", "Absent",
                    "Excused", "Unexcused", "Attendance rate"],
                row => [Date(row.LessonDate), row.ScheduleName, Time(row.StartTime), Time(row.EndTime),
                    row.Expected, row.Present, row.OnTime, row.Late, row.Absent, row.Excused, row.Unexcused,
                    Rate(row.AttendanceRate)], ct);
            WriteSheet(zip, 3, scope, data.Details,
                ["Catechist", .. classHeader, .. divisionHeader, "Lesson date", "Schedule", "Start time", "First check-in", "Status", "Minutes late"],
                row => [row.CatechistName, .. Labels(row), Date(row.LessonDate), row.ScheduleName, Time(row.StartTime),
                    row.CheckedInAt?.ToString("yyyy-MM-dd HH:mm:ss.FFFFFFF", CultureInfo.InvariantCulture), row.Status, row.MinutesLate], ct);
            ct.ThrowIfCancellationRequested();
            WritePackage(zip, names);
            if (destination is StageStream staged)
                staged.BeforeZipClose();
        }
        catch (Exception exception)
        {
            failure = exception;
            throw;
        }
        finally
        {
            try { zip.Dispose(); }
            catch (Exception) when (failure is not null) { }
        }
        return Task.CompletedTask;

        IEnumerable<string> Labels(AttendanceReportRow row)
        {
            if (classes)
                yield return string.Join(", ", row.ClassroomLabels ?? []);
            if (divisions)
                yield return string.Join(", ", row.DivisionLabels ?? []);
        }
    }

    private static void WriteSheet(ZipArchive zip, int index, AttendanceReportScope scope,
        IReadOnlyList<AttendanceReportRow> rows, string[] headers, Func<AttendanceReportRow, object?[]> values, CancellationToken ct)
    {
        using var stream = zip.CreateEntry($"xl/worksheets/sheet{index}.xml", CompressionLevel.Optimal).Open();
        using var writer = OpenXmlWriter.Create(stream);
        writer.WriteStartElement(new Worksheet());
        writer.WriteStartElement(new SheetData());
        WriteRow(writer, 1, ["Catechist Attendance Report"]);
        WriteRow(writer, 2, ["Academic year", scope.AcademicYearName]);
        WriteRow(writer, 3, ["Reporting period", Date(scope.FromDate), Date(scope.ToDate)]);
        WriteRow(writer, 4, ["Export date", Date(DateOnly.FromDateTime(scope.Now))]);
        WriteRow(writer, 5, headers);
        for (var row = 0; row < rows.Count; row++)
        {
            ct.ThrowIfCancellationRequested();
            WriteRow(writer, row + 6, values(rows[row]));
        }
        writer.WriteEndElement();
        writer.WriteEndElement();
    }

    private static void WriteRow(OpenXmlWriter writer, int number, object?[] cells)
    {
        writer.WriteStartElement(new Row { RowIndex = (uint)number });
        for (var index = 0; index < cells.Length; index++)
        {
            var coordinate = WorkbookFile.ColumnName(index + 1) + number.ToString(CultureInfo.InvariantCulture);
            switch (cells[index])
            {
                case long integer:
                    WorkbookFile.Number(writer, coordinate, integer.ToString(CultureInfo.InvariantCulture), 0);
                    break;
                case string text:
                    if (text.Length > 32767 || !IsXmlText(text))
                        throw new CatalogException("export_capacity_exceeded");
                    WorkbookFile.Text(writer, coordinate, text, 0);
                    break;
            }
        }
        writer.WriteEndElement();
    }

    private static bool IsXmlText(string text)
    {
        try { XmlConvert.VerifyXmlChars(text); return true; }
        catch (XmlException) { return false; }
    }

    private static void WritePackage(ZipArchive zip, string[] names)
    {
        WriteXml(zip, "[Content_Types].xml", xml =>
        {
            xml.WriteStartElement("Types", Manifest);
            Element(xml, "Default", Manifest, ("Extension", "rels"), ("ContentType", Relationships + "+xml"));
            Element(xml, "Default", Manifest, ("Extension", "xml"), ("ContentType", "application/xml"));
            Element(xml, "Override", Manifest, ("PartName", "/xl/workbook.xml"), ("ContentType", WorkbookType));
            for (var i = 1; i <= names.Length; i++)
                Element(xml, "Override", Manifest, ("PartName", $"/xl/worksheets/sheet{i}.xml"), ("ContentType", WorksheetType));
            xml.WriteEndElement();
        });
        WriteXml(zip, "_rels/.rels", xml =>
        {
            xml.WriteStartElement("Relationships", Relationships);
            Element(xml, "Relationship", Relationships, ("Id", "rId1"), ("Type", PartNamespace + "/officeDocument"), ("Target", "xl/workbook.xml"));
            xml.WriteEndElement();
        });
        WriteXml(zip, "xl/_rels/workbook.xml.rels", xml =>
        {
            xml.WriteStartElement("Relationships", Relationships);
            for (var i = 1; i <= names.Length; i++)
                Element(xml, "Relationship", Relationships, ("Id", $"rId{i}"), ("Type", PartNamespace + "/worksheet"),
                    ("Target", $"worksheets/sheet{i}.xml"));
            xml.WriteEndElement();
        });
        WriteXml(zip, "xl/workbook.xml", xml =>
        {
            xml.WriteStartElement("workbook", SheetNamespace);
            xml.WriteStartElement("sheets", SheetNamespace);
            for (var i = 1; i <= names.Length; i++)
            {
                xml.WriteStartElement("sheet", SheetNamespace);
                xml.WriteAttributeString("name", names[i - 1]);
                xml.WriteAttributeString("sheetId", i.ToString(CultureInfo.InvariantCulture));
                xml.WriteAttributeString("r", "id", PartNamespace, $"rId{i}");
                xml.WriteEndElement();
            }
            xml.WriteEndElement();
            xml.WriteEndElement();
        });
    }

    private static void WriteXml(ZipArchive zip, string path, Action<XmlWriter> write)
    {
        using var stream = zip.CreateEntry(path).Open();
        using var xml = XmlWriter.Create(stream);
        write(xml);
    }

    private static void Element(XmlWriter xml, string name, string ns, params (string Name, string Value)[] attributes)
    {
        xml.WriteStartElement(name, ns);
        foreach (var (key, value) in attributes)
            xml.WriteAttributeString(key, value);
        xml.WriteEndElement();
    }

    private static string? Date(DateOnly? date) => date?.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
    private static string? Time(TimeOnly? time) => time?.ToString("HH:mm:ss.FFFFFFF", CultureInfo.InvariantCulture);
    private static string? Rate(double? value) => value?.ToString("0.##%", CultureInfo.InvariantCulture);
}
