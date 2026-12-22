using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListLessonSchedulesQuery(int? Page, int? PageSize)
    : IRequest<PageFiltered<LessonScheduleSummary>>;

public sealed record GetLessonScheduleQuery(Guid Id) : IRequest<LessonScheduleDetail>;

internal sealed class ListLessonSchedulesValidator : AbstractValidator<ListLessonSchedulesQuery>
{
    public ListLessonSchedulesValidator() => this.CatalogPage(x => x.Page, x => x.PageSize);
}

internal sealed class LessonScheduleQueryHandler(ILessonScheduleStore store)
    : IRequestHandler<ListLessonSchedulesQuery, PageFiltered<LessonScheduleSummary>>,
      IRequestHandler<GetLessonScheduleQuery, LessonScheduleDetail>
{
    public Task<PageFiltered<LessonScheduleSummary>> Handle(ListLessonSchedulesQuery query, CancellationToken ct) =>
        store.ListAsync(CatalogPageValidation.Resolve(query.Page, query.PageSize), ct);

    public async Task<LessonScheduleDetail> Handle(GetLessonScheduleQuery query, CancellationToken ct) =>
        await store.GetAsync(query.Id, ct) ?? throw new CatalogException("resource_not_found");
}
