using EYMManagement.Application.Catalog;
using MediatR;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.OpenApi;

namespace EYMManagement.Api.Catalog;

internal sealed class CatechistAssignmentEndpoints(ISender sender)
{
    private const string Collection = "/academic-years/{academicYearId:guid}/catechist-assignments";

    public static void Map(RouteGroupBuilder catalog)
    {
        var group = catalog.MapGroup(Collection).WithTags("CatechistAssignments");
        group.MapGet("", ([AsParameters] CatechistAssignmentListRequest request, CatechistAssignmentEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 404, 503)
            .AddOpenApiOperationTransformer((operation, _, _) =>
            {
                foreach (var name in new[] { "classroomId", "catechistId" })
                {
                    if (operation.Parameters?.SingleOrDefault(parameter => parameter.Name == name) is OpenApiParameter filter)
                        filter.Schema = new OpenApiSchema { Type = JsonSchemaType.String, Format = "uuid" };
                }

                return Task.CompletedTask;
            });
        group.MapPost("", ([AsParameters] CatechistAssignmentCreateRequest request, CatechistAssignmentEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 404, 409, 415, 503);
        group.MapDelete("/{classroomId:guid}/{catechistId:guid}", ([AsParameters] CatechistAssignmentPairRequest request, CatechistAssignmentEndpoints handler, CancellationToken ct) => handler.Delete(request, ct))
            .CatalogProblems(400, 404, 503);
    }

    public async Task<Ok<IReadOnlyList<CatechistAssignmentDto>>> Handler(
        CatechistAssignmentListRequest request, CancellationToken ct)
    {
        var classroomId = SingleFilter(request.ClassroomId);
        var catechistId = SingleFilter(request.CatechistId);
        return TypedResults.Ok(await sender.Send(
            new ListCatechistAssignmentsQuery(request.AcademicYearId, classroomId, catechistId), ct));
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
