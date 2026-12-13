using EYMManagement.Application.Catalog;
using MediatR;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.OpenApi;

namespace EYMManagement.Api.Catalog;

internal sealed class ClassroomEndpoints(ISender sender)
{
    private const string Collection = "/classrooms";

    public static void Map(RouteGroupBuilder catalog)
    {
        var group = catalog.MapGroup(Collection).WithTags("Classrooms");
        group.MapGet("", ([AsParameters] ClassroomListRequest request, ClassroomEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 503)
            .AddOpenApiOperationTransformer((operation, _, _) =>
            {
                if (operation.Parameters?.SingleOrDefault(parameter => parameter.Name == "academicYearId") is OpenApiParameter year)
                    year.Schema = new OpenApiSchema { Type = JsonSchemaType.String, Format = "uuid" };
                return Task.CompletedTask;
            });
        group.MapGet("/{id:guid}", ([AsParameters] CatalogIdRequest request, ClassroomEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(404, 503);
        group.MapPost("", ([AsParameters] ClassroomCreateRequest request, ClassroomEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 409, 415, 503);
        group.MapPut("/{id:guid}", ([AsParameters] ClassroomUpdateRequest request, ClassroomEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 404, 409, 415, 503);
        group.MapDelete("/{id:guid}", ([AsParameters] CatalogIdRequest request, ClassroomEndpoints handler, CancellationToken ct) => handler.Delete(request, ct))
            .CatalogProblems(404, 409, 503);
    }

    public async Task<Ok<IReadOnlyList<ClassroomDto>>> Handler(ClassroomListRequest request, CancellationToken ct)
    {
        Guid? year = null;
        if (request.AcademicYearId is { Length: > 0 } values)
        {
            if (values.Length != 1 || !Guid.TryParse(values[0], out var id))
                throw new CatalogException("binding_failed");
            if (id == Guid.Empty)
                throw CatalogException.Validation("academicYearId", "The academic year filter must be a nonempty ID.");
            year = id;
        }

        return TypedResults.Ok(await sender.Send(new ListClassroomsQuery(year), ct));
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
}
