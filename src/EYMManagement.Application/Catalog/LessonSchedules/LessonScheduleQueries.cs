using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListLessonSchedulesQuery(
    int? Page,
    int? PageSize,
    string? Search = null,
    LessonScheduleStatus? Status = null,
    LessonScheduleSort? Sort = null)
    : IRequest<PageFiltered<LessonScheduleSummary>>;

public sealed record GetLessonScheduleQuery(Guid Id) : IRequest<LessonScheduleDetail>;

internal sealed class ListLessonSchedulesValidator : AbstractValidator<ListLessonSchedulesQuery>
{
    private const int MaxSearchLength = 100;

    public ListLessonSchedulesValidator()
    {
        this.CatalogPage(x => x.Page, x => x.PageSize);
        RuleFor(x => x.Search)
            .Must(search => string.IsNullOrWhiteSpace(search) || search.Trim().Length <= MaxSearchLength)
            .WithMessage($"Search query cannot exceed {MaxSearchLength} characters.")
            .OverridePropertyName("q");
    }
}

internal sealed class LessonScheduleQueryHandler(ILessonScheduleStore store)
    : IRequestHandler<ListLessonSchedulesQuery, PageFiltered<LessonScheduleSummary>>,
      IRequestHandler<GetLessonScheduleQuery, LessonScheduleDetail>
{
    public Task<PageFiltered<LessonScheduleSummary>> Handle(ListLessonSchedulesQuery query, CancellationToken ct) =>
        store.ListAsync(
            CatalogPageValidation.Resolve(query.Page, query.PageSize),
            new LessonSchedulePageFilter(query.Search, query.Status, query.Sort),
            ct);

    public async Task<LessonScheduleDetail> Handle(GetLessonScheduleQuery query, CancellationToken ct) =>
        await store.GetAsync(query.Id, ct) ?? throw new CatalogException("resource_not_found");
}
