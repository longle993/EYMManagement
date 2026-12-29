using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EYMManagement.Api.Tests.Acceptance;
using Microsoft.Data.SqlClient;

namespace EYMManagement.Api.Tests.AccountCatechistLinks;

public sealed class AccountCatechistLinkTests
{
    [Fact]
    public async Task Known_ids_work_without_catalog_view_and_preserve_roles_and_existing_sessions()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        using (var currentYear = await admin.PostAsJsonAsync("/api/catalog/academic-years", new
        {
            name = "2035-2036", startDate = "2035-09-01", endDate = "2036-05-31", isCurrent = true
        }))
            Assert.Equal(HttpStatusCode.Created, currentYear.StatusCode);
        var account = await CatalogApiFactory.RegisterAsync(admin, "link.alpha");
        var zeroRoleAccount = await CatalogApiFactory.RegisterAsync(admin, "link.beta");
        var catechist = await CreateCatechist(admin);
        var secondCatechist = await CreateCatechist(admin, "Second");
        var firstRole = await Create(admin, CatalogApiFactory.Roles, new { name = "Alpha Reader" });
        var secondRole = await Create(admin, CatalogApiFactory.Roles, new { name = "Beta Reader" });
        using (var member = await admin.PutAsync(CatalogApiFactory.Membership(account, secondRole), null))
            Assert.Equal(HttpStatusCode.NoContent, member.StatusCode);
        using (var member = await admin.PutAsync(CatalogApiFactory.Membership(account, firstRole), null))
            Assert.Equal(HttpStatusCode.NoContent, member.StatusCode);
        var grant = CatalogApiFactory.Grant(firstRole, "CLASS", "VIEW");
        using (var granted = await admin.PutAsync(grant, null))
            Assert.Equal(HttpStatusCode.NoContent, granted.StatusCode);

        using var targetSession = CatalogApiFactory.OpenClient(fixture);
        await CatalogApiFactory.AuthenticateAsync(targetSession, "link.alpha");
        using var zeroRoleSession = CatalogApiFactory.OpenClient(fixture);
        await CatalogApiFactory.AuthenticateAsync(zeroRoleSession, "link.beta");
        var grantsBefore = (await Get(admin, $"{CatalogApiFactory.Roles}/{firstRole}")).GetRawText();
        var memberBefore = (await Get(targetSession, "/api/access/me")).GetRawText();
        var zeroRoleBefore = (await Get(zeroRoleSession, "/api/access/me")).GetRawText();
        using (var revoke = await admin.DeleteAsync(CatalogApiFactory.Grant(fixture.AdministratorId(), "CATECHIST", "VIEW")))
            Assert.Equal(HttpStatusCode.NoContent, revoke.StatusCode);
        using (var denied = await admin.GetAsync($"{Catechists}/{catechist}"))
            await Problem(denied, HttpStatusCode.Forbidden, "forbidden");

        await NoContent(admin.PutAsync(Link(account, catechist), null));
        var users = await Get(admin, $"{CatalogApiFactory.Users}?q=LINK.&page=1&pageSize=2");
        Assert.Equal(2, users.GetProperty("totalCount").GetInt32());
        Assert.Equal(1, users.GetProperty("page").GetInt32());
        Assert.Equal(2, users.GetProperty("pageSize").GetInt32());
        var rows = users.GetProperty("items").EnumerateArray().ToArray();
        Assert.Collection(rows,
            linked =>
            {
                Assert.Equal(account, linked.GetProperty("id").GetGuid());
                Assert.Equal("link.alpha", linked.GetProperty("username").GetString());
                Assert.Equal(catechist, linked.GetProperty("catechistId").GetGuid());
                Assert.Equal(new[] { firstRole, secondRole }, linked.GetProperty("roles").EnumerateArray()
                    .Select(role => role.GetProperty("id").GetGuid()));
            },
            unlinked =>
            {
                Assert.Equal(zeroRoleAccount, unlinked.GetProperty("id").GetGuid());
                Assert.Equal(JsonValueKind.Null, unlinked.GetProperty("catechistId").ValueKind);
                Assert.Empty(unlinked.GetProperty("roles").EnumerateArray());
            });
        Assert.All(rows, row => Assert.Equal(new[] { "catechistId", "id", "roles", "username" },
            row.EnumerateObject().Select(property => property.Name).Order()));
        var secondPage = await Get(admin, $"{CatalogApiFactory.Users}?q=link.&page=2&pageSize=1");
        Assert.Equal(2, secondPage.GetProperty("totalCount").GetInt32());
        Assert.Equal(zeroRoleAccount, Assert.Single(secondPage.GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid());

        await NoContent(admin.PutAsync(Link(zeroRoleAccount, secondCatechist), null));
        await AssertAccessPreserved();
        await NoContent(admin.DeleteAsync(Link(account, catechist)));
        await NoContent(admin.DeleteAsync(Link(zeroRoleAccount, secondCatechist)));
        await AssertAccessPreserved();
        using var db = CatalogApiFactory.OpenCatalogConnection(fixture);
        Assert.Empty(ReadEvidence(db, CurrentLinks));

        async Task AssertAccessPreserved()
        {
            Assert.Equal(memberBefore, (await Get(targetSession, "/api/access/me")).GetRawText());
            Assert.Equal(zeroRoleBefore, (await Get(zeroRoleSession, "/api/access/me")).GetRawText());
            Assert.Equal(grantsBefore, (await Get(admin, $"{CatalogApiFactory.Roles}/{firstRole}")).GetRawText());
            Assert.Equal(JsonValueKind.Array, (await Get(targetSession, "/api/catalog/classrooms")).ValueKind);
            var page = await Get(admin, $"{CatalogApiFactory.Users}?q=LINK.&page=1&pageSize=2");
            var members = page.GetProperty("items").EnumerateArray().ToArray();
            Assert.Equal(new[] { firstRole, secondRole }, members[0].GetProperty("roles").EnumerateArray()
                .Select(role => role.GetProperty("id").GetGuid()));
            Assert.Empty(members[1].GetProperty("roles").EnumerateArray());
        }
    }

    [Fact]
    public async Task Assignment_replay_conflicts_inactivation_and_expected_unlink_preserve_the_intended_pair()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        using var anotherAdmin = fixture.CreateAuthorizedClient("link.otheradmin");
        var account = await CatalogApiFactory.RegisterAsync(admin, "link.target");
        var otherAccount = await CatalogApiFactory.RegisterAsync(admin, "link.other");
        var catechist = await CreateCatechist(admin);
        var otherCatechist = await CreateCatechist(admin, "Second");
        using var db = CatalogApiFactory.OpenCatalogConnection(fixture);
        Assert.Equal(1, Execute(db, "UPDATE dbo.AccessUser SET LockoutEnd = DATEADD(hour, 1, SYSUTCDATETIME()) WHERE Id = @first", account));
        Assert.Equal(1, Execute(db, "UPDATE dbo.AccessUser SET Status = N'Inactive' WHERE Id = @first", otherAccount));
        using (var inactive = await admin.PutAsync(Link(otherAccount, otherCatechist), null))
            await Problem(inactive, HttpStatusCode.Conflict, "account_inactive");

        var before = DateTime.UtcNow;
        await NoContent(admin.PutAsync(Link(account, catechist), null));
        var created = Assert.Single(ReadEvidence(db, CurrentLinks));
        Assert.Equal((account, catechist), (created.AccountId, created.CatechistId));
        Assert.Equal(fixture.AccountId(CatalogApiFactory.BootstrapUsername).ToString(), created.Actor);
        Assert.InRange(created.Time, before, DateTime.UtcNow);

        await NoContent(anotherAdmin.PutAsync(Link(account, catechist), null));
        Assert.Equal(created, Assert.Single(ReadEvidence(db, CurrentLinks)));
        Assert.Equal(1, Execute(db, "UPDATE dbo.AccessUser SET Status = N'Inactive' WHERE Id = @first", account));
        Assert.Equal(1, Execute(db, "UPDATE dbo.AccessUser SET Status = N'Active' WHERE Id = @first", otherAccount));
        await NoContent(anotherAdmin.PutAsync(Link(account, catechist), null));
        using (var occupiedAccount = await admin.PutAsync(Link(account, otherCatechist), null))
            await Problem(occupiedAccount, HttpStatusCode.Conflict, LinkConflict);
        using (var occupiedCatechist = await admin.PutAsync(Link(otherAccount, catechist), null))
            await Problem(occupiedCatechist, HttpStatusCode.Conflict, LinkConflict);
        using (var wrongPair = await admin.DeleteAsync(Link(account, otherCatechist)))
            await Problem(wrongPair, HttpStatusCode.Conflict, LinkConflict);
        Assert.Equal(created, Assert.Single(ReadEvidence(db, CurrentLinks)));
        Assert.Empty(ReadEvidence(db, UnlinkHistory));

        await NoContent(admin.DeleteAsync(Link(account, catechist)));
        await NoContent(anotherAdmin.DeleteAsync(Link(account, catechist)));
        Assert.Empty(ReadEvidence(db, CurrentLinks));
        Assert.Equal(1, Scalar(db, "SELECT COUNT(*) FROM dbo.AccessUser WHERE Id = @first", account));
        Assert.Equal(1, Scalar(db, "SELECT COUNT(*) FROM dbo.Catechists WHERE Id = @first", catechist));
        await NoContent(admin.PutAsync(Link(otherAccount, catechist), null));
        var reassigned = Assert.Single(ReadEvidence(db, CurrentLinks));
        Assert.Equal((otherAccount, catechist), (reassigned.AccountId, reassigned.CatechistId));
        await NoContent(admin.DeleteAsync(Link(otherAccount, catechist)));
        await NoContent(admin.PutAsync(Link(otherAccount, otherCatechist), null));
        using (var delayedUnlink = await admin.DeleteAsync(Link(otherAccount, catechist)))
            await Problem(delayedUnlink, HttpStatusCode.Conflict, LinkConflict);
        Assert.Equal(otherCatechist, Assert.Single(ReadEvidence(db, CurrentLinks)).CatechistId);
    }

    [Fact]
    public async Task Authorization_precedes_binding_and_unknown_ids_do_not_change_existing_state()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        using var anonymous = CatalogApiFactory.OpenClient(fixture);
        using var ordinary = CatalogApiFactory.OpenClient(fixture);
        var account = await CatalogApiFactory.RegisterAsync(admin, "link.ordinary");
        await CatalogApiFactory.AuthenticateAsync(ordinary, "link.ordinary");
        var catechist = await CreateCatechist(admin);
        var valid = Link(account, catechist);
        await NoContent(admin.PutAsync(valid, null));
        using var db = CatalogApiFactory.OpenCatalogConnection(fixture);
        var original = Assert.Single(ReadEvidence(db, CurrentLinks));
        foreach (var (client, status, code) in new[]
        {
            (anonymous, HttpStatusCode.Unauthorized, "unauthenticated"),
            (ordinary, HttpStatusCode.Forbidden, "forbidden")
        })
        {
            using var put = await client.PutAsync(Link("bad", "bad"), null);
            await Problem(put, status, code);
            using var delete = await client.DeleteAsync(valid);
            await Problem(delete, status, code);
            using var blockedRead = await client.GetAsync(CatalogApiFactory.Users);
            await Problem(blockedRead, status, code);
        }
        foreach (var method in new[] { HttpMethod.Put, HttpMethod.Delete })
        {
            foreach (var (path, field) in new[]
            {
                (Link("bad", catechist), "userId"),
                (Link(account, "bad"), "catechistId")
            })
            {
                using var request = new HttpRequestMessage(method, path);
                using var validation = await admin.SendAsync(request);
                var problem = await Problem(validation, HttpStatusCode.BadRequest, "validation_failed");
                Assert.NotEmpty(problem.GetProperty("errors").GetProperty(field).EnumerateArray());
            }

            using var missingAccount = new HttpRequestMessage(method, Link(Guid.NewGuid(), catechist));
            using var missing = await admin.SendAsync(missingAccount);
            await Problem(missing, HttpStatusCode.NotFound, "resource_not_found");
        }
        using var missingCatechist = await admin.PutAsync(Link(account, Guid.NewGuid()), null);
        await Problem(missingCatechist, HttpStatusCode.NotFound, "resource_not_found");
        using var nilCatechist = await admin.PutAsync(Link(account, Guid.Empty), null);
        await Problem(nilCatechist, HttpStatusCode.NotFound, "resource_not_found");
        using var nilExpected = await admin.DeleteAsync(Link(account, Guid.Empty));
        await Problem(nilExpected, HttpStatusCode.Conflict, LinkConflict);
        Assert.Equal(original, Assert.Single(ReadEvidence(db, CurrentLinks)));
        Assert.Empty(ReadEvidence(db, UnlinkHistory));
    }

    [Fact]
    public async Task OpenApi_describes_the_mutations_and_nullable_account_list_field()
    {
        using var fixture = new CatalogApiFactory(environment: "Development");
        using var client = CatalogApiFactory.OpenClient(fixture);
        var document = await Get(client, "/openapi/v1.json");
        var paths = document.GetProperty("paths");
        var link = Link("{userId}", "{catechistId}");
        Assert.True(paths.TryGetProperty(link, out var operations), $"Missing OpenAPI path {link}.");
        foreach (var verb in new[] { "put", "delete" })
        {
            var operation = operations.GetProperty(verb);
            Assert.False(operation.TryGetProperty("requestBody", out _));
            var parameters = operation.GetProperty("parameters").EnumerateArray().ToArray();
            Assert.Equal(new[] { "catechistId", "userId" }, parameters.Select(parameter => parameter.GetProperty("name").GetString()).Order());
            Assert.All(parameters, parameter =>
            {
                Assert.Equal("path", parameter.GetProperty("in").GetString());
                Assert.True(parameter.GetProperty("required").GetBoolean());
            });
            var responses = operation.GetProperty("responses");
            Assert.True(responses.TryGetProperty("204", out _));
            foreach (var status in new[] { "400", "401", "403", "404", "409", "503" })
                Assert.True(responses.GetProperty(status).GetProperty("content").TryGetProperty("application/problem+json", out _),
                    $"Missing problem schema for {verb} {status}.");
        }

        var schema = paths.GetProperty(CatalogApiFactory.Users).GetProperty("get").GetProperty("responses")
            .GetProperty("200").GetProperty("content").GetProperty("application/json").GetProperty("schema");
        var page = Resolve(schema);
        var row = Resolve(page.GetProperty("properties").GetProperty("items").GetProperty("items"));
        var field = Resolve(row.GetProperty("properties").GetProperty("catechistId"));
        if (field.TryGetProperty("anyOf", out var choices))
        {
            var types = choices.EnumerateArray().ToArray();
            Assert.Contains(types, item => item.GetProperty("type").GetString() == "null");
            Assert.Contains(types, item => item.GetProperty("type").GetString() == "string"
                && item.GetProperty("format").GetString() == "uuid");
        }
        else
        {
            var type = field.GetProperty("type");
            if (type.ValueKind == JsonValueKind.Array)
                Assert.Equal(new[] { "null", "string" }, type.EnumerateArray().Select(value => value.GetString()).Order());
            else
            {
                Assert.Equal("string", type.GetString());
                Assert.True(field.GetProperty("nullable").GetBoolean());
            }
            Assert.Equal("uuid", field.GetProperty("format").GetString());
        }

        JsonElement Resolve(JsonElement node) => node.TryGetProperty("$ref", out var reference)
            ? document.GetProperty("components").GetProperty("schemas").GetProperty(reference.GetString()!.Split('/')[^1])
            : node;
    }

    internal const string Catechists = "/api/catalog/catechists";
    internal const string CurrentLinks = "AccountCatechistLinks";
    internal const string UnlinkHistory = "AccountCatechistUnlinkAudit";
    internal const string LinkConflict = "account_catechist_link_conflict";
    internal static string Link(object account, object catechist) => $"{CatalogApiFactory.Users}/{account}/catechists/{catechist}";

    internal static Task<Guid> CreateCatechist(HttpClient client, string name = "First") =>
        Create(client, Catechists, new { surnameAndMiddleName = "Fixture", givenName = name, dateOfBirth = "1992-03-01" });

    internal static async Task<Guid> Create(HttpClient client, string path, object body)
    {
        using var response = await client.PostAsJsonAsync(path, body);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    internal static async Task<JsonElement> Get(HttpClient client, string path)
    {
        using var response = await client.GetAsync(path);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    internal static async Task NoContent(Task<HttpResponseMessage> pending)
    {
        using var response = await pending;
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        Assert.Empty(await response.Content.ReadAsByteArrayAsync());
    }

    internal static async Task<JsonElement> Problem(HttpResponseMessage response, HttpStatusCode status, string code)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal((int)status, problem.GetProperty("status").GetInt32());
        Assert.Equal(code, problem.GetProperty("code").GetString());
        Assert.Equal($"/problems/{code}", problem.GetProperty("type").GetString());
        Assert.False(string.IsNullOrWhiteSpace(problem.GetProperty("traceId").GetString()));
        Assert.All(problem.EnumerateObject(), field =>
            Assert.Contains(field.Name, new[] { "status", "type", "title", "traceId", "code", "errors" }));
        return problem;
    }

    internal static int Execute(SqlConnection db, string sql, Guid? first = null, Guid? second = null)
    {
        using var command = Command(db, sql, first, second);
        return command.ExecuteNonQuery();
    }

    internal static int Scalar(SqlConnection db, string sql, Guid? first = null)
    {
        using var command = Command(db, sql, first);
        return (int)command.ExecuteScalar()!;
    }

    private static SqlCommand Command(SqlConnection db, string sql, Guid? first, Guid? second = null)
    {
        var command = db.CreateCommand();
        command.CommandText = sql;
        if (first is { } firstId)
            command.Parameters.AddWithValue("@first", firstId);
        if (second is { } secondId)
            command.Parameters.AddWithValue("@second", secondId);
        return command;
    }

    internal static Evidence[] ReadEvidence(SqlConnection db, string table)
    {
        using var query = db.CreateCommand();
        query.CommandText = $"SELECT AccountId, CatechistId, CreatedBy, CreatedAt FROM dbo.{table} ORDER BY AccountId, CatechistId, CreatedAt";
        using var reader = query.ExecuteReader();
        var rows = new List<Evidence>();
        while (reader.Read())
            rows.Add(new Evidence(reader.GetGuid(0), reader.GetGuid(1), reader.GetString(2), reader.GetDateTime(3)));
        return rows.ToArray();
    }

    internal sealed record Evidence(Guid AccountId, Guid CatechistId, string Actor, DateTime Time);
}
