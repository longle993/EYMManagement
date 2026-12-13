using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Xunit;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class CatechistAssignmentTests
{
    private sealed record World(
        Guid Current, Guid Next, Guid Past, Guid Future, Guid Division,
        Guid A1Current, Guid A2Current, Guid A1Next, Guid PastRoom, Guid FutureRoom,
        Guid Cat1, Guid Cat2, Guid Cat3);

    private static async Task<World> NewWorldAsync(HttpClient client)
    {
        var current = await FeatureTestApi.CreateYearAsync(client, 2026);
        var next = await FeatureTestApi.CreateYearAsync(client, 2027);
        var past = await FeatureTestApi.CreateYearAsync(client, 2020);
        var future = await FeatureTestApi.CreateYearAsync(client, 2035);
        var division = await FeatureTestApi.CreateDivisionAsync(client, "Primary");
        return new World(
            current, next, past, future, division,
            await FeatureTestApi.CreateClassroomAsync(client, current, "A1", division),
            await FeatureTestApi.CreateClassroomAsync(client, current, "A2", division),
            await FeatureTestApi.CreateClassroomAsync(client, next, "A1", division),
            await FeatureTestApi.CreateClassroomAsync(client, past, "P1", division),
            await FeatureTestApi.CreateClassroomAsync(client, future, "F1", division),
            await FeatureTestApi.CreatePersonIdAsync(client, "catechists", "Một"),
            await FeatureTestApi.CreatePersonIdAsync(client, "catechists", "Hai"),
            await FeatureTestApi.CreatePersonIdAsync(client, "catechists", "Ba"));
    }

    private static Task<HttpResponseMessage> PostAsync(HttpClient client, Guid year, object body) =>
        client.PostAsJsonAsync(FeatureTestApi.Assignments(year), body);

    private static async Task<JsonElement[]> ListAsync(HttpClient client, Guid year, string query = "")
    {
        using var response = await client.GetAsync(FeatureTestApi.Assignments(year) + query);
        await FeatureTestApi.RequireAsync(response, HttpStatusCode.OK, "GET catechist assignments");
        var body = await FeatureTestApi.ReadJsonAsync(response);
        Assert.Equal(JsonValueKind.Array, body.ValueKind);
        return body.EnumerateArray().ToArray();
    }

    private static string Key(JsonElement row)
    {
        Assert.Equal(
            ["academicYearId", "catechistId", "classroomId"],
            row.EnumerateObject().Select(property => property.Name).OrderBy(name => name, StringComparer.Ordinal).ToArray());
        return $"{row.GetProperty("academicYearId").GetGuid()}|{row.GetProperty("classroomId").GetGuid()}|{row.GetProperty("catechistId").GetGuid()}";
    }

    private static string Key(Guid year, Guid classroom, Guid catechist) => $"{year}|{classroom}|{catechist}";

    private static string[] Keys(IEnumerable<JsonElement> rows) => rows.Select(Key).ToArray();

    private static async Task<string> AllStateAsync(HttpClient client, World world) =>
        await FeatureTestApi.SnapshotAsync(client,
            FeatureTestApi.Assignments(world.Current), FeatureTestApi.Assignments(world.Next),
            FeatureTestApi.Assignments(world.Past), FeatureTestApi.Assignments(world.Future),
            FeatureTestApi.Catechists, FeatureTestApi.Classrooms);

    // ---- AC-09, AC-10, AC-15, TC-05: add ------------------------------------------------------------------

    [Fact]
    public async Task Added_pair_appears_in_the_classroom_year_with_all_three_identifiers()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var world = await NewWorldAsync(client);

        using var response = await PostAsync(client, world.Current, new { classroomId = world.A1Current, catechistId = world.Cat1 });

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Empty(await response.Content.ReadAsByteArrayAsync());
        Assert.Equal([Key(world.Current, world.A1Current, world.Cat1)], Keys(await ListAsync(client, world.Current)));
        Assert.Empty(await ListAsync(client, world.Next));
    }

    [Fact]
    public async Task Valid_pairings_are_independent_across_classrooms_catechists_and_years()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var world = await NewWorldAsync(client);

        await FeatureTestApi.AddAssignmentAsync(client, world.Current, world.A1Current, world.Cat1);
        await FeatureTestApi.AddAssignmentAsync(client, world.Current, world.A1Current, world.Cat2);
        await FeatureTestApi.AddAssignmentAsync(client, world.Current, world.A2Current, world.Cat1);
        await FeatureTestApi.AddAssignmentAsync(client, world.Next, world.A1Next, world.Cat1);

        Assert.Equal(
            new[]
            {
                Key(world.Current, world.A1Current, world.Cat1),
                Key(world.Current, world.A1Current, world.Cat2),
                Key(world.Current, world.A2Current, world.Cat1)
            }.Order(StringComparer.Ordinal).ToArray(),
            Keys(await ListAsync(client, world.Current)).Order(StringComparer.Ordinal).ToArray());
        Assert.Equal([Key(world.Next, world.A1Next, world.Cat1)], Keys(await ListAsync(client, world.Next)));
        Assert.NotEqual(world.A1Current, world.A1Next);
    }

    [Fact]
    public async Task Past_and_future_years_accept_explicit_assignments_that_stay_in_their_own_year()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var world = await NewWorldAsync(client);

        await FeatureTestApi.AddAssignmentAsync(client, world.Past, world.PastRoom, world.Cat1);
        await FeatureTestApi.AddAssignmentAsync(client, world.Future, world.FutureRoom, world.Cat1);

        Assert.Equal([Key(world.Past, world.PastRoom, world.Cat1)], Keys(await ListAsync(client, world.Past)));
        Assert.Equal([Key(world.Future, world.FutureRoom, world.Cat1)], Keys(await ListAsync(client, world.Future)));
        Assert.Empty(await ListAsync(client, world.Current));
    }

    [Fact]
    public async Task Duplicate_pair_is_a_conflict_and_preserves_the_original()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var world = await NewWorldAsync(client);
        await FeatureTestApi.AddAssignmentAsync(client, world.Current, world.A1Current, world.Cat1);
        var before = await AllStateAsync(client, world);

        using var response = await PostAsync(client, world.Current, new { classroomId = world.A1Current, catechistId = world.Cat1 });

        await FeatureTestApi.AssertProblemAsync(response, HttpStatusCode.Conflict, "duplicate_assignment", null,
            world.A1Current.ToString(), world.Cat1.ToString());
        Assert.Equal(before, await AllStateAsync(client, world));
    }

    [Fact]
    public async Task Add_checks_fields_then_year_then_classroom_then_catechist()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var world = await NewWorldAsync(client);
        await FeatureTestApi.AddAssignmentAsync(client, world.Current, world.A1Current, world.Cat1);
        var before = await AllStateAsync(client, world);
        var unknown = FeatureTestApi.UnknownId;

        using var emptyBody = await PostAsync(client, unknown, new { });
        var fields = await FeatureTestApi.AssertProblemAsync(emptyBody, HttpStatusCode.BadRequest, "validation_failed", "classroomId");
        Assert.True(fields.GetProperty("errors").TryGetProperty("catechistId", out _));

        using var missingYear = await PostAsync(client, unknown, new { classroomId = world.A1Current, catechistId = world.Cat2 });
        await FeatureTestApi.AssertProblemAsync(missingYear, HttpStatusCode.NotFound, "resource_not_found");
        using var nilYear = await PostAsync(client, Guid.Empty, new { classroomId = world.A1Current, catechistId = world.Cat2 });
        await FeatureTestApi.AssertProblemAsync(nilYear, HttpStatusCode.NotFound, "resource_not_found");

        using var bothMissing = await PostAsync(client, world.Current,
            new { classroomId = unknown, catechistId = FeatureTestApi.OtherUnknownId });
        var classroomFirst = await FeatureTestApi.AssertProblemAsync(bothMissing, HttpStatusCode.BadRequest, "validation_failed", "classroomId");
        Assert.False(classroomFirst.GetProperty("errors").TryGetProperty("catechistId", out _));

        using var wrongYear = await PostAsync(client, world.Current,
            new { classroomId = world.A1Next, catechistId = FeatureTestApi.OtherUnknownId });
        var wrongYearProblem = await FeatureTestApi.AssertProblemAsync(wrongYear, HttpStatusCode.BadRequest, "validation_failed", "classroomId");
        Assert.False(wrongYearProblem.GetProperty("errors").TryGetProperty("catechistId", out _));

        using var missingCatechist = await PostAsync(client, world.Current,
            new { classroomId = world.A1Current, catechistId = FeatureTestApi.OtherUnknownId });
        await FeatureTestApi.AssertProblemAsync(missingCatechist, HttpStatusCode.BadRequest, "validation_failed", "catechistId");

        Assert.Equal(before, await AllStateAsync(client, world));
    }

    [Theory]
    [InlineData("classroom-missing", "classroomId")]
    [InlineData("classroom-null", "classroomId")]
    [InlineData("classroom-nil", "classroomId")]
    [InlineData("catechist-missing", "catechistId")]
    [InlineData("catechist-null", "catechistId")]
    [InlineData("catechist-nil", "catechistId")]
    public async Task Add_rejects_missing_null_and_nil_body_identifiers_as_field_errors(string label, string field)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var world = await NewWorldAsync(client);
        var before = await AllStateAsync(client, world);
        var body = new Dictionary<string, object?> { ["classroomId"] = world.A1Current, ["catechistId"] = world.Cat1 };
        if (label.EndsWith("-missing", StringComparison.Ordinal)) body.Remove(field);
        else if (label.EndsWith("-null", StringComparison.Ordinal)) body[field] = null;
        else body[field] = Guid.Empty;

        using var response = await PostAsync(client, world.Current, body);

        await FeatureTestApi.AssertProblemAsync(response, HttpStatusCode.BadRequest, "validation_failed", field);
        Assert.Equal(before, await AllStateAsync(client, world));
    }

    [Theory]
    [InlineData("missing-body")]
    [InlineData("malformed-json")]
    [InlineData("null-literal-body")]
    [InlineData("unknown-property")]
    [InlineData("case-mismatched-property")]
    [InlineData("duplicate-property")]
    [InlineData("classroom-wrong-type")]
    [InlineData("catechist-not-a-uuid")]
    [InlineData("wrong-media-type")]
    public async Task Add_rejects_unreadable_bodies_without_changing_assignments(string label)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var world = await NewWorldAsync(client);
        await FeatureTestApi.AddAssignmentAsync(client, world.Current, world.A1Current, world.Cat1);
        var before = await AllStateAsync(client, world);
        var valid = $$"""{"classroomId":"{{world.A2Current}}","catechistId":"{{world.Cat2}}"}""";
        HttpContent? content = label switch
        {
            "missing-body" => null,
            "malformed-json" => Json(valid[..^1]),
            "null-literal-body" => Json("null"),
            "unknown-property" => Json(valid.Insert(1, "\"extra\":true,")),
            "case-mismatched-property" => Json($$"""{"ClassroomId":"{{world.A2Current}}","catechistId":"{{world.Cat2}}"}"""),
            "duplicate-property" => Json(valid.Insert(1, $"\"classroomId\":\"{world.A1Current}\",")),
            "classroom-wrong-type" => Json($$"""{"classroomId":7,"catechistId":"{{world.Cat2}}"}"""),
            "catechist-not-a-uuid" => Json($$"""{"classroomId":"{{world.A2Current}}","catechistId":"not-a-guid"}"""),
            "wrong-media-type" => new StringContent(valid, Encoding.UTF8, "text/plain"),
            _ => throw new ArgumentOutOfRangeException(nameof(label))
        };

        using var response = await client.SendAsync(new HttpRequestMessage(HttpMethod.Post, FeatureTestApi.Assignments(world.Current)) { Content = content });

        if (label == "wrong-media-type")
            await FeatureTestApi.AssertProblemAsync(response, HttpStatusCode.UnsupportedMediaType, "unsupported_media_type");
        else
            await FeatureTestApi.AssertProblemAsync(response, HttpStatusCode.BadRequest, "binding_failed");
        Assert.Equal(before, await AllStateAsync(client, world));
    }

    [Fact]
    public async Task Reused_class_code_in_another_year_is_a_distinct_classroom_for_the_same_catechist()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var world = await NewWorldAsync(client);

        await FeatureTestApi.AddAssignmentAsync(client, world.Current, world.A1Current, world.Cat1);
        using var wrongYear = await PostAsync(client, world.Next, new { classroomId = world.A1Current, catechistId = world.Cat1 });
        await FeatureTestApi.AssertProblemAsync(wrongYear, HttpStatusCode.BadRequest, "validation_failed", "classroomId");
        await FeatureTestApi.AddAssignmentAsync(client, world.Next, world.A1Next, world.Cat1);

        Assert.Equal([Key(world.Current, world.A1Current, world.Cat1)], Keys(await ListAsync(client, world.Current)));
        Assert.Equal([Key(world.Next, world.A1Next, world.Cat1)], Keys(await ListAsync(client, world.Next)));
    }

    // ---- AC-12, TC-06: list filters and order -------------------------------------------------------------

    [Fact]
    public async Task List_intersects_year_classroom_and_catechist_filters()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var world = await NewWorldAsync(client);
        await FeatureTestApi.AddAssignmentAsync(client, world.Current, world.A1Current, world.Cat1);
        await FeatureTestApi.AddAssignmentAsync(client, world.Current, world.A1Current, world.Cat2);
        await FeatureTestApi.AddAssignmentAsync(client, world.Current, world.A2Current, world.Cat1);
        await FeatureTestApi.AddAssignmentAsync(client, world.Current, world.A2Current, world.Cat3);
        await FeatureTestApi.AddAssignmentAsync(client, world.Next, world.A1Next, world.Cat1);

        string[] Sorted(params (Guid Classroom, Guid Catechist)[] pairs) =>
            [.. pairs.Select(pair => Key(world.Current, pair.Classroom, pair.Catechist))
                .Order(StringComparer.Ordinal)];

        Assert.Equal(4, (await ListAsync(client, world.Current)).Length);
        Assert.Equal(Sorted((world.A1Current, world.Cat1), (world.A1Current, world.Cat2)),
            Keys(await ListAsync(client, world.Current, $"?classroomId={world.A1Current}")).Order(StringComparer.Ordinal).ToArray());
        Assert.Equal(Sorted((world.A1Current, world.Cat1), (world.A2Current, world.Cat1)),
            Keys(await ListAsync(client, world.Current, $"?catechistId={world.Cat1}")).Order(StringComparer.Ordinal).ToArray());
        Assert.Equal(Sorted((world.A2Current, world.Cat1)),
            Keys(await ListAsync(client, world.Current, $"?classroomId={world.A2Current}&catechistId={world.Cat1}")));
        Assert.Empty(await ListAsync(client, world.Current, $"?classroomId={world.A1Current}&catechistId={world.Cat3}"));
        Assert.Empty(await ListAsync(client, world.Current, $"?classroomId={world.A1Next}"));
        Assert.Empty(await ListAsync(client, world.Current, $"?classroomId={FeatureTestApi.UnknownId}"));
        Assert.Empty(await ListAsync(client, world.Current, $"?catechistId={FeatureTestApi.UnknownId}"));
        Assert.Equal([Key(world.Next, world.A1Next, world.Cat1)], Keys(await ListAsync(client, world.Next)));
        Assert.Empty(await ListAsync(client, world.Past));
    }

    [Theory]
    [InlineData("blank-classroom")]
    [InlineData("blank-catechist")]
    [InlineData("malformed-classroom")]
    [InlineData("malformed-catechist")]
    [InlineData("repeated-classroom")]
    [InlineData("repeated-catechist")]
    [InlineData("nil-classroom")]
    [InlineData("nil-catechist")]
    public async Task List_rejects_invalid_filter_selections(string label)
    {
        const string first = "00000000-0000-0000-0000-0000000000a1";
        const string second = "00000000-0000-0000-0000-0000000000a2";
        const string nil = "00000000-0000-0000-0000-000000000000";
        var (query, code, field) = label switch
        {
            "blank-classroom" => ("?classroomId=", "binding_failed", (string?)null),
            "blank-catechist" => ("?catechistId=", "binding_failed", null),
            "malformed-classroom" => ("?classroomId=not-a-guid", "binding_failed", null),
            "malformed-catechist" => ("?catechistId=not-a-guid", "binding_failed", null),
            "repeated-classroom" => ($"?classroomId={first}&classroomId={second}", "binding_failed", null),
            "repeated-catechist" => ($"?catechistId={first}&catechistId={second}", "binding_failed", null),
            "nil-classroom" => ($"?classroomId={nil}", "validation_failed", "classroomId"),
            "nil-catechist" => ($"?catechistId={nil}", "validation_failed", "catechistId"),
            _ => throw new ArgumentOutOfRangeException(nameof(label))
        };
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var world = await NewWorldAsync(client);
        await FeatureTestApi.AddAssignmentAsync(client, world.Current, world.A1Current, world.Cat1);

        using var response = await client.GetAsync(FeatureTestApi.Assignments(world.Current) + query);

        await FeatureTestApi.AssertProblemAsync(response, HttpStatusCode.BadRequest, code, field);
    }

    [Fact]
    public async Task List_for_missing_or_malformed_years_distinguishes_resource_from_route_misses()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var world = await NewWorldAsync(client);
        await FeatureTestApi.AddAssignmentAsync(client, world.Current, world.A1Current, world.Cat1);

        using var unknown = await client.GetAsync(FeatureTestApi.Assignments(FeatureTestApi.UnknownId));
        await FeatureTestApi.AssertProblemAsync(unknown, HttpStatusCode.NotFound, "resource_not_found");
        using var nil = await client.GetAsync(FeatureTestApi.Assignments(Guid.Empty));
        await FeatureTestApi.AssertProblemAsync(nil, HttpStatusCode.NotFound, "resource_not_found");
        using var malformed = await client.GetAsync($"{FeatureTestApi.Years}/not-a-guid/catechist-assignments");
        await FeatureTestApi.AssertProblemAsync(malformed, HttpStatusCode.NotFound, "route_not_found");
    }

    [Fact]
    public async Task List_orders_by_normalized_class_code_then_canonical_classroom_and_catechist_uuids()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var year = await FeatureTestApi.CreateYearAsync(client, 2026);
        var division = await FeatureTestApi.CreateDivisionAsync(client, "Primary");
        var b2 = await FeatureTestApi.CreateClassroomAsync(client, year, "b2", division);
        var a1 = await FeatureTestApi.CreateClassroomAsync(client, year, "A1", division);
        var a10 = await FeatureTestApi.CreateClassroomAsync(client, year, "a10", division);
        Assert.Empty(await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Catechists));
        var nativeLow = Guid.Parse("00000000-0000-0000-0000-000000000001");
        var nativeHigh = Guid.Parse("10000000-0000-0000-0000-000000000000");
        using (var db = CatalogApiFactory.OpenCatalogConnection(factory))
        {
            FeatureSql.InsertPerson(db, "Catechists", nativeHigh, "Cao", "Lê", "2000-01-01");
            FeatureSql.InsertPerson(db, "Catechists", nativeLow, "Thấp", "Lê", "2000-01-01");
        }

        await FeatureTestApi.AddAssignmentAsync(client, year, b2, nativeLow);
        await FeatureTestApi.AddAssignmentAsync(client, year, a10, nativeHigh);
        await FeatureTestApi.AddAssignmentAsync(client, year, a1, nativeHigh);
        await FeatureTestApi.AddAssignmentAsync(client, year, a1, nativeLow);

        Assert.Equal(
            [Key(year, a1, nativeLow), Key(year, a1, nativeHigh), Key(year, a10, nativeHigh), Key(year, b2, nativeLow)],
            Keys(await ListAsync(client, year)));
    }

    // ---- AC-13, TC-06: remove only the requested pair -----------------------------------------------------

    [Fact]
    public async Task Delete_removes_only_the_requested_pair_and_keeps_both_parents()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var world = await NewWorldAsync(client);
        await FeatureTestApi.AddAssignmentAsync(client, world.Current, world.A1Current, world.Cat1);
        await FeatureTestApi.AddAssignmentAsync(client, world.Current, world.A1Current, world.Cat2);
        await FeatureTestApi.AddAssignmentAsync(client, world.Current, world.A2Current, world.Cat1);
        await FeatureTestApi.AddAssignmentAsync(client, world.Next, world.A1Next, world.Cat1);

        using var response = await client.DeleteAsync(FeatureTestApi.AssignmentPair(world.Current, world.A1Current, world.Cat1));

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Empty(await response.Content.ReadAsByteArrayAsync());
        Assert.Equal(
            new[] { Key(world.Current, world.A1Current, world.Cat2), Key(world.Current, world.A2Current, world.Cat1) }
                .Order(StringComparer.Ordinal).ToArray(),
            Keys(await ListAsync(client, world.Current)).Order(StringComparer.Ordinal).ToArray());
        Assert.Equal([Key(world.Next, world.A1Next, world.Cat1)], Keys(await ListAsync(client, world.Next)));
        using var catechist = await client.GetAsync($"{FeatureTestApi.Catechists}/{world.Cat1}");
        Assert.Equal(HttpStatusCode.OK, catechist.StatusCode);
        using var classroom = await client.GetAsync($"{FeatureTestApi.Classrooms}/{world.A1Current}");
        Assert.Equal(HttpStatusCode.OK, classroom.StatusCode);

        using var repeated = await client.DeleteAsync(FeatureTestApi.AssignmentPair(world.Current, world.A1Current, world.Cat1));
        await FeatureTestApi.AssertProblemAsync(repeated, HttpStatusCode.NotFound, "resource_not_found");
    }

    [Fact]
    public async Task Delete_reports_wrong_year_classrooms_and_absent_resources_without_changing_pairs()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var world = await NewWorldAsync(client);
        await FeatureTestApi.AddAssignmentAsync(client, world.Current, world.A1Current, world.Cat1);
        var before = await AllStateAsync(client, world);

        using var wrongYear = await client.DeleteAsync(FeatureTestApi.AssignmentPair(world.Next, world.A1Current, world.Cat1));
        await FeatureTestApi.AssertProblemAsync(wrongYear, HttpStatusCode.BadRequest, "validation_failed", "classroomId");
        using var missingYear = await client.DeleteAsync(FeatureTestApi.AssignmentPair(FeatureTestApi.UnknownId, world.A1Current, world.Cat1));
        await FeatureTestApi.AssertProblemAsync(missingYear, HttpStatusCode.NotFound, "resource_not_found");
        using var nilYear = await client.DeleteAsync(FeatureTestApi.AssignmentPair(Guid.Empty, world.A1Current, world.Cat1));
        await FeatureTestApi.AssertProblemAsync(nilYear, HttpStatusCode.NotFound, "resource_not_found");
        using var missingClassroom = await client.DeleteAsync(FeatureTestApi.AssignmentPair(world.Current, FeatureTestApi.UnknownId, world.Cat1));
        await FeatureTestApi.AssertProblemAsync(missingClassroom, HttpStatusCode.NotFound, "resource_not_found");
        using var nilClassroom = await client.DeleteAsync(FeatureTestApi.AssignmentPair(world.Current, Guid.Empty, world.Cat1));
        await FeatureTestApi.AssertProblemAsync(nilClassroom, HttpStatusCode.NotFound, "resource_not_found");
        using var missingCatechist = await client.DeleteAsync(FeatureTestApi.AssignmentPair(world.Current, world.A1Current, FeatureTestApi.UnknownId));
        await FeatureTestApi.AssertProblemAsync(missingCatechist, HttpStatusCode.NotFound, "resource_not_found");
        using var nilCatechist = await client.DeleteAsync(FeatureTestApi.AssignmentPair(world.Current, world.A1Current, Guid.Empty));
        await FeatureTestApi.AssertProblemAsync(nilCatechist, HttpStatusCode.NotFound, "resource_not_found");
        using var absentPair = await client.DeleteAsync(FeatureTestApi.AssignmentPair(world.Current, world.A2Current, world.Cat1));
        await FeatureTestApi.AssertProblemAsync(absentPair, HttpStatusCode.NotFound, "resource_not_found");
        using var malformed = await client.DeleteAsync($"{FeatureTestApi.Assignments(world.Current)}/not-a-guid/{world.Cat1}");
        await FeatureTestApi.AssertProblemAsync(malformed, HttpStatusCode.NotFound, "route_not_found");

        Assert.Equal(before, await AllStateAsync(client, world));
    }

    // ---- AC-04: correction keeps pairings -----------------------------------------------------------------

    [Fact]
    public async Task Correcting_a_catechist_keeps_existing_pairings_pointing_at_the_same_catechist()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var world = await NewWorldAsync(client);
        await FeatureTestApi.AddAssignmentAsync(client, world.Current, world.A1Current, world.Cat1);
        await FeatureTestApi.AddAssignmentAsync(client, world.Next, world.A1Next, world.Cat1);

        using var update = await client.PutAsJsonAsync($"{FeatureTestApi.Catechists}/{world.Cat1}",
            FeatureTestApi.PersonBody("catechists", "Giuse", "Phạm Văn", "Tâm", "1990-03-04"));

        Assert.Equal(HttpStatusCode.OK, update.StatusCode);
        Assert.Equal(world.Cat1, (await FeatureTestApi.ReadJsonAsync(update)).GetProperty("id").GetGuid());
        Assert.Equal([Key(world.Current, world.A1Current, world.Cat1)], Keys(await ListAsync(client, world.Current)));
        Assert.Equal([Key(world.Next, world.A1Next, world.Cat1)], Keys(await ListAsync(client, world.Next)));
        using var duplicate = await PostAsync(client, world.Current, new { classroomId = world.A1Current, catechistId = world.Cat1 });
        await FeatureTestApi.AssertProblemAsync(duplicate, HttpStatusCode.Conflict, "duplicate_assignment");
    }

    // ---- AC-14, TC-07: protected parents ------------------------------------------------------------------

    [Theory]
    [InlineData("catechist", "past")]
    [InlineData("catechist", "current")]
    [InlineData("catechist", "future")]
    [InlineData("classroom", "past")]
    [InlineData("classroom", "current")]
    [InlineData("classroom", "future")]
    public async Task Assigned_parent_is_protected_until_its_last_assignment_is_removed(string parent, string yearKind)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var world = await NewWorldAsync(client);
        var (year, room) = yearKind switch
        {
            "past" => (world.Past, world.PastRoom),
            "current" => (world.Current, world.A1Current),
            _ => (world.Future, world.FutureRoom)
        };
        await FeatureTestApi.AddAssignmentAsync(client, year, room, world.Cat1);
        await FeatureTestApi.AddAssignmentAsync(client, year, room, world.Cat2);
        await FeatureTestApi.AddAssignmentAsync(client, world.Next, world.A1Next, world.Cat1);
        var parentPath = parent == "catechist" ? $"{FeatureTestApi.Catechists}/{world.Cat2}" : $"{FeatureTestApi.Classrooms}/{room}";
        var pairsToRemove = parent == "catechist"
            ? new[] { (year, room, world.Cat2) }
            : new[] { (year, room, world.Cat1), (year, room, world.Cat2) };

        // Every pair that references the parent must be removed before the parent can go.
        for (var index = 0; index < pairsToRemove.Length; index++)
        {
            var before = await AllStateAsync(client, world);
            using var refused = await client.DeleteAsync(parentPath);
            await FeatureTestApi.AssertProblemAsync(refused, HttpStatusCode.Conflict, "resource_in_use", null,
                room.ToString(), world.Cat2.ToString());
            using var detail = await client.GetAsync(parentPath);
            Assert.Equal(HttpStatusCode.OK, detail.StatusCode);
            Assert.Equal(before, await AllStateAsync(client, world));

            var (pairYear, pairRoom, pairCatechist) = pairsToRemove[index];
            using var removed = await client.DeleteAsync(FeatureTestApi.AssignmentPair(pairYear, pairRoom, pairCatechist));
            Assert.Equal(HttpStatusCode.NoContent, removed.StatusCode);
        }

        using var deleted = await client.DeleteAsync(parentPath);

        Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        using var gone = await client.GetAsync(parentPath);
        await FeatureTestApi.AssertProblemAsync(gone, HttpStatusCode.NotFound, "resource_not_found");
        Assert.Equal([Key(world.Next, world.A1Next, world.Cat1)], Keys(await ListAsync(client, world.Next)));
        using var cat1 = await client.GetAsync($"{FeatureTestApi.Catechists}/{world.Cat1}");
        Assert.Equal(HttpStatusCode.OK, cat1.StatusCode);
    }

    [Fact]
    public async Task Catechist_assigned_in_a_different_year_still_blocks_deletion()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var world = await NewWorldAsync(client);
        await FeatureTestApi.AddAssignmentAsync(client, world.Past, world.PastRoom, world.Cat3);

        using var refused = await client.DeleteAsync($"{FeatureTestApi.Catechists}/{world.Cat3}");

        await FeatureTestApi.AssertProblemAsync(refused, HttpStatusCode.Conflict, "resource_in_use");
        Assert.Equal([Key(world.Past, world.PastRoom, world.Cat3)], Keys(await ListAsync(client, world.Past)));
        using var unassigned = await client.DeleteAsync($"{FeatureTestApi.Catechists}/{world.Cat1}");
        Assert.Equal(HttpStatusCode.NoContent, unassigned.StatusCode);
    }

    private static StringContent Json(string value) => new(value, Encoding.UTF8, "application/json");
}
