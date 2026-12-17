using System.Globalization;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using EYMManagement.Application.Catalog;
using EYMManagement.Infrastructure.Catalog.Children.Workbook;

namespace EYMManagement.Infrastructure.Catalog.Children.Export;

internal sealed class ChildExportTemplateCatalog : IChildExportTemplates
{
    private static readonly ChildExportField[] Names = [ChildExportField.SaintName, ChildExportField.SurnameAndMiddleName, ChildExportField.GivenName];
    private readonly IReadOnlyDictionary<string, PublishedExportTemplate> _templates;

    public ChildExportTemplateCatalog()
    {
        var schema = ReadSchema();
        var assembly = typeof(ChildExportTemplateCatalog).Assembly;
        var parsed = assembly.GetManifestResourceNames()
            .Where(name => name.StartsWith("EYMManagement.ChildExport.", StringComparison.Ordinal) && name.EndsWith(".xml", StringComparison.Ordinal))
            .OrderBy(name => name, StringComparer.Ordinal)
            .Select(name => Parse(Read(assembly, name), schema))
            .ToArray();
        if (parsed.Length is < 2 or > 16 || parsed.Count(template => template.IsDefault) != 1 ||
            parsed.Select(template => template.Id).Distinct(StringComparer.Ordinal).Count() != parsed.Length)
            throw WorkbookTemplateXml.Invalid();
        var fallback = parsed.Single(template => template.IsDefault);
        if (fallback.Columns.Any(column => !Names.Contains(column.Field)))
            throw WorkbookTemplateXml.Invalid();
        _templates = parsed.ToDictionary(template => template.Id, StringComparer.Ordinal);
    }

    public IReadOnlyList<PublishedExportTemplate> List() => _templates.Values.ToArray();

    public PublishedExportTemplate? Find(string templateId) =>
        _templates.TryGetValue(templateId, out var template) ? template : null;

    private static PublishedExportTemplate Parse(byte[] xml, string schema)
    {
        var document = WorkbookTemplateXml.Load(xml, schema, "exportTemplate");
        var root = document.Root!;
        if (Attr(root, "schemaVersion") != "1" || Attr(root, "screen") != "children" || !Slug(Attr(root, "id")) ||
            !Text(Attr(root, "label"), 80) || !Bool(root, "isDefault", out var isDefault))
            throw WorkbookTemplateXml.Invalid();
        var layout = root.Element("layout") ?? throw WorkbookTemplateXml.Invalid();
        var columns = root.Element("columns") ?? throw WorkbookTemplateXml.Invalid();
        if (root.Element("writeModes") is not null || !Sheet(Attr(layout, "sheet")) ||
            !int.TryParse(Attr(layout, "headerRow"), NumberStyles.None, CultureInfo.InvariantCulture, out var header) ||
            header is < 3 or > 100 || !Text(Attr(layout, "fontFamily"), 64) ||
            !int.TryParse(Attr(layout, "fontSize"), NumberStyles.None, CultureInfo.InvariantCulture, out var size) ||
            size is < 8 or > 48 || !Bool(layout, "bold", out var bold) || !Bool(layout, "italic", out var italic) ||
            !Text(layout.Element("title")?.Value, 120) || !Text(layout.Element("subtitle")?.Value, 200))
            throw WorkbookTemplateXml.Invalid();
        var mapped = new List<ChildExportColumn>();
        foreach (var column in columns.Elements())
        {
            if (column.Name.LocalName != "column" || column.Attribute("blank") is not null)
                throw WorkbookTemplateXml.Invalid();
            if (!int.TryParse(Attr(column, "index"), NumberStyles.None, CultureInfo.InvariantCulture, out var index) ||
                index is < 1 or > 64 || !Field(Attr(column, "field"), out var field) ||
                !Text(Attr(column, "header"), 100))
                throw WorkbookTemplateXml.Invalid();
            mapped.Add(new ChildExportColumn(index, field, Attr(column, "header")));
        }

        if (mapped.Count == 0 || mapped.Select(column => column.Index).Distinct().Count() != mapped.Count ||
            mapped.Select(column => column.Field).Distinct().Count() != mapped.Count ||
            mapped.Select(column => column.Header).Distinct(StringComparer.Ordinal).Count() != mapped.Count)
            throw WorkbookTemplateXml.Invalid();
        return new PublishedExportTemplate(
            Attr(root, "id"), Attr(root, "label"), WorkbookTemplateXml.Revision("EYM/child-export/1\n", xml), isDefault,
            new ChildExportLayout(Attr(layout, "sheet"), header, Attr(layout, "fontFamily"), size, bold, italic,
                layout.Element("title")!.Value, layout.Element("subtitle")!.Value),
            mapped);
    }

    private static byte[] Read(System.Reflection.Assembly assembly, string name)
    {
        using var stream = assembly.GetManifestResourceStream(name)!;
        using var buffer = new MemoryStream();
        stream.CopyTo(buffer);
        return buffer.ToArray();
    }

    private static string ReadSchema()
    {
        using var stream = typeof(ChildExportTemplateCatalog).Assembly.GetManifestResourceStream("EYMManagement.ChildExport.schema.xsd")!;
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    }

    private static string Attr(XElement element, string name) => element.Attribute(name)?.Value ?? "";
    private static bool Text(string? value, int max) =>
        !string.IsNullOrWhiteSpace(value) && value.Trim().Length == value.Length && value.Length <= max && !value.Any(char.IsControl);
    private static bool Bool(XElement element, string name, out bool value)
    {
        var text = element.Attribute(name)?.Value;
        value = text == "true";
        return text is "true" or "false";
    }
    private static bool Slug(string value) => Regex.IsMatch(value, "^[a-z0-9]+(?:-[a-z0-9]+)*$") && value.Length <= 48;
    private static bool Sheet(string value) => Text(value, 31) && value.IndexOfAny([':', '\\', '/', '?', '*', '[', ']']) < 0;

    private static bool Field(string name, out ChildExportField field)
    {
        field = name switch
        {
            "childId" => ChildExportField.ChildId,
            "saintName" => ChildExportField.SaintName,
            "surnameAndMiddleName" => ChildExportField.SurnameAndMiddleName,
            "givenName" => ChildExportField.GivenName,
            "dateOfBirth" => ChildExportField.DateOfBirth,
            "parentPhone" => ChildExportField.ParentPhone,
            _ => ChildExportField.ChildId
        };
        return name is "childId" or "saintName" or "surnameAndMiddleName" or "givenName" or "dateOfBirth" or "parentPhone";
    }
}
