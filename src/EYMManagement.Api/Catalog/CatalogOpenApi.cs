using Microsoft.OpenApi;

namespace EYMManagement.Api.Catalog;

internal static class CatalogOpenApi
{
    private static readonly Dictionary<Type, string[]> RequiredBodyFields = new()
    {
        [typeof(ChildBody)] = ["surnameAndMiddleName", "givenName", "dateOfBirth"],
        [typeof(CatechistBody)] = ["surnameAndMiddleName", "givenName", "dateOfBirth"],
        [typeof(CatechistAssignmentBody)] = ["classroomId", "catechistId"]
    };

    public static void AddCatalogOpenApi(this IServiceCollection services) => services.AddOpenApi(options =>
    {
        options.AddDocumentTransformer((document, _, _) =>
        {
            document.Components ??= new OpenApiComponents();
            document.Components.SecuritySchemes ??= new Dictionary<string, IOpenApiSecurityScheme>();
            document.Components.SecuritySchemes["Bearer"] = new OpenApiSecurityScheme
            {
                Type = SecuritySchemeType.Http,
                Scheme = "bearer",
                BearerFormat = "JWT"
            };
            document.Security =
            [
                new OpenApiSecurityRequirement { [new OpenApiSecuritySchemeReference("Bearer", document)] = [] }
            ];
            return Task.CompletedTask;
        });
        // Runtime binding stays nullable so omitted fields reach field validation; the document still states them.
        options.AddSchemaTransformer((schema, context, _) =>
        {
            if (RequiredBodyFields.TryGetValue(context.JsonTypeInfo.Type, out var required))
                schema.Required = new HashSet<string>(required, StringComparer.Ordinal);

            return Task.CompletedTask;
        });
    });

    /// <summary>Publishes the <c>Location</c> header of a <c>201 Created</c> response.</summary>
    public static RouteHandlerBuilder WithLocationHeader(this RouteHandlerBuilder builder) =>
        builder.AddOpenApiOperationTransformer((operation, _, _) =>
        {
            if (operation.Responses?.TryGetValue("201", out var response) == true && response is OpenApiResponse created)
            {
                created.Headers ??= new Dictionary<string, IOpenApiHeader>();
                created.Headers["Location"] = new OpenApiHeader
                {
                    Description = "The URL of the created resource.",
                    Schema = new OpenApiSchema { Type = JsonSchemaType.String }
                };
            }

            return Task.CompletedTask;
        });
}
