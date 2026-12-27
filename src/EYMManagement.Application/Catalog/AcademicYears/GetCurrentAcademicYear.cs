using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record GetCurrentAcademicYearQuery : IRequest<AcademicYearDto>;

internal sealed class GetCurrentAcademicYearHandler(ICatalogRepository<AcademicYear> years)
    : IRequestHandler<GetCurrentAcademicYearQuery, AcademicYearDto>
{
    public async Task<AcademicYearDto> Handle(GetCurrentAcademicYearQuery query, CancellationToken ct) =>
        await years.FirstOrDefaultAsync(year => year.IsCurrent, AcademicYearDto.Projection, ct)
            ?? throw new CatalogException("current_academic_year_not_selected");
}
