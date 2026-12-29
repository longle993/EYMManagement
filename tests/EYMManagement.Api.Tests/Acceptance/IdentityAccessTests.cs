using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Data.SqlClient;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class IdentityAccessTests
{
    private const string Years = "/api/catalog/academic-years";
    private const string Username = "new.fixture-user";
    private const string ValidPassword = "an all lowercase fixture password";

    [Fact]
    public async Task Registration_is_no_store_and_new_account_can_sign_in_without_any_membership()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        using var response = await admin.PostAsJsonAsync(Users, new { username = Username, password = ValidPassword });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        var user = await FeatureTestApi.ReadJsonAsync(response);
        var userId = user.GetProperty("id").GetGuid();
        Assert.NotEqual(Guid.Empty, userId);
        Assert.Equal(Username, user.GetProperty("username").GetString());
        Assert.Equal(new[] { "id", "username" }, user.EnumerateObject().Select(p => p.Name).Order());

        using var db = OpenCatalogConnection(fixture);
        Assert.Equal(userId, fixture.AccountId(Username));
        Assert.Equal(0, Count(db, "SELECT COUNT(*) FROM [AccessUserRole] WHERE UserId = @target", userId));
        using var client = OpenClient(fixture);
        await AuthenticateAsync(client, Username.ToUpperInvariant(), ValidPassword);
        using var denied = await client.GetAsync(Years);
        await AssertProblemAsync(denied, HttpStatusCode.Forbidden, "forbidden");
    }

    [Fact]
    public async Task Invalid_registration_and_normalized_duplicate_leave_access_rows_unchanged()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        var existingId = await RegisterAsync(admin, Username);
        using var db = OpenCatalogConnection(fixture);
        var before = AccessSnapshot(db);
        var invalid = new (object Body, string Code)[]
        {
            (new { username = " name ", password = FixturePassword }, "validation_failed"),
            (new { username = Username, password = "short" }, "validation_failed"),
            (new { username = "new-user", password = new string('a', 129) }, "validation_failed"),
            (new { username = "new-user", password = FixturePassword, roles = new[] { "Administrator" } }, "binding_failed"),
            (new { username = "new-user", password = FixturePassword, permissions = new[] { "CLASS:VIEW" } }, "binding_failed")
        };
        foreach (var (body, code) in invalid)
        {
            using var result = await admin.PostAsJsonAsync(Users, body);
            await AssertProblemAsync(result, HttpStatusCode.BadRequest, code, Username, FixturePassword);
        }

        using var duplicate = await admin.PostAsJsonAsync(Users, new
        {
            username = Username.ToUpperInvariant(), password = ValidPassword
        });
        await AssertProblemAsync(duplicate, HttpStatusCode.Conflict, "duplicate_username", Username, ValidPassword);
        Assert.Equal(before, AccessSnapshot(db));
        Assert.Equal(existingId, fixture.AccountId(Username));
        using var original = OpenClient(fixture);
        await AuthenticateAsync(original, Username);
    }

    [Theory]
    [InlineData(Login)]
    [InlineData(Users)]
    [InlineData(Roles)]
    public async Task Access_JSON_rejects_malformed_unknown_wrong_case_and_duplicate_members_and_other_media(string path)
    {
        using var fixture = new CatalogApiFactory();
        using var client = path == Login ? OpenClient(fixture) : fixture.CreateAuthorizedClient();
        var username = path == Login ? BootstrapUsername : Username;
        const string roleName = "Strict binder role";
        const string extraValue = "private extra fixture value";
        var firstMember = path == Roles ? "name" : "username";
        var firstValue = path == Roles ? roleName : username;
        var canonical = $"\"{firstMember}\":\"{firstValue}\"";
        var otherMembers = path == Roles ? "" : $",\"password\":\"{FixturePassword}\"";
        var validBody = $"{{{canonical}{otherMembers}}}";
        var wrongCase = char.ToUpperInvariant(firstMember[0]) + firstMember[1..];
        var invalid = new (string Body, string MediaType, HttpStatusCode Status, string Code)[]
        {
            ($"{{{canonical}{otherMembers}", "application/json", HttpStatusCode.BadRequest, "binding_failed"),
            ($"{{\"{wrongCase}\":\"{firstValue}\"{otherMembers}}}", "application/json", HttpStatusCode.BadRequest, "binding_failed"),
            ($"{{{canonical},{canonical}{otherMembers}}}", "application/json", HttpStatusCode.BadRequest, "binding_failed"),
            ($"{{{canonical},\"{wrongCase}\":\"{firstValue}\"{otherMembers}}}", "application/json", HttpStatusCode.BadRequest, "binding_failed"),
            ($"{{{canonical}{otherMembers},\"unknownFixtureField\":\"{extraValue}\"}}", "application/json", HttpStatusCode.BadRequest, "binding_failed"),
            (validBody, "text/plain", HttpStatusCode.UnsupportedMediaType, "unsupported_media_type")
        };
        foreach (var (body, mediaType, status, code) in invalid)
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, path)
            {
                Content = new StringContent(body, Encoding.UTF8, mediaType)
            };
            if (path == Login)
                request.Headers.Add("Origin", LoginOrigin);
            using var response = await client.SendAsync(request);
            await AssertProblemAsync(response, status, code, firstValue, FixturePassword, extraValue);
            Assert.False(response.Headers.Contains("Set-Cookie"));
        }
        using var db = OpenCatalogConnection(fixture);
        if (path == Login)
            Assert.Equal(0, Count(db, "SELECT COUNT(*) FROM [AccessSession]"));
        else
        {
            Assert.Equal(1, Count(db, "SELECT COUNT(*) FROM [AccessUser]"));
            Assert.Equal(1, Count(db, "SELECT COUNT(*) FROM [Roles]"));
        }
    }

    [Fact]
    public async Task Login_commits_only_a_digest_and_accepts_the_live_credential_only_in_the_bearer_header()
    {
        using var fixture = new CatalogApiFactory();
        var now = new DateTimeOffset(2026, 12, 13, 10, 30, 0, TimeSpan.Zero).AddMilliseconds(750);
        using var host = FeatureTestApi.WithClock(fixture, now);
        using var client = OpenClient(host);
        using var response = await SignInAsync(client, BootstrapUsername);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        Assert.True(response.Headers.Contains("Set-Cookie"));
        var body = await FeatureTestApi.ReadJsonAsync(response);
        Assert.Equal(new[] { "accessToken", "expiresIn", "tokenType" }, body.EnumerateObject().Select(p => p.Name).Order());
        Assert.Equal("Bearer", body.GetProperty("tokenType").GetString());
        Assert.Equal(900, body.GetProperty("expiresIn").GetInt32());
        var token = body.GetProperty("accessToken").GetString()!;
        var parts = token.Split('.');
        Assert.True(parts.Length == 3 && parts.All(part => part.Length > 0), "Login did not issue a compact signed JWT.");
        using var header = JsonDocument.Parse(WebEncoders.Base64UrlDecode(parts[0]));
        using var payload = JsonDocument.Parse(WebEncoders.Base64UrlDecode(parts[1]));
        Assert.True(header.RootElement.GetProperty("alg").GetString() == "HS256", "The JWT algorithm must be HS256.");
        Assert.True(header.RootElement.GetProperty("typ").GetString() == "JWT", "The credential must have JWT type.");
        Assert.True(payload.RootElement.GetProperty("iss").GetString() == JwtIssuer, "The JWT issuer did not match configuration.");
        Assert.True(payload.RootElement.GetProperty("aud").GetString() == JwtAudience, "The JWT audience did not match configuration.");
        var accountId = fixture.AccountId(BootstrapUsername);
        Assert.True(payload.RootElement.GetProperty("sub").GetString() == accountId.ToString("D"),
            "The JWT subject did not match the account.");
        Assert.True(!string.IsNullOrWhiteSpace(payload.RootElement.GetProperty("jti").GetString()), "JWT ID was absent.");
        var issued = now.ToUnixTimeSeconds();
        Assert.Equal(issued, payload.RootElement.GetProperty("iat").GetInt64());
        Assert.Equal(issued, payload.RootElement.GetProperty("nbf").GetInt64());
        Assert.Equal(issued + 900, payload.RootElement.GetProperty("exp").GetInt64());
        Assert.True(payload.RootElement.EnumerateObject().All(p =>
            p.Name is "iss" or "aud" or "sub" or "jti" or "iat" or "nbf" or "exp"),
            "JWT payload included an unexpected claim.");
        var signingInput = Encoding.UTF8.GetBytes(parts[0] + "." + parts[1]);
        Assert.True(CryptographicOperations.FixedTimeEquals(
            HMACSHA256.HashData(Convert.FromBase64String(JwtSigningKey), signingInput),
            WebEncoders.Base64UrlDecode(parts[2])), "The JWT signature did not match the configured key.");
        var tokenBytes = Encoding.UTF8.GetBytes(token);

        using var db = OpenCatalogConnection(fixture);
        using var command = db.CreateCommand();
        var digestColumn = SessionDigestColumn(db);
        command.CommandText = $"""
            SELECT {digestColumn}, UserId, CONVERT(datetimeoffset, ExpiresAt), CreatedBy, session.*
            FROM [AccessSession] AS session
            """;
        using (var rows = command.ExecuteReader())
        {
            Assert.True(rows.Read(), "Login must commit a session before returning a credential.");
            var stored = rows.GetFieldValue<byte[]>(0);
            Assert.Equal(32, stored.Length);
            Assert.True(CryptographicOperations.FixedTimeEquals(SHA256.HashData(tokenBytes), stored),
                "The committed session key must equal the SHA-256 digest of the exact JWT.");
            Assert.True(accountId == rows.GetGuid(1), "The session did not retain the Identity account.");
            Assert.Equal(DateTimeOffset.FromUnixTimeSeconds(issued + 900), rows.GetFieldValue<DateTimeOffset>(2));
            Assert.Equal("system:access-session-open", rows.GetString(3));
            for (var column = 4; column < rows.FieldCount; column++)
            {
                var value = rows.GetValue(column);
                Assert.False(value is string text && text.Contains(token, StringComparison.Ordinal),
                    "The session row stored the plaintext bearer.");
                Assert.False(value is byte[] bytes && CryptographicOperations.FixedTimeEquals(tokenBytes, bytes),
                    "The session row stored the raw JWT bytes.");
            }
            Assert.False(rows.Read());
        }

        UseBearer(client, token);
        using var allowed = await client.GetAsync(Years);
        Assert.Equal(HttpStatusCode.OK, allowed.StatusCode);
        using var anonymous = OpenClient(host);
        using var query = await anonymous.GetAsync($"{Years}?access_token={Uri.EscapeDataString(token)}");
        await AssertProblemAsync(query, HttpStatusCode.Unauthorized, "unauthenticated", token);
        using var cookieRequest = new HttpRequestMessage(HttpMethod.Get, Years);
        cookieRequest.Headers.Add("Cookie", $"access_token={token}");
        using var cookie = await anonymous.SendAsync(cookieRequest);
        await AssertProblemAsync(cookie, HttpStatusCode.Unauthorized, "unauthenticated", token);

        await AuthenticateAsync(anonymous, BootstrapUsername);
        Assert.False(string.Equals(token, anonymous.DefaultRequestHeaders.Authorization!.Parameter, StringComparison.Ordinal),
            "Same-account sign-ins in one second must issue distinct credentials.");
        Assert.Equal(2, Count(db, "SELECT COUNT(*) FROM [AccessSession] WHERE UserId = @target", accountId));
        using var secondAllowed = await anonymous.GetAsync(Years);
        Assert.Equal(HttpStatusCode.OK, secondAllowed.StatusCode);
        using var firstStillAllowed = await client.GetAsync(Years);
        Assert.Equal(HttpStatusCode.OK, firstStillAllowed.StatusCode);
    }

    [Fact]
    public async Task Failed_session_save_returns_safe_error_without_committing_or_issuing_a_credential()
    {
        using var fixture = new CatalogApiFactory();
        using var client = OpenClient(fixture);
        using var db = OpenCatalogConnection(fixture);
        Execute(db, "ALTER TABLE [AccessSession] ADD CONSTRAINT [FixtureSessionSaveRejected] CHECK (1 = 0)");

        using var response = await SignInAsync(client, BootstrapUsername);
        await AssertProblemAsync(response, HttpStatusCode.InternalServerError, "server_error",
            "FixtureSessionSaveRejected", BootstrapUsername, FixturePassword);
        Assert.False(response.Headers.Contains("Set-Cookie"));
        Assert.Equal(0, Count(db, "SELECT COUNT(*) FROM [AccessSession]"));
    }

    [Theory]
    [InlineData("expiry")]
    [InlineData("stamp")]
    [InlineData("inactive")]
    [InlineData("inactive-session")]
    public async Task Invalidated_session_no_longer_authenticates(string change)
    {
        using var fixture = new CatalogApiFactory();
        using var client = fixture.CreateAuthorizedClient();
        using var before = await client.GetAsync(Years);
        Assert.Equal(HttpStatusCode.OK, before.StatusCode);

        using var db = OpenCatalogConnection(fixture);
        var userId = fixture.AccountId(BootstrapUsername);
        var sql = change switch
        {
            "expiry" => "UPDATE [AccessSession] SET ExpiresAt = DATEADD(minute, -1, SYSUTCDATETIME()) WHERE UserId = @target",
            "stamp" => "UPDATE [AccessUser] SET SecurityStamp = CONVERT(nvarchar(36), NEWID()) WHERE Id = @target",
            "inactive" => "UPDATE [AccessUser] SET Status = 'Inactive' WHERE Id = @target",
            "inactive-session" => "UPDATE [AccessSession] SET Status = 'Inactive' WHERE UserId = @target",
            _ => throw new ArgumentOutOfRangeException(nameof(change))
        };
        Assert.Equal(1, Execute(db, sql, userId));
        if (change == "inactive")
        {
            var stampColumn = Assert.Single(CatalogSql.ReadStrings(db, """
                SELECT QUOTENAME(name) FROM sys.columns
                WHERE object_id = OBJECT_ID(N'[AccessSession]') AND name LIKE '%Stamp%'
                """));
            Assert.Equal(1, Count(db, $"""
                SELECT COUNT(*) FROM [AccessSession] s JOIN [AccessUser] u ON u.Id = s.UserId
                WHERE u.Id = @target AND u.Status = 'Inactive' AND s.ExpiresAt > SYSUTCDATETIME()
                    AND s.{stampColumn} = u.SecurityStamp
                """, userId));
        }
        using var after = await client.GetAsync(Years);
        await AssertProblemAsync(after, HttpStatusCode.Unauthorized, "unauthenticated");
        Assert.Contains(after.Headers.WwwAuthenticate, header => header.Scheme == "Bearer");
    }

    [Fact]
    public async Task Credential_rejection_is_generic_and_lockout_ends_after_expiry()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        var user = await RegisterAsync(admin, Username);
        using var client = OpenClient(fixture);
        using var db = OpenCatalogConnection(fixture);
        var before = Count(db, "SELECT COUNT(*) FROM [AccessSession] WHERE UserId = @target", user);
        var expected = await RejectedLoginAsync("unknown.fixture-user", ValidPassword);
        Assert.Equal(1, Execute(db, "UPDATE [AccessUser] SET Status = 'Inactive' WHERE Id = @target", user));
        Assert.Equal(expected, await RejectedLoginAsync(Username, FixturePassword));
        Assert.Equal(1, Execute(db, "UPDATE [AccessUser] SET Status = 'Active' WHERE Id = @target", user));
        for (var attempt = 1; attempt <= 5; attempt++)
        {
            Assert.Equal(expected, await RejectedLoginAsync(Username, ValidPassword));
            if (attempt < 5)
                Assert.Equal(0, Count(db, "SELECT COUNT(*) FROM [AccessUser] WHERE Id = @target AND LockoutEnd > SYSUTCDATETIME()", user));
        }
        Assert.Equal(1, Count(db, "SELECT COUNT(*) FROM [AccessUser] WHERE Id = @target AND LockoutEnd > SYSUTCDATETIME()", user));
        Assert.Equal(expected, await RejectedLoginAsync(Username, FixturePassword));
        Assert.Equal(before, Count(db, "SELECT COUNT(*) FROM [AccessSession] WHERE UserId = @target", user));

        Assert.Equal(1, Execute(db, "UPDATE [AccessUser] SET LockoutEnd = DATEADD(minute, -1, SYSUTCDATETIME()) WHERE Id = @target", user));
        await AuthenticateAsync(client, Username);

        async Task<string?[]> RejectedLoginAsync(string username, string password)
        {
            using var response = await SignInAsync(client, username, password);
            var problem = await AssertProblemAsync(response, HttpStatusCode.Unauthorized, "invalid_credentials", username, password);
            Assert.False(response.Headers.Contains("Set-Cookie"));
            return [problem.GetProperty("type").GetString(), problem.GetProperty("title").GetString(), problem.GetProperty("code").GetString()];
        }
    }

    [Fact]
    public async Task All_administration_mutations_deny_non_administrators_before_validation_and_lookup()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        await RegisterAsync(admin, Username);
        using var caller = OpenClient(fixture);
        await AuthenticateAsync(caller, Username);
        using var anonymous = OpenClient(fixture);
        using var db = OpenCatalogConnection(fixture);
        var before = AccessSnapshot(db);
        var role = Guid.NewGuid();
        var user = Guid.NewGuid();
        var operations = new (HttpMethod Method, string Path, string? Body)[]
        {
            (HttpMethod.Post, Users, "{ malformed"),
            (HttpMethod.Post, Roles, "{ malformed"),
            (HttpMethod.Put, $"{Users}/invalid/roles/invalid", null),
            (HttpMethod.Put, $"{Roles}/invalid/permissions/UNKNOWN/VIEW", null),
            (HttpMethod.Delete, $"{Roles}/invalid/permissions/UNKNOWN/VIEW", null),
            (HttpMethod.Post, Users, """{"username":"protected-new","password":"A valid fixture password"}"""),
            (HttpMethod.Post, Roles, """{"name":"Protected role"}"""),
            (HttpMethod.Put, Membership(user, role), null),
            (HttpMethod.Put, Grant(role, "CLASS", "VIEW"), null),
            (HttpMethod.Delete, Grant(role, "CLASS", "VIEW"), null)
        };
        foreach (var (method, path, body) in operations)
        {
            foreach (var (client, status, code) in new[]
            {
                (anonymous, HttpStatusCode.Unauthorized, "unauthenticated"),
                (caller, HttpStatusCode.Forbidden, "forbidden")
            })
            {
                using var request = new HttpRequestMessage(method, path);
                if (body is not null)
                    request.Content = new StringContent(body, Encoding.UTF8, "application/json");
                using var response = await client.SendAsync(request);
                await AssertProblemAsync(response, status, code, "Protected role", "protected-new", "invalid", role.ToString(), user.ToString());
                if (status == HttpStatusCode.Unauthorized)
                    Assert.Contains(response.Headers.WwwAuthenticate, value => value.Scheme == "Bearer");
            }
        }
        Assert.Equal(before, AccessSnapshot(db));
    }

    [Theory]
    [InlineData("POST", Users)]
    [InlineData("POST", Roles)]
    [InlineData("PUT", Users + "/malformed/roles/malformed")]
    [InlineData("PUT", Roles + "/malformed/permissions/CLASS/VIEW")]
    [InlineData("DELETE", Roles + "/malformed/permissions/CLASS/VIEW")]
    public async Task Anonymous_administration_attempts_are_challenged_before_binding(string method, string path)
    {
        using var fixture = new CatalogApiFactory();
        using var client = OpenClient(fixture);
        using var request = new HttpRequestMessage(new HttpMethod(method), path);
        if (method == "POST")
            request.Content = new StringContent("{ malformed", Encoding.UTF8, "application/json");
        using var response = await client.SendAsync(request);
        await AssertProblemAsync(response, HttpStatusCode.Unauthorized, "unauthenticated", path);
        Assert.Contains(response.Headers.WwwAuthenticate, header => header.Scheme == "Bearer");
    }

    [Fact]
    public async Task Role_starts_empty_and_repeated_concurrent_grants_and_assignments_commit_once()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        using var concurrentAdmin = fixture.CreateAuthorizedClient();
        var user = await RegisterAsync(admin, Username);
        var role = await CreateRoleAsync(admin, "Year viewer");
        using var db = OpenCatalogConnection(fixture);
        Assert.Equal(0, Count(db, "SELECT COUNT(*) FROM [Permission] WHERE RoleId = @target", role));
        var membership = Membership(user, role);
        await WriteTwiceAsync(membership);
        Assert.Equal(1, Count(db, "SELECT COUNT(*) FROM [AccessUserRole] WHERE UserId = @target", user));

        using var client = OpenClient(fixture);
        await AuthenticateAsync(client, Username);
        using var denied = await client.GetAsync(Years);
        await AssertProblemAsync(denied, HttpStatusCode.Forbidden, "forbidden");
        var before = AccessSnapshot(db);
        using var duplicate = await admin.PostAsJsonAsync(Roles, new { name = "yEAR VIEWER" });
        await AssertProblemAsync(duplicate, HttpStatusCode.Conflict, "duplicate_role_name", "Year viewer");
        Assert.Equal(before, AccessSnapshot(db));

        using (var currentYear = await admin.PostAsJsonAsync(Years, new
        {
            name = "2035-2036", startDate = "2035-09-01", endDate = "2036-05-31", isCurrent = true
        }))
            Assert.Equal(HttpStatusCode.Created, currentYear.StatusCode);

        var grant = Grant(role, "ACADEMIC_YEAR", "VIEW");
        await WriteTwiceAsync(grant);
        Assert.Equal(1, Count(db, "SELECT COUNT(*) FROM [Permission] WHERE RoleId = @target", role));
        using var allowed = await client.GetAsync(Years);
        Assert.Equal(HttpStatusCode.OK, allowed.StatusCode);
        for (var attempt = 0; attempt < 2; attempt++)
        {
            using var revoked = await admin.DeleteAsync(grant);
            Assert.Equal(HttpStatusCode.NoContent, revoked.StatusCode);
        }
        Assert.Equal(0, Count(db, "SELECT COUNT(*) FROM [Permission] WHERE RoleId = @target", role));

        async Task WriteTwiceAsync(string path)
        {
            var (first, second) = await FeatureTestApi.RaceAsync(() => admin.PutAsync(path, null),
                () => concurrentAdmin.PutAsync(path, null));
            using (first)
            using (second)
            {
                Assert.Equal(HttpStatusCode.NoContent, first.StatusCode);
                Assert.Equal(HttpStatusCode.NoContent, second.StatusCode);
            }
            using var repeat = await admin.PutAsync(path, null);
            Assert.Equal(HttpStatusCode.NoContent, repeat.StatusCode);
        }
    }

    [Fact]
    public async Task Unknown_users_roles_and_exact_pairs_fail_with_no_partial_changes()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();
        var user = await RegisterAsync(admin, Username);
        var role = await CreateRoleAsync(admin, "Grant target");
        await AssignAsync(admin, user, role);
        await SetGrantAsync(admin, role, "CLASS", "VIEW");
        using var db = OpenCatalogConnection(fixture);
        var before = AccessSnapshot(db);
        var unknown = Guid.NewGuid();
        var targets = new (HttpMethod Method, string Path)[]
        {
            (HttpMethod.Put, Membership(unknown, role)),
            (HttpMethod.Put, Membership(user, unknown)),
            (HttpMethod.Put, Grant(unknown, "CLASS", "VIEW")),
            (HttpMethod.Delete, Grant(unknown, "CLASS", "VIEW")),
            (HttpMethod.Put, Grant(role, "CATECHIST_ASSIGNMENT", "UPDATE")),
            (HttpMethod.Delete, Grant(role, "CATECHIST_ASSIGNMENT", "UPDATE"))
        };
        foreach (var (method, path) in targets)
        {
            using var request = new HttpRequestMessage(method, path);
            using var response = await admin.SendAsync(request);
            await AssertProblemAsync(response, HttpStatusCode.NotFound, "resource_not_found", unknown.ToString());
        }
        using var malformed = await admin.PutAsync($"{Users}/invalid/roles/{role}", null);
        await AssertProblemAsync(malformed, HttpStatusCode.BadRequest, "validation_failed", role.ToString());
        using var wrongCase = await admin.DeleteAsync(Grant(role, "CLASS", "view"));
        Assert.Contains(wrongCase.StatusCode, new[] { HttpStatusCode.NotFound, HttpStatusCode.BadRequest });
        Assert.Equal(before, AccessSnapshot(db));
    }

    internal static async Task<Guid> CreateRoleAsync(HttpClient admin, string name)
    {
        using var response = await admin.PostAsJsonAsync(Roles, new { name });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var role = await FeatureTestApi.ReadJsonAsync(response);
        Assert.Equal(name, role.GetProperty("name").GetString());
        return role.GetProperty("id").GetGuid();
    }

    internal static async Task AssignAsync(HttpClient admin, Guid user, Guid role)
    {
        using var assigned = await admin.PutAsync(Membership(user, role), null);
        Assert.Equal(HttpStatusCode.NoContent, assigned.StatusCode);
    }

    internal static async Task SetGrantAsync(HttpClient admin, Guid role, string function, string action, bool enabled = true)
    {
        var path = Grant(role, function, action);
        using var response = await (enabled ? admin.PutAsync(path, null) : admin.DeleteAsync(path));
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    internal static async Task<JsonElement> AssertProblemAsync(
        HttpResponseMessage response, HttpStatusCode status, string code, params string[] privateValues)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var body = await FeatureTestApi.ReadJsonAsync(response);
        Assert.Equal(code, body.GetProperty("code").GetString());
        Assert.Equal((int)status, body.GetProperty("status").GetInt32());
        Assert.True(Guid.TryParse(body.GetProperty("traceId").GetString(), out _), "Expected a server-generated trace ID.");
        Assert.False(body.TryGetProperty("accessToken", out _));
        Assert.False(body.TryGetProperty("refreshToken", out _));
        var json = body.GetRawText();
        Assert.False(privateValues.Any(value => json.Contains(value, StringComparison.OrdinalIgnoreCase)),
            "The problem response contained a private fixture value.");
        return body;
    }

    internal static int Count(SqlConnection db, string sql, Guid? target = null)
    {
        using var command = Command(db, sql, target);
        return (int)command.ExecuteScalar()!;
    }

    internal static int Execute(SqlConnection db, string sql, Guid? target = null)
    {
        using var command = Command(db, sql, target);
        return command.ExecuteNonQuery();
    }

    private static SqlCommand Command(SqlConnection db, string sql, Guid? target)
    {
        var command = db.CreateCommand();
        command.CommandText = sql;
        if (target is Guid id)
            command.Parameters.AddWithValue("@target", id);
        return command;
    }

    private static string SessionDigestColumn(SqlConnection db) =>
        Assert.Single(CatalogSql.ReadStrings(db, """
            SELECT QUOTENAME(c.name)
            FROM sys.indexes i
            JOIN sys.index_columns k ON k.object_id = i.object_id AND k.index_id = i.index_id
            JOIN sys.columns c ON c.object_id = k.object_id AND c.column_id = k.column_id
            WHERE i.object_id = OBJECT_ID(N'[AccessSession]') AND i.is_primary_key = 1
                AND TYPE_NAME(c.system_type_id) = N'binary' AND c.max_length = 32
            """));

    internal static string[] AccessSnapshot(SqlConnection db) =>
        CatalogSql.ReadStrings(db, """
            SELECT RowKey FROM (
                SELECT CONCAT(N'account:', Id, N':', NormalizedUserName) AS RowKey FROM [AccessUser]
                UNION ALL SELECT CONCAT(N'role:', Id, N':', NormalizedName) FROM [Roles]
                UNION ALL SELECT CONCAT(N'membership:', UserId, N':', RoleId) FROM [AccessUserRole]
                UNION ALL SELECT CONCAT(N'grant:', RoleId, N':', ActionInFunctionId) FROM [Permission]
            ) AS State ORDER BY RowKey
            """).ToArray();
}
