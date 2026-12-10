using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Xunit;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class DivisionTests
{
    private const string Divisions = "/api/catalog/divisions";
    private const string Years = "/api/catalog/academic-years";
    private const string Classrooms = "/api/catalog/classrooms";
    private static readonly Guid UnknownId = Guid.Parse("a65db4b1-a320-4b8c-b03b-ea7cd860c453");

    [Fact]
    public async Task CreateReturnsGeneratedIdAndLocationThatResolvesToDivision()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();

        using var created = await client.PostAsJsonAsync(Divisions, new { name = " Science " });

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var division = ParseDivision(await ReadJsonAsync(created));
        Assert.NotEqual(Guid.Empty, division.Id);
        Assert.Equal("Science", division.Name);
        var location = Assert.IsType<Uri>(created.Headers.Location);
        Assert.Equal($"{Divisions}/{division.Id}", new Uri(client.BaseAddress!, location).PathAndQuery);
        using var detail = await client.GetAsync(location);
        Assert.Equal(HttpStatusCode.OK, detail.StatusCode);
        Assert.Equal(division, ParseDivision(await ReadJsonAsync(detail)));
    }

    [Fact]
    public async Task ListReturnsAllDivisionsByNormalizedNameAndDetailReturnsSelectedDivision()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        Assert.Empty(await ListDivisionsAsync(client));
        var second = await CreateDivisionAsync(client, "Zoology");
        var first = await CreateDivisionAsync(client, "arts");

        Assert.Equal(new[] { first, second }, await ListDivisionsAsync(client));
        Assert.Equal(second, await ReadDivisionAsync(client, second.Id));
    }

    [Fact]
    public async Task RenameKeepsDivisionIdAndClassroomAssociations()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var division = await CreateDivisionAsync(client, "Science");
        var year = await CreateYearAsync(client);
        var first = await CreateClassroomAsync(client, year, "10A1", division.Id);
        var second = await CreateClassroomAsync(client, year, "10A2", division.Id);

        using var response = await client.PutAsJsonAsync($"{Divisions}/{division.Id}", new { name = " Research " });

        var renamed = division with { Name = "Research" };
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(renamed, ParseDivision(await ReadJsonAsync(response)));
        Assert.Equal(renamed, await ReadDivisionAsync(client, division.Id));
        Assert.Equal(renamed, Assert.Single(await ListDivisionsAsync(client)));
        Assert.Equal(first, await ReadClassroomAsync(client, first.Id));
        Assert.Equal(second, await ReadClassroomAsync(client, second.Id));
    }

    [Theory]
    [InlineData("{}", HttpStatusCode.BadRequest, "validation_failed")]
    [InlineData("{\"name\":null}", HttpStatusCode.BadRequest, "validation_failed")]
    [InlineData("{\"name\":\"   \"}", HttpStatusCode.BadRequest, "validation_failed")]
    [InlineData("{\"name\":\"Science\"}", HttpStatusCode.Conflict, "duplicate_name")]
    [InlineData("{\"name\":\"science\"}", HttpStatusCode.Conflict, "duplicate_name")]
    [InlineData("{\"name\":\" Science \"}", HttpStatusCode.Conflict, "duplicate_name")]
    [InlineData("{\"name\":\" science \"}", HttpStatusCode.Conflict, "duplicate_name")]
    public async Task CreateAndUpdateRejectInvalidOrDuplicateNameAndPreserveDivisions(
        string json, HttpStatusCode status, string code)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var reserved = await CreateDivisionAsync(client, "Science");
        var original = await CreateDivisionAsync(client, "Arts");
        var before = await ListDivisionsAsync(client);
        var field = code == "validation_failed" ? "name" : null;
        using var create = await SendWriteAsync(client, HttpMethod.Post, Divisions, json);
        await AssertProblemAsync(create, status, code, field);
        Assert.Equal(before, await ListDivisionsAsync(client));

        using var update = await SendWriteAsync(client, HttpMethod.Put, $"{Divisions}/{original.Id}", json);
        await AssertProblemAsync(update, status, code, field);
        Assert.Equal(before, await ListDivisionsAsync(client));
        Assert.Equal(original, await ReadDivisionAsync(client, original.Id));
        Assert.Equal(reserved, await ReadDivisionAsync(client, reserved.Id));
    }

    [Fact]
    public async Task DeleteRejectsAssignedDivisionAndPreservesItsClassrooms()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var division = await CreateDivisionAsync(client, "Science");
        var year = await CreateYearAsync(client);
        var first = await CreateClassroomAsync(client, year, "10A1", division.Id);
        var second = await CreateClassroomAsync(client, year, "10A2", division.Id);
        var before = await ListDivisionsAsync(client);

        using var response = await client.DeleteAsync($"{Divisions}/{division.Id}");

        await AssertProblemAsync(response, HttpStatusCode.Conflict, "resource_in_use");
        Assert.Equal(before, await ListDivisionsAsync(client));
        Assert.Equal(division, await ReadDivisionAsync(client, division.Id));
        Assert.Equal(first, await ReadClassroomAsync(client, first.Id));
        Assert.Equal(second, await ReadClassroomAsync(client, second.Id));
    }

    [Fact]
    public async Task DeleteUnassignedDivisionReturnsNoContentThenRemovesDetailAndListEntry()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var target = await CreateDivisionAsync(client, "Science");
        var other = await CreateDivisionAsync(client, "Arts");
        var year = await CreateYearAsync(client);
        var classroom = await CreateClassroomAsync(client, year, "10A1", other.Id);
        Assert.Equal(new[] { other, target }, await ListDivisionsAsync(client));
        var targetPath = $"{Divisions}/{target.Id}";

        using var deleted = await client.DeleteAsync(targetPath);

        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        Assert.Empty(await deleted.Content.ReadAsStringAsync());
        using var detail = await client.GetAsync(targetPath);
        await AssertProblemAsync(detail, HttpStatusCode.NotFound, "resource_not_found");
        var list = await ListDivisionsAsync(client);
        Assert.DoesNotContain(list, row => row.Id == target.Id);
        Assert.Equal(other, Assert.Single(list));
        Assert.Equal(classroom, await ReadClassroomAsync(client, classroom.Id));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task MissingDivisionRejectsDetailUpdateAndDelete(bool nilId)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var existing = await CreateDivisionAsync(client, "Science");
        var before = await ListDivisionsAsync(client);
        var path = $"{Divisions}/{(nilId ? Guid.Empty : UnknownId)}";

        using var detail = await client.GetAsync(path);
        await AssertProblemAsync(detail, HttpStatusCode.NotFound, "resource_not_found");
        using var update = await client.PutAsJsonAsync(path, new { name = "Other name" });
        await AssertProblemAsync(update, HttpStatusCode.NotFound, "resource_not_found");
        Assert.Equal(before, await ListDivisionsAsync(client));
        using var delete = await client.DeleteAsync(path);
        await AssertProblemAsync(delete, HttpStatusCode.NotFound, "resource_not_found");
        Assert.Equal(before, await ListDivisionsAsync(client));
        Assert.Equal(existing, await ReadDivisionAsync(client, existing.Id));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("{")]
    [InlineData("{\"name\":9}")]
    [InlineData("{\"name\":\"Candidate\",\"extra\":true}")]
    [InlineData("{\"Name\":\"Candidate\"}")]
    [InlineData("{\"name\":\"Candidate\",\"name\":\"Duplicate\"}")]
    [InlineData("{\"name\":\"Candidate\",\"Name\":\"Duplicate\"}")]
    public async Task InvalidJsonBindingRejectsBothWritesAndPreservesDivisions(string? json)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var existing = await CreateDivisionAsync(client, "Science");
        var before = await ListDivisionsAsync(client);

        using var create = await SendWriteAsync(client, HttpMethod.Post, Divisions, json);
        await AssertProblemAsync(create, HttpStatusCode.BadRequest, "binding_failed");
        Assert.Equal(before, await ListDivisionsAsync(client));

        using var update = await SendWriteAsync(client, HttpMethod.Put, $"{Divisions}/{existing.Id}", json);
        await AssertProblemAsync(update, HttpStatusCode.BadRequest, "binding_failed");
        Assert.Equal(before, await ListDivisionsAsync(client));
        Assert.Equal(existing, await ReadDivisionAsync(client, existing.Id));
    }

    [Fact]
    public async Task NonJsonMediaTypeRejectsBothWritesAndPreservesDivisions()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var existing = await CreateDivisionAsync(client, "Science");
        var before = await ListDivisionsAsync(client);
        const string json = "{\"name\":\"Candidate\"}";

        using var create = await SendWriteAsync(client, HttpMethod.Post, Divisions, json, "text/plain");
        await AssertProblemAsync(create, HttpStatusCode.UnsupportedMediaType, "unsupported_media_type");
        Assert.Equal(before, await ListDivisionsAsync(client));

        using var update = await SendWriteAsync(client, HttpMethod.Put, $"{Divisions}/{existing.Id}", json, "text/plain");
        await AssertProblemAsync(update, HttpStatusCode.UnsupportedMediaType, "unsupported_media_type");
        Assert.Equal(before, await ListDivisionsAsync(client));
    }

    private static async Task<DivisionRow> CreateDivisionAsync(HttpClient client, string name)
    {
        using var response = await client.PostAsJsonAsync(Divisions, new { name });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var division = ParseDivision(await ReadJsonAsync(response));
        Assert.NotEqual(Guid.Empty, division.Id);
        Assert.Equal(name, division.Name);
        return division;
    }

    private static async Task<DivisionRow> ReadDivisionAsync(HttpClient client, Guid id)
    {
        using var response = await client.GetAsync($"{Divisions}/{id}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return ParseDivision(await ReadJsonAsync(response));
    }

    private static async Task<DivisionRow[]> ListDivisionsAsync(HttpClient client)
    {
        using var response = await client.GetAsync(Divisions);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await ReadJsonAsync(response)).EnumerateArray().Select(ParseDivision).ToArray();
    }

    private static DivisionRow ParseDivision(JsonElement json) => new(
        json.GetProperty("id").GetGuid(), json.GetProperty("name").GetString()!);

    private static async Task<Guid> CreateYearAsync(HttpClient client)
    {
        using var response = await client.PostAsJsonAsync(Years,
            new { name = "Year 2026", startDate = "2026-01-01", endDate = "2026-12-31" });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await ReadJsonAsync(response)).GetProperty("id").GetGuid();
    }

    private static async Task<ClassroomRow> CreateClassroomAsync(HttpClient client, Guid year, string code, Guid division)
    {
        const string name = "Biology";
        using var response = await client.PostAsJsonAsync(Classrooms,
            new { academicYearId = year, classCode = code, name, divisionId = division });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = ParseClassroom(await ReadJsonAsync(response));
        Assert.Equal(new ClassroomRow(created.Id, year, code, name, division), created);
        return created;
    }

    private static async Task<ClassroomRow> ReadClassroomAsync(HttpClient client, Guid id)
    {
        using var response = await client.GetAsync($"{Classrooms}/{id}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return ParseClassroom(await ReadJsonAsync(response));
    }

    private static ClassroomRow ParseClassroom(JsonElement json) => new(
        json.GetProperty("id").GetGuid(),
        json.GetProperty("academicYearId").GetGuid(),
        json.GetProperty("classCode").GetString()!,
        json.GetProperty("name").GetString()!,
        json.GetProperty("divisionId").GetGuid());

    private static async Task<HttpResponseMessage> SendWriteAsync(
        HttpClient client, HttpMethod method, string path, string? json, string mediaType = "application/json")
    {
        using var request = new HttpRequestMessage(method, path);
        if (json is not null)
        {
            request.Content = new StringContent(json, Encoding.UTF8, mediaType);
        }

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

    private sealed record DivisionRow(Guid Id, string Name);

    private sealed record ClassroomRow(Guid Id, Guid AcademicYearId, string ClassCode, string Name, Guid DivisionId);
}
