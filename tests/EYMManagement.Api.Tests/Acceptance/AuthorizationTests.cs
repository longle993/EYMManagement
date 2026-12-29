using System.Net;
using System.Net.Http.Json;
using System.Text;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class AuthorizationTests
{
    private const string Years = FeatureTestApi.Years;
    private const string Viewer = "fixture-viewer";
    private const string PrivateName = "Private fixture record";

    [Theory]
    [InlineData("academic-years", "ACADEMIC_YEAR")]
    [InlineData("classrooms", "CLASS")]
    [InlineData("divisions", "DIVISION")]
    [InlineData("children", "CHILD")]
    [InlineData("catechists", "CATECHIST")]
    [InlineData("catechist-assignments", "CATECHIST_ASSIGNMENT")]
    public async Task Every_catalog_operation_requires_its_exact_key_and_preserves_denied_targets(string resource, string function)
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        using var anonymous = OpenClient(fixture);
        using var caller = OpenClient(fixture);
        var account = await RegisterAsync(admin, Viewer);
        var role = await CreateRoleAsync(admin, "Matrix role");
        await AssignAsync(admin, account, role);
        await AuthenticateAsync(caller, Viewer);

        var year = await CreateCurrentYearAsync(admin, 2032);
        var division = await FeatureTestApi.CreateDivisionAsync(admin, "Matrix division");
        var assignment = resource == "catechist-assignments";
        var collection = assignment ? FeatureTestApi.Assignments(year) : FeatureTestApi.Collection(resource);
        object CreatePayload(bool seed) => resource switch
        {
            "academic-years" => new
            {
                name = seed ? PrivateName : "Another fixture year",
                startDate = seed ? "2033-01-01" : "2034-01-01",
                endDate = seed ? "2033-12-31" : "2034-12-31"
            },
            "classrooms" => new { academicYearId = year, classCode = seed ? "A1" : "A2", name = PrivateName, divisionId = division },
            "divisions" => new { name = seed ? PrivateName : "Second fixture division" },
            _ => FeatureTestApi.PersonBody(resource, given: seed ? PrivateName : "Second fixture person")
        };

        string detail;
        object addBody;
        Guid seededId = Guid.Empty;
        if (assignment)
        {
            var classroom = await FeatureTestApi.CreateClassroomAsync(admin, year, "A1", division);
            var catechist = await FeatureTestApi.CreatePersonIdAsync(admin, "catechists", PrivateName);
            await FeatureTestApi.AddAssignmentAsync(admin, year, classroom, catechist);
            detail = FeatureTestApi.AssignmentPair(year, classroom, catechist);
            var otherClassroom = await FeatureTestApi.CreateClassroomAsync(admin, year, "A2", division);
            addBody = new { classroomId = otherClassroom, catechistId = catechist };
        }
        else
        {
            using var seeded = await admin.PostAsJsonAsync(collection, CreatePayload(seed: true));
            Assert.Equal(HttpStatusCode.Created, seeded.StatusCode);
            seededId = (await FeatureTestApi.ReadJsonAsync(seeded)).GetProperty("id").GetGuid();
            detail = $"{collection}/{seededId}";
            addBody = CreatePayload(seed: false);
        }

        var operations = new List<Operation>
        {
            new("VIEW", HttpMethod.Get, collection, null, HttpStatusCode.OK),
            new("CREATE", HttpMethod.Post, collection, addBody,
                assignment ? HttpStatusCode.NoContent : HttpStatusCode.Created)
        };
        if (!assignment)
        {
            object update = resource switch
            {
                "classrooms" => new { name = "Updated room", divisionId = division },
                "academic-years" => new
                {
                    name = "Updated fixture year", startDate = "2033-02-01", endDate = "2033-11-30"
                },
                "divisions" => new { name = "Updated division" },
                _ => FeatureTestApi.PersonBody(resource, given: "Updated fixture person")
            };
            operations.Add(new("VIEW", HttpMethod.Get, detail, null, HttpStatusCode.OK));
            operations.Add(new("UPDATE", HttpMethod.Put, detail, update, HttpStatusCode.OK));
        }
        operations.Add(new("DELETE", HttpMethod.Delete, detail, null, HttpStatusCode.NoContent));

        var catalogCollections = new[]
        {
            Years, FeatureTestApi.Classrooms, FeatureTestApi.Divisions,
            FeatureTestApi.Children, FeatureTestApi.Catechists, FeatureTestApi.Assignments(year)
        };
        var protectedValues = detail.Split('/').Where(value => Guid.TryParse(value, out _))
            .Concat([PrivateName, caller.DefaultRequestHeaders.Authorization!.Parameter!]).ToArray();
        foreach (var operation in operations)
        {
            if (resource == "academic-years" && operation.Path == detail)
            {
                if (operation.Action == "VIEW")
                {
                    using var designate = await admin.PutAsJsonAsync(detail, new
                    {
                        name = PrivateName, startDate = "2033-01-01", endDate = "2033-12-31", isCurrent = true
                    });
                    Assert.Equal(HttpStatusCode.OK, designate.StatusCode);
                }
                else if (operation.Action == "DELETE")
                {
                    using var replace = await admin.PutAsJsonAsync($"{Years}/{year}", new
                    {
                        name = "Year 2032", startDate = "2032-01-01", endDate = "2032-12-31", isCurrent = true
                    });
                    Assert.Equal(HttpStatusCode.OK, replace.StatusCode);
                }
            }

            var wrongKey = operation.Action == "VIEW" ? "CREATE" : "VIEW";
            await SetGrantAsync(admin, role, function, wrongKey);
            var before = await FeatureTestApi.SnapshotAsync(admin, catalogCollections);
            using var unauthenticated = await SendAsync(anonymous, operation);
            await AssertProblemAsync(unauthenticated, HttpStatusCode.Unauthorized, "unauthenticated", protectedValues);
            Assert.Contains(unauthenticated.Headers.WwwAuthenticate, header => header.Scheme == "Bearer");
            using var denied = await SendAsync(caller, operation);
            await AssertProblemAsync(denied, HttpStatusCode.Forbidden, "forbidden", protectedValues);
            Assert.Equal(before, await FeatureTestApi.SnapshotAsync(admin, catalogCollections));

            await SetGrantAsync(admin, role, function, wrongKey, enabled: false);
            await SetGrantAsync(admin, role, function, operation.Action);
            using var allowed = await SendAsync(caller, operation);
            Assert.Equal(operation.Status, allowed.StatusCode);
            if (operation.Action != "VIEW")
                Assert.NotEqual(before, await FeatureTestApi.SnapshotAsync(admin, catalogCollections));
            await SetGrantAsync(admin, role, function, operation.Action, enabled: false);
        }
    }

    [Fact]
    public async Task Authorization_precedes_body_binding_and_resource_lookup()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        var user = await RegisterAsync(admin, Viewer);
        var role = await CreateRoleAsync(admin, "No grant role");
        await AssignAsync(admin, user, role);
        var year = await CreateCurrentYearAsync(admin, 2031);
        using var ordinary = OpenClient(fixture);
        using var anonymous = OpenClient(fixture);
        await AuthenticateAsync(ordinary, Viewer);
        await SetGrantAsync(admin, role, "CLASS", "VIEW");
        var absent = Guid.NewGuid();
        var absentDivision = $"{FeatureTestApi.Divisions}/{absent}";
        var assignments = FeatureTestApi.Assignments(year);
        var unknownAssignments = FeatureTestApi.Assignments(absent);
        var malformed = "{ invalid";
        var checks = new (string Function, string Action, HttpMethod Method, string Path, object? Body, string Code)[]
        {
            ("ACADEMIC_YEAR", "VIEW", HttpMethod.Get, $"{Years}/{absent}", null, "resource_not_found"),
            ("ACADEMIC_YEAR", "CREATE", HttpMethod.Post, Years, malformed, "binding_failed"),
            ("DIVISION", "UPDATE", HttpMethod.Put, absentDivision, malformed, "binding_failed"),
            ("DIVISION", "UPDATE", HttpMethod.Put, absentDivision, new { name = "Updated division" }, "resource_not_found"),
            ("CHILD", "CREATE", HttpMethod.Post, FeatureTestApi.Children, malformed, "binding_failed"),
            ("CHILD", "UPDATE", HttpMethod.Put, $"{FeatureTestApi.Children}/{absent}", malformed, "binding_failed"),
            ("CHILD", "VIEW", HttpMethod.Get, $"{FeatureTestApi.Children}/{absent}", null, "resource_not_found"),
            ("CATECHIST", "CREATE", HttpMethod.Post, FeatureTestApi.Catechists, malformed, "binding_failed"),
            ("CATECHIST", "UPDATE", HttpMethod.Put, $"{FeatureTestApi.Catechists}/{absent}", malformed, "binding_failed"),
            ("CATECHIST", "DELETE", HttpMethod.Delete, $"{FeatureTestApi.Catechists}/{absent}", null, "resource_not_found"),
            ("CATECHIST_ASSIGNMENT", "CREATE", HttpMethod.Post, unknownAssignments, malformed, "binding_failed"),
            ("CATECHIST_ASSIGNMENT", "VIEW", HttpMethod.Get, assignments + "?classroomId=not-a-guid", null, "binding_failed"),
            ("CATECHIST_ASSIGNMENT", "VIEW", HttpMethod.Get, unknownAssignments, null, "resource_not_found"),
            ("CATECHIST_ASSIGNMENT", "DELETE", HttpMethod.Delete, FeatureTestApi.AssignmentPair(year, absent, absent), null, "resource_not_found")
        };
        foreach (var (function, action, method, path, body, code) in checks)
        {
            using var challenged = await SendProbeAsync(anonymous, method, path, body);
            await AssertProblemAsync(challenged, HttpStatusCode.Unauthorized, "unauthenticated", absent.ToString());
            using var denied = await SendProbeAsync(ordinary, method, path, body);
            await AssertProblemAsync(denied, HttpStatusCode.Forbidden, "forbidden", absent.ToString());
            await SetGrantAsync(admin, role, function, action);
            using var allowed = await SendProbeAsync(ordinary, method, path, body);
            var status = code == "binding_failed" ? HttpStatusCode.BadRequest : HttpStatusCode.NotFound;
            await AssertProblemAsync(allowed, status, code, absent.ToString());
            await SetGrantAsync(admin, role, function, action, enabled: false);
        }

        static async Task<HttpResponseMessage> SendProbeAsync(HttpClient client, HttpMethod method, string path, object? body)
        {
            using var request = new HttpRequestMessage(method, path)
            {
                Content = body switch
                {
                    string json => new StringContent(json, Encoding.UTF8, "application/json"),
                    null => null,
                    _ => JsonContent.Create(body)
                }
            };
            return await client.SendAsync(request);
        }
    }

    [Fact]
    public async Task Mandatory_catalog_policy_denies_absent_unknown_and_duplicate_declarations()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        var route = Assert.Single(fixture.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>(),
            endpoint => endpoint.RoutePattern.RawText?.TrimEnd('/') == Years &&
                        endpoint.Metadata.GetMetadata<IHttpMethodMetadata>()?.HttpMethods.SequenceEqual(["GET"]) == true);
        var guard = route.Metadata.Where(item => item is IAuthorizeData or AuthorizationPolicy).ToArray();
        Assert.NotEmpty(guard);
        Assert.Null(route.Metadata.GetMetadata<IAllowAnonymous>());
        var valid = Assert.Single(route.Metadata, item => item.GetType().Name == "PermissionAttribute");
        var unknown = Activator.CreateInstance(valid.GetType(), System.Reflection.BindingFlags.Instance |
            System.Reflection.BindingFlags.Public | System.Reflection.BindingFlags.NonPublic,
            binder: null, args: ["UNRECOGNIZED", "VIEW"], culture: null)!;
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.AddSingleton<IStartupFilter>(new PolicyProbeFilter(guard, valid, unknown))));
        using var client = OpenClient(host);
        UseBearer(client, admin.DefaultRequestHeaders.Authorization!.Parameter!);
        using var control = await client.GetAsync("/__policy-fixture/valid");
        Assert.Equal(HttpStatusCode.OK, control.StatusCode);
        foreach (var routeName in new[] { "missing", "unknown", "duplicate" })
        {
            using var result = await client.GetAsync($"/__policy-fixture/{routeName}");
            Assert.Equal(HttpStatusCode.Forbidden, result.StatusCode);
        }
    }

    [Fact]
    public async Task Retired_signed_bearer_gets_no_protected_data_or_access()
    {
        using var fixture = new CatalogApiFactory();
        using var client = OpenClient(fixture);
        using var issuer = new TestIssuer();
        var token = issuer.Token();
        UseBearer(client, token);
        using var list = await client.GetAsync(Years);
        await AssertProblemAsync(list, HttpStatusCode.Unauthorized, "unauthenticated", token);
        Assert.Contains(list.Headers.WwwAuthenticate, header => header.Scheme == "Bearer");
        using var administration = await client.PostAsJsonAsync(Roles, new { name = "Retired client role" });
        await AssertProblemAsync(administration, HttpStatusCode.Unauthorized, "unauthenticated", token);
    }

    [Theory]
    [InlineData("not-an-application-bearer")]
    [InlineData("eym1_AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA")]
    public async Task Malformed_or_unissued_bearer_cannot_authenticate(string fixtureCredential)
    {
        using var fixture = new CatalogApiFactory();
        using var valid = fixture.CreateAuthorizedClient();
        using var allowed = await valid.GetAsync(Years);
        Assert.Equal(HttpStatusCode.OK, allowed.StatusCode);
        using var client = OpenClient(fixture);
        UseBearer(client, fixtureCredential);
        using var result = await client.GetAsync(Years);
        await AssertProblemAsync(result, HttpStatusCode.Unauthorized, "unauthenticated", fixtureCredential);
        Assert.Contains(result.Headers.WwwAuthenticate, header => header.Scheme == "Bearer");
    }

    [Fact]
    public async Task Same_session_on_two_hosts_sees_overlapping_grants_and_current_revocation()
    {
        using var db = CatalogDatabaseOwner.CreateUnprovisioned();
        using var first = new CatalogApiFactory(database: db);
        using var admin = first.CreateAuthorizedClient();
        using var viewer = OpenClient(first);
        var user = await RegisterAsync(admin, Viewer);
        await CreateCurrentYearAsync(admin, 2035);
        var primary = await CreateRoleAsync(admin, "First year role");
        var secondary = await CreateRoleAsync(admin, "Second year role");
        foreach (var role in new[] { primary, secondary })
        {
            await AssignAsync(admin, user, role);
            await SetGrantAsync(admin, role, "ACADEMIC_YEAR", "VIEW");
        }
        await AuthenticateAsync(viewer, Viewer);
        using var second = new CatalogApiFactory(database: db);
        using var remote = OpenClient(second);
        UseBearer(remote, viewer.DefaultRequestHeaders.Authorization!.Parameter!);

        await StatusOnBothAsync(HttpStatusCode.OK);
        await SetGrantAsync(admin, primary, "ACADEMIC_YEAR", "VIEW", enabled: false);
        await StatusOnBothAsync(HttpStatusCode.OK);
        await SetGrantAsync(admin, secondary, "ACADEMIC_YEAR", "VIEW", enabled: false);
        await StatusOnBothAsync(HttpStatusCode.Forbidden);
        await SetGrantAsync(admin, primary, "ACADEMIC_YEAR", "VIEW");
        await StatusOnBothAsync(HttpStatusCode.OK);

        async Task StatusOnBothAsync(HttpStatusCode expected)
        {
            using var local = await viewer.GetAsync(Years);
            using var other = await remote.GetAsync(Years);
            Assert.Equal(expected, local.StatusCode);
            Assert.Equal(expected, other.StatusCode);
        }
    }

    [Fact]
    public async Task Administrator_has_no_catalog_bypass_but_can_restore_the_revoked_grant()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        var role = fixture.AdministratorId();
        using var before = await admin.GetAsync(Years);
        Assert.Equal(HttpStatusCode.OK, before.StatusCode);
        await SetGrantAsync(admin, role, "ACADEMIC_YEAR", "VIEW", enabled: false);
        using var denied = await admin.GetAsync(Years);
        await AssertProblemAsync(denied, HttpStatusCode.Forbidden, "forbidden");
        await CreateRoleAsync(admin, "Created without catalog grant");
        await SetGrantAsync(admin, role, "ACADEMIC_YEAR", "VIEW");
        using var restored = await admin.GetAsync(Years);
        Assert.Equal(HttpStatusCode.OK, restored.StatusCode);
    }

    [Fact]
    public async Task Existing_session_tracks_committed_administrator_membership_changes()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        using var viewer = OpenClient(fixture);
        var accountId = await RegisterAsync(admin, Viewer);
        await AuthenticateAsync(viewer, Viewer);
        using var db = OpenCatalogConnection(fixture);
        var before = Count(db, "SELECT COUNT(*) FROM [Roles]");

        await AssertDeniedAsync();
        await AssignAsync(admin, accountId, fixture.AdministratorId());
        await CreateRoleAsync(viewer, "Created after membership");
        Assert.Equal(before + 1, Count(db, "SELECT COUNT(*) FROM [Roles]"));

        Assert.Equal(1, Execute(db, "DELETE FROM [AccessUserRole] WHERE UserId = @target", accountId));
        await AssertDeniedAsync();
        Assert.Equal(before + 1, Count(db, "SELECT COUNT(*) FROM [Roles]"));

        async Task AssertDeniedAsync()
        {
            using var result = await viewer.PostAsJsonAsync(Roles, new { name = "Denied fixture role" });
            await AssertProblemAsync(result, HttpStatusCode.Forbidden, "forbidden", "Denied fixture role");
        }
    }

    private static async Task<Guid> CreateCurrentYearAsync(HttpClient admin, int year)
    {
        using var response = await admin.PostAsJsonAsync(Years,
            new { name = $"Year {year}", startDate = $"{year}-01-01", endDate = $"{year}-12-31", isCurrent = true });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await FeatureTestApi.ReadJsonAsync(response)).GetProperty("id").GetGuid();
    }

    private static async Task<HttpResponseMessage> SendAsync(HttpClient client, Operation operation)
    {
        using var request = new HttpRequestMessage(operation.Method, operation.Path);
        if (operation.Body is not null)
            request.Content = JsonContent.Create(operation.Body);
        return await client.SendAsync(request);
    }

    private sealed record Operation(string Action, HttpMethod Method, string Path, object? Body, HttpStatusCode Status);

    private sealed class PolicyProbeFilter(object[] guard, object valid, object unknown) : IStartupFilter
    {
        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
        {
            app.Map("/__policy-fixture", branch =>
            {
                branch.UseRouting();
                branch.UseAuthentication();
                branch.UseAuthorization();
                branch.UseEndpoints(routes =>
                {
                    var group = routes.MapGroup("").WithMetadata(guard);
                    group.MapGet("/valid", () => Results.Ok()).WithMetadata(valid);
                    group.MapGet("/missing", () => Results.Ok());
                    group.MapGet("/unknown", () => Results.Ok()).WithMetadata(unknown);
                    group.MapGet("/duplicate", () => Results.Ok()).WithMetadata(valid, valid);
                });
            });
            next(app);
        };
    }
}
