using Microsoft.AspNetCore.Mvc;

namespace EYMManagement.Api.Catalog;

internal sealed record AcademicYearCreateBody(string? Name, DateOnly? StartDate, DateOnly? EndDate);
internal sealed record AcademicYearUpdateBody(string? Name, DateOnly? StartDate, DateOnly? EndDate);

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
