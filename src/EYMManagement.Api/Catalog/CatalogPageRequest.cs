using System.Globalization;
using EYMManagement.Application.Catalog;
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

internal sealed class PersonPageFilterRequest
{
    [FromQuery(Name = "q")]
    public string? Q { get; init; }

    [FromQuery(Name = "bornFrom")]
    public string? BornFrom { get; init; }

    [FromQuery(Name = "bornTo")]
    public string? BornTo { get; init; }

    [FromQuery(Name = "sort")]
    public string? Sort { get; init; }
}

internal sealed class ClassroomPageFilterRequest
{
    [FromQuery(Name = "q")]
    public string? Q { get; init; }

    [FromQuery(Name = "divisionId")]
    public string[]? DivisionId { get; init; }

    [FromQuery(Name = "sort")]
    public string? Sort { get; init; }
}

internal static class CatalogQueryParser
{
    public static DateOnly? ParseOptionalIsoDate(string? value, string field)
    {
        if (string.IsNullOrWhiteSpace(value))
            return null;

        if (!DateOnly.TryParseExact(value.Trim(), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsed))
            throw CatalogException.Validation(field, $"{field} must be a valid ISO calendar date (yyyy-MM-dd).");

        return parsed;
    }

    public static Guid? ParseOptionalUuid(string[]? values, string field, string emptyMessage)
    {
        if (values is not { Length: > 0 })
            return null;

        if (values.Length != 1 || !Guid.TryParse(values[0], out var id))
            throw new CatalogException("binding_failed");

        if (id == Guid.Empty)
            throw CatalogException.Validation(field, emptyMessage);

        return id;
    }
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

    public static RouteHandlerBuilder WithDateQueries(this RouteHandlerBuilder builder, params string[] names) =>
        builder.AddOpenApiOperationTransformer((operation, _, _) =>
        {
            foreach (var name in names)
            {
                if (operation.Parameters?.SingleOrDefault(parameter => parameter.Name == name) is OpenApiParameter parameter)
                    parameter.Schema = new OpenApiSchema { Type = JsonSchemaType.String, Format = "date" };
            }

            return Task.CompletedTask;
        });

    public static RouteHandlerBuilder WithBulkDeleteOutcomeHeader(this RouteHandlerBuilder builder) =>
        builder.AddOpenApiOperationTransformer((operation, _, _) =>
        {
            if (operation.Responses?.TryGetValue("500", out var existing) == true && existing is OpenApiResponse error)
            {
                error.Headers ??= new Dictionary<string, IOpenApiHeader>();
                error.Headers["Eym-Bulk-Delete-Outcome"] = new OpenApiHeader
                {
                    Description = "Present with value 'rolled-back' only when a pre-commit failure was explicitly rolled back.",
                    Schema = new OpenApiSchema { Type = JsonSchemaType.String }
                };
            }

            return Task.CompletedTask;
        });
}
