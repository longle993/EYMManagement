using System.Security.Claims;
using EYMManagement.Api.Security;
using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using MediatR;
using Microsoft.AspNetCore.Http.HttpResults;

namespace EYMManagement.Api.Catalog;

internal sealed class ClassroomEndpoints(
    ISender sender,
    IAccessPolicyReader policy,
    IHttpContextAccessor http)
{
    private const string Collection = "/classrooms";

    public static void Map(RouteGroupBuilder catalog)
    {
        var group = catalog.MapGroup(Collection).WithTags("Classrooms");
        group.MapGet("",
            [Permission(CatalogFunctions.Class, CatalogActions.View)]
            ([AsParameters] ClassroomListRequest request, ClassroomEndpoints handler, CancellationToken ct) => handler.Handler(request, ct))
            .CatalogProblems(400, 404, 503)
            .WithUuidQueries("academicYearId")
            .WithYearReadScopeHeader();
        group.MapGet("/paged",
            [Permission(CatalogFunctions.Class, CatalogActions.View)]
            ([AsParameters] ClassroomListRequest request, [AsParameters] CatalogPageRequest page, [AsParameters] ClassroomPageFilterRequest filter, ClassroomEndpoints handler, CancellationToken ct) =>
                handler.Page(request, page, filter, ct))
            .CatalogProblems(400, 404, 503)
            .WithUuidQueries("academicYearId", "divisionId")
            .WithYearReadScopeHeader();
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
        group.MapPost("/bulk-delete",
            [Permission(CatalogFunctions.Class, CatalogActions.Delete)]
            ([AsParameters] CatalogBulkDeleteRequest request, ClassroomEndpoints handler, CancellationToken ct) =>
                handler.BulkDelete(request, ct))
            .CatalogProblems(400, 404, 409, 415, 503)
            .WithBulkDeleteOutcomeHeader();
        group.MapDelete("/{id:guid}",
            [Permission(CatalogFunctions.Class, CatalogActions.Delete)]
            ([AsParameters] CatalogIdRequest request, ClassroomEndpoints handler, CancellationToken ct) => handler.Delete(request, ct))
            .CatalogProblems(404, 409, 503);
    }

    public async Task<Ok<IReadOnlyList<ClassroomDto>>> Handler(ClassroomListRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new ListClassroomsQuery(AcademicYearFilter(request.AcademicYearId)), ct));

    public async Task<Ok<PageFiltered<ClassroomDto>>> Page(
        ClassroomListRequest request,
        CatalogPageRequest page,
        ClassroomPageFilterRequest filter,
        CancellationToken ct)
    {
        var year = AcademicYearFilter(request.AcademicYearId);
        var division = CatalogQueryParser.ParseOptionalUuid(
            filter.DivisionId, "divisionId", "The division filter must be a nonempty ID.");
        var sort = ParseSort(filter.Sort);

        if (sort is ClassroomSort.AcademicYearAsc or ClassroomSort.AcademicYearDesc)
            await RequireGrantAsync(CatalogFunctions.AcademicYear, CatalogActions.View, ct);
        else if (sort is ClassroomSort.DivisionAsc or ClassroomSort.DivisionDesc)
            await RequireGrantAsync(CatalogFunctions.Division, CatalogActions.View, ct);

        return TypedResults.Ok(await sender.Send(
            new PageClassroomsQuery(year, page.Page, page.PageSize, division, filter.Q, sort), ct));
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

    public async Task<NoContent> BulkDelete(CatalogBulkDeleteRequest request, CancellationToken ct)
    {
        await sender.Send(new BulkDeleteClassroomsCommand(request.Body.Ids), ct);
        return TypedResults.NoContent();
    }

    public async Task<NoContent> Delete(CatalogIdRequest request, CancellationToken ct)
    {
        await sender.Send(new DeleteClassroomCommand(request.Id), ct);
        return TypedResults.NoContent();
    }

    private async Task RequireGrantAsync(string function, string action, CancellationToken ct)
    {
        var userIdValue = http.HttpContext?.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!Guid.TryParse(userIdValue, out var accountId))
            throw new CatalogException("forbidden");

        if (!await policy.HasGrantAsync(accountId, function, action, ct))
            throw new CatalogException("forbidden");
    }

    private static ClassroomSort? ParseSort(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
            return null;

        return value.Trim() switch
        {
            "code-asc" => ClassroomSort.CodeAsc,
            "code-desc" => ClassroomSort.CodeDesc,
            "name-asc" => ClassroomSort.NameAsc,
            "name-desc" => ClassroomSort.NameDesc,
            "academic-year-asc" => ClassroomSort.AcademicYearAsc,
            "academic-year-desc" => ClassroomSort.AcademicYearDesc,
            "division-asc" => ClassroomSort.DivisionAsc,
            "division-desc" => ClassroomSort.DivisionDesc,
            _ => throw CatalogException.Validation("sort", "The sort option is not supported.")
        };
    }

    private static Guid? AcademicYearFilter(string[]? values) =>
        CatalogQueryParser.ParseOptionalUuid(
            values, "academicYearId", "The academic year filter must be a nonempty ID.");
}
