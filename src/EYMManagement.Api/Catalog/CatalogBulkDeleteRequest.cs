using Microsoft.AspNetCore.Mvc;

namespace EYMManagement.Api.Catalog;

internal sealed record CatalogBulkDeleteBody(Guid[]? Ids);

internal sealed class CatalogBulkDeleteRequest
{
    [FromBody]
    public required CatalogBulkDeleteBody Body { get; init; }
}
