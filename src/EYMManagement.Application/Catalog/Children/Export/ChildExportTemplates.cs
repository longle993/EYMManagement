using MediatR;

namespace EYMManagement.Application.Catalog;

public enum ChildExportField
{
    ChildId,
    SaintName,
    SurnameAndMiddleName,
    GivenName,
    DateOfBirth,
    ParentPhone
}

public sealed record ChildExportColumn(int Index, ChildExportField Field, string Header);

public sealed record ChildExportLayout(
    string Sheet, int HeaderRow, string FontFamily, int FontSize, bool Bold, bool Italic, string Title, string Subtitle);

public sealed record PublishedExportTemplate(
    string Id,
    string Label,
    string Revision,
    bool IsDefault,
    ChildExportLayout Layout,
    IReadOnlyList<ChildExportColumn> Columns);

public interface IChildExportTemplates
{
    IReadOnlyList<PublishedExportTemplate> List();
    PublishedExportTemplate? Find(string templateId);
}

public sealed record ExportTemplateItem(string Id, string Label, string Revision, bool IsDefault);

public sealed record ExportTemplateList(IReadOnlyList<ExportTemplateItem> Items);

public sealed record ListExportTemplatesQuery : IRequest<ExportTemplateList>;

internal sealed class ListExportTemplatesHandler(IChildExportTemplates templates)
    : IRequestHandler<ListExportTemplatesQuery, ExportTemplateList>
{
    public Task<ExportTemplateList> Handle(ListExportTemplatesQuery query, CancellationToken ct)
    {
        ct.ThrowIfCancellationRequested();
        IReadOnlyList<ExportTemplateItem> items = templates.List()
            .OrderByDescending(template => template.IsDefault)
            .ThenBy(template => template.Id, StringComparer.Ordinal)
            .Select(template => new ExportTemplateItem(template.Id, template.Label, template.Revision, template.IsDefault))
            .ToArray();
        return Task.FromResult(new ExportTemplateList(items));
    }
}
