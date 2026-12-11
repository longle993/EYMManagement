using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Xunit;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class AcademicYearTests
{
    private const string Years = "/api/catalog/academic-years";
    private const string Classrooms = "/api/catalog/classrooms";
    private const string Divisions = "/api/catalog/divisions";

    [Fact]
    public async Task CreateReturnsLocationThatResolvesToTheSavedYear()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var input = new YearInput("  2026 School Year  ", "2026-09-01", "2027-08-31");

        using var response = await client.PostAsJsonAsync(Years, input);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await ReadAsync<Year>(response);
        Assert.NotEqual(Guid.Empty, created.Id);
        Assert.Equal(new Year(created.Id, "2026 School Year", input.StartDate!, input.EndDate!), created);
        Assert.NotNull(response.Headers.Location);
        using var detail = await client.GetAsync(response.Headers.Location);
        Assert.Equal(HttpStatusCode.OK, detail.StatusCode);
        Assert.Equal(created, await ReadAsync<Year>(detail));
    }

    [Fact]
    public async Task ListStartsEmptyAndReturnsYearsByNormalizedNameWithMatchingDetails()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        Assert.Empty(await ListAsync(client));
        var second = await CreateAsync(client, new("Zeta", "2026-09-01", "2027-08-31"));
        var first = await CreateAsync(client, new("alpha", "2027-09-01", "2028-08-31"));

        Assert.Equal(new[] { first, second }, await ListAsync(client));
        Assert.Equal(first, await GetAsync(client, first.Id));
        Assert.Equal(second, await GetAsync(client, second.Id));
    }

    [Theory]
    [InlineData("Changed", "2026-09-01", "2027-08-31")]
    [InlineData("Original", "2026-08-01", "2027-07-31")]
    [InlineData("Changed", "2026-08-01", "2027-07-31")]
    public async Task UpdateSavesValidFieldsUnderTheOriginalId(string name, string startDate, string endDate)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var original = await CreateAsync(client, new("Original", "2026-09-01", "2027-08-31"));
        var expected = new Year(original.Id, name, startDate, endDate);

        using var response = await client.PutAsJsonAsync(
            $"{Years}/{original.Id}", new YearInput(name, startDate, endDate));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(expected, await ReadAsync<Year>(response));
        Assert.Equal(expected, await GetAsync(client, original.Id));
        Assert.Equal(expected, Assert.Single(await ListAsync(client)));
    }

    public static IEnumerable<object[]> InvalidWrites()
    {
        foreach (var update in new[] { false, true })
        {
            yield return [update, "blank name", "name"];
            yield return [update, "missing name", "name"];
            yield return [update, "missing start", "startDate"];
            yield return [update, "missing end", "endDate"];
            yield return [update, "null start", "startDate"];
            yield return [update, "null end", "endDate"];
            yield return [update, "reversed range", "endDate"];
        }
    }

    [Theory]
    [MemberData(nameof(InvalidWrites))]
    public async Task InvalidRequiredFieldsAndReversedDatesAreRejectedWithoutWrites(
        bool update, string scenario, string field)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var original = await CreateAsync(client, new("Original", "2026-09-01", "2027-08-31"));
        object invalid = scenario switch
        {
            "blank name" => new YearInput("   ", "2027-09-01", "2028-08-31"),
            "missing name" => new { startDate = "2027-09-01", endDate = "2028-08-31" },
            "missing start" => new { name = "Candidate", endDate = "2028-08-31" },
            "missing end" => new { name = "Candidate", startDate = "2027-09-01" },
            "null start" => new YearInput("Candidate", null, "2028-08-31"),
            "null end" => new YearInput("Candidate", "2027-09-01", null),
            "reversed range" => new YearInput("Candidate", "2028-08-31", "2027-09-01"),
            _ => throw new ArgumentOutOfRangeException(nameof(scenario))
        };

        using var response = await WriteAsync(client, update, original.Id, invalid);

        await AssertProblemAsync(response, HttpStatusCode.BadRequest, "validation_failed", field);
        Assert.Equal(original, Assert.Single(await ListAsync(client)));
        Assert.Equal(original, await GetAsync(client, original.Id));
    }

    [Theory]
    [InlineData(false, "reserved")]
    [InlineData(false, "  Reserved  ")]
    [InlineData(false, "  reserved  ")]
    [InlineData(true, "reserved")]
    [InlineData(true, "  Reserved  ")]
    [InlineData(true, "  reserved  ")]
    public async Task NormalizedDuplicateNameIsRejectedWithoutWrites(bool update, string name)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var reserved = await CreateAsync(client, new("  Reserved  ", "2026-09-01", "2027-08-31"));
        var original = await CreateAsync(client, new("Original", "2027-09-01", "2028-08-31"));

        using var response = await WriteAsync(
            client, update, original.Id, new YearInput(name, "2028-09-01", "2029-08-31"));

        await AssertProblemAsync(response, HttpStatusCode.Conflict, "duplicate_name");
        Assert.Equal(new[] { original, reserved }, await ListAsync(client));
        Assert.Equal(original, await GetAsync(client, original.Id));
        Assert.Equal(reserved, await GetAsync(client, reserved.Id));
    }

    public static IEnumerable<object[]> OverlapWrites()
    {
        foreach (var update in new[] { false, true })
        {
            yield return [update, "left partial", "2026-08-01", "2026-09-02"];
            yield return [update, "right partial", "2027-08-30", "2027-09-01"];
            yield return [update, "same first day", "2026-08-01", "2026-09-01"];
            yield return [update, "same last day", "2027-08-31", "2027-09-01"];
            yield return [update, "identical", "2026-09-01", "2027-08-31"];
            yield return [update, "inside existing", "2026-09-02", "2027-08-30"];
            yield return [update, "surrounds existing", "2026-08-31", "2027-09-01"];
        }
    }

    public static IEnumerable<object[]> DuplicatePrecedenceWrites()
    {
        foreach (var update in new[] { false, true })
            yield return [update];
    }

    [Theory]
    [MemberData(nameof(DuplicatePrecedenceWrites))]
    public async Task DuplicateNamePrecedesOverlapOnCreateAndUpdate(bool update)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var reserved = await CreateAsync(client, new("  Reserved  ", "2026-09-01", "2027-08-31"));
        var original = await CreateAsync(client, new("Original", "2028-09-01", "2029-08-31"));
        var conflicting = new YearInput("  reserved  ", "2026-10-01", "2027-07-31");

        using var response = await WriteAsync(client, update, original.Id, conflicting);

        await AssertProblemAsync(response, HttpStatusCode.Conflict, "duplicate_name");
        Assert.Equal(new[] { original, reserved }, await ListAsync(client));
        Assert.Equal(original, await GetAsync(client, original.Id));
        Assert.Equal(reserved, await GetAsync(client, reserved.Id));
    }

    [Theory]
    [MemberData(nameof(OverlapWrites))]
    public async Task InclusiveOverlapIsRejectedWithoutWrites(bool update, string scenario, string startDate, string endDate)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var existing = await CreateAsync(client, new("Existing", "2026-09-01", "2027-08-31"));
        var original = await CreateAsync(client, new("Original", "2028-09-01", "2029-08-31"));

        using var response = await WriteAsync(
            client, update, original.Id, new YearInput($"Candidate {scenario}", startDate, endDate));

        await AssertProblemAsync(response, HttpStatusCode.Conflict, "overlapping_academic_year");
        Assert.Equal(new[] { existing, original }, await ListAsync(client));
        Assert.Equal(original, await GetAsync(client, original.Id));
    }

    [Theory]
    [InlineData(false, "2027-10-01", "2027-10-01")]
    [InlineData(true, "2027-10-01", "2027-10-01")]
    [InlineData(false, "2027-09-01", "2028-08-31")]
    [InlineData(true, "2027-09-01", "2028-08-31")]
    public async Task OneDayAndNextDayRangesAreAccepted(bool update, string startDate, string endDate)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        await CreateAsync(client, new("Existing", "2026-09-01", "2027-08-31"));
        var original = await CreateAsync(client, new("Original", "2028-09-01", "2029-08-31"));

        using var response = await WriteAsync(
            client, update, original.Id, new YearInput("Candidate", startDate, endDate));

        Assert.Equal(update ? HttpStatusCode.OK : HttpStatusCode.Created, response.StatusCode);
        var saved = await ReadAsync<Year>(response);
        Assert.NotEqual(Guid.Empty, saved.Id);
        if (update)
            Assert.Equal(original.Id, saved.Id);
        else
            Assert.NotEqual(original.Id, saved.Id);
        Assert.Equal(new Year(saved.Id, "Candidate", startDate, endDate), saved);
        Assert.Equal(saved, await GetAsync(client, saved.Id));
    }

    [Fact]
    public async Task DeleteWithClassroomsPreservesTheYearAndEveryClassroom()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var year = await CreateAsync(client, new("Current", "2026-09-01", "2027-08-31"));
        using var divisionResponse = await client.PostAsJsonAsync(Divisions, new { name = "Primary" });
        Assert.Equal(HttpStatusCode.Created, divisionResponse.StatusCode);
        var divisionId = (await ReadAsync<JsonElement>(divisionResponse)).GetProperty("id").GetGuid();
        var first = await CreateClassroomAsync(client, year.Id, divisionId, "10A1");
        var second = await CreateClassroomAsync(client, year.Id, divisionId, "10A2");

        using var response = await client.DeleteAsync($"{Years}/{year.Id}");

        await AssertProblemAsync(response, HttpStatusCode.Conflict, "resource_in_use");
        Assert.Equal(year, await GetAsync(client, year.Id));
        Assert.Equal(year, Assert.Single(await ListAsync(client)));
        using var list = await client.GetAsync($"{Classrooms}?academicYearId={year.Id}");
        Assert.Equal(HttpStatusCode.OK, list.StatusCode);
        Assert.Equal(new[] { first, second }, await ReadAsync<Classroom[]>(list));
        foreach (var classroom in new[] { first, second })
        {
            using var detail = await client.GetAsync($"{Classrooms}/{classroom.Id}");
            Assert.Equal(HttpStatusCode.OK, detail.StatusCode);
            Assert.Equal(classroom, await ReadAsync<Classroom>(detail));
        }
    }

    [Fact]
    public async Task DeleteWithoutClassroomsRemovesTheYearFromDetailAndList()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var year = await CreateAsync(client, new("Current", "2026-09-01", "2027-08-31"));
        var retained = await CreateAsync(client, new("Future", "2027-09-01", "2028-08-31"));

        using var response = await client.DeleteAsync($"{Years}/{year.Id}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Empty(await response.Content.ReadAsByteArrayAsync());
        using var absent = await client.GetAsync($"{Years}/{year.Id}");
        await AssertProblemAsync(absent, HttpStatusCode.NotFound, "resource_not_found");
        Assert.Equal(retained, Assert.Single(await ListAsync(client)));
    }

    [Theory]
    [InlineData("GET", false)]
    [InlineData("PUT", false)]
    [InlineData("DELETE", false)]
    [InlineData("GET", true)]
    [InlineData("PUT", true)]
    [InlineData("DELETE", true)]
    public async Task UnknownYearReturnsResourceNotFoundWithoutChangingExistingRows(string method, bool nilId)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var original = await CreateAsync(client, new("Original", "2026-09-01", "2027-08-31"));
        var id = nilId ? Guid.Empty : Guid.NewGuid();
        using var request = new HttpRequestMessage(new HttpMethod(method), $"{Years}/{id}");
        if (method == "PUT")
            request.Content = JsonContent.Create(new YearInput("Candidate", "2027-09-01", "2028-08-31"));

        using var response = await client.SendAsync(request);

        await AssertProblemAsync(response, HttpStatusCode.NotFound, "resource_not_found");
        Assert.Equal(original, Assert.Single(await ListAsync(client)));
        Assert.Equal(original, await GetAsync(client, original.Id));
    }

    private static async Task<Year> CreateAsync(HttpClient client, YearInput input)
    {
        using var response = await client.PostAsJsonAsync(Years, input);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return await ReadAsync<Year>(response);
    }

    private static async Task<Year> GetAsync(HttpClient client, Guid id)
    {
        using var response = await client.GetAsync($"{Years}/{id}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await ReadAsync<Year>(response);
    }

    private static async Task<Year[]> ListAsync(HttpClient client)
    {
        using var response = await client.GetAsync(Years);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await ReadAsync<Year[]>(response);
    }

    private static async Task<Classroom> CreateClassroomAsync(
        HttpClient client, Guid yearId, Guid divisionId, string classCode)
    {
        var name = $"Classroom {classCode}";
        using var response = await client.PostAsJsonAsync(
            Classrooms, new { academicYearId = yearId, classCode, name, divisionId });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await ReadAsync<Classroom>(response);
        Assert.Equal(new Classroom(created.Id, yearId, classCode, name, divisionId), created);
        return created;
    }

    private static Task<HttpResponseMessage> WriteAsync(HttpClient client, bool update, Guid id, object input) =>
        update ? client.PutAsJsonAsync($"{Years}/{id}", input) : client.PostAsJsonAsync(Years, input);

    private static async Task<T> ReadAsync<T>(HttpResponseMessage response)
    {
        var body = await response.Content.ReadFromJsonAsync<T>();
        Assert.NotNull(body);
        return body;
    }

    private static async Task AssertProblemAsync(
        HttpResponseMessage response, HttpStatusCode status, string code, string? field = null)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await ReadAsync<JsonElement>(response);
        Assert.Equal($"/problems/{code}", problem.GetProperty("type").GetString());
        Assert.Equal((int)status, problem.GetProperty("status").GetInt32());
        Assert.Equal(code, problem.GetProperty("code").GetString());
        Assert.False(string.IsNullOrWhiteSpace(problem.GetProperty("title").GetString()));
        Assert.False(string.IsNullOrWhiteSpace(problem.GetProperty("traceId").GetString()));
        if (field is not null)
            Assert.True(problem.GetProperty("errors").GetProperty(field).GetArrayLength() > 0);
    }

    private sealed record YearInput(string Name, string? StartDate, string? EndDate);
    private sealed record Year(Guid Id, string Name, string StartDate, string EndDate);
    private sealed record Classroom(Guid Id, Guid AcademicYearId, string ClassCode, string Name, Guid DivisionId);
}
