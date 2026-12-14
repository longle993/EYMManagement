using EYMManagement.Api.Security;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using MediatR;
using Microsoft.AspNetCore.Http.HttpResults;

namespace EYMManagement.Api.Catalog;

internal sealed class ClassroomEndpoints(ISender sender)
{
    private const string Collection = "/classrooms";

    public static void Map(RouteGroupBuilder catalog)
    {
        var group = catalog.MapGroup(Collection).WithTags("Classrooms");
        group.MapGet("",
            [Permission(CatalogFunctions.Class, CatalogActions.View)]
            ([AsParameters] ClassroomListRequest request, ClassroomEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 503)
            .WithUuidQueries("academicYearId");
        group.MapGet("/paged",
            [Permission(CatalogFunctions.Class, CatalogActions.View)]
            ([AsParameters] ClassroomListRequest request, [AsParameters] CatalogPageRequest page, ClassroomEndpoints handler, CancellationToken ct) =>
                handler.Page(request, page, ct))
            .CatalogProblems(400, 503)
            .WithUuidQueries("academicYearId");
        group.MapGet("/{id:guid}",
            [Permission(CatalogFunctions.Class, CatalogActions.View)]
            ([AsParameters] CatalogIdRequest request, ClassroomEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(404, 503);
        group.MapPost("",
            [Permission(CatalogFunctions.Class, CatalogActions.Create)]
            ([AsParameters] ClassroomCreateRequest request, ClassroomEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 409, 415, 503);
        group.MapPut("/{id:guid}",
            [Permission(CatalogFunctions.Class, CatalogActions.Update)]
            ([AsParameters] ClassroomUpdateRequest request, ClassroomEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 404, 409, 415, 503);
        group.MapDelete("/{id:guid}",
            [Permission(CatalogFunctions.Class, CatalogActions.Delete)]
            ([AsParameters] CatalogIdRequest request, ClassroomEndpoints handler, CancellationToken ct) => handler.Delete(request, ct))
            .CatalogProblems(404, 409, 503);
    }

    public async Task<Ok<IReadOnlyList<ClassroomDto>>> Handler(ClassroomListRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new ListClassroomsQuery(AcademicYearFilter(request.AcademicYearId)), ct));

    public async Task<Ok<PageFiltered<ClassroomDto>>> Page(
        ClassroomListRequest request, CatalogPageRequest page, CancellationToken ct)
    {
        var year = AcademicYearFilter(request.AcademicYearId);
        return TypedResults.Ok(await sender.Send(new PageClassroomsQuery(year, page.Page, page.PageSize), ct));
    }

    public async Task<Ok<ClassroomDto>> Handler(CatalogIdRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new GetClassroomQuery(request.Id), ct));

    public async Task<Created<ClassroomDto>> Handler(ClassroomCreateRequest request, CancellationToken ct)
    {
        var result = await sender.Send(new CreateClassroomCommand(request.Body.AcademicYearId, request.Body.ClassCode, request.Body.Name, request.Body.DivisionId), ct);
        return TypedResults.Created($"/api/catalog{Collection}/{result.Id:D}", result);
    }

    public async Task<Ok<ClassroomDto>> Handler(ClassroomUpdateRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new UpdateClassroomCommand(request.Id, request.Body.Name, request.Body.DivisionId), ct));

    public async Task<NoContent> Delete(CatalogIdRequest request, CancellationToken ct)
    {
        await sender.Send(new DeleteClassroomCommand(request.Id), ct);
        return TypedResults.NoContent();
    }

    private static Guid? AcademicYearFilter(string[]? values)
    {
        if (values is not { Length: > 0 })
            return null;

        if (values.Length != 1 || !Guid.TryParse(values[0], out var id))
            throw new CatalogException("binding_failed");
        if (id == Guid.Empty)
            throw CatalogException.Validation("academicYearId", "The academic year filter must be a nonempty ID.");

        return id;
    }
}
