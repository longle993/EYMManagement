using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class AuthorizationTests
{
    private const string Catalog = "/api/catalog";
    private const string SeededName = "Private catalog record";
    private static readonly string[] Resources = ["academic-years", "classrooms", "divisions"];

    public static IEnumerable<object[]> AuthorizationCases =>
        from resource in Resources
        from grants in new[] { "anonymous", "invalid", "role-only", "permission-only", "both" }
        select new object[] { resource, grants };

    [Theory]
    [MemberData(nameof(AuthorizationCases))]
    public async Task Every_catalog_operation_enforces_both_grants_and_protects_rows(
        string resource, string grants)
    {
        using var factory = new CatalogApiFactory();
        using var admin = factory.CreateAuthorizedClient();
        var collection = $"{Catalog}/{resource}";
        Guid yearId = default;
        Guid divisionId = default;
        if (resource == "classrooms")
        {
            yearId = (await CreateAsync(admin, $"{Catalog}/academic-years",
                new { name = "Classroom year", startDate = "2030-01-01", endDate = "2030-12-31" }))
                .GetProperty("id").GetGuid();
            divisionId = (await CreateAsync(admin, $"{Catalog}/divisions", new { name = "Classroom division" }))
                .GetProperty("id").GetGuid();
        }

        var seed = await CreateAsync(admin, collection, CreatePayload(resource, SeededName, yearId, divisionId));
        var seedId = seed.GetProperty("id").GetGuid();
        var detail = $"{collection}/{seedId}";
        var token = grants switch
        {
            "anonymous" => null,
            "invalid" => "invalid-token",
            "role-only" => factory.Issuer.Token(catalog: false),
            "permission-only" => factory.Issuer.Token(administrator: false),
            "both" => factory.Issuer.Token(),
            _ => throw new ArgumentOutOfRangeException(nameof(grants))
        };
        using var client = CreateClient(factory, token);

        var operations = new (HttpMethod Method, string Path, object? Body, HttpStatusCode Success)[]
        {
            (HttpMethod.Get, collection, null, HttpStatusCode.OK),
            (HttpMethod.Get, detail, null, HttpStatusCode.OK),
            (HttpMethod.Post, collection, CreatePayload(resource, "Second record", yearId, divisionId), HttpStatusCode.Created),
            (HttpMethod.Put, detail, UpdatePayload(resource, divisionId), HttpStatusCode.OK),
            (HttpMethod.Delete, detail, null, HttpStatusCode.NoContent)
        };

        foreach (var operation in operations)
        {
            var isWrite = operation.Method != HttpMethod.Get;
            var before = isWrite && grants != "both" ? await ReadCatalogAsync(admin) : [];
            using var request = new HttpRequestMessage(operation.Method, operation.Path);
            if (operation.Body is not null)
                request.Content = JsonContent.Create(operation.Body);

            using var response = await client.SendAsync(request);
            if (grants == "both")
            {
                Assert.Equal(operation.Success, response.StatusCode);
                continue;
            }

            var unauthenticated = grants is "anonymous" or "invalid";
            var status = unauthenticated ? HttpStatusCode.Unauthorized : HttpStatusCode.Forbidden;
            var code = unauthenticated ? "unauthenticated" : "forbidden";
            var problem = await HttpContractTests.ReadProblemAsync(response, status, code);
            Assert.DoesNotContain(SeededName, problem.GetRawText(), StringComparison.Ordinal);
            if (operation.Path == collection)
                Assert.DoesNotContain(seedId.ToString(), problem.GetRawText(), StringComparison.OrdinalIgnoreCase);
            if (token is not null)
                Assert.DoesNotContain(token, problem.GetRawText(), StringComparison.Ordinal);

            if (unauthenticated)
                Assert.Contains(response.Headers.WwwAuthenticate,
                    challenge => string.Equals(challenge.Scheme, "Bearer", StringComparison.OrdinalIgnoreCase));

            if (isWrite)
            {
                Assert.Contains(before[Array.IndexOf(Resources, resource)].EnumerateArray(),
                    row => row.GetProperty("id").GetGuid() == seedId);
                var after = await ReadCatalogAsync(admin);
                Assert.Equal(before.Length, after.Length);
                for (var index = 0; index < before.Length; index++)
                    Assert.True(JsonElement.DeepEquals(before[index], after[index]), $"{Resources[index]} changed after denied {operation.Method}.");
            }
        }
    }

    [Theory]
    [InlineData("wrong-issuer")]
    [InlineData("issuer-without-trailing-slash")]
    [InlineData("wrong-audience")]
    [InlineData("audience-with-trailing-slash")]
    [InlineData("wrong-signing-key")]
    [InlineData("wrong-signing-algorithm")]
    [InlineData("expired")]
    [InlineData("missing-expiration")]
    [InlineData("missing-issued-at")]
    [InlineData("future-issued-at")]
    [InlineData("zero-lifetime")]
    [InlineData("overlong-lifetime")]
    [InlineData("missing-subject")]
    [InlineData("empty-subject")]
    [InlineData("blank-subject")]
    [InlineData("duplicate-subject")]
    [InlineData("wrong-token-type")]
    public async Task Tokens_outside_the_trust_contract_are_challenged(string testCase)
    {
        using var factory = new CatalogApiFactory();
        using var otherIssuer = new TestIssuer();
        var now = DateTimeOffset.UtcNow;
        var issuer = factory.Issuer;
        var token = testCase switch
        {
            "wrong-issuer" => issuer.Token(issuer: "https://different-issuer.eymmanagement.test/"),
            "issuer-without-trailing-slash" => issuer.Token(issuer: TestIssuer.Authority.TrimEnd('/')),
            "wrong-audience" => issuer.Token(audience: "https://different-api.eymmanagement.test"),
            "audience-with-trailing-slash" => issuer.Token(audience: $"{TestIssuer.Audience}/"),
            "wrong-signing-key" => otherIssuer.Token(),
            "wrong-signing-algorithm" => issuer.Token(signingAlgorithm: "RS384"),
            "expired" => issuer.Token(issuedAt: now.AddMinutes(-2), expiresAt: now.AddSeconds(-2)),
            "missing-expiration" => issuer.Token(omitExpiration: true),
            "missing-issued-at" => issuer.Token(omitIssuedAt: true),
            "future-issued-at" => issuer.Token(issuedAt: now.AddSeconds(30), expiresAt: now.AddMinutes(1)),
            "zero-lifetime" => issuer.Token(issuedAt: now.AddMinutes(1), expiresAt: now.AddMinutes(1)),
            "overlong-lifetime" => issuer.Token(issuedAt: now.AddSeconds(-10), expiresAt: now.AddSeconds(291)),
            "missing-subject" => issuer.Token(omitSubject: true),
            "empty-subject" => issuer.Token(subject: ""),
            "blank-subject" => issuer.Token(subject: " "),
            "duplicate-subject" => issuer.Token(duplicateSubject: true),
            "wrong-token-type" => issuer.Token(tokenType: "JWT"),
            _ => throw new ArgumentOutOfRangeException(nameof(testCase))
        };
        using var client = CreateClient(factory, token);
        using var response = await client.GetAsync($"{Catalog}/divisions");
        var problem = await HttpContractTests.ReadProblemAsync(response, HttpStatusCode.Unauthorized, "unauthenticated");
        Assert.Contains(response.Headers.WwwAuthenticate,
            challenge => string.Equals(challenge.Scheme, "Bearer", StringComparison.OrdinalIgnoreCase));
        Assert.DoesNotContain(token, problem.GetRawText(), StringComparison.Ordinal);
    }

    [Theory]
    [InlineData("at+jwt")]
    [InlineData("application/at+jwt")]
    public async Task Access_token_types_allow_the_five_minute_lifetime_boundary(string tokenType)
    {
        using var factory = new CatalogApiFactory();
        var issuedAt = DateTimeOffset.UtcNow.AddSeconds(-2);
        using var client = CreateClient(factory, factory.Issuer.Token(
            issuedAt: issuedAt, expiresAt: issuedAt.AddMinutes(5), tokenType: tokenType));

        using var response = await client.GetAsync($"{Catalog}/divisions");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Empty((await response.Content.ReadFromJsonAsync<JsonElement>()).EnumerateArray());
    }

    [Theory]
    [InlineData("administrator", "catalog:manage")]
    [InlineData("Administrator", "Catalog:Manage")]
    public async Task Issuer_signed_grant_values_are_compared_ordinally(string role, string permission)
    {
        using var factory = new CatalogApiFactory();
        using var client = CreateClient(factory, factory.Issuer.Token(role: role, permission: permission));
        using var response = await client.GetAsync($"{Catalog}/divisions");

        await HttpContractTests.ReadProblemAsync(response, HttpStatusCode.Forbidden, "forbidden");
    }

    [Theory]
    [InlineData(false, true)]
    [InlineData(true, false)]
    [InlineData(false, false)]
    public void Host_refuses_to_start_without_explicit_issuer_settings(bool authority, bool audience)
    {
        using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        using var factory = new CatalogApiFactory(
            configureAuthority: authority,
            configureAudience: audience,
            database: owner,
            bindConnectionFromConfiguration: true,
            fixtureFiles: new CatalogFixtureFiles
            {
                ProductionJson = CatalogApiFactory.JsonConnection(owner.DatabaseName)
            });

        CatalogApiFactory.AssertStartupFailsWithoutCredentials(
            () => factory.CreateClient(),
            "Configure CatalogAuth:Authority as an HTTPS issuer and set CatalogAuth:Audience.");
        Assert.False(CatalogApiFactory.CatalogDatabaseExists(owner.DatabaseName));
    }

    [Fact]
    public async Task Tokens_cannot_access_catalog_without_discovered_signing_keys()
    {
        using var factory = new CatalogApiFactory(exposeSigningKeys: false);
        using var client = factory.CreateAuthorizedClient();
        using var response = await client.GetAsync($"{Catalog}/divisions");

        await HttpContractTests.ReadProblemAsync(response, HttpStatusCode.Unauthorized, "unauthenticated");
    }

    [Theory]
    [InlineData(false, false)]
    [InlineData(true, false)]
    [InlineData(true, true)]
    public async Task Authorization_precedes_body_binding_and_resource_lookup(bool signed, bool authorized)
    {
        using var factory = new CatalogApiFactory();
        using var client = CreateClient(factory, signed ? factory.Issuer.Token(catalog: authorized) : null);
        var path = $"{Catalog}/divisions/{Guid.NewGuid()}";
        using var malformedBody = new StringContent("{", Encoding.UTF8, "application/json");
        using var malformedResponse = await client.PutAsync(path, malformedBody);
        using var missingResponse = await client.PutAsJsonAsync(path, new { name = "Updated division" });

        if (authorized)
        {
            await HttpContractTests.ReadProblemAsync(malformedResponse, HttpStatusCode.BadRequest, "binding_failed");
            await HttpContractTests.ReadProblemAsync(missingResponse, HttpStatusCode.NotFound, "resource_not_found");
        }
        else
        {
            var status = signed ? HttpStatusCode.Forbidden : HttpStatusCode.Unauthorized;
            var code = signed ? "forbidden" : "unauthenticated";
            await HttpContractTests.ReadProblemAsync(malformedResponse, status, code);
            await HttpContractTests.ReadProblemAsync(missingResponse, status, code);
        }
    }

    public static IEnumerable<object[]> GrantCases =>
        new[] { "anonymous", "invalid", "role-only", "permission-only", "both" }
            .Select(grants => new object[] { grants });

    private sealed record FeatureOperation(string Label, HttpMethod Method, string Path, object? Body, HttpStatusCode Success);

    private sealed record FeatureSeed(
        Guid Year, Guid Room, Guid SpareRoom, Guid TargetRoom, Guid PairedCatechist, Guid FreeCatechist, Guid NewCatechist, Guid Child);

    private static async Task<FeatureSeed> SeedFeatureAsync(HttpClient admin)
    {
        var year = await FeatureTestApi.CreateYearAsync(admin, 2030);
        var division = await FeatureTestApi.CreateDivisionAsync(admin, "Authorization division");
        var room = await FeatureTestApi.CreateClassroomAsync(admin, year, "AUTH1", division);
        var spareRoom = await FeatureTestApi.CreateClassroomAsync(admin, year, "AUTH2", division);
        var targetRoom = await FeatureTestApi.CreateClassroomAsync(admin, year, "AUTH3", division);
        var paired = await FeatureTestApi.CreatePersonIdAsync(admin, "catechists", "Private paired catechist");
        var free = await FeatureTestApi.CreatePersonIdAsync(admin, "catechists", "Private free catechist");
        var addable = await FeatureTestApi.CreatePersonIdAsync(admin, "catechists", "Private addable catechist");
        var child = await FeatureTestApi.CreatePersonIdAsync(admin, "children", "Private child");
        await FeatureTestApi.AddAssignmentAsync(admin, year, room, paired);
        return new FeatureSeed(year, room, spareRoom, targetRoom, paired, free, addable, child);
    }

    private static FeatureOperation[] FeatureOperations(FeatureSeed seed) =>
    [
        new("children list", HttpMethod.Get, FeatureTestApi.Children, null, HttpStatusCode.OK),
        new("children detail", HttpMethod.Get, $"{FeatureTestApi.Children}/{seed.Child}", null, HttpStatusCode.OK),
        new("children create", HttpMethod.Post, FeatureTestApi.Children, FeatureTestApi.PersonBody("children", given: "Second child"), HttpStatusCode.Created),
        new("children update", HttpMethod.Put, $"{FeatureTestApi.Children}/{seed.Child}", FeatureTestApi.PersonBody("children", given: "Updated child"), HttpStatusCode.OK),
        new("catechists list", HttpMethod.Get, FeatureTestApi.Catechists, null, HttpStatusCode.OK),
        new("catechists detail", HttpMethod.Get, $"{FeatureTestApi.Catechists}/{seed.FreeCatechist}", null, HttpStatusCode.OK),
        new("catechists create", HttpMethod.Post, FeatureTestApi.Catechists, FeatureTestApi.PersonBody("catechists", given: "Second catechist"), HttpStatusCode.Created),
        new("catechists update", HttpMethod.Put, $"{FeatureTestApi.Catechists}/{seed.FreeCatechist}", FeatureTestApi.PersonBody("catechists", given: "Updated catechist"), HttpStatusCode.OK),
        new("assignments list", HttpMethod.Get, FeatureTestApi.Assignments(seed.Year), null, HttpStatusCode.OK),
        new("assignments create", HttpMethod.Post, FeatureTestApi.Assignments(seed.Year),
            new { classroomId = seed.TargetRoom, catechistId = seed.NewCatechist }, HttpStatusCode.NoContent),
        new("assignments delete", HttpMethod.Delete, FeatureTestApi.AssignmentPair(seed.Year, seed.Room, seed.PairedCatechist), null, HttpStatusCode.NoContent),
        new("children delete", HttpMethod.Delete, $"{FeatureTestApi.Children}/{seed.Child}", null, HttpStatusCode.NoContent),
        new("catechists delete", HttpMethod.Delete, $"{FeatureTestApi.Catechists}/{seed.FreeCatechist}", null, HttpStatusCode.NoContent),
        new("classroom delete", HttpMethod.Delete, $"{FeatureTestApi.Classrooms}/{seed.SpareRoom}", null, HttpStatusCode.NoContent),
    ];

    private static Task<string> FeatureStateAsync(HttpClient admin, FeatureSeed seed) =>
        FeatureTestApi.SnapshotAsync(admin,
            FeatureTestApi.Children, FeatureTestApi.Catechists, FeatureTestApi.Assignments(seed.Year), FeatureTestApi.Classrooms);

    [Theory]
    [MemberData(nameof(GrantCases))]
    public async Task Every_feature_operation_enforces_both_grants_and_protects_data(string grants)
    {
        using var factory = new CatalogApiFactory();
        using var admin = factory.CreateAuthorizedClient();
        var seed = await SeedFeatureAsync(admin);
        var token = grants switch
        {
            "anonymous" => null,
            "invalid" => "invalid-token",
            "role-only" => factory.Issuer.Token(catalog: false),
            "permission-only" => factory.Issuer.Token(administrator: false),
            "both" => factory.Issuer.Token(),
            _ => throw new ArgumentOutOfRangeException(nameof(grants))
        };
        using var client = CreateClient(factory, token);
        var operations = FeatureOperations(seed);
        Assert.Equal(14, operations.Length);

        foreach (var operation in operations)
        {
            var before = await FeatureStateAsync(admin, seed);
            using var request = new HttpRequestMessage(operation.Method, operation.Path);
            if (operation.Body is not null)
                request.Content = JsonContent.Create(operation.Body);

            using var response = await client.SendAsync(request);

            if (grants == "both")
            {
                Assert.True(response.StatusCode == operation.Success, $"{operation.Label}: expected {operation.Success}, got {response.StatusCode}.");
                continue;
            }

            var unauthenticated = grants is "anonymous" or "invalid";
            var status = unauthenticated ? HttpStatusCode.Unauthorized : HttpStatusCode.Forbidden;
            var code = unauthenticated ? "unauthenticated" : "forbidden";
            var problem = await HttpContractTests.ReadProblemAsync(response, status, code);
            var text = problem.GetRawText();
            Assert.DoesNotContain("Private", text, StringComparison.Ordinal);
            Assert.DoesNotContain(seed.Child.ToString(), text, StringComparison.OrdinalIgnoreCase);
            Assert.DoesNotContain(seed.PairedCatechist.ToString(), text, StringComparison.OrdinalIgnoreCase);
            if (token is not null)
                Assert.DoesNotContain(token, text, StringComparison.Ordinal);
            if (unauthenticated)
                Assert.Contains(response.Headers.WwwAuthenticate,
                    challenge => string.Equals(challenge.Scheme, "Bearer", StringComparison.OrdinalIgnoreCase));

            Assert.True(before == await FeatureStateAsync(admin, seed), $"{operation.Label}: data changed after a denied request.");
        }
    }

    [Theory]
    [InlineData(false, false)]
    [InlineData(true, false)]
    [InlineData(true, true)]
    public async Task Feature_authorization_precedes_body_binding_and_resource_lookup(bool signed, bool authorized)
    {
        using var factory = new CatalogApiFactory();
        using var admin = factory.CreateAuthorizedClient();
        var seed = await SeedFeatureAsync(admin);
        using var client = CreateClient(factory, signed ? factory.Issuer.Token(catalog: authorized) : null);
        var unknown = FeatureTestApi.UnknownId;
        var requests = new (string Label, HttpMethod Method, string Path, string? Body, HttpStatusCode AuthorizedStatus, string AuthorizedCode)[]
        {
            ("children create malformed", HttpMethod.Post, FeatureTestApi.Children, "{", HttpStatusCode.BadRequest, "binding_failed"),
            ("children update malformed", HttpMethod.Put, $"{FeatureTestApi.Children}/{unknown}", "{", HttpStatusCode.BadRequest, "binding_failed"),
            ("catechists create malformed", HttpMethod.Post, FeatureTestApi.Catechists, "{", HttpStatusCode.BadRequest, "binding_failed"),
            ("catechists update malformed", HttpMethod.Put, $"{FeatureTestApi.Catechists}/{unknown}", "{", HttpStatusCode.BadRequest, "binding_failed"),
            ("assignment create malformed", HttpMethod.Post, FeatureTestApi.Assignments(unknown), "{", HttpStatusCode.BadRequest, "binding_failed"),
            ("assignment list malformed filter", HttpMethod.Get, FeatureTestApi.Assignments(seed.Year) + "?classroomId=not-a-guid", null, HttpStatusCode.BadRequest, "binding_failed"),
            ("assignment list unknown year", HttpMethod.Get, FeatureTestApi.Assignments(unknown), null, HttpStatusCode.NotFound, "resource_not_found"),
            ("assignment delete unknown pair", HttpMethod.Delete, FeatureTestApi.AssignmentPair(seed.Year, unknown, unknown), null, HttpStatusCode.NotFound, "resource_not_found"),
            ("children detail unknown", HttpMethod.Get, $"{FeatureTestApi.Children}/{unknown}", null, HttpStatusCode.NotFound, "resource_not_found"),
            ("catechists delete unknown", HttpMethod.Delete, $"{FeatureTestApi.Catechists}/{unknown}", null, HttpStatusCode.NotFound, "resource_not_found"),
        };

        foreach (var (label, method, path, body, authorizedStatus, authorizedCode) in requests)
        {
            using var request = new HttpRequestMessage(method, path);
            if (body is not null)
                request.Content = new StringContent(body, Encoding.UTF8, "application/json");

            using var response = await client.SendAsync(request);

            if (authorized)
            {
                var problem = await HttpContractTests.ReadProblemAsync(response, authorizedStatus, authorizedCode);
                Assert.False(string.IsNullOrEmpty(problem.GetProperty("traceId").GetString()), label);
            }
            else
            {
                var status = signed ? HttpStatusCode.Forbidden : HttpStatusCode.Unauthorized;
                await HttpContractTests.ReadProblemAsync(response, status, signed ? "forbidden" : "unauthenticated");
            }
        }
    }

    private static HttpClient CreateClient(CatalogApiFactory factory, string? token)
    {
        var client = factory.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("https://localhost"),
            AllowAutoRedirect = false
        });
        if (token is not null)
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    private static async Task<JsonElement> CreateAsync(HttpClient admin, string path, object body)
    {
        using var response = await admin.PostAsJsonAsync(path, body);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static async Task<JsonElement[]> ReadCatalogAsync(HttpClient admin)
    {
        var lists = new List<JsonElement>();
        foreach (var resource in Resources)
        {
            using var response = await admin.GetAsync($"{Catalog}/{resource}");
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            var rows = await response.Content.ReadFromJsonAsync<JsonElement>();
            Assert.Equal(JsonValueKind.Array, rows.ValueKind);
            lists.Add(rows);
        }
        return [.. lists];
    }

    private static object CreatePayload(string resource, string name, Guid yearId, Guid divisionId) =>
        resource switch
        {
            "academic-years" when name == SeededName =>
                new { name, startDate = "2031-01-01", endDate = "2031-12-31" },
            "academic-years" => new { name, startDate = "2032-01-01", endDate = "2032-12-31" },
            "classrooms" => new { academicYearId = yearId, classCode = name == SeededName ? "A1" : "A2", name, divisionId },
            "divisions" => new { name },
            _ => throw new ArgumentOutOfRangeException(nameof(resource))
        };

    private static object UpdatePayload(string resource, Guid divisionId) =>
        resource switch
        {
            "academic-years" => new { name = "Updated record", startDate = "2033-01-01", endDate = "2033-12-31" },
            "classrooms" => new { name = "Updated record", divisionId },
            "divisions" => new { name = "Updated record" },
            _ => throw new ArgumentOutOfRangeException(nameof(resource))
        };
}
