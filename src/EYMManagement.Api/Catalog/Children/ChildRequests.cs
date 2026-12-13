using Microsoft.AspNetCore.Mvc;

namespace EYMManagement.Api.Catalog;

internal sealed record ChildBody(
    string? SaintName, string? SurnameAndMiddleName, string? GivenName, DateOnly? DateOfBirth, string? ParentPhone);

internal sealed class ChildCreateRequest
{
    [FromBody]
    public required ChildBody Body { get; init; }
}

internal sealed class ChildUpdateRequest
{
    [FromRoute(Name = "id")]
    public Guid Id { get; init; }

    [FromBody]
    public required ChildBody Body { get; init; }
}
