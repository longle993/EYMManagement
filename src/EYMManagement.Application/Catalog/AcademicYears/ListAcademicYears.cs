using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListAcademicYearsQuery : IRequest<IReadOnlyList<AcademicYearDto>>;

internal sealed class ListAcademicYearsHandler(ICatalogRepository<AcademicYear> years)
    : IRequestHandler<ListAcademicYearsQuery, IReadOnlyList<AcademicYearDto>>
{
    private static readonly Expression<Func<AcademicYear, AcademicYearDto>> Projection =
        year => new AcademicYearDto(year.Id, year.Name, year.StartDate, year.EndDate);

    public Task<IReadOnlyList<AcademicYearDto>> Handle(ListAcademicYearsQuery query, CancellationToken ct) =>
        years.ListAsync(year => true, year => year.NameKey, year => year.Id, year => year.Id, Projection, ct);
}
