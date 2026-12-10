using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Xunit;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class ClassroomTests
{
    private const string Classrooms = "/api/catalog/classrooms";
    private const string Years = "/api/catalog/academic-years";
    private const string Divisions = "/api/catalog/divisions";
    private static readonly Guid UnknownId = Guid.Parse("d760cb37-178b-4af3-b6ca-d311adb6ffd5");

    [Fact]
    public async Task SameClassCodeCanBeCreatedAndRetrievedInSeparateYears()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var year = await CreateYearAsync(client, 2026);
        var nextYear = await CreateYearAsync(client, 2027);
        var division = await CreateDivisionAsync(client, "North");

        var first = await CreateClassroomAsync(client, year, " 10A1 ", " First ", division);
        var second = await CreateClassroomAsync(client, nextYear, "10a1", "Second", division);

        Assert.NotEqual(first.Id, second.Id);
        Assert.Equal(first, await ReadClassroomAsync(client, first.Id));
        Assert.Equal(second, await ReadClassroomAsync(client, second.Id));
    }

    [Theory]
    [InlineData("10A1")]
    [InlineData("10a1")]
    [InlineData(" 10A1 ")]
    [InlineData(" 10a1 ")]
    public async Task CreateRejectsDuplicateClassCodeWithinYear(string proposedCode)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var year = await CreateYearAsync(client, 2026);
        var division = await CreateDivisionAsync(client, "North");
        var original = await CreateClassroomAsync(client, year, "10A1", "Original", division);
        var before = await ListClassroomsAsync(client);

        using var response = await client.PostAsJsonAsync(Classrooms,
            new { academicYearId = year, classCode = proposedCode, name = "Second", divisionId = division });

        await AssertProblemAsync(response, HttpStatusCode.Conflict, "duplicate_class_code");
        Assert.Equal(before, await ListClassroomsAsync(client));
        Assert.Equal(original, await ReadClassroomAsync(client, original.Id));
    }

    [Theory]
    [InlineData("classCode", "missing")]
    [InlineData("classCode", "null")]
    [InlineData("classCode", "blank")]
    [InlineData("name", "missing")]
    [InlineData("name", "null")]
    [InlineData("name", "blank")]
    [InlineData("academicYearId", "missing")]
    [InlineData("academicYearId", "null")]
    [InlineData("academicYearId", "nil")]
    [InlineData("academicYearId", "unknown")]
    public async Task CreateRejectsInvalidRequiredFieldsWithoutAddingAClassroom(string field, string invalidValue)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var year = await CreateYearAsync(client, 2026);
        var division = await CreateDivisionAsync(client, "North");
        var original = await CreateClassroomAsync(client, year, "10A1", "Original", division);
        var before = await ListClassroomsAsync(client);
        var request = new Dictionary<string, object?>
        {
            ["academicYearId"] = year,
            ["classCode"] = "10A2",
            ["name"] = "Candidate",
            ["divisionId"] = division
        };

        if (invalidValue == "missing")
        {
            request.Remove(field);
        }
        else
        {
            request[field] = invalidValue switch
            {
                "null" => null,
                "blank" => "   ",
                "nil" => Guid.Empty,
                "unknown" => UnknownId,
                _ => throw new ArgumentOutOfRangeException(nameof(invalidValue))
            };
        }

        using var response = await client.PostAsJsonAsync(Classrooms, request);

        await AssertProblemAsync(response, HttpStatusCode.BadRequest, "validation_failed", field);
        Assert.Equal(before, await ListClassroomsAsync(client));
        Assert.Equal(original, await ReadClassroomAsync(client, original.Id));
    }

    [Fact]
    public async Task ClassroomListFiltersByYearAcrossDivisionsAndReturnsCompleteRows()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var year = await CreateYearAsync(client, 2026);
        var otherYear = await CreateYearAsync(client, 2027);
        var north = await CreateDivisionAsync(client, "North");
        var south = await CreateDivisionAsync(client, "South");
        var second = await CreateClassroomAsync(client, year, "B2", "Beta", north);
        var first = await CreateClassroomAsync(client, year, "a1", "Alpha", south);
        var other = await CreateClassroomAsync(client, otherYear, "A1", "Other Year", north);

        Assert.Equal(second, await ReadClassroomAsync(client, second.Id));
        var expectedAll = new[] { first, second, other }
            .OrderBy(row => row.AcademicYearId.ToString(), StringComparer.Ordinal)
            .ThenBy(row => row.ClassCode.ToUpperInvariant(), StringComparer.Ordinal)
            .ToArray();
        Assert.Equal(expectedAll, await ListClassroomsAsync(client));
        Assert.Equal(new[] { first, second }, await ListClassroomsAsync(client, $"?academicYearId={year}"));
        Assert.Equal(other, Assert.Single(await ListClassroomsAsync(client, $"?academicYearId={otherYear}")));
        Assert.Empty(await ListClassroomsAsync(client, $"?academicYearId={UnknownId}"));
    }

    [Fact]
    public async Task RenameKeepsClassroomIdentityAndDivision()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var year = await CreateYearAsync(client, 2026);
        var division = await CreateDivisionAsync(client, "North");
        var original = await CreateClassroomAsync(client, year, "10A1", "Original", division);

        using var response = await client.PutAsJsonAsync($"{Classrooms}/{original.Id}",
            new { name = " Renamed ", divisionId = division });

        var expected = original with { Name = "Renamed" };
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(expected, ParseClassroom(await ReadJsonAsync(response)));
        Assert.Equal(expected, await ReadClassroomAsync(client, original.Id));
    }

    [Fact]
    public async Task DeleteRemovesClassroomAndPreservesAcademicYear()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var year = await CreateYearAsync(client, 2026);
        var division = await CreateDivisionAsync(client, "North");
        var target = await CreateClassroomAsync(client, year, "10A1", "Target", division);
        var other = await CreateClassroomAsync(client, year, "10A2", "Other", division);
        using var beforeYearResponse = await client.GetAsync($"{Years}/{year}");
        Assert.Equal(HttpStatusCode.OK, beforeYearResponse.StatusCode);
        var beforeYear = await ReadJsonAsync(beforeYearResponse);

        using var deleted = await client.DeleteAsync($"{Classrooms}/{target.Id}");

        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.Empty(await deleted.Content.ReadAsStringAsync());
        using var missing = await client.GetAsync($"{Classrooms}/{target.Id}");
        await AssertProblemAsync(missing, HttpStatusCode.NotFound, "resource_not_found");
        Assert.Equal(other, Assert.Single(await ListClassroomsAsync(client)));
        using var afterYearResponse = await client.GetAsync($"{Years}/{year}");
        Assert.Equal(HttpStatusCode.OK, afterYearResponse.StatusCode);
        Assert.True(JsonElement.DeepEquals(beforeYear, await ReadJsonAsync(afterYearResponse)));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task MissingClassroomRejectsDetailUpdateAndDelete(bool nilId)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var year = await CreateYearAsync(client, 2026);
        var division = await CreateDivisionAsync(client, "North");
        var original = await CreateClassroomAsync(client, year, "10A1", "Original", division);
        var before = await ListClassroomsAsync(client);
        var path = $"{Classrooms}/{(nilId ? Guid.Empty : UnknownId)}";

        using var detail = await client.GetAsync(path);
        await AssertProblemAsync(detail, HttpStatusCode.NotFound, "resource_not_found");
        using var update = await client.PutAsJsonAsync(path, new { name = "New name", divisionId = division });
        await AssertProblemAsync(update, HttpStatusCode.NotFound, "resource_not_found");
        Assert.Equal(before, await ListClassroomsAsync(client));
        using var delete = await client.DeleteAsync(path);
        await AssertProblemAsync(delete, HttpStatusCode.NotFound, "resource_not_found");
        Assert.Equal(before, await ListClassroomsAsync(client));
        Assert.Equal(original, await ReadClassroomAsync(client, original.Id));
    }

    [Theory]
    [InlineData("classCode")]
    [InlineData("academicYearId")]
    public async Task UpdateRejectsIdentityFieldAndPreservesCompleteClassroom(string identityField)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var year = await CreateYearAsync(client, 2026);
        var nextYear = await CreateYearAsync(client, 2027);
        var division = await CreateDivisionAsync(client, "North");
        var newDivision = await CreateDivisionAsync(client, "South");
        var original = await CreateClassroomAsync(client, year, "10A1", "Original", division);
        var before = await ListClassroomsAsync(client);
        var request = new Dictionary<string, object>
        {
            ["name"] = "New name",
            ["divisionId"] = newDivision,
            [identityField] = identityField == "classCode" ? "10A2" : nextYear
        };

        using var response = await client.PutAsJsonAsync($"{Classrooms}/{original.Id}", request);

        await AssertProblemAsync(response, HttpStatusCode.BadRequest, "binding_failed");
        Assert.Equal(original, await ReadClassroomAsync(client, original.Id));
        Assert.Equal(before, await ListClassroomsAsync(client));
    }

    [Fact]
    public async Task CreateAndRenameAllowSharedNameForDifferentCodesInSameYear()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var year = await CreateYearAsync(client, 2026);
        var division = await CreateDivisionAsync(client, "North");
        var first = await CreateClassroomAsync(client, year, "10A1", "Shared", division);
        var second = await CreateClassroomAsync(client, year, "10A2", "Shared", division);
        Assert.Equal(new[] { first, second }, await ListClassroomsAsync(client, $"?academicYearId={year}"));
        var third = await CreateClassroomAsync(client, year, "10A3", "Original", division);

        using var response = await client.PutAsJsonAsync($"{Classrooms}/{third.Id}",
            new { name = "Shared", divisionId = division });

        var renamed = third with { Name = "Shared" };
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(renamed, ParseClassroom(await ReadJsonAsync(response)));
        Assert.Equal(new[] { first, second, renamed }, await ListClassroomsAsync(client, $"?academicYearId={year}"));
    }

    [Fact]
    public async Task MultipleClassroomsCanShareOneDivisionAndExposeItOnDetail()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var year = await CreateYearAsync(client, 2026);
        var division = await CreateDivisionAsync(client, "North");

        var first = await CreateClassroomAsync(client, year, "10A1", "First", division);
        var second = await CreateClassroomAsync(client, year, "10A2", "Second", division);

        Assert.Equal(first, await ReadClassroomAsync(client, first.Id));
        Assert.Equal(second, await ReadClassroomAsync(client, second.Id));
        Assert.Equal(new[] { first, second }, await ListClassroomsAsync(client));
    }

    [Theory]
    [InlineData("missing", "validation_failed")]
    [InlineData("null", "validation_failed")]
    [InlineData("nil", "validation_failed")]
    [InlineData("unknown", "validation_failed")]
    [InlineData("malformed", "binding_failed")]
    [InlineData("array", "binding_failed")]
    [InlineData("duplicate", "binding_failed")]
    [InlineData("case-variant duplicate", "binding_failed")]
    public async Task InvalidDivisionAssignmentRejectsBothWritesAndPreservesClassrooms(string invalidDivision, string code)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var year = await CreateYearAsync(client, 2026);
        var division = await CreateDivisionAsync(client, "North");
        var otherDivision = await CreateDivisionAsync(client, "South");
        var original = await CreateClassroomAsync(client, year, "10A1", "Original", division);
        var before = await ListClassroomsAsync(client);
        var divisionProperty = invalidDivision switch
        {
            "missing" => string.Empty,
            "null" => "\"divisionId\":null,",
            "nil" => $"\"divisionId\":\"{Guid.Empty}\",",
            "unknown" => $"\"divisionId\":\"{UnknownId}\",",
            "malformed" => "\"divisionId\":\"invalid-id\",",
            "array" => $"\"divisionId\":[\"{division}\",\"{otherDivision}\"],",
            "duplicate" => $"\"divisionId\":\"{division}\",\"divisionId\":\"{otherDivision}\",",
            "case-variant duplicate" => $"\"divisionId\":\"{division}\",\"DivisionId\":\"{otherDivision}\",",
            _ => throw new ArgumentOutOfRangeException(nameof(invalidDivision))
        };
        var field = code == "validation_failed" ? "divisionId" : null;
        var createJson = $$"""{ {{divisionProperty}} "academicYearId":"{{year}}", "classCode":"10A2", "name":"Candidate" }""";
        var updateJson = $$"""{ {{divisionProperty}} "name":"Changed" }""";

        using var create = await SendJsonAsync(client, HttpMethod.Post, Classrooms, createJson);
        await AssertProblemAsync(create, HttpStatusCode.BadRequest, code, field);
        Assert.Equal(before, await ListClassroomsAsync(client));
        Assert.Equal(original, await ReadClassroomAsync(client, original.Id));

        using var update = await SendJsonAsync(client, HttpMethod.Put, $"{Classrooms}/{original.Id}", updateJson);
        await AssertProblemAsync(update, HttpStatusCode.BadRequest, code, field);
        Assert.Equal(before, await ListClassroomsAsync(client));
        Assert.Equal(original, await ReadClassroomAsync(client, original.Id));
    }

    [Fact]
    public async Task ReassigningDivisionPreservesEveryOtherClassroomField()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var year = await CreateYearAsync(client, 2026);
        var oldDivision = await CreateDivisionAsync(client, "North");
        var newDivision = await CreateDivisionAsync(client, "South");
        var original = await CreateClassroomAsync(client, year, "10A1", "Original", oldDivision);

        using var response = await client.PutAsJsonAsync($"{Classrooms}/{original.Id}",
            new { name = original.Name, divisionId = newDivision });

        var expected = original with { DivisionId = newDivision };
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(expected, ParseClassroom(await ReadJsonAsync(response)));
        Assert.Equal(expected, await ReadClassroomAsync(client, original.Id));
    }

    [Theory]
    [InlineData("?academicYearId=", "binding_failed")]
    [InlineData("?academicYearId=not-a-guid", "binding_failed")]
    [InlineData("?academicYearId=00000000-0000-0000-0000-000000000000", "validation_failed")]
    [InlineData("?academicYearId=d760cb37-178b-4af3-b6ca-d311adb6ffd5&academicYearId=d760cb37-178b-4af3-b6ca-d311adb6ffd5", "binding_failed")]
    public async Task ClassroomListRejectsInvalidFilter(string query, string code)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();

        using var response = await client.GetAsync(Classrooms + query);

        await AssertProblemAsync(response, HttpStatusCode.BadRequest, code,
            code == "validation_failed" ? "academicYearId" : null);
    }

    [Fact]
    public async Task ClassroomDetailWithMalformedRouteIdReturnsRouteNotFound()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();

        using var response = await client.GetAsync($"{Classrooms}/not-a-guid");

        await AssertProblemAsync(response, HttpStatusCode.NotFound, "route_not_found");
    }

    private static async Task<Guid> CreateYearAsync(HttpClient client, int year)
    {
        using var response = await client.PostAsJsonAsync(Years,
            new { name = $"Year {year}", startDate = $"{year}-01-01", endDate = $"{year}-12-31" });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await ReadJsonAsync(response)).GetProperty("id").GetGuid();
    }

    private static async Task<Guid> CreateDivisionAsync(HttpClient client, string name)
    {
        using var response = await client.PostAsJsonAsync(Divisions, new { name });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await ReadJsonAsync(response)).GetProperty("id").GetGuid();
    }

    private static async Task<ClassroomRow> CreateClassroomAsync(
        HttpClient client, Guid year, string classCode, string name, Guid division)
    {
        using var response = await client.PostAsJsonAsync(Classrooms,
            new { academicYearId = year, classCode, name, divisionId = division });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var row = ParseClassroom(await ReadJsonAsync(response));
        Assert.NotEqual(Guid.Empty, row.Id);
        Assert.Equal(new ClassroomRow(row.Id, year, classCode.Trim(), name.Trim(), division), row);
        var location = Assert.IsType<Uri>(response.Headers.Location);
        Assert.Equal($"{Classrooms}/{row.Id}", new Uri(client.BaseAddress!, location).PathAndQuery);
        return row;
    }

    private static async Task<ClassroomRow> ReadClassroomAsync(HttpClient client, Guid id)
    {
        using var response = await client.GetAsync($"{Classrooms}/{id}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return ParseClassroom(await ReadJsonAsync(response));
    }

    private static async Task<ClassroomRow[]> ListClassroomsAsync(HttpClient client, string query = "")
    {
        using var response = await client.GetAsync(Classrooms + query);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await ReadJsonAsync(response)).EnumerateArray().Select(ParseClassroom).ToArray();
    }

    private static ClassroomRow ParseClassroom(JsonElement json) => new(
        json.GetProperty("id").GetGuid(),
        json.GetProperty("academicYearId").GetGuid(),
        json.GetProperty("classCode").GetString()!,
        json.GetProperty("name").GetString()!,
        json.GetProperty("divisionId").GetGuid());

    private static async Task<HttpResponseMessage> SendJsonAsync(HttpClient client, HttpMethod method, string path, string json)
    {
        using var request = new HttpRequestMessage(method, path)
        {
            Content = new StringContent(json, Encoding.UTF8, "application/json")
        };
        return await client.SendAsync(request);
    }

    private static async Task<JsonElement> ReadJsonAsync(HttpResponseMessage response)
    {
        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        return document.RootElement.Clone();
    }

    private static async Task AssertProblemAsync(
        HttpResponseMessage response, HttpStatusCode status, string code, string? field = null)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await ReadJsonAsync(response);
        Assert.Equal((int)status, problem.GetProperty("status").GetInt32());
        Assert.Equal(code, problem.GetProperty("code").GetString());
        Assert.Equal($"/problems/{code}", problem.GetProperty("type").GetString());
        Assert.False(string.IsNullOrWhiteSpace(problem.GetProperty("title").GetString()));
        Assert.False(string.IsNullOrWhiteSpace(problem.GetProperty("traceId").GetString()));
        if (field is not null)
        {
            Assert.NotEmpty(problem.GetProperty("errors").GetProperty(field).EnumerateArray());
        }
    }

    private sealed record ClassroomRow(Guid Id, Guid AcademicYearId, string ClassCode, string Name, Guid DivisionId);
}
