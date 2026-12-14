using Microsoft.AspNetCore.Mvc;
using Microsoft.OpenApi;

namespace EYMManagement.Api.Catalog;

internal sealed class CatalogPageRequest
{
    [FromQuery(Name = "page")]
    public int? Page { get; init; }

    [FromQuery(Name = "pageSize")]
    public int? PageSize { get; init; }
}

internal static class CatalogQuerySchema
{
    public static RouteHandlerBuilder WithUuidQueries(this RouteHandlerBuilder builder, params string[] names) =>
        builder.AddOpenApiOperationTransformer((operation, _, _) =>
        {
            foreach (var name in names)
            {
                if (operation.Parameters?.SingleOrDefault(parameter => parameter.Name == name) is OpenApiParameter parameter)
                    parameter.Schema = new OpenApiSchema { Type = JsonSchemaType.String, Format = "uuid" };
            }

            return Task.CompletedTask;
        });
}
