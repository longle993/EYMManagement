using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record PageChildEnrollmentsQuery(
    Guid? ChildId, Guid? ClassroomId, Guid? AcademicYearId, int? Page, int? PageSize)
    : IRequest<PageFiltered<ChildEnrollmentDto>>;

internal sealed class PageChildEnrollmentsValidator : AbstractValidator<PageChildEnrollmentsQuery>
{
    public PageChildEnrollmentsValidator() => this.CatalogPage(query => query.Page, query => query.PageSize);
}

internal sealed class PageChildEnrollmentsHandler(
    ICatalogRepository<ChildEnrollment> enrollments,
    IYearReadScope yearReadScope) : IRequestHandler<PageChildEnrollmentsQuery, PageFiltered<ChildEnrollmentDto>>
{
    public async Task<PageFiltered<ChildEnrollmentDto>> Handle(PageChildEnrollmentsQuery query, CancellationToken ct)
    {
        var page = CatalogPageValidation.Resolve(query.Page, query.PageSize);
        var scope = await yearReadScope.ResolveAsync(ct);
        var filter = scope.ApplyOptionalFilter(query.AcademicYearId);
        if (filter.IsEmpty)
            return new PageFiltered<ChildEnrollmentDto>([], page.Number, page.Size, 0);

        var yearId = filter.AcademicYearId;
        return await enrollments.PageAsync(
            row => (yearId == null || row.AcademicYearId == yearId)
                && (query.ChildId == null || row.ChildId == query.ChildId)
                && (query.ClassroomId == null || row.ClassroomId == query.ClassroomId),
            row => row.AcademicYearId, row => row.ClassroomId, row => row.Id,
            ChildEnrollmentDto.Projection, page, ct);
    }
}
