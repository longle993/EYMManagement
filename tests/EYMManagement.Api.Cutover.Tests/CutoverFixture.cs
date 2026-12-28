using System.Data.Common;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using EYMManagement.Api.Tests.Acceptance;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Net.Http.Headers;

namespace EYMManagement.Api.Cutover.Tests;

internal sealed class CutoverFixture : IDisposable
{
    internal const string Origin = "https://localhost";
    internal const string CookieName = "__Host-EymRefresh";
    internal const string SessionIdHeader = "Eym-Session-Id";
    internal const string SessionExpiresAtHeader = "Eym-Session-Expires-At";
    internal const string BulkDeleteOutcomeHeader = "Eym-Bulk-Delete-Outcome";
    internal const string LegacyLogin = "/api/access/login";
    internal const string SessionLogin = "/api/access/session/login";
    internal const string SessionRefresh = "/api/access/session/refresh";
    internal const string SessionLogout = "/api/access/session/logout";
    internal const string AccessMe = "/api/access/me";
    internal const string Epoch = "7f83f2f0-4a12-4c9a-9c71-2a3d79d29c11";
    internal static readonly DateTimeOffset Start = new(2026, 12, 27, 8, 0, 0, TimeSpan.Zero);

    private readonly WebApplicationFactory<Program> _host;

    internal CatalogApiFactory Factory { get; }
    internal AdjustableClock Clock { get; } = new(Start);
    internal HttpClient Client { get; }

    internal CutoverFixture(
        CatalogDatabaseOwner? database = null,
        IInterceptor[]? dbInterceptors = null,
        string environment = "Development")
    {
        Factory = new CatalogApiFactory(
            environment: environment,
            database: database,
            extraConfiguration: new Dictionary<string, string?>
            {
                ["AccessRenewal:PublicOrigin"] = Origin,
                ["AccessRenewal:Epoch"] = Epoch,
            });
        _host = Factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.Replace(ServiceDescriptor.Singleton<TimeProvider>(Clock));
            if (dbInterceptors is { Length: > 0 })
            {
                services.ConfigureDbContext<CatalogDbContext>((_, options) =>
                    options.AddInterceptors(dbInterceptors));
            }
        }));
        Client = CatalogApiFactory.OpenClient(_host);
    }

    internal HttpClient CreateAuthorizedClient(string username = CatalogApiFactory.BootstrapUsername) =>
        Factory.CreateAuthorizedClient(_host, username);

    internal async Task<HttpClient> CreateScopedClientAsync(
        HttpClient admin, string username, params (string Function, string Action)[] grants)
    {
        var userId = await CatalogApiFactory.RegisterAsync(admin, username);
        using var roleResp = await admin.PostAsJsonAsync(CatalogApiFactory.Roles, new { name = $"role-{username}-{Guid.NewGuid():N}"[..32] });
        Assert.Equal(HttpStatusCode.Created, roleResp.StatusCode);
        var roleId = (await roleResp.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        foreach (var (function, action) in grants)
        {
            using var grantResp = await admin.PutAsync(CatalogApiFactory.Grant(roleId, function, action), null);
            Assert.Equal(HttpStatusCode.NoContent, grantResp.StatusCode);
        }
        using var assignResp = await admin.PutAsync(CatalogApiFactory.Membership(userId, roleId), null);
        Assert.Equal(HttpStatusCode.NoContent, assignResp.StatusCode);

        var client = CatalogApiFactory.OpenClient(_host);
        await CatalogApiFactory.AuthenticateAsync(client, username);
        return client;
    }

    internal Task<HttpResponseMessage> SignInSessionAsync(
        string username = CatalogApiFactory.BootstrapUsername,
        string password = CatalogApiFactory.FixturePassword,
        string? origin = Origin) =>
        SendAsync(HttpMethod.Post, SessionLogin, origin: origin, body: JsonContent.Create(new { username, password }));

    internal Task<HttpResponseMessage> SignInLegacyAsync(
        string username = CatalogApiFactory.BootstrapUsername,
        string password = CatalogApiFactory.FixturePassword) =>
        SendAsync(HttpMethod.Post, LegacyLogin, body: JsonContent.Create(new { username, password }));

    internal Task<HttpResponseMessage> RefreshAsync(
        string? cookie,
        string? sessionId = null,
        string? origin = Origin) =>
        SendAsync(HttpMethod.Post, SessionRefresh, cookie: cookie, origin: origin, sessionId: sessionId);

    internal Task<HttpResponseMessage> LogoutAsync(
        string? cookie = null,
        string? bearer = null,
        string? sessionId = null,
        string? origin = Origin) =>
        SendAsync(HttpMethod.Post, SessionLogout, cookie: cookie, bearer: bearer, origin: origin, sessionId: sessionId);

    internal async Task<HttpResponseMessage> SendAsync(
        HttpMethod method,
        string path,
        string? cookie = null,
        string? bearer = null,
        string? origin = null,
        string? sessionId = null,
        HttpContent? body = null)
    {
        using var request = new HttpRequestMessage(method, path) { Content = body };
        if (origin is not null)
            request.Headers.TryAddWithoutValidation("Origin", origin);
        if (cookie is not null)
            request.Headers.TryAddWithoutValidation("Cookie", cookie);
        if (bearer is not null)
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", bearer);
        if (sessionId is not null)
            request.Headers.TryAddWithoutValidation(SessionIdHeader, sessionId);
        return await Client.SendAsync(request);
    }

    internal static async Task<SessionGrant> ReadSessionGrantAsync(HttpResponseMessage response, int? expectedTtl = null)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore, "Session response must set Cache-Control: no-store.");
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(["accessToken", "expiresIn", "tokenType"],
            body.EnumerateObject().Select(p => p.Name).Order(StringComparer.Ordinal));
        Assert.Equal("Bearer", body.GetProperty("tokenType").GetString());
        var expiresIn = body.GetProperty("expiresIn").GetInt32();
        if (expectedTtl is { } ttl)
            Assert.Equal(ttl, expiresIn);
        var token = body.GetProperty("accessToken").GetString();
        Assert.False(string.IsNullOrWhiteSpace(token));

        var cookie = ReadRefreshCookie(response);
        var cookieHeader = $"{CookieName}={cookie.Value.Value}";

        var sessionId = TryGetSingleHeader(response, SessionIdHeader);
        var sessionExpiresAt = TryGetSingleHeader(response, SessionExpiresAtHeader);
        return new SessionGrant(token!, cookieHeader, expiresIn, sessionId, sessionExpiresAt);
    }

    internal static SetCookieHeaderValue ReadRefreshCookie(HttpResponseMessage response)
    {
        Assert.True(response.Headers.TryGetValues("Set-Cookie", out var headers), "Expected Set-Cookie header.");
        var values = headers.ToArray();
        Assert.Single(values);
        Assert.True(SetCookieHeaderValue.TryParse(values[0], out var cookie));
        Assert.NotNull(cookie);
        Assert.Equal(CookieName, cookie.Name.Value);
        Assert.True(cookie.Secure);
        Assert.True(cookie.HttpOnly);
        Assert.Equal(Microsoft.Net.Http.Headers.SameSiteMode.Strict, cookie.SameSite);
        Assert.Equal("/", cookie.Path.Value);
        Assert.False(cookie.Domain.HasValue);
        return cookie;
    }

    internal static string? TryGetSingleHeader(HttpResponseMessage response, string name) =>
        response.Headers.TryGetValues(name, out var values) ? values.SingleOrDefault() : null;

    internal static async Task<Guid> CreateChildAsync(
        HttpClient client,
        string? saintName,
        string surnameAndMiddleName,
        string givenName,
        string dateOfBirth,
        string? parentPhone = null)
    {
        using var response = await client.PostAsJsonAsync("/api/catalog/children", new
        {
            saintName,
            surnameAndMiddleName,
            givenName,
            dateOfBirth,
            parentPhone
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    internal static async Task<Guid> CreateCatechistAsync(
        HttpClient client,
        string? saintName,
        string surnameAndMiddleName,
        string givenName,
        string dateOfBirth)
    {
        using var response = await client.PostAsJsonAsync("/api/catalog/catechists", new
        {
            saintName,
            surnameAndMiddleName,
            givenName,
            dateOfBirth
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    internal static async Task<Guid> CreateAcademicYearAsync(
        HttpClient client, string name, string startDate, string endDate)
    {
        using var response = await client.PostAsJsonAsync("/api/catalog/academic-years", new
        {
            name,
            startDate,
            endDate
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    internal static async Task<Guid> CreateDivisionAsync(HttpClient client, string name)
    {
        using var response = await client.PostAsJsonAsync("/api/catalog/divisions", new { name });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    internal static async Task<Guid> CreateClassroomAsync(
        HttpClient client, Guid academicYearId, string classCode, string name, Guid divisionId)
    {
        using var response = await client.PostAsJsonAsync("/api/catalog/classrooms", new
        {
            academicYearId,
            classCode,
            name,
            divisionId
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    internal static async Task AssignCatechistAsync(HttpClient client, Guid academicYearId, Guid classroomId, Guid catechistId)
    {
        using var response = await client.PostAsJsonAsync(
            $"/api/catalog/academic-years/{academicYearId:D}/catechist-assignments",
            new { classroomId, catechistId });
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    internal int CountRowsById(string tableName, Guid id)
    {
        using var connection = CatalogApiFactory.OpenCatalogConnection(Factory);
        using var command = connection.CreateCommand();
        command.CommandText = $"SELECT COUNT(1) FROM [{tableName}] WHERE Id = @id";
        command.Parameters.AddWithValue("@id", id);
        return Convert.ToInt32(command.ExecuteScalar());
    }

    internal Guid FindFamilyIdByCookie(string cookieHeader)
    {
        var prefix = $"{CookieName}=";
        var index = cookieHeader.IndexOf(prefix, StringComparison.Ordinal);
        Assert.True(index >= 0, $"Expected {CookieName} in cookie header.");
        var rawValue = cookieHeader[(index + prefix.Length)..].Split(';', 2)[0].Trim();
        var digest = SHA256.HashData(WebEncoders.Base64UrlDecode(rawValue));

        using var connection = CatalogApiFactory.OpenCatalogConnection(Factory);
        using var command = connection.CreateCommand();
        command.CommandText = "SELECT [FamilyId] FROM [AccessRefreshCredential] WHERE [Digest] = @digest";
        command.Parameters.Add("@digest", System.Data.SqlDbType.Binary, 32).Value = digest;
        var result = command.ExecuteScalar();
        Assert.NotNull(result);
        var familyId = (Guid)result;
        Assert.NotEqual(Guid.Empty, familyId);
        return familyId;
    }

    public void Dispose()
    {
        Client.Dispose();
        _host.Dispose();
        Factory.Dispose();
    }

    internal sealed record SessionGrant(
        string AccessToken,
        string Cookie,
        int ExpiresIn,
        string? SessionId,
        string? SessionExpiresAt);

    internal sealed class AdjustableClock(DateTimeOffset start) : TimeProvider
    {
        private long _seconds = start.ToUnixTimeSeconds();
        internal void Advance(TimeSpan delta) => Interlocked.Add(ref _seconds, (long)delta.TotalSeconds);
        internal void Set(DateTimeOffset instant) => Interlocked.Exchange(ref _seconds, instant.ToUnixTimeSeconds());
        public override DateTimeOffset GetUtcNow() =>
            DateTimeOffset.FromUnixTimeSeconds(Interlocked.Read(ref _seconds));
    }

    internal sealed class PreCommitSaveFailureInterceptor : SaveChangesInterceptor
    {
        private Exception? _armed;
        public void Arm(Exception exception) => Volatile.Write(ref _armed, exception);

        public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData,
            InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            if (Interlocked.Exchange(ref _armed, null) is { } exception)
                throw exception;
            return ValueTask.FromResult(result);
        }
    }

    internal sealed class AfterCommitFailureInterceptor : DbTransactionInterceptor
    {
        private Exception? _armed;
        public void Arm(Exception exception) => Volatile.Write(ref _armed, exception);

        public override Task TransactionCommittedAsync(
            DbTransaction transaction,
            TransactionEndEventData eventData,
            CancellationToken cancellationToken = default)
        {
            if (Interlocked.Exchange(ref _armed, null) is { } exception)
                throw exception;
            return Task.CompletedTask;
        }
    }
}
