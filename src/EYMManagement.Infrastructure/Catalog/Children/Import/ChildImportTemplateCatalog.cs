using System.Globalization;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using EYMManagement.Application.Catalog;
using EYMManagement.Infrastructure.Catalog.Children.Workbook;

namespace EYMManagement.Infrastructure.Catalog.Children.Import;

internal sealed class ChildImportDeploymentBundle
{
    private readonly byte[][] _copies;

    public ChildImportDeploymentBundle(IReadOnlyList<ReadOnlyMemory<byte>> templates)
    {
        _copies = new byte[templates.Count][];
        for (var index = 0; index < templates.Count; index++)
            _copies[index] = templates[index].ToArray();
    }

    public IReadOnlyList<ReadOnlyMemory<byte>> Templates =>
        _copies.Select(copy => new ReadOnlyMemory<byte>(copy)).ToArray();

    internal static ChildImportDeploymentBundle Production()
    {
        var assembly = typeof(ChildImportDeploymentBundle).Assembly;
        var names = assembly.GetManifestResourceNames()
            .Where(name => name.StartsWith("EYMManagement.ChildImport.", StringComparison.Ordinal) &&
                name.EndsWith(".xml", StringComparison.Ordinal))
            .OrderBy(name => name, StringComparer.Ordinal)
            .ToArray();
        var templates = names.Select(name =>
        {
            using var stream = assembly.GetManifestResourceStream(name)!;
            using var buffer = new MemoryStream();
            stream.CopyTo(buffer);
            return (ReadOnlyMemory<byte>)buffer.ToArray();
        }).ToArray();
        return new ChildImportDeploymentBundle(templates);
    }
}

internal sealed class ChildImportTemplateCatalog : IChildImportTemplates
{
    private readonly IReadOnlyDictionary<string, PublishedImportTemplate> _templates;

    public ChildImportTemplateCatalog(ChildImportDeploymentBundle bundle)
    {
        var schema = ReadSchema();
        var parsed = new List<PublishedImportTemplate>();
        foreach (var template in bundle.Templates)
            parsed.Add(Parse(template, schema));
        if (parsed.Count is < 2 or > 16 || parsed.Count(template => template.IsDefault) != 1 ||
            parsed.Select(template => template.Id).Distinct(StringComparer.Ordinal).Count() != parsed.Count)
            throw WorkbookTemplateXml.Invalid();
        _templates = parsed.ToDictionary(template => template.Id, StringComparer.Ordinal);
    }

    public IReadOnlyList<PublishedImportTemplate> List() => _templates.Values.ToArray();

    public PublishedImportTemplate? Find(string templateId) =>
        _templates.TryGetValue(templateId, out var template) ? template : null;

    private static PublishedImportTemplate Parse(ReadOnlyMemory<byte> xml, string schema)
    {
        var document = WorkbookTemplateXml.Load(xml, schema, "importTemplate");
        var root = document.Root!;
        if (Attr(root, "schemaVersion") != "1" || Attr(root, "screen") != "children" || !Slug(Attr(root, "id")) ||
            !Text(Attr(root, "label"), 80) || !Bool(root, "isDefault", out var isDefault))
            throw WorkbookTemplateXml.Invalid();
        var layout = root.Element("layout") ?? throw WorkbookTemplateXml.Invalid();
        var columns = root.Element("columns") ?? throw WorkbookTemplateXml.Invalid();
        var modes = root.Element("writeModes") ?? throw WorkbookTemplateXml.Invalid();
        if (!Sheet(Attr(layout, "sheet")) || !int.TryParse(Attr(layout, "headerRow"), NumberStyles.None, CultureInfo.InvariantCulture, out var header) ||
            header is < 3 or > 100 || !Text(Attr(layout, "fontFamily"), 64) ||
            !int.TryParse(Attr(layout, "fontSize"), NumberStyles.None, CultureInfo.InvariantCulture, out var size) ||
            size is < 8 or > 48 || !Bool(layout, "bold", out var bold) || !Bool(layout, "italic", out var italic) ||
            !Text(layout.Element("title")?.Value, 120) || !Text(layout.Element("subtitle")?.Value, 200))
            throw WorkbookTemplateXml.Invalid();
        var mapped = new List<ChildImportColumn>();
        foreach (var column in columns.Elements())
        {
            if (column.Name.LocalName != "column")
                throw WorkbookTemplateXml.Invalid();
            if (!int.TryParse(Attr(column, "index"), NumberStyles.None, CultureInfo.InvariantCulture, out var index) ||
                index is < 1 or > 64 || !Field(Attr(column, "field"), out var field) ||
                !Text(Attr(column, "header"), 100))
                throw WorkbookTemplateXml.Invalid();
            var blank = column.Attribute("blank")?.Value ?? "preserve";
            if (blank is not ("preserve" or "clear"))
                throw WorkbookTemplateXml.Invalid();
            var policy = blank == "clear" ? ChildImportBlankPolicy.Clear : ChildImportBlankPolicy.Preserve;
            if (policy == ChildImportBlankPolicy.Clear && field is not (ChildImportField.SaintName or ChildImportField.ParentPhone))
                throw WorkbookTemplateXml.Invalid();
            mapped.Add(new ChildImportColumn(index, field, Attr(column, "header"), policy));
        }

        var required = new[] { ChildImportField.ChildId, ChildImportField.SurnameAndMiddleName, ChildImportField.GivenName, ChildImportField.DateOfBirth };
        if (mapped.Count == 0 || mapped.Select(column => column.Index).Distinct().Count() != mapped.Count ||
            mapped.Select(column => column.Field).Distinct().Count() != mapped.Count ||
            mapped.Select(column => column.Header).Distinct(StringComparer.Ordinal).Count() != mapped.Count ||
            required.Any(field => mapped.All(column => column.Field != field)))
            throw WorkbookTemplateXml.Invalid();
        if (Attr(modes, "keyField") != "childId")
            throw WorkbookTemplateXml.Invalid();
        var allowed = modes.Elements("mode").Select(mode => mode.Value).ToArray();
        var fallback = Attr(modes, "default");
        if (allowed.Length == 0 || allowed.Distinct(StringComparer.Ordinal).Count() != allowed.Length ||
            allowed.Any(mode => !ChildImportModes.All.Contains(mode)) || !allowed.Contains(fallback))
            throw WorkbookTemplateXml.Invalid();
        return new PublishedImportTemplate(
            Attr(root, "id"), Attr(root, "label"), WorkbookTemplateXml.Revision("EYM/child-import/2\n", xml), isDefault, fallback, allowed,
            new ChildImportLayout(Attr(layout, "sheet"), header, Attr(layout, "fontFamily"), size, bold, italic,
                layout.Element("title")!.Value, layout.Element("subtitle")!.Value),
            mapped);
    }

    private static string ReadSchema()
    {
        using var stream = typeof(ChildImportTemplateCatalog).Assembly.GetManifestResourceStream("EYMManagement.ChildImport.schema.xsd")!;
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

    private static bool Sheet(string value) =>
        Text(value, 31) && value.IndexOfAny([':', '\\', '/', '?', '*', '[', ']']) < 0;

    private static bool Field(string name, out ChildImportField field)
    {
        field = name switch
        {
            "childId" => ChildImportField.ChildId,
            "saintName" => ChildImportField.SaintName,
            "surnameAndMiddleName" => ChildImportField.SurnameAndMiddleName,
            "givenName" => ChildImportField.GivenName,
            "dateOfBirth" => ChildImportField.DateOfBirth,
            "parentPhone" => ChildImportField.ParentPhone,
            _ => ChildImportField.ChildId
        };
        return name is "childId" or "saintName" or "surnameAndMiddleName" or "givenName" or "dateOfBirth" or "parentPhone";
    }
}
