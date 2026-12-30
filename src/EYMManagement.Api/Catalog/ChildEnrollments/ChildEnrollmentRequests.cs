using Microsoft.AspNetCore.Mvc;

namespace EYMManagement.Api.Catalog;

internal sealed record ChildEnrollmentTransferBody(Guid? ClassroomId);

internal sealed class ChildEnrollmentFilters
{
    [FromQuery(Name = "childId")]
    public string[]? ChildId { get; init; }

    [FromQuery(Name = "classroomId")]
    public string[]? ClassroomId { get; init; }

    [FromQuery(Name = "academicYearId")]
    public string[]? AcademicYearId { get; init; }
}

internal sealed class EnrollChildRequest
{
    [FromRoute(Name = "childId")]
    public Guid ChildId { get; init; }

    [FromRoute(Name = "classroomId")]
    public Guid ClassroomId { get; init; }
}

internal sealed class TransferChildEnrollmentRequest
{
    [FromRoute(Name = "enrollmentId")]
    public Guid EnrollmentId { get; init; }

    [FromBody]
    public required ChildEnrollmentTransferBody Body { get; init; }
}
