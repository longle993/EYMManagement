using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class CatalogBulkDeleteTests
{
    [Theory]
    [InlineData("classrooms", "CLASS")]
    [InlineData("children", "CHILD")]
    [InlineData("catechists", "CATECHIST")]
    public async Task Proper_grant_deletes_all_selected_and_preserves_unselected_records(string catalog, string grant)
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        var seed = await BulkCatalog.SeedAsync(admin, catalog);
        using var actor = await BulkCatalog.GrantClientAsync(fixture, admin, grant);

        using var response = await BulkCatalog.DeleteAsync(actor, catalog, seed.First, seed.Second, seed.First);

        await BulkCatalog.NoContentAsync(response);
        await BulkCatalog.ExpectRecordsAsync(admin, catalog, HttpStatusCode.NotFound, seed.First, seed.Second);
        await BulkCatalog.ExpectRecordsAsync(admin, catalog, HttpStatusCode.OK, seed.Other);
        var listed = await admin.GetFromJsonAsync<JsonElement[]>(BulkCatalog.Path(catalog));
        Assert.DoesNotContain(listed!, row => row.GetProperty("id").GetGuid() == seed.First);
        Assert.DoesNotContain(listed!, row => row.GetProperty("id").GetGuid() == seed.Second);
        Assert.Contains(listed!, row => row.GetProperty("id").GetGuid() == seed.Other);
        await BulkCatalog.ExpectParentsAsync(admin, seed);
    }

    [Theory]
    [InlineData("classrooms", "CHILD")]
    [InlineData("children", "CATECHIST")]
    [InlineData("catechists", "CLASS")]
    public async Task Authorization_denies_anonymous_and_other_catalog_grant_without_disclosing_state(
        string catalog, string differentGrant)
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        var seed = await BulkCatalog.SeedAsync(admin, catalog);
        using var anonymous = CatalogApiFactory.OpenClient(fixture);
        using var actor = await BulkCatalog.GrantClientAsync(fixture, admin, differentGrant);

        foreach (var id in new[] { seed.First, Guid.NewGuid() })
        {
            using var unsigned = await BulkCatalog.DeleteAsync(anonymous, catalog, id);
            using var denied = await BulkCatalog.DeleteAsync(actor, catalog, id);
            await BulkCatalog.ProblemAsync(unsigned, HttpStatusCode.Unauthorized, "unauthenticated", hidden: [id]);
            await BulkCatalog.ProblemAsync(denied, HttpStatusCode.Forbidden, "forbidden", hidden: [id]);
        }

        await BulkCatalog.ExpectRecordsAsync(admin, catalog, HttpStatusCode.OK, seed.First);
    }

    [Fact]
    public async Task Invalid_lists_reject_the_entire_batch_and_the_raw_entry_limit_precedes_deduplication()
    {
        using var fixture = new CatalogApiFactory();
        using var client = fixture.CreateAuthorizedClient();
        var id = await BulkCatalog.CreatePersonAsync(client, "children");
        var cases = new (string Body, string Media, HttpStatusCode Status, string Code, string? Field)[]
        {
            ("", "application/json", HttpStatusCode.BadRequest, "binding_failed", null),
            ("{", "application/json", HttpStatusCode.BadRequest, "binding_failed", null),
            ("{}", "application/json", HttpStatusCode.BadRequest, "validation_failed", "ids"),
            ("{\"ids\":null}", "application/json", HttpStatusCode.BadRequest, "validation_failed", "ids"),
            ("{\"ids\":[]}", "application/json", HttpStatusCode.BadRequest, "validation_failed", "ids"),
            (JsonSerializer.Serialize(new { ids = id }), "application/json", HttpStatusCode.BadRequest, "binding_failed", null),
            (JsonSerializer.Serialize(new { ids = new string?[] { id.ToString(), null } }), "application/json", HttpStatusCode.BadRequest, "binding_failed", null),
            (JsonSerializer.Serialize(new { ids = new[] { id.ToString(), "invalid" } }), "application/json", HttpStatusCode.BadRequest, "binding_failed", null),
            (JsonSerializer.Serialize(new { ids = new[] { id, Guid.Empty } }), "application/json", HttpStatusCode.BadRequest, "validation_failed", "ids"),
            (JsonSerializer.Serialize(new { ids = Enumerable.Repeat(id, 101) }), "application/json", HttpStatusCode.BadRequest, "validation_failed", "ids"),
            (JsonSerializer.Serialize(new { ids = new[] { id }, extra = true }), "application/json", HttpStatusCode.BadRequest, "binding_failed", null),
            (JsonSerializer.Serialize(new { ids = new[] { id } }), "text/plain", HttpStatusCode.UnsupportedMediaType, "unsupported_media_type", null)
        };
        foreach (var check in cases)
        {
            using var content = new StringContent(check.Body, Encoding.UTF8, check.Media);
            using var response = await client.PostAsync(BulkCatalog.BulkPath("children"), content);
            await BulkCatalog.ProblemAsync(response, check.Status, check.Code, check.Field, [id]);
            await BulkCatalog.ExpectRecordsAsync(client, "children", HttpStatusCode.OK, id);
        }

        using var atLimit = await BulkCatalog.DeleteAsync(client, "children", Enumerable.Repeat(id, 100).ToArray());
        await BulkCatalog.NoContentAsync(atLimit);
        await BulkCatalog.ExpectRecordsAsync(client, "children", HttpStatusCode.NotFound, id);
    }

    [Theory]
    [InlineData("classrooms")]
    [InlineData("children")]
    [InlineData("catechists")]
    public async Task Missing_foreign_and_already_removed_ids_leave_the_eligible_record_intact(string catalog)
    {
        using var fixture = new CatalogApiFactory();
        using var client = fixture.CreateAuthorizedClient();
        var seed = await BulkCatalog.SeedAsync(client, catalog);
        var foreign = catalog == "children" ? "catechists" : "children";
        var foreignId = await BulkCatalog.CreatePersonAsync(client, foreign);
        using var removed = await BulkCatalog.DeleteAsync(client, catalog, seed.Second);
        await BulkCatalog.NoContentAsync(removed);
        await BulkCatalog.ExpectRecordsAsync(client, catalog, HttpStatusCode.NotFound, seed.Second);

        foreach (var missing in new[] { Guid.NewGuid(), foreignId, seed.Second })
        {
            using var response = await BulkCatalog.DeleteAsync(client, catalog, seed.First, missing);
            await BulkCatalog.ProblemAsync(response, HttpStatusCode.NotFound, "resource_not_found", hidden: [seed.First, missing]);
            await BulkCatalog.ExpectRecordsAsync(client, catalog, HttpStatusCode.OK, seed.First);
            await BulkCatalog.ExpectRecordsAsync(client, foreign, HttpStatusCode.OK, foreignId);
        }
    }

    [Theory]
    [InlineData("classrooms")]
    [InlineData("catechists")]
    public async Task Assignments_protect_the_whole_batch_and_missing_id_takes_precedence(string catalog)
    {
        using var fixture = new CatalogApiFactory();
        using var client = fixture.CreateAuthorizedClient();
        var seed = await BulkCatalog.SeedAsync(client, catalog);
        var pair = await BulkCatalog.AssignmentAsync(client, catalog, seed);
        using var assigned = await pair.CreateAsync(client);
        await BulkCatalog.NoContentAsync(assigned);
        var missing = Guid.NewGuid();

        using var conflict = await BulkCatalog.DeleteAsync(client, catalog, seed.Second, seed.First);
        await BulkCatalog.ProblemAsync(conflict, HttpStatusCode.Conflict, "resource_in_use", hidden: [seed.First, seed.Second]);
        using var absent = await BulkCatalog.DeleteAsync(client, catalog, seed.Second, seed.First, missing);
        await BulkCatalog.ProblemAsync(absent, HttpStatusCode.NotFound, "resource_not_found", hidden: [seed.First, seed.Second, missing]);

        await BulkCatalog.ExpectRecordsAsync(client, catalog, HttpStatusCode.OK, seed.First, seed.Second);
        await pair.ExpectAssignmentAsync(client, exists: true);
    }

    [Theory]
    [InlineData("classrooms")]
    [InlineData("children")]
    [InlineData("catechists")]
    public async Task Existing_single_delete_returns_empty_success_and_reports_missing_on_retry(string catalog)
    {
        using var fixture = new CatalogApiFactory();
        using var client = fixture.CreateAuthorizedClient();
        var seed = await BulkCatalog.SeedAsync(client, catalog);
        var path = $"{BulkCatalog.Path(catalog)}/{seed.First}";
        using var anonymous = CatalogApiFactory.OpenClient(fixture);
        using var denied = await anonymous.DeleteAsync(path);
        await BulkCatalog.ProblemAsync(denied, HttpStatusCode.Unauthorized, "unauthenticated", hidden: [seed.First]);

        using var deleted = await client.DeleteAsync(path);
        await BulkCatalog.NoContentAsync(deleted);
        await BulkCatalog.ExpectRecordsAsync(client, catalog, HttpStatusCode.NotFound, seed.First);
        await BulkCatalog.ExpectRecordsAsync(client, catalog, HttpStatusCode.OK, seed.Second);
        using var retry = await client.DeleteAsync(path);
        await BulkCatalog.ProblemAsync(retry, HttpStatusCode.NotFound, "resource_not_found", hidden: [seed.First]);
    }

    [Fact]
    public async Task OpenApi_exposes_the_three_bulk_contracts()
    {
        using var fixture = new CatalogApiFactory(environment: "Development");
        using var client = CatalogApiFactory.OpenClient(fixture);
        var document = await client.GetFromJsonAsync<JsonElement>("/openapi/v1.json");
        var paths = document.GetProperty("paths");
        foreach (var catalog in new[] { "classrooms", "children", "catechists" })
        {
            Assert.True(paths.TryGetProperty(BulkCatalog.BulkPath(catalog), out var path), "The bulk route is missing.");
            var post = path.GetProperty("post");
            var body = post.GetProperty("requestBody").GetProperty("content").GetProperty("application/json");
            var schema = ResolveSchema(document, body.GetProperty("schema"));
            var ids = ResolveSchema(document, schema.GetProperty("properties").GetProperty("ids"));
            var type = ids.GetProperty("type");
            if (type.ValueKind == JsonValueKind.Array)
                Assert.Contains(type.EnumerateArray(), value => value.GetString() == "array");
            else
                Assert.Equal("array", type.GetString());
            var item = ResolveSchema(document, ids.GetProperty("items"));
            Assert.Equal("string", item.GetProperty("type").GetString());
            Assert.Equal("uuid", item.GetProperty("format").GetString());
            var responses = post.GetProperty("responses");
            Assert.False(responses.GetProperty("204").TryGetProperty("content", out _));
            foreach (var status in new[] { "400", "401", "403", "404", "415", "503" })
                Assert.True(responses.GetProperty(status).GetProperty("content").TryGetProperty("application/problem+json", out _));
            if (catalog != "children")
                Assert.True(responses.GetProperty("409").GetProperty("content").TryGetProperty("application/problem+json", out _));
        }
    }

    private static JsonElement ResolveSchema(JsonElement document, JsonElement schema) =>
        schema.TryGetProperty("$ref", out var reference)
            ? document.GetProperty("components").GetProperty("schemas").GetProperty(reference.GetString()!.Split('/')[^1])
            : schema;
}

internal static class BulkCatalog
{
    internal const string Years = "academic-years";
    internal const string Divisions = "divisions";
    internal static string Path(string catalog) => $"/api/catalog/{catalog}";
    internal static string BulkPath(string catalog) => $"{Path(catalog)}/bulk-delete";

    internal sealed record Seed(Guid First, Guid Second, Guid Other, Guid? Year = null, Guid? Division = null);

    internal sealed record Assignment(Guid Year, Guid Class, Guid Catechist)
    {
        private string Endpoint => $"{Path(Years)}/{Year}/catechist-assignments";

        internal Task<HttpResponseMessage> CreateAsync(HttpClient client) =>
            client.PostAsJsonAsync(Endpoint, new { classroomId = Class, catechistId = Catechist });

        internal async Task ExpectAssignmentAsync(HttpClient client, bool exists)
        {
            var list = await client.GetFromJsonAsync<JsonElement[]>(
                $"{Endpoint}?classroomId={Class}&catechistId={Catechist}");
            if (exists)
            {
                var pair = Assert.Single(list!);
                Assert.Equal(Class, pair.GetProperty("classroomId").GetGuid());
                Assert.Equal(Catechist, pair.GetProperty("catechistId").GetGuid());
            }
            else
            {
                Assert.Empty(list!);
            }
        }
    }

    internal static async Task<Seed> SeedAsync(HttpClient client, string catalog)
    {
        if (catalog != "classrooms")
            return new Seed(await CreatePersonAsync(client, catalog), await CreatePersonAsync(client, catalog),
                await CreatePersonAsync(client, catalog));

        var (year, division) = await CreateParentsAsync(client);
        return new Seed(await CreateRoomAsync(client, year, division, "A1"),
            await CreateRoomAsync(client, year, division, "A2"), await CreateRoomAsync(client, year, division, "A3"), year, division);
    }

    internal static async Task<Assignment> AssignmentAsync(HttpClient client, string catalog, Seed seed)
    {
        if (catalog == "classrooms")
            return new Assignment(seed.Year!.Value, seed.First, await CreatePersonAsync(client, "catechists"));

        var (year, division) = await CreateParentsAsync(client);
        return new Assignment(year, await CreateRoomAsync(client, year, division, "B1"), seed.First);
    }

    private static async Task<(Guid Year, Guid Division)> CreateParentsAsync(HttpClient client)
    {
        var year = await CreateAsync(client, Path(Years),
            new { name = "Prior catalog year", startDate = "2021-09-01", endDate = "2022-08-31" });
        var division = await CreateAsync(client, Path(Divisions), new { name = "Primary" });
        return (year, division);
    }

    private static Task<Guid> CreateRoomAsync(HttpClient client, Guid year, Guid division, string code) =>
        CreateAsync(client, Path("classrooms"), new { academicYearId = year, divisionId = division, classCode = code, name = $"Room {code}" });

    internal static Task<Guid> CreatePersonAsync(HttpClient client, string catalog)
    {
        var body = new Dictionary<string, object?>
        {
            ["saintName"] = "Peter",
            ["surnameAndMiddleName"] = "Example",
            ["givenName"] = $"Person {Guid.NewGuid():N}"[..15],
            ["dateOfBirth"] = "2016-05-12"
        };
        if (catalog == "children")
            body["parentPhone"] = "0901234567";
        return CreateAsync(client, Path(catalog), body);
    }

    private static async Task<Guid> CreateAsync(HttpClient client, string path, object body)
    {
        using var response = await client.PostAsJsonAsync(path, body);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    internal static async Task<HttpClient> GrantClientAsync(CatalogApiFactory fixture, HttpClient admin, string grant)
    {
        const string username = "bulk-delete-actor";
        var user = await CatalogApiFactory.RegisterAsync(admin, username);
        var role = await CreateAsync(admin, CatalogApiFactory.Roles, new { name = "Bulk delete actor" });
        using var granted = await admin.PutAsync(CatalogApiFactory.Grant(role, grant, "DELETE"), null);
        await NoContentAsync(granted);
        using var member = await admin.PutAsync(CatalogApiFactory.Membership(user, role), null);
        await NoContentAsync(member);
        var actor = CatalogApiFactory.OpenClient(fixture);
        await CatalogApiFactory.AuthenticateAsync(actor, username);
        return actor;
    }

    internal static Task<HttpResponseMessage> DeleteAsync(HttpClient client, string catalog, params Guid[] ids) =>
        client.PostAsJsonAsync(BulkPath(catalog), new { ids });

    internal static async Task NoContentAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Empty(await response.Content.ReadAsByteArrayAsync());
    }

    internal static async Task ProblemAsync(HttpResponseMessage response, HttpStatusCode status, string code,
        string? field = null, Guid[]? hidden = null)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var raw = await response.Content.ReadAsStringAsync();
        using var parsed = JsonDocument.Parse(raw);
        var body = parsed.RootElement;
        Assert.Equal(code, body.GetProperty("code").GetString());
        Assert.False(string.IsNullOrWhiteSpace(body.GetProperty("traceId").GetString()));
        if (field is not null)
            Assert.NotEmpty(body.GetProperty("errors").GetProperty(field).EnumerateArray());
        foreach (var id in hidden ?? [])
            Assert.DoesNotContain(id.ToString(), raw, StringComparison.OrdinalIgnoreCase);
    }

    internal static async Task ExpectRecordsAsync(HttpClient client, string catalog, HttpStatusCode status, params Guid[] ids)
    {
        foreach (var id in ids)
        {
            using var response = await client.GetAsync($"{Path(catalog)}/{id}");
            Assert.Equal(status, response.StatusCode);
            if (status == HttpStatusCode.OK)
                Assert.Equal(id, (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid());
        }
    }

    internal static async Task ExpectParentsAsync(HttpClient client, Seed seed)
    {
        if (seed.Year is Guid year && seed.Division is Guid division)
        {
            await ExpectRecordsAsync(client, Years, HttpStatusCode.OK, year);
            await ExpectRecordsAsync(client, Divisions, HttpStatusCode.OK, division);
        }
    }
}
