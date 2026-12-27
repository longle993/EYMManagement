using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
using EYMManagement.Domain.Catalog;

namespace EYMManagement.Application.Catalog;

internal static class AcademicYearRules
{
    public static async Task RequireGrantsAsync(
        ICurrentActor actor,
        IAccessPolicyReader access,
        CancellationToken ct,
        params string[] actions)
    {
        if (!Guid.TryParse(actor.Id, out var accountId))
            throw new CatalogException("forbidden");

        foreach (var action in actions)
        {
            if (!await access.HasGrantAsync(accountId, CatalogFunctions.AcademicYear, action, ct))
                throw new CatalogException("forbidden");
        }
    }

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

    public static async Task ClearDifferentCurrentAsync(
        ICatalogRepository<AcademicYear> years,
        IUnitOfWork unitOfWork,
        Guid targetId,
        CancellationToken ct)
    {
        var previous = await years.FirstOrDefaultForUpdateAsync(
            candidate => candidate.IsCurrent && candidate.Id != targetId, ct);
        if (previous is null)
            return;

        previous.ClearCurrent();
        years.Update(previous);
        await unitOfWork.SaveChangesAsync(ct);
    }
}
