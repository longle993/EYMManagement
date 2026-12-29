using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using EYMManagement.Application.Access;
using Microsoft.AspNetCore.TestHost;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class JwtAuthenticationTests
{
    private const string Years = FeatureTestApi.Years;
    private const string StorageFailureMarker = "Private fixture session lookup error";
    private static readonly DateTimeOffset Start = new(2026, 12, 13, 11, 30, 0, TimeSpan.Zero);

    [Fact]
    public async Task Signed_jwt_trust_rules_reject_each_invalid_token_even_with_a_live_session()
    {
        using var fixture = new CatalogApiFactory();
        using var host = FeatureTestApi.WithClock(fixture, Start);
        using var client = OpenClient(host);
        using var db = OpenCatalogConnection(fixture);
        var account = fixture.AccountId(BootstrapUsername);
        var subject = account.ToString("D");
        var before = Count(db, "SELECT COUNT(*) FROM [Roles]");
        var trusted = Token(subject);
        await SeedSessionAsync(host.Services, db, account, JwtDigest(trusted));
        UseBearer(client, trusted);
        using var allowed = await client.GetAsync(Years);
        Assert.True(allowed.StatusCode == HttpStatusCode.OK, "The valid JWT with a live matching session must authenticate.");

        var invalid = new (string Name, string Token)[]
        {
            ("wrong signing key", Token(subject, key: RandomNumberGenerator.GetBytes(32))),
            ("altered signature", AlterSignature(Token(subject))),
            ("unsigned", Token(subject, algorithm: "none")),
            ("disallowed algorithm", Token(subject, algorithm: "http://www.w3.org/2001/04/xmldsig-more#hmac-sha256")),
            ("wrong type", Token(subject, type: "at+jwt")),
            ("wrong issuer", Token(subject, issuer: "https://other-issuer.eymmanagement.test/fixture")),
            ("issuer trailing slash", Token(subject, issuer: JwtIssuer + "/")),
            ("wrong audience", Token(subject, audience: "https://other-audience.eymmanagement.test/fixture")),
            ("audience trailing slash", Token(subject, audience: JwtAudience + "/")),
            ("missing exp", Token(subject, omitExpiration: true)),
            ("missing nbf", Token(subject, omitNotBefore: true)),
            ("expired", Token(subject, notBefore: Start.AddMinutes(-2), expiresAt: Start.AddMinutes(-1))),
            ("future nbf", Token(subject, notBefore: Start.AddSeconds(1)))
        };

        foreach (var (name, token) in invalid)
        {
            await SeedSessionAsync(host.Services, db, account, JwtDigest(token));
            UseBearer(client, token);
            using var denied = await client.PostAsJsonAsync(Roles, new { name = "Denied fixture role" });
            Assert.True(denied.StatusCode == HttpStatusCode.Unauthorized, $"Expected a 401 for {name}.");
            await AssertChallengeAsync(denied, token, "Denied fixture role", subject);
        }

        Assert.Equal(before, Count(db, "SELECT COUNT(*) FROM [Roles]"));
    }

    [Fact]
    public async Task Jwt_not_before_is_inclusive_and_expiration_is_exclusive_with_a_current_session()
    {
        using var fixture = new CatalogApiFactory();
        var clock = new AdjustableClock(Start.AddSeconds(-1));
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.Replace(ServiceDescriptor.Singleton<TimeProvider>(clock))));
        using var client = OpenClient(host);
        using var db = OpenCatalogConnection(fixture);
        var account = fixture.AccountId(BootstrapUsername);
        var expiresAt = Start.AddSeconds(2);
        var token = Token(account.ToString("D"), notBefore: Start, expiresAt: expiresAt);
        await SeedSessionAsync(host.Services, db, account, JwtDigest(token));
        UseBearer(client, token);

        using var premature = await client.GetAsync(Years);
        await AssertChallengeAsync(premature, token);
        clock.UtcNow = Start;
        using var atStart = await client.GetAsync(Years);
        Assert.True(atStart.StatusCode == HttpStatusCode.OK, "The JWT must authenticate at its not-before instant.");
        clock.UtcNow = expiresAt.AddSeconds(-1);
        using var beforeExpiry = await client.GetAsync(Years);
        Assert.Equal(HttpStatusCode.OK, beforeExpiry.StatusCode);
        clock.UtcNow = expiresAt;
        using var atExpiry = await client.GetAsync(Years);
        await AssertChallengeAsync(atExpiry, token);
    }

    [Fact]
    public async Task Trusted_jwt_requires_an_exact_session_digest_and_a_single_canonical_matching_subject()
    {
        using var fixture = new CatalogApiFactory();
        using var host = FeatureTestApi.WithClock(fixture, Start);
        using var client = OpenClient(host);
        using var db = OpenCatalogConnection(fixture);
        var account = fixture.AccountId(BootstrapUsername);
        var subject = account.ToString("D");
        var trusted = Token(subject);

        UseBearer(client, trusted);
        using var missingSession = await client.GetAsync(Years);
        await AssertChallengeAsync(missingSession, trusted, subject);
        await SeedSessionAsync(host.Services, db, account, JwtDigest(trusted));
        using var matchingSession = await client.GetAsync(Years);
        Assert.True(matchingSession.StatusCode == HttpStatusCode.OK, "The exact matching JWT session must authenticate.");

        object?[] incorrectSubjects = [Guid.NewGuid().ToString("D"), account.ToString("B"), null, new[] { subject, subject }];
        foreach (var incorrectSubject in incorrectSubjects)
        {
            var token = Token(incorrectSubject);
            await SeedSessionAsync(host.Services, db, account, JwtDigest(token));
            UseBearer(client, token);
            using var denied = await client.GetAsync(Years);
            await AssertChallengeAsync(denied, token, subject);
        }
    }

    [Fact]
    public async Task Valid_jwt_requires_one_bearer_authorization_header()
    {
        using var fixture = new CatalogApiFactory();
        using var client = fixture.CreateAuthorizedClient();
        var token = client.DefaultRequestHeaders.Authorization!.Parameter!;
        using var allowed = await client.GetAsync(Years);
        Assert.Equal(HttpStatusCode.OK, allowed.StatusCode);
        using var otherClient = OpenClient(fixture);

        using var duplicate = new HttpRequestMessage(HttpMethod.Get, Years);
        Assert.True(duplicate.Headers.TryAddWithoutValidation("Authorization", [$"Bearer {token}", $"Bearer {token}"]),
            "Could not add the duplicate header fixture.");
        using var duplicateResponse = await otherClient.SendAsync(duplicate);
        await AssertChallengeAsync(duplicateResponse, token);

        using var wrongScheme = new HttpRequestMessage(HttpMethod.Get, Years);
        wrongScheme.Headers.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Basic", token);
        using var wrongSchemeResponse = await otherClient.SendAsync(wrongScheme);
        await AssertChallengeAsync(wrongSchemeResponse, token);
    }

    [Fact]
    public async Task Legacy_opaque_credential_with_a_live_session_is_retired_and_existing_account_can_sign_in()
    {
        using var fixture = new CatalogApiFactory();
        using var host = FeatureTestApi.WithClock(fixture, Start);
        using var admin = fixture.CreateAuthorizedClient(host);
        var yearId = await FeatureTestApi.CreateYearAsync(admin, 2026);
        using var db = OpenCatalogConnection(fixture);
        var account = fixture.AccountId(BootstrapUsername);
        var accessBefore = AccessSnapshot(db);
        var oldMaterial = RandomNumberGenerator.GetBytes(32);
        var retired = "eym1_" + WebEncoders.Base64UrlEncode(oldMaterial);
        await SeedSessionAsync(host.Services, db, account, SHA256.HashData(oldMaterial));

        using var client = OpenClient(host);
        UseBearer(client, retired);
        using var denied = await client.GetAsync($"{Years}/{yearId}");
        await AssertChallengeAsync(denied, retired, yearId.ToString("D"));
        client.DefaultRequestHeaders.Authorization = null;
        await AuthenticateAsync(client, BootstrapUsername);
        using var restored = await client.GetAsync($"{Years}/{yearId}");
        Assert.Equal(HttpStatusCode.OK, restored.StatusCode);
        Assert.True((await FeatureTestApi.ReadJsonAsync(restored)).GetProperty("id").GetGuid() == yearId,
            "The previous catalog record was unavailable after sign-in.");
        Assert.True(accessBefore.SequenceEqual(AccessSnapshot(db)), "Sign-in changed the existing accounts or access assignments.");
    }

    [Fact]
    public async Task Legacy_named_bearer_settings_do_not_expand_trust_or_forward_requests()
    {
        const string alternateIssuer = "https://legacy-issuer.eymmanagement.test/";
        const string alternateAudience = "https://legacy-api.eymmanagement.test/";
        var alternateKey = RandomNumberGenerator.GetBytes(32);
        using var fixture = new CatalogApiFactory(extraConfiguration: new Dictionary<string, string?>
        {
            ["Authentication:Schemes:Bearer:Authority"] = "http://legacy-authority.eymmanagement.test/",
            ["Authentication:Schemes:Bearer:MetadataAddress"] = "http://legacy-authority.eymmanagement.test/metadata",
            ["Authentication:Schemes:Bearer:ForwardAuthenticate"] = "fixture-unregistered-authentication-scheme",
            ["Authentication:Schemes:Bearer:ForwardChallenge"] = "fixture-unregistered-challenge-scheme",
            ["Authentication:Schemes:Bearer:ForwardDefault"] = "fixture-unregistered-default-scheme",
            ["Authentication:Schemes:Bearer:ForwardForbid"] = "fixture-unregistered-forbid-scheme",
            ["Authentication:Schemes:Bearer:Challenge"] = "fixture-invalid-challenge",
            ["Authentication:Schemes:Bearer:IncludeErrorDetails"] = "true",
            ["Authentication:Schemes:Bearer:ValidIssuer"] = alternateIssuer,
            ["Authentication:Schemes:Bearer:ValidAudience"] = alternateAudience,
            ["Authentication:Schemes:Bearer:SigningKeys:0:Issuer"] = alternateIssuer,
            ["Authentication:Schemes:Bearer:SigningKeys:0:Value"] = Convert.ToBase64String(alternateKey)
        });
        using var host = FeatureTestApi.WithClock(fixture, Start);
        using var client = OpenClient(host);
        using var db = OpenCatalogConnection(fixture);
        var account = fixture.AccountId(BootstrapUsername);
        var trusted = Token(account.ToString("D"));
        await SeedSessionAsync(host.Services, db, account, JwtDigest(trusted));
        UseBearer(client, trusted);
        using var allowed = await client.GetAsync(Years);
        Assert.True(allowed.StatusCode == HttpStatusCode.OK, "Legacy authentication settings prevented local JWT authentication.");

        var alternate = Token(account.ToString("D"), issuer: alternateIssuer, audience: alternateAudience, key: alternateKey);
        await SeedSessionAsync(host.Services, db, account, JwtDigest(alternate));
        UseBearer(client, alternate);
        using var denied = await client.GetAsync(Years);
        await AssertChallengeAsync(denied, alternate);

        const string ordinary = "fixture-legacy-settings-user";
        using var admin = fixture.CreateAuthorizedClient(host);
        await RegisterAsync(admin, ordinary);
        await AuthenticateAsync(client, ordinary);
        using var forbidden = await client.GetAsync(Years);
        await AssertProblemAsync(forbidden, HttpStatusCode.Forbidden, "forbidden", ordinary);
    }

    [Fact]
    public async Task Unexpected_session_lookup_failure_returns_safe_service_error_without_a_write()
    {
        using var fixture = new CatalogApiFactory();
        using var client = fixture.CreateAuthorizedClient();
        using var before = await client.GetAsync(Years);
        Assert.Equal(HttpStatusCode.OK, before.StatusCode);
        var token = client.DefaultRequestHeaders.Authorization!.Parameter!;
        using var db = OpenCatalogConnection(fixture);
        var roles = Count(db, "SELECT COUNT(*) FROM [Roles]");
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.Replace(ServiceDescriptor.Scoped<IAccessSessionStore>(_ => new UnavailableSessionStore()))));
        using var failing = OpenClient(host);
        UseBearer(failing, token);
        using var result = await failing.PostAsJsonAsync(Roles, new { name = "Denied fixture role" });
        await AssertProblemAsync(result, HttpStatusCode.InternalServerError, "server_error", token, StorageFailureMarker);
        Assert.Equal(roles, Count(db, "SELECT COUNT(*) FROM [Roles]"));
    }

    private static async Task AssertChallengeAsync(HttpResponseMessage response, params string[] privateValues)
    {
        await AssertProblemAsync(response, HttpStatusCode.Unauthorized, "unauthenticated", privateValues);
        var challenge = Assert.Single(response.Headers.WwwAuthenticate);
        Assert.True(challenge.Scheme == "Bearer" && challenge.Parameter is null,
            "A rejected credential must receive the bare Bearer challenge.");
    }

    private static async Task SeedSessionAsync(IServiceProvider services, SqlConnection db, Guid account, byte[] digest)
    {
        using var stamp = db.CreateCommand();
        stamp.CommandText = "SELECT SecurityStamp FROM [AccessUser] WHERE Id = @user";
        stamp.Parameters.AddWithValue("@user", account);
        var securityStamp = Assert.IsType<string>(await stamp.ExecuteScalarAsync());
        using var scope = services.CreateScope();
        await scope.ServiceProvider.GetRequiredService<IAccessSessionLifecycleStore>().OpenRenewablePreparedAsync(
            account, securityStamp, Start.AddHours(1).UtcDateTime, Start.AddDays(7).UtcDateTime,
            digest, RandomNumberGenerator.GetBytes(32), null, null, null, null, CancellationToken.None);
    }

    private static byte[] JwtDigest(string token) => SHA256.HashData(Encoding.UTF8.GetBytes(token));

    private static string AlterSignature(string token)
    {
        var firstSignatureCharacter = token.LastIndexOf('.') + 1;
        var replacement = token[firstSignatureCharacter] == 'A' ? 'B' : 'A';
        return token[..firstSignatureCharacter] + replacement + token[(firstSignatureCharacter + 1)..];
    }

    private static string Token(object? subject, string issuer = JwtIssuer, string audience = JwtAudience,
        string algorithm = "HS256", string type = "JWT", byte[]? key = null, DateTimeOffset? notBefore = null,
        DateTimeOffset? expiresAt = null, bool omitNotBefore = false, bool omitExpiration = false)
    {
        var header = JsonSerializer.SerializeToUtf8Bytes(new { alg = algorithm, typ = type });
        var claims = new Dictionary<string, object>
        {
            ["iss"] = issuer,
            ["aud"] = audience,
            ["jti"] = Guid.NewGuid().ToString("D"),
            ["iat"] = Start.ToUnixTimeSeconds()
        };
        if (subject is not null)
            claims["sub"] = subject;
        if (!omitNotBefore)
            claims["nbf"] = (notBefore ?? Start).ToUnixTimeSeconds();
        if (!omitExpiration)
            claims["exp"] = (expiresAt ?? Start.AddMinutes(15)).ToUnixTimeSeconds();
        var payload = JsonSerializer.SerializeToUtf8Bytes(claims);
        var input = WebEncoders.Base64UrlEncode(header) + "." + WebEncoders.Base64UrlEncode(payload);
        var signature = algorithm == "none"
            ? ""
            : WebEncoders.Base64UrlEncode(HMACSHA256.HashData(key ?? Convert.FromBase64String(JwtSigningKey), Encoding.UTF8.GetBytes(input)));
        return input + "." + signature;
    }

    private sealed class AdjustableClock(DateTimeOffset now) : TimeProvider
    {
        public DateTimeOffset UtcNow { get; set; } = now;

        public override DateTimeOffset GetUtcNow() => UtcNow;
    }

    private sealed class UnavailableSessionStore : IAccessSessionStore
    {
        public Task CreateAsync(byte[] tokenDigest, Guid accountId, string securityStamp, DateTime expiresAt, CancellationToken ct) =>
            throw new InvalidOperationException(StorageFailureMarker);

        public Task<Guid?> FindCurrentAccountAsync(byte[] tokenDigest, DateTime utcNow, CancellationToken ct) =>
            throw new InvalidOperationException(StorageFailureMarker);
    }
}
