using EYMManagement.Application.Catalog;
using EYMManagement.Infrastructure.Catalog.Workbook;

namespace EYMManagement.Infrastructure.Catalog.Children.Import;

internal sealed class ChildImportBlankWriter : IChildImportBlankWriter
{
    public byte[] Write(PublishedImportTemplate template) =>
        WorkbookSheetWriter.WriteBlank(template.Layout, template.Columns.Select(column =>
            (column.Index, column.Header, column.Field switch
            {
                ChildImportField.DateOfBirth => 1u,
                ChildImportField.ChildId or ChildImportField.ParentPhone => 2u,
                _ => 0u
            })).ToArray());
}
