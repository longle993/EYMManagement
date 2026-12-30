using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Xunit;

namespace EYMManagement.Api.Tests.Acceptance.BackendOperations;

public sealed class BackendOperationsOpenApiTests
{
    [Fact]
    public async Task Development_contract_describes_backend_operations_and_credential_body()
    {
        using var factory = new CatalogApiFactory(environment: "Development");
        using var client = CatalogApiFactory.OpenClient(factory);
        using var response = await client.GetAsync("/openapi/v1.json");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var document = await response.Content.ReadFromJsonAsync<JsonElement>();
        var paths = document.GetProperty("paths");

        var reset = Operation(paths, "/api/access/users/{userId}/reset-password", "post", "204");
        Assert.False(reset.GetProperty("responses").GetProperty("204").TryGetProperty("content", out _));
        Assert.True(reset.GetProperty("responses").TryGetProperty("403", out _));
        AssertJsonFields(document, reset, "password");
        Operation(paths, "/api/access/users/{userId}", "delete", "204");
        Operation(paths, "/api/access/roles/{roleId}", "delete", "204");
        Operation(paths, "/api/access/users/{userId}/roles/{roleId}", "delete", "204");

        var enrollmentList = Operation(paths, "/api/catalog/child-enrollments", "get", "200");
        Assert.Equal(new[] { "academicYearId", "childId", "classroomId", "page", "pageSize" },
            enrollmentList.GetProperty("parameters").EnumerateArray()
                .Select(parameter => parameter.GetProperty("name").GetString())
                .Order(StringComparer.Ordinal));
        Operation(paths, "/api/catalog/child-enrollments/{childId}/classrooms/{classroomId}", "put", "200");
        var transfer = Operation(paths, "/api/catalog/child-enrollments/{enrollmentId}/transfer", "post", "200");
        AssertJsonFields(document, transfer, "classroomId");
        Operation(paths, "/api/catalog/child-enrollments/{enrollmentId}", "delete", "204");

        var editLesson = Operation(paths, "/api/catalog/lesson-schedules/{id}/lessons/{lessonDate}", "put", "200");
        AssertJsonFields(document, editLesson, "endTime", "startTime");
    }

    private static JsonElement Operation(JsonElement paths, string route, string method, string success)
    {
        Assert.True(paths.TryGetProperty(route, out var path), $"Development OpenAPI omitted {method} {route}.");
        Assert.True(path.TryGetProperty(method, out var operation), $"Development OpenAPI omitted {method} {route}.");
        Assert.True(operation.GetProperty("responses").TryGetProperty(success, out _), $"{method} {route} has no {success}.");
        Assert.NotEmpty(operation.GetProperty("security").EnumerateArray());
        return operation;
    }

    private static void AssertJsonFields(JsonElement document, JsonElement operation, params string[] names)
    {
        var schema = operation.GetProperty("requestBody").GetProperty("content")
            .GetProperty("application/json").GetProperty("schema");
        if (schema.TryGetProperty("$ref", out var reference))
            schema = document.GetProperty("components").GetProperty("schemas")
                .GetProperty(reference.GetString()!.Split('/')[^1]);

        Assert.Equal(names, schema.GetProperty("properties").EnumerateObject()
            .Select(property => property.Name).Order(StringComparer.Ordinal));
    }
}
