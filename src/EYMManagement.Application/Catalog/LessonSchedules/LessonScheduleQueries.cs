using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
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

public sealed record LessonScheduleRegistrationContext(Guid AcademicYearId);

public sealed record GetLessonScheduleRegistrationContextQuery : IRequest<LessonScheduleRegistrationContext>;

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

internal sealed class LessonScheduleQueryHandler(
    ILessonScheduleStore store, ICurrentActor actor, IAccessPolicyReader access, AttendanceRoster roster)
    : IRequestHandler<ListLessonSchedulesQuery, PageFiltered<LessonScheduleSummary>>,
      IRequestHandler<GetLessonScheduleQuery, LessonScheduleDetail>,
      IRequestHandler<GetLessonScheduleRegistrationContextQuery, LessonScheduleRegistrationContext>
{
    public async Task<PageFiltered<LessonScheduleSummary>> Handle(ListLessonSchedulesQuery query, CancellationToken ct)
    {
        var canCancel = Guid.TryParse(actor.Id, out var accountId) &&
            await access.HasGrantAsync(accountId, CatalogFunctions.LessonSchedule, CatalogActions.Cancel, ct);
        return await store.ListAsync(
            CatalogPageValidation.Resolve(query.Page, query.PageSize),
            new LessonSchedulePageFilter(query.Search, query.Status, query.Sort, canCancel),
            ct);
    }

    public Task<LessonScheduleRegistrationContext> Handle(
        GetLessonScheduleRegistrationContextQuery query, CancellationToken ct) =>
        roster.GetRegistrationContextAsync(ct);

    public async Task<LessonScheduleDetail> Handle(GetLessonScheduleQuery query, CancellationToken ct) =>
        await store.GetAsync(query.Id, ct) ?? throw new CatalogException("resource_not_found");
}
