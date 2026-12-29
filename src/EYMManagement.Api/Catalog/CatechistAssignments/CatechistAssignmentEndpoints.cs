using EYMManagement.Api.Security;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using MediatR;
using Microsoft.AspNetCore.Http.HttpResults;

namespace EYMManagement.Api.Catalog;

internal sealed class CatechistAssignmentEndpoints(ISender sender)
{
    private const string Collection = "/academic-years/{academicYearId:guid}/catechist-assignments";

    public static void Map(RouteGroupBuilder catalog)
    {
        catalog.MapGet("/catechist-assignments",
            [Permission(CatalogFunctions.CatechistAssignment, CatalogActions.View)]
            ([AsParameters] ScopedCatechistAssignmentListRequest request, CatechistAssignmentEndpoints handler, CancellationToken ct) =>
                handler.ListScoped(request, ct))
            .WithTags("CatechistAssignments")
            .CatalogProblems(400, 404, 503)
            .WithUuidQueries("classroomId", "catechistId")
            .WithYearReadScopeHeader();

        var group = catalog.MapGroup(Collection).WithTags("CatechistAssignments");
        group.MapGet("",
            [Permission(CatalogFunctions.CatechistAssignment, CatalogActions.View)]
            ([AsParameters] CatechistAssignmentListRequest request, CatechistAssignmentEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 404, 503)
            .WithUuidQueries("classroomId", "catechistId")
            .WithYearReadScopeHeader();
        group.MapGet("/paged",
            [Permission(CatalogFunctions.CatechistAssignment, CatalogActions.View)]
            ([AsParameters] CatechistAssignmentListRequest request, [AsParameters] CatalogPageRequest page, CatechistAssignmentEndpoints handler, CancellationToken ct) =>
                handler.Page(request, page, ct))
            .CatalogProblems(400, 404, 503)
            .WithUuidQueries("classroomId", "catechistId")
            .WithYearReadScopeHeader();
        group.MapPost("",
            [Permission(CatalogFunctions.CatechistAssignment, CatalogActions.Create)]
            ([AsParameters] CatechistAssignmentCreateRequest request, CatechistAssignmentEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 404, 409, 415, 503);
        group.MapDelete("/{classroomId:guid}/{catechistId:guid}",
            [Permission(CatalogFunctions.CatechistAssignment, CatalogActions.Delete)]
            ([AsParameters] CatechistAssignmentPairRequest request, CatechistAssignmentEndpoints handler, CancellationToken ct) => handler.Delete(request, ct))
            .CatalogProblems(400, 404, 503);
    }

    public async Task<Ok<IReadOnlyList<CatechistAssignmentDto>>> ListScoped(
        ScopedCatechistAssignmentListRequest request, CancellationToken ct)
    {
        var classroomId = SingleFilter(request.ClassroomId);
        var catechistId = SingleFilter(request.CatechistId);
        return TypedResults.Ok(await sender.Send(
            new ListScopedCatechistAssignmentsQuery(classroomId, catechistId), ct));
    }

    public async Task<Ok<IReadOnlyList<CatechistAssignmentDto>>> Handler(
        CatechistAssignmentListRequest request, CancellationToken ct)
    {
        var classroomId = SingleFilter(request.ClassroomId);
        var catechistId = SingleFilter(request.CatechistId);
        return TypedResults.Ok(await sender.Send(
            new ListCatechistAssignmentsQuery(request.AcademicYearId, classroomId, catechistId), ct));
    }

    public async Task<Ok<PageFiltered<CatechistAssignmentDto>>> Page(
        CatechistAssignmentListRequest request, CatalogPageRequest page, CancellationToken ct)
    {
        var classroomId = SingleFilter(request.ClassroomId);
        var catechistId = SingleFilter(request.CatechistId);
        return TypedResults.Ok(await sender.Send(new PageCatechistAssignmentsQuery(
            request.AcademicYearId, classroomId, catechistId, page.Page, page.PageSize), ct));
    }

    public async Task<NoContent> Handler(CatechistAssignmentCreateRequest request, CancellationToken ct)
    {
        await sender.Send(new CreateCatechistAssignmentCommand(
            request.AcademicYearId, request.Body.ClassroomId, request.Body.CatechistId), ct);
        return TypedResults.NoContent();
    }

    public async Task<NoContent> Delete(CatechistAssignmentPairRequest request, CancellationToken ct)
    {
        await sender.Send(new DeleteCatechistAssignmentCommand(
            request.AcademicYearId, request.ClassroomId, request.CatechistId), ct);
        return TypedResults.NoContent();
    }

    private static Guid? SingleFilter(string[]? values)
    {
        if (values is not { Length: > 0 })
            return null;

        if (values.Length != 1 || !Guid.TryParse(values[0], out var id))
            throw new CatalogException("binding_failed");

        return id;
    }
}
