using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;

namespace EYMManagement.Application.Catalog;

internal static class AcademicYearRules
{
    public static async Task RejectConflictsAsync(
        ICatalogRepository<AcademicYear> years,
        Guid id,
        string nameKey,
        DateOnly startDate,
        DateOnly endDate,
        CancellationToken ct)
    {
        if (await years.AnyAsync(other => other.Id != id && other.NameKey == nameKey, ct))
            throw new CatalogException("duplicate_name");

        if (await years.AnyAsync(other => other.Id != id && other.StartDate <= endDate && startDate <= other.EndDate, ct))
            throw new CatalogException("overlapping_academic_year");
    }
}
