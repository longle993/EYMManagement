using EYMManagement.Api.Security;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using MediatR;
using Microsoft.AspNetCore.Http.HttpResults;

namespace EYMManagement.Api.Catalog;

internal sealed class ChildEnrollmentEndpoints(ISender sender)
{
    public static void Map(RouteGroupBuilder catalog)
    {
        var group = catalog.MapGroup("/child-enrollments").WithTags("ChildEnrollments");
        group.MapGet("",
                [Permission(CatalogFunctions.ChildEnrollment, CatalogActions.View)]
                ([AsParameters] ChildEnrollmentFilters filters, [AsParameters] CatalogPageRequest page,
                    ChildEnrollmentEndpoints handler, CancellationToken ct) => handler.Page(filters, page, ct))
            .WithBearerContract()
            .CatalogProblems(400, 404, 503)
            .WithUuidQueries("childId", "classroomId", "academicYearId")
            .WithYearReadScopeHeader();
        group.MapPut("/{childId:guid}/classrooms/{classroomId:guid}",
                [Permission(CatalogFunctions.ChildEnrollment, CatalogActions.Create)]
                ([AsParameters] EnrollChildRequest request, ChildEnrollmentEndpoints handler, CancellationToken ct) =>
                    handler.Enroll(request, ct))
            .WithBearerContract()
            .CatalogProblems(404, 409, 503);
        group.MapPost("/{enrollmentId:guid}/transfer",
                [Permission(CatalogFunctions.ChildEnrollment, CatalogActions.Update)]
                ([AsParameters] TransferChildEnrollmentRequest request, ChildEnrollmentEndpoints handler, CancellationToken ct) =>
                    handler.Transfer(request, ct))
            .WithBearerContract()
            .CatalogProblems(400, 404, 409, 415, 503);
        group.MapDelete("/{enrollmentId:guid}",
                [Permission(CatalogFunctions.ChildEnrollment, CatalogActions.Delete)]
                (Guid enrollmentId, ChildEnrollmentEndpoints handler, CancellationToken ct) =>
                    handler.Withdraw(enrollmentId, ct))
            .WithBearerContract()
            .CatalogProblems(404, 503);
    }

    public async Task<Ok<PageFiltered<ChildEnrollmentDto>>> Page(
        ChildEnrollmentFilters filters, CatalogPageRequest page, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new PageChildEnrollmentsQuery(
            ParseFilter(filters.ChildId, "childId"),
            ParseFilter(filters.ClassroomId, "classroomId"),
            ParseFilter(filters.AcademicYearId, "academicYearId"),
            page.Page, page.PageSize), ct));

    public async Task<Ok<ChildEnrollmentDto>> Enroll(EnrollChildRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new EnrollChildCommand(request.ChildId, request.ClassroomId), ct));

    public async Task<Ok<ChildEnrollmentDto>> Transfer(TransferChildEnrollmentRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(
            new TransferChildEnrollmentCommand(request.EnrollmentId, request.Body.ClassroomId), ct));

    public async Task<NoContent> Withdraw(Guid enrollmentId, CancellationToken ct)
    {
        await sender.Send(new WithdrawChildEnrollmentCommand(enrollmentId), ct);
        return TypedResults.NoContent();
    }

    private static Guid? ParseFilter(string[]? values, string field) =>
        CatalogQueryParser.ParseOptionalUuid(values, field, $"{field} must be a nonempty UUID.");
}
