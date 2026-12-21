using System.Globalization;
using System.Text.RegularExpressions;
using System.Xml.Linq;
using EYMManagement.Application.Catalog;
using EYMManagement.Infrastructure.Catalog.Children.Workbook;

namespace EYMManagement.Infrastructure.Catalog.Workbook;

internal sealed class CatalogImportDeploymentBundle(string screen, IReadOnlyList<ReadOnlyMemory<byte>> templates)
{
    public string Screen { get; } = screen;
    public IReadOnlyList<ReadOnlyMemory<byte>> Templates { get; } =
        templates.Select(template => (ReadOnlyMemory<byte>)template.ToArray()).ToArray();
}

internal sealed class PublishedWorkbookTemplates : ICatalogWorkbookTemplates
{
    private static readonly IReadOnlyDictionary<string, WorkbookField> Fields = new Dictionary<string, WorkbookField>(StringComparer.Ordinal)
    {
        ["catechistId"] = WorkbookField.CatechistId, ["classroomId"] = WorkbookField.ClassroomId,
        ["saintName"] = WorkbookField.SaintName, ["surnameAndMiddleName"] = WorkbookField.SurnameAndMiddleName,
        ["givenName"] = WorkbookField.GivenName, ["dateOfBirth"] = WorkbookField.DateOfBirth,
        ["academicYearId"] = WorkbookField.AcademicYearId, ["academicYearName"] = WorkbookField.AcademicYearName,
        ["classCode"] = WorkbookField.ClassCode, ["name"] = WorkbookField.Name,
        ["divisionId"] = WorkbookField.DivisionId, ["divisionName"] = WorkbookField.DivisionName
    };

    private readonly IReadOnlyDictionary<(WorkbookScreen Screen, bool Import), IReadOnlyList<CatalogWorkbookTemplate>> bundles;

    public PublishedWorkbookTemplates(IEnumerable<CatalogImportDeploymentBundle> overrides)
    {
        var supplied = overrides.ToDictionary(bundle => bundle.Screen, StringComparer.Ordinal);
        if (supplied.Keys.Any(screen => screen is not ("catechists" or "classrooms")))
            throw WorkbookTemplateXml.Invalid();
        bundles = Enum.GetValues<WorkbookScreen>().SelectMany(screen => new[] { true, false }
            .Select(import => (Screen: screen, Import: import)))
            .ToDictionary(pair => pair, pair => ReadBundle(pair.Screen, pair.Import, supplied));
    }

    public IReadOnlyList<CatalogWorkbookTemplate> List(WorkbookScreen screen, bool import) => bundles[(screen, import)];

    public CatalogWorkbookTemplate? Find(WorkbookScreen screen, bool import, string id) =>
        List(screen, import).SingleOrDefault(template => template.Id == id);

    private static IReadOnlyList<CatalogWorkbookTemplate> ReadBundle(WorkbookScreen screen, bool import,
        Dictionary<string, CatalogImportDeploymentBundle> supplied)
    {
        var screenName = screen == WorkbookScreen.Catechists ? "catechists" : "classrooms";
        var direction = import ? "import" : "export";
        var prefix = $"EYMManagement.Workbook.{screen}.{direction}.";
        var assembly = typeof(PublishedWorkbookTemplates).Assembly;
        using var stream = assembly.GetManifestResourceStream(prefix + "schema.xsd") ?? throw WorkbookTemplateXml.Invalid();
        using var reader = new StreamReader(stream);
        var schema = reader.ReadToEnd();
        var documents = import && supplied.TryGetValue(screenName, out var configured) ? configured.Templates
            : assembly.GetManifestResourceNames()
                .Where(name => name.StartsWith(prefix, StringComparison.Ordinal) && name.EndsWith(".xml", StringComparison.Ordinal))
                .Select(name =>
                {
                    using var resource = assembly.GetManifestResourceStream(name)!;
                    using var buffer = new MemoryStream();
                    resource.CopyTo(buffer);
                    return (ReadOnlyMemory<byte>)buffer.ToArray();
                }).ToArray();
        if (documents.Count is < 2 or > 16)
            throw WorkbookTemplateXml.Invalid();
        var parsed = documents.Select(xml => Parse(screen, screenName, direction, import, xml, schema)).ToArray();
        if (parsed.Count(template => template.IsDefault) != 1 || parsed.Select(template => template.Id).Distinct().Count() != parsed.Length)
            throw WorkbookTemplateXml.Invalid();
        if (!import)
        {
            WorkbookField[] defaultFields = screen == WorkbookScreen.Catechists
                ? [WorkbookField.SaintName, WorkbookField.SurnameAndMiddleName, WorkbookField.GivenName]
                : [WorkbookField.AcademicYearName, WorkbookField.ClassCode, WorkbookField.Name, WorkbookField.DivisionName];
            if (!parsed.Single(template => template.IsDefault).Columns.Select(column => column.Field).ToHashSet().SetEquals(defaultFields))
                throw WorkbookTemplateXml.Invalid();
        }
        return parsed.OrderByDescending(template => template.IsDefault).ThenBy(template => template.Id, StringComparer.Ordinal).ToArray();
    }

    private static CatalogWorkbookTemplate Parse(WorkbookScreen screen, string screenName, string direction, bool import,
        ReadOnlyMemory<byte> xml, string schema)
    {
        var root = WorkbookTemplateXml.Load(xml, schema, direction + "Template").Root!;
        var id = Read(root, "id");
        var label = Read(root, "label");
        if (Read(root, "schemaVersion") != "1" || Read(root, "screen") != screenName ||
            id.Length > 48 || !Regex.IsMatch(id, @"\A[a-z0-9]+(?:-[a-z0-9]+)*\z") || !ValidText(label, 80))
            throw WorkbookTemplateXml.Invalid();

        var layoutNode = root.Element("layout")!;
        var sheet = Read(layoutNode, "sheet");
        var title = layoutNode.Element("title")!.Value;
        var subtitle = layoutNode.Element("subtitle")!.Value;
        var font = Read(layoutNode, "fontFamily");
        if (!ValidText(sheet, 31) || sheet.IndexOfAny([':', '\\', '/', '?', '*', '[', ']']) >= 0 ||
            !ValidText(title, 120) || !ValidText(subtitle, 200) || !ValidText(font, 64))
            throw WorkbookTemplateXml.Invalid();
        var layout = new ChildImportLayout(sheet, Number(layoutNode, "headerRow", 3, 100), font,
            Number(layoutNode, "fontSize", 8, 48), Boolean(layoutNode, "bold"), Boolean(layoutNode, "italic"), title, subtitle);

        var (permitted, required, key) = Mapping(screen, import);
        var columns = root.Element("columns")!.Elements("column").Select(column =>
        {
            var header = Read(column, "header");
            var blank = column.Attribute("blank")?.Value ?? "preserve";
            if (!Fields.TryGetValue(Read(column, "field"), out var field) || !permitted.Contains(field) ||
                !ValidText(header, 100) || blank is not ("preserve" or "clear") ||
                blank == "clear" && field != WorkbookField.SaintName)
                throw WorkbookTemplateXml.Invalid();
            return new WorkbookColumn(Number(column, "index", 1, 64), field, header, blank == "clear");
        }).OrderBy(column => column.Index).ToArray();
        if (columns.Select(column => column.Index).Distinct().Count() != columns.Length ||
            columns.Select(column => column.Field).Distinct().Count() != columns.Length ||
            columns.Select(column => column.Header).Distinct(StringComparer.Ordinal).Count() != columns.Length ||
            required.Except(columns.Select(column => column.Field)).Any())
            throw WorkbookTemplateXml.Invalid();

        string? defaultMode = null;
        string[] allowedModes = [];
        if (import)
        {
            var modes = root.Element("writeModes")!;
            defaultMode = Read(modes, "default");
            allowedModes = modes.Elements("mode").Select(mode => mode.Value).ToArray();
            if (!Fields.TryGetValue(Read(modes, "keyField"), out var keyField) || keyField != key ||
                allowedModes.Distinct(StringComparer.Ordinal).Count() != allowedModes.Length ||
                allowedModes.Any(mode => !ChildImportModes.All.Contains(mode)) || !allowedModes.Contains(defaultMode))
                throw WorkbookTemplateXml.Invalid();
        }

        return new CatalogWorkbookTemplate(screen, id, label, WorkbookTemplateXml.Revision($"EYM/{screenName}-{direction}/1\n", xml),
            Boolean(root, "isDefault"), layout, columns, defaultMode, allowedModes);
    }

    private static (WorkbookField[] Permitted, WorkbookField[] Required, WorkbookField Key) Mapping(WorkbookScreen screen, bool import)
    {
        if (screen == WorkbookScreen.Catechists)
        {
            WorkbookField[] fields = [WorkbookField.CatechistId, WorkbookField.SurnameAndMiddleName, WorkbookField.GivenName, WorkbookField.DateOfBirth];
            return ([.. fields, WorkbookField.SaintName], import ? fields : [], WorkbookField.CatechistId);
        }

        WorkbookField[] classrooms = [WorkbookField.ClassroomId, WorkbookField.AcademicYearId, WorkbookField.ClassCode,
            WorkbookField.Name, WorkbookField.DivisionId];
        return (import ? classrooms : [.. classrooms, WorkbookField.AcademicYearName, WorkbookField.DivisionName],
            import ? classrooms : [], WorkbookField.ClassroomId);
    }

    private static string Read(XElement element, string name) => element.Attribute(name)?.Value ?? "";

    private static bool ValidText(string value, int max) =>
        !string.IsNullOrWhiteSpace(value) && value.Length <= max && value.Trim().Length == value.Length && !value.Any(char.IsControl);

    private static int Number(XElement element, string name, int min, int max) =>
        int.TryParse(Read(element, name), NumberStyles.None, CultureInfo.InvariantCulture, out var value) && value >= min && value <= max
            ? value : throw WorkbookTemplateXml.Invalid();

    private static bool Boolean(XElement element, string name) => Read(element, name) switch
    {
        "true" => true,
        "false" => false,
        _ => throw WorkbookTemplateXml.Invalid()
    };
}
