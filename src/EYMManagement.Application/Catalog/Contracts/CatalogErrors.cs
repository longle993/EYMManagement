using EYMManagement.Domain.Catalog;

namespace EYMManagement.Application.Catalog;

public sealed class CatalogException(string code, Exception? innerException = null) : Exception(code, innerException)
{
    public string Code { get; } = code;
    public IReadOnlyDictionary<string, string[]>? Errors { get; private init; }
    public LessonWindow? Conflict { get; private init; }
    public string? BulkDeleteOutcome { get; private init; }

    internal static CatalogException LessonOverlap(LessonWindow conflict) =>
        new("lesson_schedule_overlap") { Conflict = conflict };

    internal static CatalogException BulkDeleteRolledBack(Exception innerException) =>
        new("server_error", innerException) { BulkDeleteOutcome = "rolled-back" };

    public static CatalogException Validation(string field, string message) =>
        Validation(new Dictionary<string, string[]> { [field] = [message] });

    internal static CatalogException Validation(IReadOnlyDictionary<string, string[]> errors) =>
        new("validation_failed") { Errors = errors };
}
