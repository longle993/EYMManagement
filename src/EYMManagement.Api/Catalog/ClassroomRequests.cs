using Microsoft.AspNetCore.Mvc;

namespace EYMManagement.Api.Catalog;

internal sealed record ClassroomCreateBody(Guid? AcademicYearId, string? ClassCode, string? Name, Guid? DivisionId);
internal sealed record ClassroomUpdateBody(string? Name, Guid? DivisionId);

internal sealed class ClassroomCreateRequest
{
    [FromBody]
    public required ClassroomCreateBody Body { get; init; }
}

internal sealed class ClassroomUpdateRequest
{
    [FromRoute(Name = "id")]
    public Guid Id { get; init; }

    [FromBody]
    public required ClassroomUpdateBody Body { get; init; }
}

internal sealed class ClassroomListRequest
{
    [FromQuery(Name = "academicYearId")]
    public string[]? AcademicYearId { get; init; }
}
