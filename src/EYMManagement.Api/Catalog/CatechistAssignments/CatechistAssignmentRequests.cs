using Microsoft.AspNetCore.Mvc;

namespace EYMManagement.Api.Catalog;

internal sealed record CatechistAssignmentBody(Guid? ClassroomId, Guid? CatechistId);

internal sealed class CatechistAssignmentListRequest
{
    [FromRoute(Name = "academicYearId")]
    public Guid AcademicYearId { get; init; }

    [FromQuery(Name = "classroomId")]
    public string[]? ClassroomId { get; init; }

    [FromQuery(Name = "catechistId")]
    public string[]? CatechistId { get; init; }
}

internal sealed class ScopedCatechistAssignmentListRequest
{
    [FromQuery(Name = "classroomId")]
    public string[]? ClassroomId { get; init; }

    [FromQuery(Name = "catechistId")]
    public string[]? CatechistId { get; init; }
}

internal sealed class CatechistAssignmentCreateRequest
{
    [FromRoute(Name = "academicYearId")]
    public Guid AcademicYearId { get; init; }

    [FromBody]
    public required CatechistAssignmentBody Body { get; init; }
}

internal sealed class CatechistAssignmentPairRequest
{
    [FromRoute(Name = "academicYearId")]
    public Guid AcademicYearId { get; init; }

    [FromRoute(Name = "classroomId")]
    public Guid ClassroomId { get; init; }

    [FromRoute(Name = "catechistId")]
    public Guid CatechistId { get; init; }
}
