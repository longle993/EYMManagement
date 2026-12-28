using System.Linq.Expressions;
using EYMManagement.Domain.Catalog;

namespace EYMManagement.Application.Catalog;

public sealed record AcademicYearDto(Guid Id, string Name, DateOnly StartDate, DateOnly EndDate, bool IsCurrent)
{
    internal static readonly Expression<Func<AcademicYear, AcademicYearDto>> Projection =
        year => new AcademicYearDto(year.Id, year.Name, year.StartDate, year.EndDate, year.IsCurrent);

    internal static AcademicYearDto From(AcademicYear year) =>
        new(year.Id, year.Name, year.StartDate, year.EndDate, year.IsCurrent);
}
