using MediatR;

namespace EYMManagement.Application.Catalog;

public enum ChildImportField
{
    ChildId,
    SaintName,
    SurnameAndMiddleName,
    GivenName,
    DateOfBirth,
    ParentPhone
}

public enum ChildImportBlankPolicy
{
    Preserve,
    Clear
}

public sealed record ChildImportColumn(
    int Index, ChildImportField Field, string Header, ChildImportBlankPolicy Blank);

public sealed record ChildImportLayout(
    string Sheet, int HeaderRow, string FontFamily, int FontSize, bool Bold, bool Italic, string Title, string Subtitle);

public sealed record PublishedImportTemplate(
    string Id,
    string Label,
    string Revision,
    bool IsDefault,
    string DefaultMode,
    IReadOnlyList<string> AllowedModes,
    ChildImportLayout Layout,
    IReadOnlyList<ChildImportColumn> Columns);

public interface IChildImportTemplates
{
    IReadOnlyList<PublishedImportTemplate> List();
    PublishedImportTemplate? Find(string templateId);
}

public sealed record ImportTemplateItem(
    string Id, string Label, string Revision, bool IsDefault, IReadOnlyList<string> AllowedModes, string DefaultMode);

public sealed record ImportTemplateList(IReadOnlyList<ImportTemplateItem> Items);

public sealed record ListImportTemplatesQuery : IRequest<ImportTemplateList>;

internal sealed class ListImportTemplatesHandler(IChildImportTemplates templates)
    : IRequestHandler<ListImportTemplatesQuery, ImportTemplateList>
{
    public Task<ImportTemplateList> Handle(ListImportTemplatesQuery query, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        var items = templates.List()
            .OrderByDescending(template => template.IsDefault)
            .ThenBy(template => template.Id, StringComparer.Ordinal)
            .Select(template => new ImportTemplateItem(
                template.Id, template.Label, template.Revision, template.IsDefault, template.AllowedModes, template.DefaultMode))
            .ToArray();
        return Task.FromResult(new ImportTemplateList(items));
    }
}
