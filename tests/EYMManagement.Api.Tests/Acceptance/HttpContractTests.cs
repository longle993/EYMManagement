using System.Collections.Concurrent;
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
            VerifyOperation(document, delete, bearer.Name, "204", ["404", "409", "503"]);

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

    [Fact]
    public async Task Development_openapi_documents_person_and_staffing_operations_with_exact_contracts()
    {
        using var factory = new CatalogApiFactory(environment: "Development");
        using var client = factory.CreateAuthorizedClient();
        using var response = await client.GetAsync(OpenApiDocument);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var document = await response.Content.ReadFromJsonAsync<JsonElement>();
        var bearer = Assert.Single(document.GetProperty("components").GetProperty("securitySchemes").EnumerateObject(),
            scheme => scheme.Value.GetProperty("type").GetString() == "http");
        var paths = document.GetProperty("paths");

        foreach (var resource in new[] { "children", "catechists" })
        {
            var isChild = resource == "children";
            var collection = Required(paths, $"/api/catalog/{resource}");
            var detail = Required(paths, $"/api/catalog/{resource}/{{id}}");
            var list = Required(collection, "get");
            var create = Required(collection, "post");
            var read = Required(detail, "get");
            var update = Required(detail, "put");
            var delete = Required(detail, "delete");
            string[] personNames = isChild
                ? ["dateOfBirth", "givenName", "id", "parentPhone", "saintName", "surnameAndMiddleName"]
                : ["dateOfBirth", "givenName", "id", "saintName", "surnameAndMiddleName"];

            VerifyOperation(document, list, bearer.Name, "200", ["503"]);
            VerifyOperation(document, read, bearer.Name, "200", ["404", "503"]);
            VerifyOperation(document, create, bearer.Name, "201", ["400", "415", "503"]);
            VerifyOperation(document, update, bearer.Name, "200", ["400", "404", "415", "503"]);
            VerifyOperation(document, delete, bearer.Name, "204", isChild ? ["404", "503"] : ["404", "409", "503"]);
            foreach (var operation in new[] { list, read, create, update })
                Assert.False(operation.GetProperty("responses").TryGetProperty("409", out _));
            if (isChild)
                Assert.False(delete.GetProperty("responses").TryGetProperty("409", out _));

            Assert.True(create.GetProperty("responses").GetProperty("201").GetProperty("headers").TryGetProperty("Location", out _));
            foreach (var operation in new[] { read, update, delete })
            {
                VerifyParameter(detail, operation, "id", "path", required: true);
                Assert.Equal("uuid", ParameterFormat(document, detail, operation, "id"));
            }

            foreach (var operation in new[] { create, update })
            {
                var body = operation.GetProperty("requestBody");
                Assert.True(body.GetProperty("required").GetBoolean());
                var schema = body.GetProperty("content").GetProperty("application/json").GetProperty("schema");
                Assert.Equal(personNames.Where(name => name != "id").Order(StringComparer.Ordinal), PropertyNames(document, schema).Order(StringComparer.Ordinal));
                Assert.Equal(["dateOfBirth", "givenName", "surnameAndMiddleName"], RequiredNames(document, schema).Order(StringComparer.Ordinal));
                Assert.Equal("date", FindFormat(document, Property(document, schema, "dateOfBirth")));
            }

            foreach (var (operation, status) in new[] { (create, "201"), (read, "200"), (update, "200") })
            {
                var schema = operation.GetProperty("responses").GetProperty(status).GetProperty("content")
                    .GetProperty("application/json").GetProperty("schema");
                Assert.Equal(personNames, PropertyNames(document, schema).Order(StringComparer.Ordinal));
                Assert.Equal("uuid", FindFormat(document, Property(document, schema, "id")));
                Assert.Equal("date", FindFormat(document, Property(document, schema, "dateOfBirth")));
            }

            var listSchema = Resolve(document, list.GetProperty("responses").GetProperty("200").GetProperty("content")
                .GetProperty("application/json").GetProperty("schema"));
            Assert.Equal(personNames, PropertyNames(document, listSchema.GetProperty("items")).Order(StringComparer.Ordinal));
        }

        var assignments = Required(paths, "/api/catalog/academic-years/{academicYearId}/catechist-assignments");
        var pair = Required(paths, "/api/catalog/academic-years/{academicYearId}/catechist-assignments/{classroomId}/{catechistId}");
        var assignmentList = Required(assignments, "get");
        var assignmentCreate = Required(assignments, "post");
        var assignmentDelete = Required(pair, "delete");
        VerifyOperation(document, assignmentList, bearer.Name, "200", ["400", "404", "503"]);
        VerifyOperation(document, assignmentCreate, bearer.Name, "204", ["400", "404", "409", "415", "503"]);
        VerifyOperation(document, assignmentDelete, bearer.Name, "204", ["400", "404", "503"]);
        Assert.False(assignmentCreate.GetProperty("responses").GetProperty("204").TryGetProperty("content", out _));
        Assert.False(assignmentDelete.GetProperty("responses").GetProperty("204").TryGetProperty("content", out _));

        foreach (var (path, operation) in new[] { (assignments, assignmentList), (assignments, assignmentCreate), (pair, assignmentDelete) })
        {
            VerifyParameter(path, operation, "academicYearId", "path", required: true);
            Assert.Equal("uuid", ParameterFormat(document, path, operation, "academicYearId"));
        }

        foreach (var name in new[] { "classroomId", "catechistId" })
        {
            VerifyParameter(assignments, assignmentList, name, "query", required: false);
            Assert.Equal("uuid", ParameterFormat(document, assignments, assignmentList, name));
            var schema = Resolve(document, Parameters(assignments).Concat(Parameters(assignmentList))
                .Single(parameter => parameter.GetProperty("name").GetString() == name).GetProperty("schema"));
            Assert.NotEqual("array", schema.TryGetProperty("type", out var type) ? type.ToString() : null);
            VerifyParameter(pair, assignmentDelete, name, "path", required: true);
            Assert.Equal("uuid", ParameterFormat(document, pair, assignmentDelete, name));
        }

        var requestSchema = assignmentCreate.GetProperty("requestBody").GetProperty("content")
            .GetProperty("application/json").GetProperty("schema");
        Assert.True(assignmentCreate.GetProperty("requestBody").GetProperty("required").GetBoolean());
        Assert.Equal(["catechistId", "classroomId"], RequiredNames(document, requestSchema).Order(StringComparer.Ordinal));
        Assert.Equal("uuid", FindFormat(document, Property(document, requestSchema, "classroomId")));
        Assert.Equal("uuid", FindFormat(document, Property(document, requestSchema, "catechistId")));
        var rowSchema = Resolve(document, assignmentList.GetProperty("responses").GetProperty("200").GetProperty("content")
            .GetProperty("application/json").GetProperty("schema")).GetProperty("items");
        Assert.Equal(["academicYearId", "catechistId", "classroomId"], PropertyNames(document, rowSchema).Order(StringComparer.Ordinal));
    }

    public static IEnumerable<object[]> LogTargets =>
        new[]
        {
            "classroom-detail", "child-detail", "catechist-detail", "assignment-list", "assignment-delete",
            "invalid-person-write", "missing-person", "unmatched-synthetic-url", "denied-request", "forbidden-request"
        }.Select(target => new object[] { target });

    private const string ActorSubject = "log-actor-subject-7f3a91c2";

    [Theory]
    [MemberData(nameof(LogTargets))]
    public async Task Request_logs_keep_static_route_metadata_and_exclude_identifiers_and_values(string target)
    {
        var sink = new CapturingSink();
        using var fixture = new CatalogApiFactory();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            var logger = new Serilog.LoggerConfiguration().MinimumLevel.Verbose().WriteTo.Sink(sink).CreateLogger();
            services.RemoveAll<Serilog.ILogger>();
            services.AddSingleton<Serilog.ILogger>(logger);
        }));
        using var client = FeatureTestApi.ClientFor(host, fixture.Issuer, ActorSubject);
        var year = await FeatureTestApi.CreateYearAsync(client, 2026);
        var division = await FeatureTestApi.CreateDivisionAsync(client, "Log division");
        var room = await FeatureTestApi.CreateClassroomAsync(client, year, "LOGA1", division);
        // The existing-route case needs only existing catalog setup, so a missing new route cannot mask the logger red.
        var child = Guid.Parse("c0ffee00-2222-4333-8444-555566667777");
        var catechist = Guid.Parse("c0ffee00-3333-4444-8555-666677778888");
        if (target != "classroom-detail")
        {
            child = (await FeatureTestApi.CreatePersonAsync(client, "children", FeatureTestApi.PersonBody(
                "children", "Log Saint Marker", "Log Surname Marker", "Log Given Marker", "2016-05-12", "090 555 0199")))
                .GetProperty("id").GetGuid();
            catechist = await FeatureTestApi.CreatePersonIdAsync(client, "catechists", "Log Catechist Marker");
            await FeatureTestApi.AddAssignmentAsync(client, year, room, catechist);
        }
        var syntheticId = Guid.Parse("c0ffee00-1111-4222-8333-444455556666");
        var markers = new[] { "Log Saint Marker", "Log Surname Marker", "Log Given Marker", "090 555 0199", "Log-Query-Secret", "Log-Segment-Secret" };
        var ids = new[] { year, room, catechist, child, syntheticId }.Select(id => id.ToString()).ToArray();
        using var anonymous = host.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            AllowAutoRedirect = false
        });
        using var forbidden = host.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            AllowAutoRedirect = false
        });
        forbidden.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue(
            "Bearer", fixture.Issuer.Token(ActorSubject, administrator: false, catalog: false));
        const string childTemplate = "/api/catalog/children/{id:guid}";
        var (http, caller, status, template) = target switch
        {
            "classroom-detail" => (new HttpRequestMessage(HttpMethod.Get, $"{FeatureTestApi.Classrooms}/{room}"), client, 200,
                "/api/catalog/classrooms/{id:guid}"),
            "child-detail" => (new HttpRequestMessage(HttpMethod.Get, $"{FeatureTestApi.Children}/{child}?probe=Log-Query-Secret"), client, 200, childTemplate),
            "catechist-detail" => (new HttpRequestMessage(HttpMethod.Get, $"{FeatureTestApi.Catechists}/{catechist}"), client, 200,
                "/api/catalog/catechists/{id:guid}"),
            "assignment-list" => (new HttpRequestMessage(HttpMethod.Get, $"{FeatureTestApi.Assignments(year)}?classroomId={room}&catechistId={catechist}"), client, 200,
                "/api/catalog/academic-years/{academicYearId:guid}/catechist-assignments"),
            "assignment-delete" => (new HttpRequestMessage(HttpMethod.Delete, FeatureTestApi.AssignmentPair(year, room, catechist)), client, 204,
                "/api/catalog/academic-years/{academicYearId:guid}/catechist-assignments/{classroomId:guid}/{catechistId:guid}"),
            "invalid-person-write" => (new HttpRequestMessage(HttpMethod.Post, FeatureTestApi.Children)
            {
                Content = JsonContent.Create(FeatureTestApi.PersonBody("children", "Log Saint Marker", "Log Surname Marker", " ", "2016-05-12", "090 555 0199"))
            }, client, 400, "/api/catalog/children"),
            "missing-person" => (new HttpRequestMessage(HttpMethod.Get, $"{FeatureTestApi.Children}/{syntheticId}"), client, 404, childTemplate),
            "unmatched-synthetic-url" => (new HttpRequestMessage(HttpMethod.Get,
                $"/api/catalog/Log-Segment-Secret/{syntheticId}?token=Log-Query-Secret"), client, 404, null),
            "denied-request" => (new HttpRequestMessage(HttpMethod.Get, $"{FeatureTestApi.Children}/{child}"), anonymous, 401, childTemplate),
            "forbidden-request" => (new HttpRequestMessage(HttpMethod.Get, $"{FeatureTestApi.Children}/{child}"), forbidden, 403, childTemplate),
            _ => throw new ArgumentOutOfRangeException(nameof(target))
        };
        // The token and subject the caller actually sends, never a freshly minted unrelated token.
        var sentToken = caller.DefaultRequestHeaders.Authorization?.Parameter;
        if (caller == anonymous)
            Assert.Null(sentToken);
        else
            Assert.False(string.IsNullOrEmpty(sentToken), "The caller must send a bearer token.");
        sink.Drain();

        using (http)
        using (await caller.SendAsync(http))
        {
        }

        var logged = Assert.Single(sink.Drain());
        var text = Flatten(logged);
        var forbiddenValues = markers.Concat(ids).Append(ActorSubject);
        if (sentToken is not null)
            forbiddenValues = forbiddenValues.Append(sentToken);
        var leaked = forbiddenValues.Count(value => text.Contains(value, StringComparison.OrdinalIgnoreCase));
        // Report only a count so the failure output never repeats the token, subject, identifier or marker.
        Assert.True(leaked == 0, $"The request log leaked {leaked} forbidden value(s).");
        Assert.Equal(http.Method.Method, ScalarOf(logged, "Method"));
        Assert.Equal(status, ScalarOf(logged, "Status"));
        Assert.IsType<double>(ScalarOf(logged, "ElapsedMilliseconds"));
        Assert.False(string.IsNullOrWhiteSpace(ScalarOf(logged, "TraceId") as string));
        var routeValues = logged.Properties.Values.OfType<Serilog.Events.ScalarValue>()
            .Select(value => value.Value as string)
            .Where(value => value is not null && value.StartsWith("/api/", StringComparison.Ordinal))
            .ToArray();
        // The structured route scalar is the request event's Path property: exactly the approved static template
        // when matched, exactly "unmatched" for the synthetic URL.
        Assert.Equal(template ?? "unmatched", ScalarOf(logged, "Path"));
        if (template is not null)
            Assert.Equal([template], routeValues);
        else
            Assert.Empty(routeValues);
    }
    [Theory]
    [InlineData("person-validation")]
    [InlineData("person-binding")]
    [InlineData("person-missing")]
    [InlineData("assignment-duplicate")]
    [InlineData("assignment-wrong-year")]
    [InlineData("assignment-missing-year")]
    [InlineData("parent-in-use")]
    [InlineData("unsupported-media-type")]
    [InlineData("route-miss")]
    public async Task Feature_problems_expose_only_the_safe_envelope(string trigger)
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var year = await FeatureTestApi.CreateYearAsync(client, 2026);
        var otherYear = await FeatureTestApi.CreateYearAsync(client, 2027);
        var division = await FeatureTestApi.CreateDivisionAsync(client, "Envelope division");
        var room = await FeatureTestApi.CreateClassroomAsync(client, year, "ENV1", division);
        var otherRoom = await FeatureTestApi.CreateClassroomAsync(client, otherYear, "ENV1", division);
        var catechist = (await FeatureTestApi.CreatePersonAsync(client, "catechists", FeatureTestApi.PersonBody(
            "catechists", "Env Saint Marker", "Env Surname Marker", "Env Given Marker", "2000-01-01"))).GetProperty("id").GetGuid();
        await FeatureTestApi.AddAssignmentAsync(client, year, room, catechist);
        var privateBody = FeatureTestApi.PersonBody("children", "Env Saint Marker", "Env Surname Marker", "Env Given Marker", "2016-05-12", "090 555 0123");
        using var request = trigger switch
        {
            "person-validation" => Send(HttpMethod.Post, FeatureTestApi.Children, JsonContent.Create(
                FeatureTestApi.PersonBody("children", "Env Saint Marker", "Env Surname Marker", "Env Given Marker", "2999-01-01", "090 555 0123"))),
            "person-binding" => Send(HttpMethod.Post, FeatureTestApi.Catechists, Json(
                """{"givenName":"Env Given Marker","dateOfBirth":12345}""")),
            "person-missing" => Send(HttpMethod.Get, $"{FeatureTestApi.Catechists}/{FeatureTestApi.UnknownId}", null),
            "assignment-duplicate" => Send(HttpMethod.Post, FeatureTestApi.Assignments(year), JsonContent.Create(new { classroomId = room, catechistId = catechist })),
            "assignment-wrong-year" => Send(HttpMethod.Post, FeatureTestApi.Assignments(year), JsonContent.Create(new { classroomId = otherRoom, catechistId = catechist })),
            "assignment-missing-year" => Send(HttpMethod.Get, FeatureTestApi.Assignments(FeatureTestApi.UnknownId), null),
            "parent-in-use" => Send(HttpMethod.Delete, $"{FeatureTestApi.Catechists}/{catechist}", null),
            "unsupported-media-type" => Send(HttpMethod.Post, FeatureTestApi.Children,
                new StringContent(JsonSerializer.Serialize(privateBody), Encoding.UTF8, "text/plain")),
            "route-miss" => Send(HttpMethod.Get, $"{FeatureTestApi.Children}/Env-Segment-Marker", null),
            _ => throw new ArgumentOutOfRangeException(nameof(trigger))
        };

        using var response = await client.SendAsync(request);

        Assert.True((int)response.StatusCode >= 400, $"{trigger}: unexpected success.");
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        var allowed = new[] { "type", "title", "status", "code", "traceId", "errors" };
        Assert.All(problem.EnumerateObject(), property => Assert.Contains(property.Name, allowed));
        foreach (var required in new[] { "type", "title", "status", "code", "traceId" })
            Assert.True(problem.TryGetProperty(required, out _), required);
        if (problem.TryGetProperty("errors", out var errors))
        {
            foreach (var field in errors.EnumerateObject())
            {
                Assert.Equal(JsonValueKind.Array, field.Value.ValueKind);
                Assert.All(field.Value.EnumerateArray(), message => Assert.Equal(JsonValueKind.String, message.ValueKind));
            }
        }

        var text = problem.GetRawText();
        foreach (var forbidden in new[]
        {
            "Env Saint Marker", "Env Surname Marker", "Env Given Marker", "090 555 0123", "Env-Segment-Marker",
            year.ToString(), room.ToString(), otherRoom.ToString(), catechist.ToString(), FeatureTestApi.UnknownId.ToString(),
            "SELECT", "FK_", "PK_", "constraint", "Violation", "Microsoft.", "System.", "Exception", "StackTrace"
        })
        {
            Assert.DoesNotContain(forbidden, text, StringComparison.OrdinalIgnoreCase);
        }

        static HttpRequestMessage Send(HttpMethod method, string path, HttpContent? content) =>
            new(method, path) { Content = content };
    }

    private sealed class CapturingSink : Serilog.Core.ILogEventSink
    {
        private readonly ConcurrentQueue<Serilog.Events.LogEvent> _events = new();

        public void Emit(Serilog.Events.LogEvent logEvent) => _events.Enqueue(logEvent);

        public Serilog.Events.LogEvent[] Drain()
        {
            var drained = new List<Serilog.Events.LogEvent>();
            while (_events.TryDequeue(out var logEvent))
                drained.Add(logEvent);
            return [.. drained];
        }
    }

    private static string Flatten(Serilog.Events.LogEvent logEvent) =>
        logEvent.RenderMessage() + "\n" +
        string.Join("\n", logEvent.Properties.Select(property => $"{property.Key}={property.Value}")) + "\n" +
        logEvent.Exception;

    private static object? ScalarOf(Serilog.Events.LogEvent logEvent, string name)
    {
        Assert.True(logEvent.Properties.TryGetValue(name, out var value), $"The request log must keep the {name} property.");
        return Assert.IsType<Serilog.Events.ScalarValue>(value).Value;
    }

    private static JsonElement Required(JsonElement owner, string name) =>
        owner.TryGetProperty(name, out var value)
            ? value
            : throw new Xunit.Sdk.XunitException($"The OpenAPI document does not publish '{name}'.");

    private static JsonElement Resolve(JsonElement document, JsonElement schema)
    {
        while (schema.TryGetProperty("$ref", out var reference))
        {
            var current = document;
            foreach (var part in reference.GetString()!.TrimStart('#', '/').Split('/'))
                current = current.GetProperty(part.Replace("~1", "/", StringComparison.Ordinal).Replace("~0", "~", StringComparison.Ordinal));
            schema = current;
        }

        return schema;
    }

    private static JsonElement Property(JsonElement document, JsonElement schema, string name)
    {
        var resolved = Resolve(document, schema);
        if (resolved.TryGetProperty("properties", out var properties) && properties.TryGetProperty(name, out var property))
            return property;
        if (resolved.TryGetProperty("allOf", out var parts))
        {
            foreach (var part in parts.EnumerateArray())
            {
                var inner = Resolve(document, part);
                if (inner.TryGetProperty("properties", out var inherited) && inherited.TryGetProperty(name, out property))
                    return property;
            }
        }

        throw new Xunit.Sdk.XunitException($"The schema does not publish property {name}.");
    }

    private static string[] PropertyNames(JsonElement document, JsonElement schema)
    {
        var resolved = Resolve(document, schema);
        var names = new List<string>();
        if (resolved.TryGetProperty("properties", out var properties))
            names.AddRange(properties.EnumerateObject().Select(property => property.Name));
        if (resolved.TryGetProperty("allOf", out var parts))
        {
            foreach (var part in parts.EnumerateArray())
                names.AddRange(PropertyNames(document, part));
        }

        return [.. names.Distinct(StringComparer.Ordinal).Order(StringComparer.Ordinal)];
    }

    private static string[] RequiredNames(JsonElement document, JsonElement schema)
    {
        var resolved = Resolve(document, schema);
        return resolved.TryGetProperty("required", out var required)
            ? [.. required.EnumerateArray().Select(name => name.GetString()!)]
            : [];
    }

    private static string? FindFormat(JsonElement document, JsonElement schema)
    {
        var resolved = Resolve(document, schema);
        if (resolved.TryGetProperty("format", out var format))
            return format.GetString();
        foreach (var keyword in new[] { "allOf", "anyOf", "oneOf" })
        {
            if (!resolved.TryGetProperty(keyword, out var parts))
                continue;
            foreach (var part in parts.EnumerateArray())
            {
                if (FindFormat(document, part) is { } found)
                    return found;
            }
        }

        return null;
    }

    private static string? ParameterFormat(JsonElement document, JsonElement path, JsonElement operation, string name)
    {
        var parameter = Parameters(path).Concat(Parameters(operation))
            .Single(candidate => candidate.GetProperty("name").GetString() == name);
        return FindFormat(document, parameter.GetProperty("schema"));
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

        var responses = Required(operation, "responses");
        var successResponse = Required(responses, success);
        if (success != "204")
            Assert.True(successResponse.GetProperty("content").GetProperty("application/json").TryGetProperty("schema", out _));

        foreach (var error in errors.Concat(["401", "403", "500"]))
        {
            var problemDetails = Required(Required(Required(responses, error), "content"), "application/problem+json");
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
