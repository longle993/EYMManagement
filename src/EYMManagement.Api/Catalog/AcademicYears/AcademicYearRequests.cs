using Microsoft.AspNetCore.Mvc;

namespace EYMManagement.Api.Catalog;

internal sealed record AcademicYearCreateBody(
    string? Name, DateOnly? StartDate, DateOnly? EndDate, bool? IsCurrent = null);
internal sealed record AcademicYearUpdateBody(
    string? Name, DateOnly? StartDate, DateOnly? EndDate, bool? IsCurrent = null);

internal sealed class AcademicYearCreateRequest
{
    [FromBody]
    public required AcademicYearCreateBody Body { get; init; }
}

internal sealed class AcademicYearUpdateRequest
{
    [FromRoute(Name = "id")]
    public Guid Id { get; init; }

    [FromBody]
    public required AcademicYearUpdateBody Body { get; init; }
}
