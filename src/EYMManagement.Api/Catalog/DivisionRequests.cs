using Microsoft.AspNetCore.Mvc;

namespace EYMManagement.Api.Catalog;

internal sealed record DivisionCreateBody(string? Name);
internal sealed record DivisionUpdateBody(string? Name);

internal sealed class DivisionCreateRequest
{
    [FromBody]
    public required DivisionCreateBody Body { get; init; }
}

internal sealed class DivisionUpdateRequest
{
    [FromRoute(Name = "id")]
    public Guid Id { get; init; }

    [FromBody]
    public required DivisionUpdateBody Body { get; init; }
}
