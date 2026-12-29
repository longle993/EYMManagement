using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record GetCatechistAttendanceQuery(string Month, Guid Id) : IRequest<CatechistAttendanceDto>;

public sealed record ListCatechistAttendanceQuery(string Month, Guid? CatechistId, Guid? ScheduleId,
    DateOnly? LessonDate, int? Page, int? PageSize) : IRequest<PageFiltered<CatechistAttendanceDto>>;

internal sealed class ListCatechistAttendanceValidator : AbstractValidator<ListCatechistAttendanceQuery>
{
    public ListCatechistAttendanceValidator()
    {
        RuleFor(query => query.CatechistId).NotEqual(Guid.Empty);
        RuleFor(query => query.ScheduleId).NotEqual(Guid.Empty);
        this.CatalogPage(query => query.Page, query => query.PageSize);
    }
}

internal sealed class CatechistAttendanceQueries(ICatechistAttendanceStore store)
    : IRequestHandler<GetCatechistAttendanceQuery, CatechistAttendanceDto>,
      IRequestHandler<ListCatechistAttendanceQuery, PageFiltered<CatechistAttendanceDto>>
{
    public async Task<CatechistAttendanceDto> Handle(GetCatechistAttendanceQuery query, CancellationToken ct) =>
        await store.GetAsync(AttendanceMonth.Parse(query.Month), query.Id, ct)
        ?? throw new CatalogException("resource_not_found");

    public Task<PageFiltered<CatechistAttendanceDto>> Handle(ListCatechistAttendanceQuery query, CancellationToken ct) =>
        store.ListAsync(AttendanceMonth.Parse(query.Month),
            new CatechistAttendanceFilters(query.CatechistId, query.ScheduleId, query.LessonDate),
            CatalogPageValidation.Resolve(query.Page, query.PageSize), ct);
}
