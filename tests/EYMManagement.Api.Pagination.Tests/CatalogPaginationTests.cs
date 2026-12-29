using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EYMManagement.Api.Tests.Acceptance;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;

namespace EYMManagement.Api.Pagination.Tests;

public sealed class CatalogPaginationTests
{
    private const string Catalog = "/api/catalog";
    private const string Years = Catalog + "/academic-years";
    private const string Rooms = Catalog + "/classrooms";
    private const string Children = Catalog + "/children";

    [Fact]
    public async Task Every_paged_collection_preserves_the_legacy_rows_and_returns_defaults()
    {
        using var host = new CatalogApiFactory();
        using var client = host.CreateAuthorizedClient();
        var year = await CreateYear(client, 2030);
        var division = await CreateDivision(client);
        var room = await CreateRoom(client, year, division, "A1");
        var catechist = await CreatePerson(client, "catechists", "Minh");
        await CreatePerson(client, "children", "Hoa");
        var assignments = Assignments(year);
        await AddAssignment(client, assignments, room, catechist);

        foreach (var path in new[] { Years, Rooms, Catalog + "/divisions", Children, Catalog + "/catechists", assignments })
        {
            var legacy = await GetJson(client, path);
            Assert.Equal(JsonValueKind.Array, legacy.ValueKind);
            Assert.Single(legacy.EnumerateArray());

            var items = AssertPage(await GetJson(client, path + "/paged"), 1, 25, 1);
            Assert.True(JsonElement.DeepEquals(legacy, items));

            var pastEnd = AssertPage(await GetJson(client, path + "/paged?page=2&pageSize=1"), 2, 1, 1);
            Assert.Empty(pastEnd.EnumerateArray());
        }
    }

    [Fact]
    public async Task Consecutive_pages_preserve_primary_order_and_guid_ties_and_return_the_partial_last_page()
    {
        using var host = new CatalogApiFactory();
        using var client = host.CreateAuthorizedClient();
        var later = await CreatePerson(client, "children", "Zan");
        var tied = new[]
        {
            await CreatePerson(client, "children", "An"),
            await CreatePerson(client, "children", "An"),
            await CreatePerson(client, "children", "An"),
            await CreatePerson(client, "children", "An")
        }.OrderBy(id => id.ToString("D"), StringComparer.Ordinal).ToArray();

        var first = AssertPage(await GetJson(client, Children + "/paged?pageSize=2"), 1, 2, 5);
        var second = AssertPage(await GetJson(client, Children + "/paged?page=2&pageSize=2"), 2, 2, 5);
        var last = AssertPage(await GetJson(client, Children + "/paged?page=3&pageSize=2"), 3, 2, 5);
        Assert.Equal(tied[..2], Ids(first));
        Assert.Equal(tied[2..], Ids(second));
        Assert.Equal(new[] { later }, Ids(last));

        var defaultSize = AssertPage(await GetJson(client, Children + "/paged?page=2"), 2, 25, 5);
        Assert.Empty(defaultSize.EnumerateArray());
    }

    [Fact]
    public async Task Default_page_size_caps_the_items_without_capping_the_total()
    {
        using var host = new CatalogApiFactory();
        using var client = host.CreateAuthorizedClient();
        for (var index = 0; index < 26; index++)
            await CreatePerson(client, "children", $"Person {index:D2}");

        var first = AssertPage(await GetJson(client, Children + "/paged"), 1, 25, 26);
        var second = AssertPage(await GetJson(client, Children + "/paged?page=2"), 2, 25, 26);
        Assert.Equal(25, first.GetArrayLength());
        var remaining = Assert.Single(second.EnumerateArray());
        Assert.Equal("Person 25", remaining.GetProperty("givenName").GetString());
    }

    [Fact]
    public async Task Classroom_and_assignment_filters_apply_before_counting_and_paging()
    {
        using var host = new CatalogApiFactory();
        using var client = host.CreateAuthorizedClient();
        var year = await CreateYear(client, 2030);
        var otherYear = await CreateYear(client, 2031);
        var division = await CreateDivision(client);
        var roomA = await CreateRoom(client, year, division, "A1");
        var roomB = await CreateRoom(client, year, division, "B1");
        var otherRoom = await CreateRoom(client, otherYear, division, "A1");
        var firstPerson = await CreatePerson(client, "catechists", "Hoa");
        var secondPerson = await CreatePerson(client, "catechists", "Minh");
        var assignments = Assignments(year);
        await AddAssignment(client, assignments, roomA, firstPerson);
        await AddAssignment(client, assignments, roomA, secondPerson);
        await AddAssignment(client, assignments, roomB, firstPerson);
        await AddAssignment(client, Assignments(otherYear), otherRoom, firstPerson);

        var rooms = AssertPage(await GetJson(client, $"{Rooms}/paged?academicYearId={year}&page=2&pageSize=1"), 2, 1, 2);
        Assert.Equal(new[] { roomB }, Ids(rooms));

        var byRoom = AssertPage(await GetJson(client, $"{assignments}/paged?classroomId={roomA}&page=2&pageSize=1"), 2, 1, 2);
        Assert.Equal(roomA, Assert.Single(byRoom.EnumerateArray()).GetProperty("classroomId").GetGuid());
        var byPerson = AssertPage(await GetJson(client, $"{assignments}/paged?catechistId={firstPerson}&page=2&pageSize=1"), 2, 1, 2);
        Assert.Equal(roomB, Assert.Single(byPerson.EnumerateArray()).GetProperty("classroomId").GetGuid());

        var both = AssertPage(await GetJson(client, $"{assignments}/paged?classroomId={roomA}&catechistId={secondPerson}"), 1, 25, 1);
        var pair = Assert.Single(both.EnumerateArray());
        Assert.Equal(roomA, pair.GetProperty("classroomId").GetGuid());
        Assert.Equal(secondPerson, pair.GetProperty("catechistId").GetGuid());

        var empty = AssertPage(await GetJson(client, $"{assignments}/paged?classroomId={otherRoom}"), 1, 25, 0);
        Assert.Empty(empty.EnumerateArray());
    }

    [Fact]
    public async Task Empty_collections_and_supported_upper_bounds_return_empty_items()
    {
        using var host = new CatalogApiFactory();
        using var client = host.CreateAuthorizedClient();

        var empty = AssertPage(await GetJson(client, Children + "/paged"), 1, 25, 0);
        Assert.Empty(empty.EnumerateArray());
        var maximumSize = AssertPage(await GetJson(client, Children + "/paged?pageSize=100"), 1, 100, 0);
        Assert.Empty(maximumSize.EnumerateArray());
        var distant = AssertPage(await GetJson(client, Children + "/paged?page=1073741824&pageSize=2"), 1073741824, 2, 0);
        Assert.Empty(distant.EnumerateArray());
    }

    [Theory]
    [InlineData("page=text")]
    [InlineData("page=1.5")]
    [InlineData("page=2147483648")]
    [InlineData("page=0")]
    [InlineData("page=-1")]
    [InlineData("pageSize=text")]
    [InlineData("pageSize=0")]
    [InlineData("pageSize=-1")]
    [InlineData("pageSize=101")]
    [InlineData("page=1073741825&pageSize=2")]
    public async Task Invalid_page_inputs_return_bad_request(string query)
    {
        using var host = new CatalogApiFactory();
        using var client = host.CreateAuthorizedClient();

        using var response = await client.GetAsync($"{Children}/paged?{query}");
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Paged_routes_preserve_existing_filter_errors_and_missing_year_behavior()
    {
        using var host = new CatalogApiFactory();
        using var client = host.CreateAuthorizedClient();
        var year = await CreateYear(client, 2030);

        await AssertStatus(client, $"{Rooms}/paged?academicYearId=invalid", HttpStatusCode.BadRequest);
        await AssertStatus(client, $"{Rooms}/paged?academicYearId={Guid.Empty}", HttpStatusCode.BadRequest);
        await AssertStatus(client, $"{Assignments(year)}/paged?classroomId={Guid.Empty}", HttpStatusCode.BadRequest);
        await AssertStatus(client, $"{Assignments(year)}/paged?catechistId=invalid", HttpStatusCode.BadRequest);
        await AssertStatus(client, Assignments(Guid.NewGuid()) + "/paged", HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Every_paged_route_enforces_its_own_view_permission()
    {
        using var host = new CatalogApiFactory();
        using var admin = host.CreateAuthorizedClient();
        using var anonymous = OpenClient(host);
        using var viewer = OpenClient(host);
        const string username = "pagination-viewer";
        var user = await RegisterAsync(admin, username);
        var role = await PostId(admin, Roles, new { name = "Pagination test role" });
        using (var membership = await admin.PutAsync(Membership(user, role), null))
            Assert.Equal(HttpStatusCode.NoContent, membership.StatusCode);
        await AuthenticateAsync(viewer, username);
        var year = await CreateYear(admin, 2030, isCurrent: true);

        foreach (var (path, function) in new[]
        {
            (Years, "ACADEMIC_YEAR"), (Rooms, "CLASS"), (Catalog + "/divisions", "DIVISION"),
            (Children, "CHILD"), (Catalog + "/catechists", "CATECHIST"),
            (Assignments(year), "CATECHIST_ASSIGNMENT")
        })
        {
            var route = path + "/paged";
            await AssertStatus(anonymous, route, HttpStatusCode.Unauthorized);
            await AssertStatus(viewer, route, HttpStatusCode.Forbidden);
            using var grant = await admin.PutAsync(Grant(role, function, "VIEW"), null);
            Assert.Equal(HttpStatusCode.NoContent, grant.StatusCode);
            await AssertStatus(viewer, route, HttpStatusCode.OK);
        }
    }

    [Fact]
    public async Task OpenApi_describes_all_paged_routes_and_keeps_legacy_array_schemas()
    {
        using var host = new CatalogApiFactory(environment: "Development");
        using var client = OpenClient(host);
        var document = await GetJson(client, "/openapi/v1.json");
        var paths = document.GetProperty("paths");

        foreach (var path in new[]
        {
            Years, Rooms, Catalog + "/divisions", Children, Catalog + "/catechists",
            Years + "/{academicYearId}/catechist-assignments"
        })
        {
            var legacy = paths.GetProperty(path).GetProperty("get");
            Assert.Equal("array", ResponseSchema(document, legacy).GetProperty("type").GetString());
            Assert.True(paths.TryGetProperty(path + "/paged", out var paged), $"Missing OpenAPI path {path}/paged.");
            var page = paged.GetProperty("get");
            var parameters = page.GetProperty("parameters").EnumerateArray().ToArray();
            foreach (var name in new[] { "page", "pageSize" })
            {
                var parameter = Assert.Single(parameters, value => value.GetProperty("name").GetString() == name);
                Assert.Equal("query", parameter.GetProperty("in").GetString());
                Assert.False(parameter.TryGetProperty("required", out var required) && required.GetBoolean());
            }

            var properties = ResponseSchema(document, page).GetProperty("properties");
            Assert.Equal(new[] { "items", "page", "pageSize", "totalCount" },
                properties.EnumerateObject().Select(property => property.Name).Order(StringComparer.Ordinal));
            Assert.Equal("array", ResolveSchema(document, properties.GetProperty("items")).GetProperty("type").GetString());
        }
    }

    private static JsonElement AssertPage(JsonElement document, int page, int pageSize, long count)
    {
        Assert.Equal(page, document.GetProperty("page").GetInt32());
        Assert.Equal(pageSize, document.GetProperty("pageSize").GetInt32());
        Assert.Equal(count, document.GetProperty("totalCount").GetInt64());
        var items = document.GetProperty("items");
        Assert.Equal(JsonValueKind.Array, items.ValueKind);
        return items;
    }

    private static Guid[] Ids(JsonElement items) =>
        items.EnumerateArray().Select(row => row.GetProperty("id").GetGuid()).ToArray();

    private static string Assignments(Guid year) => $"{Years}/{year}/catechist-assignments";

    private static Task<Guid> CreateYear(HttpClient client, int year, bool isCurrent = false) =>
        PostId(client, Years, new { name = $"Year {year}", startDate = $"{year}-01-01", endDate = $"{year}-12-31", isCurrent });

    private static Task<Guid> CreateDivision(HttpClient client) =>
        PostId(client, Catalog + "/divisions", new { name = "Pagination division" });

    private static Task<Guid> CreateRoom(HttpClient client, Guid year, Guid division, string code) =>
        PostId(client, Rooms, new { academicYearId = year, divisionId = division, classCode = code, name = $"Room {code}" });

    private static Task<Guid> CreatePerson(HttpClient client, string collection, string givenName) =>
        PostId(client, $"{Catalog}/{collection}", new { surnameAndMiddleName = "Nguyen Van", givenName, dateOfBirth = "2010-01-01" });

    private static async Task AddAssignment(HttpClient client, string path, Guid classroom, Guid catechist)
    {
        using var response = await client.PostAsJsonAsync(path, new { classroomId = classroom, catechistId = catechist });
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    private static async Task<Guid> PostId(HttpClient client, string path, object body)
    {
        using var response = await client.PostAsJsonAsync(path, body);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    private static async Task<JsonElement> GetJson(HttpClient client, string path)
    {
        using var response = await client.GetAsync(path);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static async Task AssertStatus(HttpClient client, string path, HttpStatusCode expected)
    {
        using var response = await client.GetAsync(path);
        Assert.Equal(expected, response.StatusCode);
    }

    private static JsonElement ResponseSchema(JsonElement document, JsonElement operation) =>
        ResolveSchema(document, operation.GetProperty("responses").GetProperty("200")
            .GetProperty("content").GetProperty("application/json").GetProperty("schema"));

    private static JsonElement ResolveSchema(JsonElement document, JsonElement schema) =>
        schema.TryGetProperty("$ref", out var reference)
            ? document.GetProperty("components").GetProperty("schemas")
                .GetProperty(reference.GetString()!.Split('/')[^1])
            : schema;
}
