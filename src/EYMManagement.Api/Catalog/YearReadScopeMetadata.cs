using EYMManagement.Application.Catalog;
using Microsoft.OpenApi;

namespace EYMManagement.Api.Catalog;

internal static class YearReadScopeMetadata
{
    public const string HeaderName = "EYM-Year-Scope";

    public static RouteHandlerBuilder WithYearReadScopeHeader(this RouteHandlerBuilder builder) =>
        builder
            .AddEndpointFilter(async (invocationContext, next) =>
            {
                var result = await next(invocationContext);
                var scope = invocationContext.HttpContext.RequestServices.GetRequiredService<IYearReadScope>().Resolved;
                if (scope is not null && !invocationContext.HttpContext.Response.HasStarted)
                {
                    var headers = invocationContext.HttpContext.Response.Headers;
                    headers[HeaderName] = scope.ScopeMarker();
                    headers.CacheControl = "no-store";
                }

                return result;
            })
            .AddOpenApiOperationTransformer((operation, _, _) =>
            {
                if (operation.Responses?.TryGetValue("200", out var existing) == true && existing is OpenApiResponse ok)
                {
                    ok.Headers ??= new Dictionary<string, IOpenApiHeader>();
                    ok.Headers[HeaderName] = new OpenApiHeader
                    {
                        Description = "Effective academic-year read scope applied to this response ('all' or 'current-<sha256>').",
                        Schema = new OpenApiSchema { Type = JsonSchemaType.String }
                    };
                    ok.Headers["Cache-Control"] = new OpenApiHeader
                    {
                        Description = "Prevents caching of scoped read responses.",
                        Schema = new OpenApiSchema { Type = JsonSchemaType.String }
                    };
                }

                return Task.CompletedTask;
            });
}
