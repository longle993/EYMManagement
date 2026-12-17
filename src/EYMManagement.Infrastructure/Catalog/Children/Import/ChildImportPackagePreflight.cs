using System.IO.Compression;
using System.Xml;
using EYMManagement.Infrastructure.Catalog.Children.Workbook;

namespace EYMManagement.Infrastructure.Catalog.Children.Import;

internal static class ChildImportPackagePreflight
{
    private const string Rel = "http://schemas.openxmlformats.org/package/2006/relationships";
    private const string Types = "http://schemas.openxmlformats.org/package/2006/content-types";
    private const string Sheet = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
    private const string Office = "application/vnd.openxmlformats-officedocument.";
    private const string Spreadsheet = Office + "spreadsheetml.";
    private const string Relationships = "application/vnd.openxmlformats-package.relationships+xml";

    internal static bool TryAccept(Stream package, CancellationToken ct) =>
        TryAcceptWithLimits(package, WorkbookPackageProfile.XmlDepthLimit, WorkbookPackageProfile.RowRecordLimit, ct);

    internal static bool TryAcceptWithLimits(Stream package, int maxXmlDepth, int maxRowRecords, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        if (!package.CanSeek || package.Length == 0 || package.Length > WorkbookPackageProfile.CompressedLimit)
            return false;
        package.Position = 0;
        try
        {
            using var archive = new ZipArchive(new LeaveOpenStream(package), ZipArchiveMode.Read, leaveOpen: true);
            if (archive.Entries.Count == 0 || archive.Entries.Count > WorkbookPackageProfile.EntryCountLimit)
                return false;
            var names = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var overrides = new Dictionary<string, string>(StringComparer.Ordinal);
            var defaults = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            long expanded = 0;
            var rows = 0;
            foreach (var entry in archive.Entries)
            {
                ct.ThrowIfCancellationRequested();
                if (!names.Add(entry.FullName) || !Allowed(entry.FullName))
                    return false;
                expanded += Read(entry, out var bytes, ct);
                if (expanded > WorkbookPackageProfile.ExpandedLimit ||
                    !ValidateXml(entry.FullName, bytes, maxXmlDepth, maxRowRecords, ref rows, overrides, defaults, ct))
                    return false;
            }

            if (!names.Contains("[Content_Types].xml") || !names.Contains("xl/workbook.xml") || !names.Contains("xl/styles.xml") ||
                overrides.Keys.Any(path => !names.Contains(path)))
                return false;
            foreach (var entry in archive.Entries)
            {
                ct.ThrowIfCancellationRequested();
                var path = entry.FullName;
                if (path == "[Content_Types].xml")
                    continue;
                var declared = overrides.GetValueOrDefault(path) ?? defaults.GetValueOrDefault(Path.GetExtension(path)[1..]);
                if (declared != PartType(path))
                    return false;
            }
            return true;
        }
        catch (InvalidDataException)
        {
            return false;
        }
        catch (XmlException)
        {
            return false;
        }
    }

    private static bool Allowed(string name)
    {
        if (name.Length == 0 || name.Contains('\\') || name.Contains("..", StringComparison.Ordinal) || name.StartsWith('/'))
            return false;
        if (name.Contains("vbaProject", StringComparison.OrdinalIgnoreCase) ||
            name.Contains("activeX", StringComparison.OrdinalIgnoreCase) ||
            name.StartsWith("xl/embeddings/", StringComparison.OrdinalIgnoreCase) ||
            name.Contains("EncryptionInfo", StringComparison.OrdinalIgnoreCase))
            return false;
        if (name is "[Content_Types].xml" or "_rels/.rels" or "xl/workbook.xml" or "xl/_rels/workbook.xml.rels" or
            "xl/styles.xml" or "xl/sharedStrings.xml" or "xl/calcChain.xml" or "xl/theme/theme1.xml" or
            "docProps/core.xml" or "docProps/app.xml" or "docProps/custom.xml")
            return true;
        if (name.StartsWith("xl/worksheets/sheet", StringComparison.Ordinal) && name.EndsWith(".xml", StringComparison.Ordinal) &&
            !name.Contains("/_rels/", StringComparison.Ordinal))
            return int.TryParse(name["xl/worksheets/sheet".Length..^4], out var sheet) && sheet is > 0 and <= WorkbookPackageProfile.SheetLimit;
        if (name.StartsWith("xl/worksheets/_rels/sheet", StringComparison.Ordinal) && name.EndsWith(".xml.rels", StringComparison.Ordinal))
            return true;
        return false;
    }

    private static long Read(ZipArchiveEntry entry, out byte[] bytes, CancellationToken ct)
    {
        using var input = entry.Open();
        using var buffer = new MemoryStream();
        var block = new byte[81920];
        long total = 0;
        int read;
        while ((read = input.Read(block, 0, block.Length)) > 0)
        {
            ct.ThrowIfCancellationRequested();
            total += read;
            if (total > WorkbookPackageProfile.EntryLimit)
                throw new InvalidDataException();
            buffer.Write(block, 0, read);
        }

        bytes = buffer.ToArray();
        return total;
    }

    private static bool ValidateXml(string path, byte[] bytes, int maxDepth, int maxRows, ref int rows,
        Dictionary<string, string> overrides, Dictionary<string, string> defaults, CancellationToken ct)
    {
        var settings = new XmlReaderSettings { DtdProcessing = DtdProcessing.Prohibit, XmlResolver = null, MaxCharactersInDocument = WorkbookPackageProfile.EntryLimit };
        using var reader = XmlReader.Create(new MemoryStream(bytes, writable: false), settings);
        while (reader.Read())
        {
            ct.ThrowIfCancellationRequested();
            if (reader.Depth > maxDepth)
                return false;
            if (reader.NodeType != XmlNodeType.Element)
                continue;
            if (path == "[Content_Types].xml")
            {
                if (!AddDeclaration(reader, overrides, defaults))
                    return false;
            }
            else if (path.EndsWith(".rels", StringComparison.Ordinal))
            {
                if (!CheckRelationship(reader))
                    return false;
            }
            else if (PartType(path) == Spreadsheet + "worksheet+xml" && reader.NamespaceURI == Sheet &&
                reader.LocalName == "row" && ++rows > maxRows)
                return false;
        }
        return true;
    }

    private static bool AddDeclaration(XmlReader reader, Dictionary<string, string> overrides, Dictionary<string, string> defaults)
    {
        if (reader.NamespaceURI != Types)
            return false;
        if (reader.Depth == 0)
            return reader.LocalName == "Types";
        if (reader.Depth != 1 || reader.GetAttribute("ContentType") is not { } type)
            return false;
        if (reader.LocalName == "Default")
        {
            var extension = reader.GetAttribute("Extension");
            return extension switch
            {
                "xml" when type == "application/xml" => defaults.TryAdd(extension, type),
                "rels" when type == Relationships => defaults.TryAdd(extension, type),
                _ => false
            };
        }
        if (reader.LocalName != "Override" || reader.GetAttribute("PartName") is not { Length: > 1 } part || part[0] != '/')
            return false;
        var path = part[1..];
        return Allowed(path) && type == PartType(path) && overrides.TryAdd(path, type);
    }

    private static bool CheckRelationship(XmlReader reader)
    {
        if (reader.NamespaceURI != Rel)
            return false;
        if (reader.Depth == 0)
            return reader.LocalName == "Relationships";
        if (reader.Depth != 1 || reader.LocalName != "Relationship" ||
            reader.GetAttribute("TargetMode") is not (null or "Internal"))
            return false;
        var type = reader.GetAttribute("Type") ?? "";
        var target = reader.GetAttribute("Target") ?? "";
        return WorkbookPackageProfile.RelationshipSuffixes.Any(suffix => type.EndsWith(suffix, StringComparison.Ordinal)) &&
            target.Length > 0 && !target.Contains("..", StringComparison.Ordinal) && !target.Contains('\\') && !target.Contains(':');
    }

    private static string? PartType(string path) => path switch
    {
        "xl/workbook.xml" => Spreadsheet + "sheet.main+xml",
        "xl/styles.xml" => Spreadsheet + "styles+xml",
        "xl/sharedStrings.xml" => Spreadsheet + "sharedStrings+xml",
        "xl/calcChain.xml" => Spreadsheet + "calcChain+xml",
        "xl/theme/theme1.xml" => Office + "theme+xml",
        "docProps/core.xml" => "application/vnd.openxmlformats-package.core-properties+xml",
        "docProps/app.xml" => Office + "extended-properties+xml",
        "docProps/custom.xml" => Office + "custom-properties+xml",
        _ when path.EndsWith(".rels", StringComparison.Ordinal) => Relationships,
        _ when path.StartsWith("xl/worksheets/sheet", StringComparison.Ordinal) => Spreadsheet + "worksheet+xml",
        _ => null
    };
}
