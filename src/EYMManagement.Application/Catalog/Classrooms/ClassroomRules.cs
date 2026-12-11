using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;

namespace EYMManagement.Application.Catalog;

internal static class ClassroomRules
{
    public static async Task RequireDivisionAsync(
        ICatalogRepository<Division> divisions, Guid divisionId, CancellationToken ct)
    {
        if (!await divisions.AnyAsync(division => division.Id == divisionId, ct))
            throw CatalogException.Validation("divisionId", "The division does not exist.");
    }
}
