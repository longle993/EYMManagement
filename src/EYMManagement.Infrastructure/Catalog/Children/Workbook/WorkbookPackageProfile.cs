namespace EYMManagement.Infrastructure.Catalog.Children.Workbook;

internal static class WorkbookPackageProfile
{
    internal const int CompressedLimit = 5 * 1024 * 1024;
    internal const int ExpandedLimit = 32 * 1024 * 1024;
    internal const int EntryLimit = 16 * 1024 * 1024;
    internal const int EntryCountLimit = 128;
    internal const int SheetLimit = 16;
    internal const int PopulatedRowLimit = 2000;
    internal const int XmlDepthLimit = 64;
    internal const int RowRecordLimit = 100_000;
    internal const int CellLimit = 100_000;
    internal const int TemplateByteLimit = 64 * 1024;
    internal const int TokenCharLimit = 2048;
    internal const string SpreadsheetMedia = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

    internal static readonly HashSet<string> RelationshipSuffixes = new(StringComparer.Ordinal)
    {
        "/officeDocument",
        "/worksheet",
        "/styles",
        "/theme",
        "/sharedStrings",
        "/calcChain",
        "/core-properties",
        "/extended-properties",
        "/custom-properties"
    };
}
