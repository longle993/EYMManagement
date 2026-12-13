using Microsoft.AspNetCore.Mvc;

namespace EYMManagement.Api.Catalog;

internal sealed record CatechistBody(
    string? SaintName, string? SurnameAndMiddleName, string? GivenName, DateOnly? DateOfBirth);

internal sealed class CatechistCreateRequest
{
    [FromBody]
    public required CatechistBody Body { get; init; }
}

internal sealed class CatechistUpdateRequest
{
    [FromRoute(Name = "id")]
    public Guid Id { get; init; }

    [FromBody]
    public required CatechistBody Body { get; init; }
}
