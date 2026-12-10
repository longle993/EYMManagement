using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Xunit;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class HttpContractTests
{
    private const string Divisions = "/api/catalog/divisions";
    private const string OpenApiDocument = "/openapi/v1.json";
    private const string PrivatePayload = "Private division payload";
    private const string InternalDatabaseError = "Internal database exception, SELECT from C:/catalog/private.db";

    [Theory]
    [InlineData("missing-body")]
    [InlineData("malformed-json")]
    [InlineData("wrong-json-field-type")]
    [InlineData("extra-field")]
    [InlineData("case-mismatched-field")]
    [InlineData("duplicate-field")]
    [InlineData("case-variant-duplicate-field")]
    [InlineData("wrong-media-type")]
    public async Task Invalid_request_bodies_return_generic_problems_and_leave_storage_unchanged(string testCase)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        using HttpContent? body = testCase switch
        {
            "missing-body" => null,
            "malformed-json" => Json($$"""{"name":"{{PrivatePayload}}"""),
            "wrong-json-field-type" => Json("""{"name":42}"""),
            "extra-field" => Json($$"""{"name":"{{PrivatePayload}}","extra":true}"""),
            "case-mismatched-field" => Json($$"""{"Name":"{{PrivatePayload}}"}"""),
            "duplicate-field" => Json($$"""{"name":"{{PrivatePayload}}","name":"Another value"}"""),
            "case-variant-duplicate-field" => Json($$"""{"name":"{{PrivatePayload}}","Name":"Another value"}"""),
            "wrong-media-type" => new StringContent($$"""{"name":"{{PrivatePayload}}"}""", Encoding.UTF8, "text/plain"),
            _ => throw new ArgumentOutOfRangeException(nameof(testCase))
        };

        using var response = await client.PostAsync(Divisions, body);

        var wrongMediaType = testCase == "wrong-media-type";
        var problem = await ReadProblemAsync(
            response,
            wrongMediaType ? HttpStatusCode.UnsupportedMediaType : HttpStatusCode.BadRequest,
            wrongMediaType ? "unsupported_media_type" : "binding_failed");
        Assert.DoesNotContain(PrivatePayload, problem.GetRawText(), StringComparison.Ordinal);
        using var list = await client.GetAsync(Divisions);
        Assert.Equal(HttpStatusCode.OK, list.StatusCode);
        Assert.Empty((await list.Content.ReadFromJsonAsync<JsonElement>()).EnumerateArray());
    }

    [Fact]
    public async Task Unexpected_save_failure_hides_internal_details_and_leaves_storage_unchanged()
    {
        using var fixture = new CatalogApiFactory();
        using var factory = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(new FailingSaveTimeProvider());
        }));
        using var client = factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            AllowAutoRedirect = false
        });
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", fixture.Issuer.Token());

        using var response = await client.PostAsJsonAsync(Divisions, new { name = PrivatePayload });

        var problem = await ReadProblemAsync(response, HttpStatusCode.InternalServerError, "server_error");
        Assert.DoesNotContain("Internal database exception", problem.GetRawText(), StringComparison.Ordinal);
        Assert.DoesNotContain("SELECT", problem.GetRawText(), StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("private.db", problem.GetRawText(), StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(PrivatePayload, problem.GetRawText(), StringComparison.Ordinal);
        using var list = await client.GetAsync(Divisions);
        Assert.Equal(HttpStatusCode.OK, list.StatusCode);
        Assert.Empty((await list.Content.ReadFromJsonAsync<JsonElement>()).EnumerateArray());
    }

    [Fact]
    public async Task Production_does_not_expose_the_openapi_document()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        using var response = await client.GetAsync(OpenApiDocument);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Development_openapi_documents_all_catalog_operations_and_bearer_requirements()
    {
        using var factory = new CatalogApiFactory(environment: "Development");
        using var client = factory.CreateAuthorizedClient();
        using var response = await client.GetAsync(OpenApiDocument);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var document = await response.Content.ReadFromJsonAsync<JsonElement>();

        var schemes = document.GetProperty("components").GetProperty("securitySchemes");
        var bearer = Assert.Single(schemes.EnumerateObject(), scheme =>
            scheme.Value.GetProperty("type").GetString() == "http" &&
            scheme.Value.TryGetProperty("scheme", out var name) &&
            string.Equals(name.GetString(), "bearer", StringComparison.OrdinalIgnoreCase));
        var paths = document.GetProperty("paths");
        foreach (var resource in new[] { "academic-years", "classrooms", "divisions" })
        {
            var collection = paths.GetProperty($"/api/catalog/{resource}");
            var detail = paths.GetProperty($"/api/catalog/{resource}/{{id}}");
            var list = collection.GetProperty("get");
            var read = detail.GetProperty("get");
            var create = collection.GetProperty("post");
            var update = detail.GetProperty("put");
            var delete = detail.GetProperty("delete");

            VerifyOperation(document, list, bearer.Name, "200", resource == "classrooms" ? ["400"] : []);
            VerifyOperation(document, read, bearer.Name, "200", ["404"]);
            VerifyOperation(document, create, bearer.Name, "201", ["400", "409", "415", "503"]);
            VerifyOperation(document, update, bearer.Name, "200", ["400", "404", "409", "415", "503"]);
            VerifyOperation(document, delete, bearer.Name, "204",
                resource == "classrooms" ? ["404", "503"] : ["404", "409", "503"]);

            if (resource == "classrooms")
                VerifyParameter(collection, list, "academicYearId", "query", required: false);

            foreach (var operation in new[] { read, update, delete })
                VerifyParameter(detail, operation, "id", "path", required: true);

            foreach (var operation in new[] { create, update })
            {
                var request = operation.GetProperty("requestBody");
                Assert.True(request.GetProperty("required").GetBoolean());
                Assert.True(request.GetProperty("content").GetProperty("application/json").TryGetProperty("schema", out _));
            }
        }
    }

    internal static async Task<JsonElement> ReadProblemAsync(HttpResponseMessage response, HttpStatusCode status, string code)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal((int)status, problem.GetProperty("status").GetInt32());
        Assert.Equal(code, problem.GetProperty("code").GetString());
        Assert.Equal($"/problems/{code}", problem.GetProperty("type").GetString());
        Assert.False(string.IsNullOrWhiteSpace(problem.GetProperty("title").GetString()));
        Assert.False(string.IsNullOrWhiteSpace(problem.GetProperty("traceId").GetString()));
        return problem;
    }

    private static void VerifyOperation(
        JsonElement document, JsonElement operation, string scheme, string success, string[] errors)
    {
        var security = operation.TryGetProperty("security", out var operationSecurity)
            ? operationSecurity
            : document.GetProperty("security");
        Assert.NotEmpty(security.EnumerateArray());
        Assert.All(security.EnumerateArray(), requirement => Assert.True(requirement.TryGetProperty(scheme, out _)));

        var responses = operation.GetProperty("responses");
        var successResponse = responses.GetProperty(success);
        if (success != "204")
            Assert.True(successResponse.GetProperty("content").GetProperty("application/json").TryGetProperty("schema", out _));

        foreach (var error in errors.Concat(["401", "403", "500"]))
        {
            var problemDetails = responses.GetProperty(error).GetProperty("content").GetProperty("application/problem+json");
            Assert.True(problemDetails.TryGetProperty("schema", out _));
        }
    }

    private static void VerifyParameter(JsonElement path, JsonElement operation, string name, string source, bool required)
    {
        var parameters = Parameters(path).Concat(Parameters(operation));
        var parameter = Assert.Single(parameters, candidate =>
            candidate.GetProperty("name").GetString() == name && candidate.GetProperty("in").GetString() == source);
        Assert.Equal(required, parameter.TryGetProperty("required", out var value) && value.GetBoolean());
    }

    private static IEnumerable<JsonElement> Parameters(JsonElement owner) =>
        owner.TryGetProperty("parameters", out var parameters) ? parameters.EnumerateArray() : [];

    private static StringContent Json(string value) => new(value, Encoding.UTF8, "application/json");

    private sealed class FailingSaveTimeProvider : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => throw new InvalidOperationException(InternalDatabaseError);
    }
}
