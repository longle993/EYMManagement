using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Xunit;

namespace EYMManagement.Api.Tests.Acceptance;

/// <summary>
/// Test-local wire helpers for the Children and Catechists feature. They depend only on the approved
/// HTTP and schema contract, never on production feature types.
/// </summary>
internal static class FeatureTestApi
{
    internal const string Catalog = "/api/catalog";
    internal const string Children = "/api/catalog/children";
    internal const string Catechists = "/api/catalog/catechists";
    internal const string Years = "/api/catalog/academic-years";
    internal const string Classrooms = "/api/catalog/classrooms";
    internal const string Divisions = "/api/catalog/divisions";

    internal static readonly Guid UnknownId = Guid.Parse("5b1c2f0e-7a3d-4d52-9c11-0a7e9b6d3f21");
    internal static readonly Guid OtherUnknownId = Guid.Parse("a3f1c9d2-44be-4b6e-8d20-6c5f7e1b9a08");

    internal static string Collection(string resource) => $"{Catalog}/{resource}";

    internal static string Table(string resource) => resource switch
    {
        "children" => "Children",
        "catechists" => "Catechists",
        _ => throw new ArgumentOutOfRangeException(nameof(resource))
    };

    internal static string Assignments(Guid yearId) => $"{Years}/{yearId}/catechist-assignments";

    internal static string AssignmentPair(Guid yearId, Guid classroomId, Guid catechistId) =>
        $"{Assignments(yearId)}/{classroomId}/{catechistId}";

    internal static async Task<JsonElement> ReadJsonAsync(HttpResponseMessage response) =>
        await response.Content.ReadFromJsonAsync<JsonElement>();

    internal static string? Str(JsonElement element, string name)
    {
        var value = element.GetProperty(name);
        return value.ValueKind == JsonValueKind.Null ? null : value.GetString();
    }

    internal static Dictionary<string, object?> PersonBody(
        string resource,
        string? saint = "Phêrô",
        string surname = "Nguyễn Thị",
        string given = "An",
        string dob = "2016-05-12",
        string? phone = "090 123 4567")
    {
        var body = new Dictionary<string, object?>
        {
            ["saintName"] = saint,
            ["surnameAndMiddleName"] = surname,
            ["givenName"] = given,
            ["dateOfBirth"] = dob
        };
        if (resource == "children")
            body["parentPhone"] = phone;
        return body;
    }

    internal static async Task<Guid> CreateYearAsync(HttpClient client, int year)
    {
        using var response = await client.PostAsJsonAsync(Years,
            new { name = $"Year {year}", startDate = $"{year}-01-01", endDate = $"{year}-12-31" });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await ReadJsonAsync(response)).GetProperty("id").GetGuid();
    }

    internal static async Task<Guid> CreateDivisionAsync(HttpClient client, string name)
    {
        using var response = await client.PostAsJsonAsync(Divisions, new { name });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await ReadJsonAsync(response)).GetProperty("id").GetGuid();
    }

    internal static async Task<Guid> CreateClassroomAsync(HttpClient client, Guid yearId, string code, Guid divisionId)
    {
        using var response = await client.PostAsJsonAsync(Classrooms,
            new { academicYearId = yearId, classCode = code, name = $"Room {code}", divisionId });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await ReadJsonAsync(response)).GetProperty("id").GetGuid();
    }

    /// <summary>Fails a feature setup step with the status and problem code so the failure cause is visible in reports.</summary>
    internal static async Task RequireAsync(HttpResponseMessage response, HttpStatusCode expected, string operation)
    {
        if (response.StatusCode == expected)
            return;

        var code = "none";
        try
        {
            var body = await response.Content.ReadFromJsonAsync<JsonElement>();
            if (body.ValueKind == JsonValueKind.Object && body.TryGetProperty("code", out var value))
                code = value.GetString() ?? "none";
        }
        catch (Exception exception) when (exception is JsonException or NotSupportedException)
        {
            code = "unreadable";
        }

        throw new Xunit.Sdk.XunitException(
            $"Feature setup '{operation}' expected {(int)expected} {expected} but returned {(int)response.StatusCode} {response.StatusCode} with problem code '{code}'.");
    }

    internal static async Task<JsonElement[]> ListRowsAsync(HttpClient client, string path)
    {
        using var response = await client.GetAsync(path);
        await RequireAsync(response, HttpStatusCode.OK, $"GET {path}");
        var body = await ReadJsonAsync(response);
        Assert.Equal(JsonValueKind.Array, body.ValueKind);
        return body.EnumerateArray().ToArray();
    }

    internal static async Task<JsonElement> CreatePersonAsync(HttpClient client, string resource, object body)
    {
        using var response = await client.PostAsJsonAsync(Collection(resource), body);
        await RequireAsync(response, HttpStatusCode.Created, $"POST {Collection(resource)}");
        return await ReadJsonAsync(response);
    }

    internal static async Task<Guid> CreatePersonIdAsync(HttpClient client, string resource, string given = "An")
    {
        var created = await CreatePersonAsync(client, resource, PersonBody(resource, given: given));
        return created.GetProperty("id").GetGuid();
    }

    internal static async Task AddAssignmentAsync(HttpClient client, Guid yearId, Guid classroomId, Guid catechistId)
    {
        using var response = await client.PostAsJsonAsync(Assignments(yearId), new { classroomId, catechistId });
        await RequireAsync(response, HttpStatusCode.NoContent, "POST catechist assignment");
        Assert.Empty(await response.Content.ReadAsByteArrayAsync());
    }

    internal static async Task<string> SnapshotAsync(HttpClient client, params string[] paths)
    {
        var builder = new StringBuilder();
        foreach (var path in paths)
        {
            using var response = await client.GetAsync(path);
            builder.Append((int)response.StatusCode).Append(':')
                .Append(await response.Content.ReadAsStringAsync()).Append('\n');
        }

        return builder.ToString();
    }

    internal static async Task<JsonElement> AssertProblemAsync(
        HttpResponseMessage response,
        HttpStatusCode status,
        string code,
        string? field = null,
        params string[] forbidden)
    {
        var problem = await HttpContractTests.ReadProblemAsync(response, status, code);
        if (field is not null)
        {
            Assert.True(problem.TryGetProperty("errors", out var errors), "A field problem must include errors.");
            Assert.True(errors.TryGetProperty(field, out var messages) && messages.GetArrayLength() > 0,
                $"Expected an error for {field}.");
        }

        var text = problem.GetRawText();
        foreach (var value in forbidden)
            Assert.DoesNotContain(value, text, StringComparison.OrdinalIgnoreCase);
        return problem;
    }

    internal static void AssertPerson(
        string resource, JsonElement actual, Guid? id, string? saint, string surname, string given, string dob, string? phone)
    {
        var expectedNames = resource == "children"
            ? new[] { "dateOfBirth", "givenName", "id", "parentPhone", "saintName", "surnameAndMiddleName" }
            : ["dateOfBirth", "givenName", "id", "saintName", "surnameAndMiddleName"];
        Assert.Equal(expectedNames, actual.EnumerateObject().Select(p => p.Name).OrderBy(n => n, StringComparer.Ordinal).ToArray());
        if (id is { } expectedId)
            Assert.Equal(expectedId, actual.GetProperty("id").GetGuid());
        Assert.NotEqual(Guid.Empty, actual.GetProperty("id").GetGuid());
        Assert.Equal(saint, Str(actual, "saintName"));
        Assert.Equal(surname, Str(actual, "surnameAndMiddleName"));
        Assert.Equal(given, Str(actual, "givenName"));
        Assert.Equal(dob, Str(actual, "dateOfBirth"));
        if (resource == "children")
            Assert.Equal(phone, Str(actual, "parentPhone"));
    }

    internal static WebApplicationFactory<Program> WithClock(CatalogApiFactory fixture, DateTimeOffset now) =>
        fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(new FixedTimeProvider(now));
        }));

    internal static HttpClient ClientFor(WebApplicationFactory<Program> host, TestIssuer issuer, string subject = "admin")
    {
        var client = host.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            AllowAutoRedirect = false
        });
        client.DefaultRequestHeaders.Authorization =
            new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", issuer.Token(subject));
        return client;
    }

    internal static async Task<(HttpResponseMessage First, HttpResponseMessage Second)> RaceAsync(
        Func<Task<HttpResponseMessage>> sendFirst, Func<Task<HttpResponseMessage>> sendSecond)
    {
        var start = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var first = SendWhenReady(sendFirst);
        var second = SendWhenReady(sendSecond);
        start.SetResult();
        var responses = await Task.WhenAll(first, second);
        return (responses[0], responses[1]);

        async Task<HttpResponseMessage> SendWhenReady(Func<Task<HttpResponseMessage>> send)
        {
            await start.Task;
            return await send();
        }
    }
}

internal sealed class FixedTimeProvider(DateTimeOffset now) : TimeProvider
{
    public override DateTimeOffset GetUtcNow() => now;
}

internal static class FeatureSql
{
    internal static List<string> Rows(SqlConnection connection, string sql, params (string Name, object? Value)[] parameters) =>
        CatalogSql.ReadStrings(connection, sql, command =>
        {
            foreach (var (name, value) in parameters)
                command.Parameters.AddWithValue(name, value ?? DBNull.Value);
        });

    internal static int Count(SqlConnection connection, string sql, params (string Name, object? Value)[] parameters) =>
        int.Parse(Assert.Single(Rows(connection, sql, parameters)), System.Globalization.CultureInfo.InvariantCulture);

    internal static void Execute(SqlConnection connection, string sql, params (string Name, object? Value)[] parameters)
    {
        using var command = connection.CreateCommand();
        command.CommandText = sql;
        foreach (var (name, value) in parameters)
            command.Parameters.AddWithValue(name, value ?? DBNull.Value);
        command.ExecuteNonQuery();
    }

    internal static async Task ExecuteIndependentAsync(
        string connectionString, string sql, params (string Name, object? Value)[] parameters)
    {
        await using var connection = new SqlConnection(connectionString);
        await connection.OpenAsync();
        await using var command = connection.CreateCommand();
        command.CommandText = "SET LOCK_TIMEOUT 10000;\n" + sql;
        foreach (var (name, value) in parameters)
            command.Parameters.AddWithValue(name, value ?? DBNull.Value);
        await command.ExecuteNonQueryAsync();
    }

    internal static void InsertPerson(
        SqlConnection connection, string table, Guid id, string given, string surname, string dob,
        string? saint = null, string? phone = null)
    {
        var children = table == "Children";
        Execute(connection, $"""
            INSERT INTO [{table}]
                (Id, SaintName, SurnameAndMiddleName, GivenName, DateOfBirth{(children ? ", ParentPhone" : "")},
                 Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES
                (@id, @saint, @surname, @given, @dob{(children ? ", @phone" : "")},
                 'Active', SYSUTCDATETIME(), SYSUTCDATETIME(), 'fixture', 'fixture');
            """,
            ("@id", id), ("@saint", saint), ("@surname", surname), ("@given", given), ("@dob", dob), ("@phone", phone));
    }

    internal static void InsertAssignment(SqlConnection connection, Guid classroomId, Guid catechistId) =>
        Execute(connection, """
            INSERT INTO CatechistAssignments
                (ClassroomId, CatechistId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES
                (@classroomId, @catechistId, 'Active', SYSUTCDATETIME(), SYSUTCDATETIME(), 'fixture', 'fixture');
            """,
            ("@classroomId", classroomId), ("@catechistId", catechistId));
}

public sealed class PersonCatalogTests
{
    public static IEnumerable<object[]> Resources => [["children"], ["catechists"]];

    // ---- AC-02, AC-03, TC-02: create, Location, list, detail ----------------------------------------------

    [Theory]
    [MemberData(nameof(Resources))]
    public async Task Person_is_created_with_a_followable_location_and_complete_readback(string resource)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var collection = FeatureTestApi.Collection(resource);
        Assert.Empty(await FeatureTestApi.ListRowsAsync(client, collection));

        using var response = await client.PostAsJsonAsync(collection,
            FeatureTestApi.PersonBody(resource, "Phêrô", "Nguyễn Thị", "An", "2016-05-12", "090 123 4567"));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await FeatureTestApi.ReadJsonAsync(response);
        var id = created.GetProperty("id").GetGuid();
        FeatureTestApi.AssertPerson(resource, created, id, "Phêrô", "Nguyễn Thị", "An", "2016-05-12", "090 123 4567");
        var location = Assert.IsType<Uri>(response.Headers.Location);
        Assert.Equal($"/api/catalog/{resource}/{id}", location.IsAbsoluteUri ? location.AbsolutePath : location.OriginalString);

        using var followed = await client.GetAsync(location);
        Assert.Equal(HttpStatusCode.OK, followed.StatusCode);
        Assert.True(JsonElement.DeepEquals(created, await FeatureTestApi.ReadJsonAsync(followed)));
        using var list = await client.GetAsync(collection);
        Assert.Equal(HttpStatusCode.OK, list.StatusCode);
        var rows = (await FeatureTestApi.ReadJsonAsync(list)).EnumerateArray().ToArray();
        Assert.True(JsonElement.DeepEquals(created, Assert.Single(rows)));
    }

    [Theory]
    [MemberData(nameof(Resources))]
    public async Task Empty_collection_returns_an_empty_json_array(string resource)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        await FeatureTestApi.CreatePersonAsync(client, resource, FeatureTestApi.PersonBody(resource));
        var id = (await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Collection(resource))).Single().GetProperty("id").GetGuid();
        using var deleted = await client.DeleteAsync($"{FeatureTestApi.Collection(resource)}/{id}");
        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);

        using var list = await client.GetAsync(FeatureTestApi.Collection(resource));

        Assert.Equal(HttpStatusCode.OK, list.StatusCode);
        var rows = await FeatureTestApi.ReadJsonAsync(list);
        Assert.Equal(JsonValueKind.Array, rows.ValueKind);
        Assert.Empty(rows.EnumerateArray());
    }

    // ---- AC-06, TC-03: optional values, surname alone, trimming -------------------------------------------

    [Theory]
    [InlineData("children", "omitted")]
    [InlineData("children", "null")]
    [InlineData("children", "empty")]
    [InlineData("children", "whitespace")]
    [InlineData("catechists", "omitted")]
    [InlineData("catechists", "null")]
    [InlineData("catechists", "empty")]
    [InlineData("catechists", "whitespace")]
    public async Task Optional_values_become_json_null_and_a_surname_alone_is_accepted(string resource, string variant)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var body = FeatureTestApi.PersonBody(resource, surname: "Nguyễn", given: "Bình");
        foreach (var key in resource == "children" ? new[] { "saintName", "parentPhone" } : ["saintName"])
        {
            switch (variant)
            {
                case "omitted": body.Remove(key); break;
                case "null": body[key] = null; break;
                case "empty": body[key] = ""; break;
                default: body[key] = "   "; break;
            }
        }

        var created = await FeatureTestApi.CreatePersonAsync(client, resource, body);

        var id = created.GetProperty("id").GetGuid();
        FeatureTestApi.AssertPerson(resource, created, id, null, "Nguyễn", "Bình", "2016-05-12", null);
        Assert.Equal(JsonValueKind.Null, created.GetProperty("saintName").ValueKind);
        using var detail = await client.GetAsync($"{FeatureTestApi.Collection(resource)}/{id}");
        Assert.True(JsonElement.DeepEquals(created, await FeatureTestApi.ReadJsonAsync(detail)));
        using var db = CatalogApiFactory.OpenCatalogConnection(factory);
        Assert.Equal(1, FeatureSql.Count(db, $"SELECT COUNT(*) FROM [{FeatureTestApi.Table(resource)}] WHERE SaintName IS NULL"));
    }

    [Theory]
    [MemberData(nameof(Resources))]
    public async Task Names_are_trimmed_and_keep_internal_spacing_case_and_accents(string resource)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var collection = FeatureTestApi.Collection(resource);
        var created = await FeatureTestApi.CreatePersonAsync(client, resource, FeatureTestApi.PersonBody(
            resource, "  Phêrô  ", "  Nguyễn   Thị  Hồng  ", " ÂN Đức ", "2016-05-12", "  090 123 4567  "));
        var id = created.GetProperty("id").GetGuid();
        FeatureTestApi.AssertPerson(resource, created, id, "Phêrô", "Nguyễn   Thị  Hồng", "ÂN Đức", "2016-05-12", "090 123 4567");

        using var update = await client.PutAsJsonAsync($"{collection}/{id}", FeatureTestApi.PersonBody(
            resource, " Giuse ", "\tTrần  Văn\t", "  Đạt ", "2015-01-02", " +84 90 123 4567 "));

        Assert.Equal(HttpStatusCode.OK, update.StatusCode);
        FeatureTestApi.AssertPerson(resource, await FeatureTestApi.ReadJsonAsync(update), id,
            "Giuse", "Trần  Văn", "Đạt", "2015-01-02", "+84 90 123 4567");
    }

    [Theory]
    [MemberData(nameof(Resources))]
    public async Task Repeated_personal_details_create_distinct_independently_editable_records(string resource)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var collection = FeatureTestApi.Collection(resource);
        var first = await FeatureTestApi.CreatePersonAsync(client, resource, FeatureTestApi.PersonBody(resource));
        var second = await FeatureTestApi.CreatePersonAsync(client, resource, FeatureTestApi.PersonBody(resource));
        var firstId = first.GetProperty("id").GetGuid();
        var secondId = second.GetProperty("id").GetGuid();
        Assert.NotEqual(firstId, secondId);

        using var update = await client.PutAsJsonAsync($"{collection}/{secondId}",
            FeatureTestApi.PersonBody(resource, given: "Khác"));

        Assert.Equal(HttpStatusCode.OK, update.StatusCode);
        using var firstDetail = await client.GetAsync($"{collection}/{firstId}");
        Assert.True(JsonElement.DeepEquals(first, await FeatureTestApi.ReadJsonAsync(firstDetail)));
        var rows = await FeatureTestApi.ListRowsAsync(client, collection);
        Assert.Equal(2, rows.Length);
    }

    [Fact]
    public async Task Siblings_share_a_parent_phone_and_stay_separately_addressable()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var older = await FeatureTestApi.CreatePersonAsync(client, "children",
            FeatureTestApi.PersonBody("children", given: "Lan", phone: "0901234567"));
        var younger = await FeatureTestApi.CreatePersonAsync(client, "children",
            FeatureTestApi.PersonBody("children", given: "Mai", dob: "2018-03-04", phone: "0901234567"));

        Assert.NotEqual(older.GetProperty("id").GetGuid(), younger.GetProperty("id").GetGuid());
        Assert.Equal("0901234567", FeatureTestApi.Str(older, "parentPhone"));
        Assert.Equal("0901234567", FeatureTestApi.Str(younger, "parentPhone"));
        using var change = await client.PutAsJsonAsync($"{FeatureTestApi.Children}/{older.GetProperty("id").GetGuid()}",
            FeatureTestApi.PersonBody("children", given: "Lan", phone: "0987654321"));
        Assert.Equal(HttpStatusCode.OK, change.StatusCode);
        using var youngerDetail = await client.GetAsync($"{FeatureTestApi.Children}/{younger.GetProperty("id").GetGuid()}");
        Assert.Equal("0901234567", FeatureTestApi.Str(await FeatureTestApi.ReadJsonAsync(youngerDetail), "parentPhone"));
    }

    // ---- AC-05, TC-03: invalid writes ---------------------------------------------------------------------

    private sealed record InvalidCase(
        string Label,
        string[] Resources,
        Action<Dictionary<string, object?>>? Mutate,
        Func<string, string>? Raw,
        HttpStatusCode Status,
        string Code,
        string? Field,
        string MediaType = "application/json",
        bool NoBody = false);

    private static readonly string[] Both = ["children", "catechists"];
    private static readonly string[] ChildOnly = ["children"];
    private static readonly string[] CatechistOnly = ["catechists"];
    private const HttpStatusCode BadRequest = HttpStatusCode.BadRequest;

    private static readonly InvalidCase[] InvalidCases =
    [
        new("surname-missing", Both, b => b.Remove("surnameAndMiddleName"), null, BadRequest, "validation_failed", "surnameAndMiddleName"),
        new("surname-null", Both, b => b["surnameAndMiddleName"] = null, null, BadRequest, "validation_failed", "surnameAndMiddleName"),
        new("surname-blank", Both, b => b["surnameAndMiddleName"] = "   ", null, BadRequest, "validation_failed", "surnameAndMiddleName"),
        new("given-missing", Both, b => b.Remove("givenName"), null, BadRequest, "validation_failed", "givenName"),
        new("given-null", Both, b => b["givenName"] = null, null, BadRequest, "validation_failed", "givenName"),
        new("given-blank", Both, b => b["givenName"] = "\t ", null, BadRequest, "validation_failed", "givenName"),
        new("dob-missing", Both, b => b.Remove("dateOfBirth"), null, BadRequest, "validation_failed", "dateOfBirth"),
        new("dob-null", Both, b => b["dateOfBirth"] = null, null, BadRequest, "validation_failed", "dateOfBirth"),
        new("dob-future", Both, b => b["dateOfBirth"] = "2999-01-01", null, BadRequest, "validation_failed", "dateOfBirth"),
        new("dob-noncanonical-text", Both, b => b["dateOfBirth"] = "2016-5-12", null, BadRequest, "binding_failed", null),
        new("dob-slash-text", Both, b => b["dateOfBirth"] = "12/05/2016", null, BadRequest, "binding_failed", null),
        new("dob-impossible-calendar-date", Both, b => b["dateOfBirth"] = "2016-02-30", null, BadRequest, "binding_failed", null),
        new("dob-with-time", Both, b => b["dateOfBirth"] = "2016-05-12T00:00:00", null, BadRequest, "binding_failed", null),
        new("dob-number", Both, b => b["dateOfBirth"] = 20160512, null, BadRequest, "binding_failed", null),
        new("dob-object", Both, b => b["dateOfBirth"] = new Dictionary<string, object>(), null, BadRequest, "binding_failed", null),
        new("name-wrong-type", Both, b => b["givenName"] = 42, null, BadRequest, "binding_failed", null),
        new("unknown-property", Both, b => b["extra"] = true, null, BadRequest, "binding_failed", null),
        new("case-mismatched-property", Both, b => { b.Remove("givenName"); b["GivenName"] = "Marker Given Private"; }, null, BadRequest, "binding_failed", null),
        new("duplicate-property", Both, null, json => json.Insert(1, "\"givenName\":\"Duplicate\","), BadRequest, "binding_failed", null),
        new("malformed-json", Both, null, json => json[..^1], BadRequest, "binding_failed", null),
        new("null-literal-body", Both, null, _ => "null", BadRequest, "binding_failed", null),
        new("missing-body", Both, null, null, BadRequest, "binding_failed", null, NoBody: true),
        new("wrong-media-type", Both, null, null, HttpStatusCode.UnsupportedMediaType, "unsupported_media_type", null, "text/plain"),
        new("phone-too-short", ChildOnly, b => b["parentPhone"] = "123456", null, BadRequest, "validation_failed", "parentPhone"),
        new("phone-letters", ChildOnly, b => b["parentPhone"] = "090abc4567", null, BadRequest, "validation_failed", "parentPhone"),
        new("phone-wrong-type", ChildOnly, b => b["parentPhone"] = 901234567, null, BadRequest, "binding_failed", null),
        new("catechist-parent-phone", CatechistOnly, b => b["parentPhone"] = "0901234567", null, BadRequest, "binding_failed", null),
    ];

    public static IEnumerable<object[]> InvalidWrites =>
        from invalid in InvalidCases
        from resource in invalid.Resources
        from verb in new[] { "POST", "PUT" }
        select new object[] { resource, verb, invalid.Label };

    [Theory]
    [MemberData(nameof(InvalidWrites))]
    public async Task Invalid_person_writes_return_safe_problems_and_leave_state_unchanged(
        string resource, string verb, string label)
    {
        var invalid = InvalidCases.Single(candidate => candidate.Label == label);
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var collection = FeatureTestApi.Collection(resource);
        var existing = await FeatureTestApi.CreatePersonAsync(client, resource, FeatureTestApi.PersonBody(resource, given: "Existing"));
        var id = existing.GetProperty("id").GetGuid();
        var before = await FeatureTestApi.SnapshotAsync(client, collection, $"{collection}/{id}");
        var body = FeatureTestApi.PersonBody(resource, "Marker Saint Private", "Marker Surname Private", "Marker Given Private", "2016-05-12", "090 777 1234");
        invalid.Mutate?.Invoke(body);
        HttpContent? content = null;
        if (!invalid.NoBody)
        {
            var json = JsonSerializer.Serialize(body);
            content = new StringContent(invalid.Raw is null ? json : invalid.Raw(json), Encoding.UTF8, invalid.MediaType);
        }

        using var request = new HttpRequestMessage(
            verb == "POST" ? HttpMethod.Post : HttpMethod.Put,
            verb == "POST" ? collection : $"{collection}/{id}")
        { Content = content };
        using var response = await client.SendAsync(request);

        await FeatureTestApi.AssertProblemAsync(response, invalid.Status, invalid.Code, invalid.Field,
            "Marker Saint Private", "Marker Surname Private", "Marker Given Private", "090 777 1234", id.ToString());
        Assert.Equal(before, await FeatureTestApi.SnapshotAsync(client, collection, $"{collection}/{id}"));
    }

    private static readonly Dictionary<string, (string Phone, bool Valid)> PhoneCases = new()
    {
        ["valid-7-digits"] = ("1234567", true),
        ["valid-15-digits"] = ("123456789012345", true),
        ["valid-leading-zero"] = ("0901234567", true),
        ["valid-plus-prefix"] = ("+84901234567", true),
        ["valid-plus-7-digits"] = ("+1234567", true),
        ["valid-spaces"] = ("090 123 4567", true),
        ["valid-hyphens"] = ("090-123-4567", true),
        ["valid-dots"] = ("090.123.4567", true),
        ["valid-area-code-parentheses"] = ("(028) 3822 1234", true),
        ["valid-touching-parentheses"] = ("(028)38221234", true),
        ["valid-plus-with-parentheses"] = ("+84 (28) 3822 1234", true),
        ["valid-surrounding-spaces"] = ("  0901234567  ", true),
        ["invalid-6-digits"] = ("123456", false),
        ["invalid-16-digits"] = ("1234567890123456", false),
        ["invalid-plus-then-zero"] = ("+0123456789", false),
        ["invalid-plus-only"] = ("+", false),
        ["invalid-plus-then-space"] = ("+ 84901234567", false),
        ["invalid-letters"] = ("090abc4567", false),
        ["invalid-double-space"] = ("090  123 4567", false),
        ["invalid-leading-separator"] = ("-0901234567", false),
        ["invalid-trailing-separator"] = ("0901234567-", false),
        ["invalid-unbalanced-open"] = ("(028 38221234", false),
        ["invalid-unbalanced-close"] = ("028) 38221234", false),
        ["invalid-two-parenthesized-groups"] = ("(028) (3822) 1234", false),
        ["invalid-empty-parentheses"] = ("()0901234567", false),
        ["invalid-slash-separator"] = ("090/123/4567", false),
        ["invalid-non-ascii-digits"] = ("\uFF10\uFF19\uFF10\uFF11\uFF12\uFF13\uFF14\uFF15\uFF16\uFF17", false),
        ["invalid-second-plus"] = ("+84+901234567", false),
        ["invalid-extension-text"] = ("090 123 4567 ext 12", false),
    };

    public static IEnumerable<object[]> PhoneLabels => PhoneCases.Keys.Select(label => new object[] { label });

    [Theory]
    [MemberData(nameof(PhoneLabels))]
    public async Task Child_parent_phone_notation_is_accepted_or_rejected_at_the_documented_boundaries(string label)
    {
        var (phone, valid) = PhoneCases[label];
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        await FeatureTestApi.CreatePersonAsync(client, "children", FeatureTestApi.PersonBody("children", given: "Existing"));
        var before = await FeatureTestApi.SnapshotAsync(client, FeatureTestApi.Children);

        using var response = await client.PostAsJsonAsync(FeatureTestApi.Children,
            FeatureTestApi.PersonBody("children", given: "Phone", phone: phone));

        if (valid)
        {
            Assert.Equal(HttpStatusCode.Created, response.StatusCode);
            var created = await FeatureTestApi.ReadJsonAsync(response);
            Assert.Equal(phone.Trim(), FeatureTestApi.Str(created, "parentPhone"));
            using var detail = await client.GetAsync($"{FeatureTestApi.Children}/{created.GetProperty("id").GetGuid()}");
            Assert.Equal(phone.Trim(), FeatureTestApi.Str(await FeatureTestApi.ReadJsonAsync(detail), "parentPhone"));
        }
        else
        {
            await FeatureTestApi.AssertProblemAsync(response, HttpStatusCode.BadRequest, "validation_failed", "parentPhone");
            Assert.Equal(before, await FeatureTestApi.SnapshotAsync(client, FeatureTestApi.Children));
        }
    }

    [Fact]
    public async Task Child_update_validates_and_stores_the_phone_exactly_and_can_clear_it()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var id = await FeatureTestApi.CreatePersonIdAsync(client, "children");
        var path = $"{FeatureTestApi.Children}/{id}";

        using var invalid = await client.PutAsJsonAsync(path, FeatureTestApi.PersonBody("children", phone: "12ab"));
        await FeatureTestApi.AssertProblemAsync(invalid, HttpStatusCode.BadRequest, "validation_failed", "parentPhone");
        using var kept = await client.GetAsync(path);
        Assert.Equal("090 123 4567", FeatureTestApi.Str(await FeatureTestApi.ReadJsonAsync(kept), "parentPhone"));

        using var international = await client.PutAsJsonAsync(path, FeatureTestApi.PersonBody("children", phone: "+84 (28) 3822-1234"));
        Assert.Equal(HttpStatusCode.OK, international.StatusCode);
        Assert.Equal("+84 (28) 3822-1234", FeatureTestApi.Str(await FeatureTestApi.ReadJsonAsync(international), "parentPhone"));

        var cleared = FeatureTestApi.PersonBody("children");
        cleared.Remove("parentPhone");
        using var clear = await client.PutAsJsonAsync(path, cleared);
        Assert.Equal(HttpStatusCode.OK, clear.StatusCode);
        Assert.Equal(JsonValueKind.Null, (await FeatureTestApi.ReadJsonAsync(clear)).GetProperty("parentPhone").ValueKind);
    }

    // ---- TC-03: Vietnam calendar-day cutoff using a frozen clock ------------------------------------------

    public static IEnumerable<object[]> ClockCases =>
        from resource in new[] { "children", "catechists" }
        from verb in new[] { "POST", "PUT" }
        from instant in new[] { "before-vietnam-midnight", "after-vietnam-midnight" }
        select new object[] { resource, verb, instant };

    [Theory]
    [MemberData(nameof(ClockCases))]
    public async Task Birth_date_cutoff_follows_the_Vietnam_calendar_day(string resource, string verb, string instant)
    {
        var beforeMidnight = instant == "before-vietnam-midnight";
        var now = beforeMidnight
            ? new DateTimeOffset(2026, 12, 13, 16, 59, 59, TimeSpan.Zero)
            : new DateTimeOffset(2026, 12, 13, 17, 0, 0, TimeSpan.Zero);
        var today = beforeMidnight ? "2026-12-13" : "2026-12-14";
        var tomorrow = beforeMidnight ? "2026-12-14" : "2026-12-15";
        using var fixture = new CatalogApiFactory();
        using var host = FeatureTestApi.WithClock(fixture, now);
        using var client = FeatureTestApi.ClientFor(host, fixture.Issuer);
        var collection = FeatureTestApi.Collection(resource);
        var baseline = await FeatureTestApi.CreatePersonAsync(client, resource,
            FeatureTestApi.PersonBody(resource, given: "Baseline", dob: "2016-01-01"));
        var id = baseline.GetProperty("id").GetGuid();
        var before = await FeatureTestApi.SnapshotAsync(client, collection);
        var target = verb == "POST" ? collection : $"{collection}/{id}";
        var method = verb == "POST" ? HttpMethod.Post : HttpMethod.Put;

        using var rejected = await client.SendAsync(new HttpRequestMessage(method, target)
        {
            Content = JsonContent.Create(FeatureTestApi.PersonBody(resource, given: "Future", dob: tomorrow))
        });
        await FeatureTestApi.AssertProblemAsync(rejected, HttpStatusCode.BadRequest, "validation_failed", "dateOfBirth");
        Assert.Equal(before, await FeatureTestApi.SnapshotAsync(client, collection));

        using var accepted = await client.SendAsync(new HttpRequestMessage(method, target)
        {
            Content = JsonContent.Create(FeatureTestApi.PersonBody(resource, given: "Today", dob: today))
        });
        Assert.Equal(verb == "POST" ? HttpStatusCode.Created : HttpStatusCode.OK, accepted.StatusCode);
        Assert.Equal(today, FeatureTestApi.Str(await FeatureTestApi.ReadJsonAsync(accepted), "dateOfBirth"));
    }

    // ---- AC-04, TC-02: update ------------------------------------------------------------------------------

    [Theory]
    [MemberData(nameof(Resources))]
    public async Task Update_replaces_every_mutable_field_and_keeps_the_original_identity(string resource)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var collection = FeatureTestApi.Collection(resource);
        var original = await FeatureTestApi.CreatePersonAsync(client, resource, FeatureTestApi.PersonBody(resource));
        var id = original.GetProperty("id").GetGuid();

        using var update = await client.PutAsJsonAsync($"{collection}/{id}",
            FeatureTestApi.PersonBody(resource, "Anna", "Lê Thị", "Hoa", "2014-02-28", "0987654321"));

        Assert.Equal(HttpStatusCode.OK, update.StatusCode);
        var updated = await FeatureTestApi.ReadJsonAsync(update);
        FeatureTestApi.AssertPerson(resource, updated, id, "Anna", "Lê Thị", "Hoa", "2014-02-28", "0987654321");
        using var detail = await client.GetAsync($"{collection}/{id}");
        Assert.True(JsonElement.DeepEquals(updated, await FeatureTestApi.ReadJsonAsync(detail)));
        var rows = await FeatureTestApi.ListRowsAsync(client, collection);
        Assert.True(JsonElement.DeepEquals(updated, Assert.Single(rows)));

        var cleared = FeatureTestApi.PersonBody(resource, "Anna", "Lê Thị", "Hoa", "2014-02-28", "0987654321");
        cleared.Remove("saintName");
        cleared.Remove("parentPhone");
        using var clear = await client.PutAsJsonAsync($"{collection}/{id}", cleared);
        Assert.Equal(HttpStatusCode.OK, clear.StatusCode);
        FeatureTestApi.AssertPerson(resource, await FeatureTestApi.ReadJsonAsync(clear), id, null, "Lê Thị", "Hoa", "2014-02-28", null);

        using var same = await client.PutAsJsonAsync($"{collection}/{id}", cleared);
        Assert.Equal(HttpStatusCode.OK, same.StatusCode);
    }

    // ---- AC-07, TC-04: missing resources ------------------------------------------------------------------

    [Theory]
    [MemberData(nameof(Resources))]
    public async Task Missing_person_is_reported_as_resource_not_found_without_changing_other_records(string resource)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var collection = FeatureTestApi.Collection(resource);
        var existing = await FeatureTestApi.CreatePersonIdAsync(client, resource);
        var before = await FeatureTestApi.SnapshotAsync(client, collection, $"{collection}/{existing}");

        foreach (var missing in new[] { FeatureTestApi.UnknownId, Guid.Empty })
        {
            var path = $"{collection}/{missing}";
            using var detail = await client.GetAsync(path);
            await FeatureTestApi.AssertProblemAsync(detail, HttpStatusCode.NotFound, "resource_not_found");
            using var update = await client.PutAsJsonAsync(path, FeatureTestApi.PersonBody(resource));
            await FeatureTestApi.AssertProblemAsync(update, HttpStatusCode.NotFound, "resource_not_found");
            using var delete = await client.DeleteAsync(path);
            await FeatureTestApi.AssertProblemAsync(delete, HttpStatusCode.NotFound, "resource_not_found");
        }

        Assert.Equal(before, await FeatureTestApi.SnapshotAsync(client, collection, $"{collection}/{existing}"));
    }

    [Theory]
    [MemberData(nameof(Resources))]
    public async Task Malformed_route_ids_miss_the_route_instead_of_reporting_a_missing_resource(string resource)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var collection = FeatureTestApi.Collection(resource);
        await FeatureTestApi.CreatePersonIdAsync(client, resource);

        using var detail = await client.GetAsync($"{collection}/not-a-guid");
        await FeatureTestApi.AssertProblemAsync(detail, HttpStatusCode.NotFound, "route_not_found");
        using var update = await client.PutAsJsonAsync($"{collection}/not-a-guid", FeatureTestApi.PersonBody(resource));
        await FeatureTestApi.AssertProblemAsync(update, HttpStatusCode.NotFound, "route_not_found");
        using var delete = await client.DeleteAsync($"{collection}/not-a-guid");
        await FeatureTestApi.AssertProblemAsync(delete, HttpStatusCode.NotFound, "route_not_found");
    }

    [Theory]
    [MemberData(nameof(Resources))]
    public async Task Update_binding_and_field_validation_precede_the_resource_lookup(string resource)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var collection = FeatureTestApi.Collection(resource);
        await FeatureTestApi.CreatePersonIdAsync(client, resource);
        var path = $"{collection}/{FeatureTestApi.UnknownId}";

        using var malformed = await client.PutAsync(path, new StringContent("{", Encoding.UTF8, "application/json"));
        await FeatureTestApi.AssertProblemAsync(malformed, HttpStatusCode.BadRequest, "binding_failed");
        var blank = FeatureTestApi.PersonBody(resource, given: " ");
        using var invalid = await client.PutAsJsonAsync(path, blank);
        await FeatureTestApi.AssertProblemAsync(invalid, HttpStatusCode.BadRequest, "validation_failed", "givenName");
        using var valid = await client.PutAsJsonAsync(path, FeatureTestApi.PersonBody(resource));
        await FeatureTestApi.AssertProblemAsync(valid, HttpStatusCode.NotFound, "resource_not_found");
    }

    // ---- AC-08, TC-04: delete -----------------------------------------------------------------------------

    [Theory]
    [MemberData(nameof(Resources))]
    public async Task Delete_permanently_removes_the_person_and_only_that_person(string resource)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var collection = FeatureTestApi.Collection(resource);
        var doomed = await FeatureTestApi.CreatePersonIdAsync(client, resource, "Doomed");
        var kept = await FeatureTestApi.CreatePersonIdAsync(client, resource, "Kept");

        using var delete = await client.DeleteAsync($"{collection}/{doomed}");

        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        Assert.Empty(await delete.Content.ReadAsByteArrayAsync());
        using var detail = await client.GetAsync($"{collection}/{doomed}");
        await FeatureTestApi.AssertProblemAsync(detail, HttpStatusCode.NotFound, "resource_not_found");
        var rows = await FeatureTestApi.ListRowsAsync(client, collection);
        Assert.Equal(kept, Assert.Single(rows).GetProperty("id").GetGuid());
        using (var db = CatalogApiFactory.OpenCatalogConnection(factory))
        {
            Assert.Equal(0, FeatureSql.Count(db, $"SELECT COUNT(*) FROM [{FeatureTestApi.Table(resource)}] WHERE Id = @id", ("@id", doomed)));
            Assert.Equal(1, FeatureSql.Count(db, $"SELECT COUNT(*) FROM [{FeatureTestApi.Table(resource)}]"));
        }

        using var repeated = await client.DeleteAsync($"{collection}/{doomed}");
        await FeatureTestApi.AssertProblemAsync(repeated, HttpStatusCode.NotFound, "resource_not_found");
    }

    // ---- TC-02: deterministic list order -------------------------------------------------------------------

    [Theory]
    [MemberData(nameof(Resources))]
    public async Task List_is_sorted_by_given_name_then_surname_then_canonical_uuid(string resource)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var collection = FeatureTestApi.Collection(resource);
        Assert.Empty(await FeatureTestApi.ListRowsAsync(client, collection));
        var nativeLow = Guid.Parse("00000000-0000-0000-0000-000000000001");
        var nativeHigh = Guid.Parse("10000000-0000-0000-0000-000000000000");
        var table = FeatureTestApi.Table(resource);
        var phone = resource == "children" ? "0901234567" : null;
        using (var db = CatalogApiFactory.OpenCatalogConnection(factory))
        {
            FeatureSql.InsertPerson(db, table, Guid.NewGuid(), "Bình", "Lê", "2016-05-12", phone: phone);
            FeatureSql.InsertPerson(db, table, nativeHigh, "An", "Lê", "2016-05-12", phone: phone);
            FeatureSql.InsertPerson(db, table, Guid.NewGuid(), "An", "Trần", "2016-05-12", phone: phone);
            FeatureSql.InsertPerson(db, table, nativeLow, "An", "Lê", "2016-05-12", phone: phone);
        }

        var rows = (await FeatureTestApi.ListRowsAsync(client, collection))
            .Select(row => $"{row.GetProperty("givenName").GetString()}|{row.GetProperty("surnameAndMiddleName").GetString()}|{row.GetProperty("id").GetGuid()}")
            .ToArray();

        Assert.Equal(4, rows.Length);
        Assert.Equal($"An|Lê|{nativeLow}", rows[0]);
        Assert.Equal($"An|Lê|{nativeHigh}", rows[1]);
        Assert.StartsWith("An|Trần|", rows[2], StringComparison.Ordinal);
        Assert.StartsWith("Bình|Lê|", rows[3], StringComparison.Ordinal);
    }
}
