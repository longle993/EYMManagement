using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.RegularExpressions;
using EYMManagement.Api.SessionLifecycle.Tests;
using EYMManagement.Api.Tests.Acceptance;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.TestHost;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Net.Http.Headers;
using static EYMManagement.Api.SessionLifecycle.Tests.SessionLifecycleFixture;

namespace EYMManagement.Api.SessionReplacement.Tests;

internal static class SessionReplacementHelper
{
    internal const string LoginAttempt = Prefix + "/login-attempt";
    internal const string LoginAttemptClose = Prefix + "/login-attempt/close";
    internal const string AttemptIdHeader = "Eym-Login-Attempt-Id";
    internal const string AttemptClosedHeader = "Eym-Login-Attempt-Closed";
    internal const string SessionIdHeader = "Eym-Session-Id";
    internal const string SessionExpiresAtHeader = "Eym-Session-Expires-At";
    internal const string AttemptCookiePrefix = "__Host-EymLoginAttempt-";
    internal const string ScopedRefreshPrefix = "__Host-EymRefresh-";

    internal sealed record PreparedAttempt(string AttemptId, string AttemptCookie);
    internal sealed record ScopedGrant(string AccessToken, string FamilyId, string ExpiresAt, string RefreshCookie, string RefreshCookieName);

    internal static async Task<HttpResponseMessage> SendWithHeadersAsync(
        SessionLifecycleFixture fixture,
        HttpMethod method,
        string path,
        Dictionary<string, string>? headers = null,
        string? cookie = null,
        string? bearer = null,
        string? origin = Origin,
        HttpContent? body = null,
        bool holdResponse = false)
    {
        using var request = new HttpRequestMessage(method, path) { Content = body };
        if (origin is not null)
            request.Headers.TryAddWithoutValidation("Origin", origin);
        if (cookie is not null)
            request.Headers.TryAddWithoutValidation("Cookie", cookie);
        if (bearer is not null)
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", bearer);
        if (holdResponse)
            request.Headers.TryAddWithoutValidation(ResponseBarrier.Header, "hold");
        if (headers is not null)
        {
            foreach (var (key, value) in headers)
                request.Headers.TryAddWithoutValidation(key, value);
        }
        return await fixture.Client.SendAsync(request);
    }

    internal static async Task<PreparedAttempt> PrepareAttemptAsync(SessionLifecycleFixture fixture)
    {
        using var response = await SendWithHeadersAsync(fixture, HttpMethod.Post, LoginAttempt);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);

        var attemptId = ReadSingleHeader(response, AttemptIdHeader);
        Assert.True(Guid.TryParseExact(attemptId, "D", out var parsed) && parsed != Guid.Empty && attemptId == parsed.ToString("D"),
            "Eym-Login-Attempt-Id must be a canonical lowercase UUID.");

        var expectedCookieName = AttemptCookiePrefix + attemptId;
        var cookie = ReadNamedSetCookie(response, expectedCookieName);
        AssertCanonicalSecretCookie(cookie);
        return new PreparedAttempt(attemptId, $"{expectedCookieName}={cookie.Value.Value}");
    }

    internal static async Task<ScopedGrant> OpenPreparedSessionAsync(
        SessionLifecycleFixture fixture,
        string username = CatalogApiFactory.BootstrapUsername,
        string password = CatalogApiFactory.FixturePassword,
        string? priorFamilyId = null,
        string? priorRefreshCookie = null)
    {
        var attempt = await PrepareAttemptAsync(fixture);
        var headers = new Dictionary<string, string> { [AttemptIdHeader] = attempt.AttemptId };
        if (priorFamilyId is not null)
            headers[SessionIdHeader] = priorFamilyId;

        var cookieHeader = priorRefreshCookie is null
            ? attempt.AttemptCookie
            : $"{attempt.AttemptCookie}; {priorRefreshCookie}";

        using var response = await SendWithHeadersAsync(
            fixture,
            HttpMethod.Post,
            Login,
            headers: headers,
            cookie: cookieHeader,
            body: JsonContent.Create(new { username, password }));

        return await ReadScopedGrantAsync(response);
    }

    internal static async Task<ScopedGrant> ReadScopedGrantAsync(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(["accessToken", "expiresIn", "tokenType"],
            body.EnumerateObject().Select(p => p.Name).Order(StringComparer.Ordinal));
        var token = body.GetProperty("accessToken").GetString();
        Assert.False(string.IsNullOrWhiteSpace(token));

        var familyId = ReadSingleHeader(response, SessionIdHeader);
        Assert.True(Guid.TryParseExact(familyId, "D", out var parsed) && parsed != Guid.Empty && familyId == parsed.ToString("D"));
        var expiresAt = ReadSingleHeader(response, SessionExpiresAtHeader);
        Assert.False(string.IsNullOrWhiteSpace(expiresAt));

        var expectedCookieName = ScopedRefreshPrefix + familyId;
        var cookie = ReadNamedSetCookie(response, expectedCookieName);
        AssertCanonicalSecretCookie(cookie);
        AssertCredentialAbsent(body.GetRawText(), cookie.Value.Value!);
        return new ScopedGrant(token!, familyId, expiresAt, $"{expectedCookieName}={cookie.Value.Value}", expectedCookieName);
    }

    internal static string ReadSingleHeader(HttpResponseMessage response, string name)
    {
        Assert.True(response.Headers.TryGetValues(name, out var values), $"Expected response header {name}.");
        var list = values.ToArray();
        Assert.Single(list);
        return list[0];
    }

    internal static IReadOnlyList<SetCookieHeaderValue> ReadAllSetCookies(HttpResponseMessage response)
    {
        if (!response.Headers.TryGetValues("Set-Cookie", out var rawValues))
            return [];
        var parsed = new List<SetCookieHeaderValue>();
        foreach (var raw in rawValues)
        {
            Assert.True(SetCookieHeaderValue.TryParse(raw, out var cookie) && cookie is not null, $"Invalid Set-Cookie: {raw}");
            parsed.Add(cookie!);
        }
        return parsed;
    }

    internal static SetCookieHeaderValue ReadNamedSetCookie(HttpResponseMessage response, string cookieName)
    {
        var matches = ReadAllSetCookies(response).Where(c => c.Name.Value == cookieName).ToArray();
        Assert.True(matches.Length == 1, $"Expected exactly one Set-Cookie for {cookieName}, found {matches.Length}.");
        var cookie = matches[0];
        Assert.True(cookie.Secure);
        Assert.True(cookie.HttpOnly);
        Assert.Equal(Microsoft.Net.Http.Headers.SameSiteMode.Strict, cookie.SameSite);
        Assert.Equal("/", cookie.Path.Value);
        Assert.False(cookie.Domain.HasValue);
        return cookie;
    }

    internal static void AssertCookieDeleted(HttpResponseMessage response, string cookieName)
    {
        var cookie = ReadNamedSetCookie(response, cookieName);
        Assert.True(string.IsNullOrEmpty(cookie.Value.Value), $"Expected {cookieName} to be cleared.");
        Assert.True(cookie.Expires <= DateTimeOffset.UtcNow || cookie.MaxAge <= TimeSpan.Zero,
            $"Expected {cookieName} deletion header to expire the cookie.");
    }

    internal static void AssertCanonicalSecretCookie(SetCookieHeaderValue cookie)
    {
        var value = cookie.Value.Value;
        Assert.True(value is not null && Regex.IsMatch(value, "^[A-Za-z0-9_-]{43}$"),
            $"Cookie {cookie.Name.Value} must contain a canonical 32-byte base64url secret.");
        var decoded = WebEncoders.Base64UrlDecode(value!);
        Assert.True(decoded.Length == 32 && value == WebEncoders.Base64UrlEncode(decoded));
    }

    internal static async Task<(Guid UserId, string Username, string Password)> CreateSecondUserAsync(
        SessionLifecycleFixture fixture, string adminBearer, string username, string password)
    {
        using var createRes = await SendWithHeadersAsync(
            fixture,
            HttpMethod.Post,
            "/api/access/users",
            bearer: adminBearer,
            origin: null,
            body: JsonContent.Create(new { username, password }));
        Assert.Equal(HttpStatusCode.Created, createRes.StatusCode);
        var json = await createRes.Content.ReadFromJsonAsync<JsonElement>();
        return (json.GetProperty("id").GetGuid(), username, password);
    }
}

public sealed class SessionReplacementHttpTests
{
    [Fact]
    public async Task Prepared_login_attempt_requires_trusted_https_origin_and_issues_host_cookie_without_leaking_secret()
    {
        var log = new SessionLog();
        using var fixture = new SessionLifecycleFixture(log: log);

        using var badOrigin = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture, HttpMethod.Post, SessionReplacementHelper.LoginAttempt, origin: "https://evil.example");
        Assert.Equal(HttpStatusCode.Forbidden, badOrigin.StatusCode);
        Assert.False(badOrigin.Headers.Contains("Set-Cookie"));

        var prepared = await SessionReplacementHelper.PrepareAttemptAsync(fixture);
        var secret = prepared.AttemptCookie[(prepared.AttemptCookie.IndexOf('=') + 1)..];
        Assert.DoesNotContain(secret, log.Output, StringComparison.Ordinal);
        Assert.DoesNotContain(prepared.AttemptId, log.Output, StringComparison.Ordinal);
    }

    [Fact]
    public async Task AC01_TC01_Missing_or_mismatched_prior_cookie_allows_fresh_prepared_signin_without_revoking_prior_family()
    {
        using var fixture = new SessionLifecycleFixture();
        var prior = await SessionReplacementHelper.OpenPreparedSessionAsync(fixture);
        var unrelated = await SessionReplacementHelper.OpenPreparedSessionAsync(fixture);

        // Missing prior cookie with retained Eym-Session-Id (CONV-06).
        var freshMissingCookie = await SessionReplacementHelper.OpenPreparedSessionAsync(
            fixture, priorFamilyId: prior.FamilyId, priorRefreshCookie: null);
        Assert.NotEqual(prior.FamilyId, freshMissingCookie.FamilyId);

        // Mismatched cookie (belongs to unrelated family) with prior Eym-Session-Id.
        var freshMismatchedCookie = await SessionReplacementHelper.OpenPreparedSessionAsync(
            fixture, priorFamilyId: prior.FamilyId, priorRefreshCookie: unrelated.RefreshCookie);
        Assert.NotEqual(prior.FamilyId, freshMismatchedCookie.FamilyId);
        Assert.NotEqual(unrelated.FamilyId, freshMismatchedCookie.FamilyId);

        // Neither stale Eym-Session-Id nor mismatched cookie had authority to revoke prior or unrelated families.
        using var priorMe = await fixture.SendAsync(HttpMethod.Get, Me, bearer: prior.AccessToken);
        Assert.Equal(HttpStatusCode.OK, priorMe.StatusCode);
        using var priorRefresh = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture, HttpMethod.Post, Refresh,
            headers: new() { [SessionReplacementHelper.SessionIdHeader] = prior.FamilyId },
            cookie: prior.RefreshCookie);
        _ = await SessionReplacementHelper.ReadScopedGrantAsync(priorRefresh);

        using var unrelatedMe = await fixture.SendAsync(HttpMethod.Get, Me, bearer: unrelated.AccessToken);
        Assert.Equal(HttpStatusCode.OK, unrelatedMe.StatusCode);
    }

    [Fact]
    public async Task AC02_TC01_Rejected_credentials_preserve_prior_session_and_cookie_and_return_terminal_attempt_receipt()
    {
        using var fixture = new SessionLifecycleFixture();
        var active = await SessionReplacementHelper.OpenPreparedSessionAsync(fixture);
        var independent = await SessionReplacementHelper.OpenPreparedSessionAsync(fixture);

        var attempt = await SessionReplacementHelper.PrepareAttemptAsync(fixture);
        using var rejected = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture,
            HttpMethod.Post,
            Login,
            headers: new()
            {
                [SessionReplacementHelper.AttemptIdHeader] = attempt.AttemptId,
                [SessionReplacementHelper.SessionIdHeader] = active.FamilyId,
            },
            cookie: $"{attempt.AttemptCookie}; {active.RefreshCookie}",
            body: JsonContent.Create(new
            {
                username = CatalogApiFactory.BootstrapUsername,
                password = "WrongPassword!999",
            }));

        Assert.Equal(HttpStatusCode.Unauthorized, rejected.StatusCode);
        Assert.True(rejected.Headers.CacheControl?.NoStore);
        // Must NOT touch the active session's refresh cookie.
        var setCookies = SessionReplacementHelper.ReadAllSetCookies(rejected);
        Assert.DoesNotContain(setCookies, c => c.Name.Value == active.RefreshCookieName);
        Assert.DoesNotContain(setCookies, c => c.Name.Value == CookieName);
        // Must return canonical terminal receipt once fenced.
        Assert.Equal(attempt.AttemptId, SessionReplacementHelper.ReadSingleHeader(rejected, SessionReplacementHelper.AttemptClosedHeader));

        // Active peer retains bearer access and renewal.
        using var activeMe = await fixture.SendAsync(HttpMethod.Get, Me, bearer: active.AccessToken);
        Assert.Equal(HttpStatusCode.OK, activeMe.StatusCode);
        using var activeRefresh = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture, HttpMethod.Post, Refresh,
            headers: new() { [SessionReplacementHelper.SessionIdHeader] = active.FamilyId },
            cookie: active.RefreshCookie);
        _ = await SessionReplacementHelper.ReadScopedGrantAsync(activeRefresh);

        // Independent context also remains intact.
        using var indepMe = await fixture.SendAsync(HttpMethod.Get, Me, bearer: independent.AccessToken);
        Assert.Equal(HttpStatusCode.OK, indepMe.StatusCode);

        // Attempt is now terminal: valid credentials with the same attempt ID must fail without issuing.
        using var reuseAttempt = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture,
            HttpMethod.Post,
            Login,
            headers: new() { [SessionReplacementHelper.AttemptIdHeader] = attempt.AttemptId },
            cookie: attempt.AttemptCookie,
            body: JsonContent.Create(new
            {
                username = CatalogApiFactory.BootstrapUsername,
                password = CatalogApiFactory.FixturePassword,
            }));
        Assert.NotEqual(HttpStatusCode.OK, reuseAttempt.StatusCode);
        Assert.DoesNotContain(SessionReplacementHelper.ReadAllSetCookies(reuseAttempt),
            c => c.Name.Value!.StartsWith(SessionReplacementHelper.ScopedRefreshPrefix, StringComparison.Ordinal));
    }

    [Fact]
    public async Task AC03_AC08_TC01_Account_switch_with_valid_prior_cookie_atomically_ends_prior_family_and_expires_old_slot_while_preserving_independent_context()
    {
        using var fixture = new SessionLifecycleFixture();
        var accountA = await SessionReplacementHelper.OpenPreparedSessionAsync(fixture);
        var independentA = await SessionReplacementHelper.OpenPreparedSessionAsync(fixture);
        var accountB = await SessionReplacementHelper.CreateSecondUserAsync(
            fixture, accountA.AccessToken, "switch-user-b", "SwitchUserPassword!2026");

        var attempt = await SessionReplacementHelper.PrepareAttemptAsync(fixture);
        using var switchRes = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture,
            HttpMethod.Post,
            Login,
            headers: new()
            {
                [SessionReplacementHelper.AttemptIdHeader] = attempt.AttemptId,
                [SessionReplacementHelper.SessionIdHeader] = accountA.FamilyId,
            },
            cookie: $"{attempt.AttemptCookie}; {accountA.RefreshCookie}",
            body: JsonContent.Create(new { username = accountB.Username, password = accountB.Password }));

        var grantB = await SessionReplacementHelper.ReadScopedGrantAsync(switchRes);
        Assert.NotEqual(accountA.FamilyId, grantB.FamilyId);
        // Prior slot whose proof ended the prior family must be expired.
        SessionReplacementHelper.AssertCookieDeleted(switchRes, accountA.RefreshCookieName);

        // Old family bearer and refresh are immediately denied.
        using var oldMe = await fixture.SendAsync(HttpMethod.Get, Me, bearer: accountA.AccessToken);
        await AssertUnauthenticatedAsync(oldMe, accountA.AccessToken);
        using var oldRefresh = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture, HttpMethod.Post, Refresh,
            headers: new() { [SessionReplacementHelper.SessionIdHeader] = accountA.FamilyId },
            cookie: accountA.RefreshCookie);
        await AssertUnauthenticatedAsync(oldRefresh, accountA.RefreshCookie);

        // New session works and identifies account B.
        using var newMe = await fixture.SendAsync(HttpMethod.Get, Me, bearer: grantB.AccessToken);
        Assert.Equal(HttpStatusCode.OK, newMe.StatusCode);
        var meJson = await newMe.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(accountB.Username, meJson.GetProperty("username").GetString());

        // Separate browser context for account A remains unaffected.
        using var indepMe = await fixture.SendAsync(HttpMethod.Get, Me, bearer: independentA.AccessToken);
        Assert.Equal(HttpStatusCode.OK, indepMe.StatusCode);
        using var indepRefresh = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture, HttpMethod.Post, Refresh,
            headers: new() { [SessionReplacementHelper.SessionIdHeader] = independentA.FamilyId },
            cookie: independentA.RefreshCookie);
        _ = await SessionReplacementHelper.ReadScopedGrantAsync(indepRefresh);
    }

    [Fact]
    public async Task TC02_Duplicate_rejected_request_after_issuance_returns_no_terminal_receipt_and_does_not_revoke_issued_family()
    {
        using var fixture = new SessionLifecycleFixture();
        var attempt = await SessionReplacementHelper.PrepareAttemptAsync(fixture);

        using var issuedRes = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture,
            HttpMethod.Post,
            Login,
            headers: new() { [SessionReplacementHelper.AttemptIdHeader] = attempt.AttemptId },
            cookie: attempt.AttemptCookie,
            body: JsonContent.Create(new
            {
                username = CatalogApiFactory.BootstrapUsername,
                password = CatalogApiFactory.FixturePassword,
            }));
        var issued = await SessionReplacementHelper.ReadScopedGrantAsync(issuedRes);

        // Duplicate rejected login with the same attempt ID after issuance must NOT emit Eym-Login-Attempt-Closed
        // and must NOT revoke the issued family.
        using var dupRejected = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture,
            HttpMethod.Post,
            Login,
            headers: new() { [SessionReplacementHelper.AttemptIdHeader] = attempt.AttemptId },
            cookie: attempt.AttemptCookie,
            body: JsonContent.Create(new
            {
                username = CatalogApiFactory.BootstrapUsername,
                password = "WrongPassword!999",
            }));
        Assert.Equal(HttpStatusCode.Unauthorized, dupRejected.StatusCode);
        Assert.False(dupRejected.Headers.Contains(SessionReplacementHelper.AttemptClosedHeader));

        using var me = await fixture.SendAsync(HttpMethod.Get, Me, bearer: issued.AccessToken);
        Assert.Equal(HttpStatusCode.OK, me.StatusCode);
    }

    [Fact]
    public async Task TC02_Attempt_close_enforces_proof_revokes_issued_family_expires_cookies_and_allows_idempotent_retry_by_id()
    {
        using var fixture = new SessionLifecycleFixture();
        var attempt = await SessionReplacementHelper.PrepareAttemptAsync(fixture);
        using var issuedRes = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture,
            HttpMethod.Post,
            Login,
            headers: new() { [SessionReplacementHelper.AttemptIdHeader] = attempt.AttemptId },
            cookie: attempt.AttemptCookie,
            body: JsonContent.Create(new
            {
                username = CatalogApiFactory.BootstrapUsername,
                password = CatalogApiFactory.FixturePassword,
            }));
        var issued = await SessionReplacementHelper.ReadScopedGrantAsync(issuedRes);

        // Reject Authorization header on attempt close.
        using var withBearer = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture, HttpMethod.Post, SessionReplacementHelper.LoginAttemptClose,
            headers: new() { [SessionReplacementHelper.AttemptIdHeader] = attempt.AttemptId },
            bearer: issued.AccessToken);
        Assert.Equal(HttpStatusCode.BadRequest, withBearer.StatusCode);

        // Without attempt cookie or matching refresh cookie, active issued attempt returns 409 logout_unconfirmed.
        using var unconfirmed = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture, HttpMethod.Post, SessionReplacementHelper.LoginAttemptClose,
            headers: new() { [SessionReplacementHelper.AttemptIdHeader] = attempt.AttemptId });
        Assert.Equal(HttpStatusCode.Conflict, unconfirmed.StatusCode);
        var unconfirmedJson = await unconfirmed.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("logout_unconfirmed", unconfirmedJson.GetProperty("code").GetString());

        // With valid attempt cookie, close revokes issued family, returns 204 + attempt header, and expires attempt & family cookies.
        using var closed = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture, HttpMethod.Post, SessionReplacementHelper.LoginAttemptClose,
            headers: new() { [SessionReplacementHelper.AttemptIdHeader] = attempt.AttemptId },
            cookie: attempt.AttemptCookie);
        Assert.Equal(HttpStatusCode.NoContent, closed.StatusCode);
        Assert.Equal(attempt.AttemptId, SessionReplacementHelper.ReadSingleHeader(closed, SessionReplacementHelper.AttemptIdHeader));
        SessionReplacementHelper.AssertCookieDeleted(closed, SessionReplacementHelper.AttemptCookiePrefix + attempt.AttemptId);
        SessionReplacementHelper.AssertCookieDeleted(closed, issued.RefreshCookieName);

        // Issued family bearer and refresh are now denied.
        using var meAfter = await fixture.SendAsync(HttpMethod.Get, Me, bearer: issued.AccessToken);
        await AssertUnauthenticatedAsync(meAfter, issued.AccessToken);
        using var refreshAfter = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture, HttpMethod.Post, Refresh,
            headers: new() { [SessionReplacementHelper.SessionIdHeader] = issued.FamilyId },
            cookie: issued.RefreshCookie);
        await AssertUnauthenticatedAsync(refreshAfter, issued.RefreshCookie);

        // Lost receipt retry by attempt ID alone succeeds once terminal.
        using var retryById = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture, HttpMethod.Post, SessionReplacementHelper.LoginAttemptClose,
            headers: new() { [SessionReplacementHelper.AttemptIdHeader] = attempt.AttemptId });
        Assert.Equal(HttpStatusCode.NoContent, retryById.StatusCode);
        Assert.Equal(attempt.AttemptId, SessionReplacementHelper.ReadSingleHeader(retryById, SessionReplacementHelper.AttemptIdHeader));
    }

    [Fact]
    public async Task AC09_TC04_Scoped_refresh_and_logout_isolate_cookie_slots_and_reject_duplicate_or_malformed_selected_cookies()
    {
        using var fixture = new SessionLifecycleFixture();
        var fam1 = await SessionReplacementHelper.OpenPreparedSessionAsync(fixture);
        var fam2 = await SessionReplacementHelper.OpenPreparedSessionAsync(fixture);

        // Malformed selected scoped cookie must NOT fall back to fixed cookie or another family.
        using var malformed = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture, HttpMethod.Post, Refresh,
            headers: new() { [SessionReplacementHelper.SessionIdHeader] = fam1.FamilyId },
            cookie: $"{fam1.RefreshCookieName}=not-valid; {fam2.RefreshCookie}");
        await AssertUnauthenticatedAsync(malformed);

        // Duplicate selected scoped cookie must be rejected.
        using var duplicate = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture, HttpMethod.Post, Refresh,
            headers: new() { [SessionReplacementHelper.SessionIdHeader] = fam1.FamilyId },
            cookie: $"{fam1.RefreshCookie}; {fam1.RefreshCookie}");
        await AssertUnauthenticatedAsync(duplicate);

        // Valid scoped refresh overwrites ONLY its own slot.
        using var rotatedRes = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture, HttpMethod.Post, Refresh,
            headers: new() { [SessionReplacementHelper.SessionIdHeader] = fam1.FamilyId },
            cookie: $"{fam1.RefreshCookie}; {fam2.RefreshCookie}");
        var rotated = await SessionReplacementHelper.ReadScopedGrantAsync(rotatedRes);
        Assert.Equal(fam1.FamilyId, rotated.FamilyId);
        Assert.Single(SessionReplacementHelper.ReadAllSetCookies(rotatedRes));

        // Targeted logout for fam1 clears ONLY fam1's slot and leaves fam2 active.
        using var logoutFam1 = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture, HttpMethod.Post, Logout,
            headers: new() { [SessionReplacementHelper.SessionIdHeader] = fam1.FamilyId },
            cookie: $"{rotated.RefreshCookie}; {fam2.RefreshCookie}");
        Assert.Equal(HttpStatusCode.NoContent, logoutFam1.StatusCode);
        Assert.Equal(fam1.FamilyId, SessionReplacementHelper.ReadSingleHeader(logoutFam1, SessionReplacementHelper.SessionIdHeader));
        SessionReplacementHelper.AssertCookieDeleted(logoutFam1, fam1.RefreshCookieName);
        Assert.DoesNotContain(SessionReplacementHelper.ReadAllSetCookies(logoutFam1), c => c.Name.Value == fam2.RefreshCookieName);

        using var fam2Me = await fixture.SendAsync(HttpMethod.Get, Me, bearer: fam2.AccessToken);
        Assert.Equal(HttpStatusCode.OK, fam2Me.StatusCode);
    }

    [Fact]
    public async Task AC09_TC04_Fixed_cookie_and_legacy_bearer_callers_retain_compatibility_contract()
    {
        using var fixture = new SessionLifecycleFixture();

        // Untargeted fixed-cookie login -> refresh -> logout (already-correct baseline).
        var fixedGrant = await fixture.OpenRenewableAsync();
        using var me1 = await fixture.SendAsync(HttpMethod.Get, Me, bearer: fixedGrant.AccessToken);
        Assert.Equal(HttpStatusCode.OK, me1.StatusCode);

        using var refreshRes = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: fixedGrant.Cookie, origin: Origin);
        var refreshed = await ReadGrantAsync(refreshRes, expectCookie: true);
        Assert.StartsWith(CookieName + "=", refreshed.Cookie, StringComparison.Ordinal);

        using var logoutRes = await fixture.SendAsync(HttpMethod.Post, Logout, cookie: refreshed.Cookie, origin: Origin);
        Assert.Equal(HttpStatusCode.NoContent, logoutRes.StatusCode);

        // Legacy bearer logout compatibility.
        using var legacyLogin = await fixture.SignInAsync(CatalogApiFactory.Login, origin: null);
        var legacyGrant = await ReadGrantAsync(legacyLogin, expectCookie: false);
        using var legacyLogout = await fixture.SendAsync(HttpMethod.Post, Logout, bearer: legacyGrant.AccessToken);
        Assert.Equal(HttpStatusCode.NoContent, legacyLogout.StatusCode);
        using var legacyMeAfter = await fixture.SendAsync(HttpMethod.Get, Me, bearer: legacyGrant.AccessToken);
        await AssertUnauthenticatedAsync(legacyMeAfter, legacyGrant.AccessToken);
    }

    private sealed class VerificationBoundaryInterceptor
    {
        private Guid? _targetAttemptId;
        private Func<Guid, byte[], CancellationToken, Task<bool>>? _handler;

        internal void Arm(Guid attemptId, Func<Guid, byte[], CancellationToken, Task<bool>> handler)
        {
            _targetAttemptId = attemptId;
            _handler = handler;
        }

        internal Task<bool>? TryIntercept(Guid attemptId, byte[] secretDigest, CancellationToken ct) =>
            _targetAttemptId == attemptId && _handler is not null
                ? _handler(attemptId, secretDigest, ct)
                : null;
    }

    private sealed class InterceptingLifecycleStore(
        IAccessSessionLifecycleStore inner,
        VerificationBoundaryInterceptor interceptor) : IAccessSessionLifecycleStore
    {
        public Task<Guid> PrepareLoginAttemptAsync(byte[] secretDigest, DateTime issuanceExpiresAt, CancellationToken ct) =>
            inner.PrepareLoginAttemptAsync(secretDigest, issuanceExpiresAt, ct);

        public Task<Guid> OpenRenewableAsync(
            Guid accountId, string securityStamp, DateTime accessExpiresAt, DateTime familyExpiresAt,
            byte[] accessDigest, byte[] refreshDigest, CancellationToken ct) =>
            inner.OpenRenewableAsync(accountId, securityStamp, accessExpiresAt, familyExpiresAt, accessDigest, refreshDigest, ct);

        public Task<OpenRenewableResult> OpenRenewablePreparedAsync(
            Guid accountId, string securityStamp, DateTime accessExpiresAt, DateTime familyExpiresAt,
            byte[] accessDigest, byte[] refreshDigest, Guid? attemptId, byte[]? attemptSecretDigest,
            Guid? priorFamilyId, byte[]? priorRefreshDigest, CancellationToken ct) =>
            inner.OpenRenewablePreparedAsync(
                accountId, securityStamp, accessExpiresAt, familyExpiresAt,
                accessDigest, refreshDigest, attemptId, attemptSecretDigest, priorFamilyId, priorRefreshDigest, ct);

        public Task<bool> TryCloseUnusedAttemptOnRejectionAsync(Guid attemptId, byte[] attemptSecretDigest, CancellationToken ct) =>
            interceptor.TryIntercept(attemptId, attemptSecretDigest, ct)
                ?? inner.TryCloseUnusedAttemptOnRejectionAsync(attemptId, attemptSecretDigest, ct);

        public Task<AttemptCloseResult> CloseLoginAttemptAsync(
            Guid attemptId, byte[]? attemptSecretDigest, IReadOnlyList<byte[]> candidateRefreshDigests, CancellationToken ct) =>
            inner.CloseLoginAttemptAsync(attemptId, attemptSecretDigest, candidateRefreshDigests, ct);

        public Task<TResult?> RotateAsync<TResult>(
            byte[] presentedRefreshDigest, byte[] replacementRefreshDigest,
            Func<Guid, Guid, DateTime, DateTime, int, DateTime, PreparedAccessToken<TResult>> prepareGrant,
            Guid? expectedFamilyId, CancellationToken ct) where TResult : class =>
            inner.RotateAsync(presentedRefreshDigest, replacementRefreshDigest, prepareGrant, expectedFamilyId, ct);

        public Task<SessionRevocationOutcome> RevokeByRefreshDigestAsync(byte[] refreshDigest, CancellationToken ct) =>
            inner.RevokeByRefreshDigestAsync(refreshDigest, ct);

        public Task<TargetedSessionRevocationResult> RevokeTargetedAsync(
            Guid targetFamilyId, byte[]? presentedRefreshDigest, CancellationToken ct) =>
            inner.RevokeTargetedAsync(targetFamilyId, presentedRefreshDigest, ct);

        public Task<SessionRevocationOutcome> RevokeByAccessDigestAsync(byte[] verifiedAccessDigest, CancellationToken ct) =>
            inner.RevokeByAccessDigestAsync(verifiedAccessDigest, ct);
    }

    private sealed record ServerRequestOutcome(
        bool RequestObserved,
        bool ThrewOperationCanceled,
        bool RequestAborted,
        bool ResponseStarted,
        int ResponseStatusCode,
        bool HadTerminalReceipt,
        bool HadSetCookie);

    private sealed class ServerResponseWitnessFilter(string watchedAttemptId) : IStartupFilter
    {
        private readonly TaskCompletionSource<ServerRequestOutcome> _completedOutcome =
            new(TaskCreationOptions.RunContinuationsAsynchronously);

        internal Task<ServerRequestOutcome> CompletedOutcome => _completedOutcome.Task;

        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) =>
            app =>
            {
                app.Use(async (context, nextMiddleware) =>
                {
                    var isTarget =
                        HttpMethods.IsPost(context.Request.Method) &&
                        string.Equals(context.Request.Path.Value, Login, StringComparison.OrdinalIgnoreCase) &&
                        string.Equals(
                            context.Request.Headers[SessionReplacementHelper.AttemptIdHeader].ToString(),
                            watchedAttemptId,
                            StringComparison.OrdinalIgnoreCase);

                    if (!isTarget)
                    {
                        await nextMiddleware(context);
                        return;
                    }

                    var threwCanceled = false;
                    try
                    {
                        await nextMiddleware(context);
                    }
                    catch (OperationCanceledException)
                    {
                        threwCanceled = true;
                        throw;
                    }
                    finally
                    {
                        _completedOutcome.TrySetResult(new ServerRequestOutcome(
                            RequestObserved: true,
                            ThrewOperationCanceled: threwCanceled,
                            RequestAborted: context.RequestAborted.IsCancellationRequested,
                            ResponseStarted: context.Response.HasStarted,
                            ResponseStatusCode: context.Response.StatusCode,
                            HadTerminalReceipt: context.Response.Headers.ContainsKey(SessionReplacementHelper.AttemptClosedHeader),
                            HadSetCookie: context.Response.Headers.ContainsKey("Set-Cookie")));
                    }
                });
                next(app);
            };
    }

    private static HttpClient OpenInterceptedClient(
        SessionLifecycleFixture fixture,
        VerificationBoundaryInterceptor interceptor,
        IStartupFilter? witnessFilter = null)
    {
        var host = fixture.Factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.Replace(ServiceDescriptor.Singleton<TimeProvider>(fixture.Clock));
            var existing = services.LastOrDefault(d => d.ServiceType == typeof(IAccessSessionLifecycleStore));
            Assert.NotNull(existing);
            services.Remove(existing!);
            if (existing!.ImplementationType is { } implType)
            {
                services.Add(new ServiceDescriptor(implType, implType, existing.Lifetime));
                services.Add(new ServiceDescriptor(
                    typeof(IAccessSessionLifecycleStore),
                    sp => new InterceptingLifecycleStore((IAccessSessionLifecycleStore)sp.GetRequiredService(implType), interceptor),
                    existing.Lifetime));
            }
            else if (existing.ImplementationFactory is { } implFactory)
            {
                services.Add(new ServiceDescriptor(
                    typeof(IAccessSessionLifecycleStore),
                    sp => new InterceptingLifecycleStore((IAccessSessionLifecycleStore)implFactory(sp), interceptor),
                    existing.Lifetime));
            }
            else if (existing.ImplementationInstance is IAccessSessionLifecycleStore implInstance)
            {
                services.AddSingleton<IAccessSessionLifecycleStore>(
                    new InterceptingLifecycleStore(implInstance, interceptor));
            }
            if (witnessFilter is not null)
                services.AddSingleton(witnessFilter);
        }));
        return CatalogApiFactory.OpenClient(host);
    }

    [Fact]
    public async Task WSSR_CONV_01_Rejected_prepared_login_returns_generic_401_without_receipt_or_cookie_mutation_when_terminal_verification_faults()
    {
        using var fixture = new SessionLifecycleFixture();
        var interceptor = new VerificationBoundaryInterceptor();
        using var client = OpenInterceptedClient(fixture, interceptor);

        var active = await SessionReplacementHelper.OpenPreparedSessionAsync(fixture);
        var attempt = await SessionReplacementHelper.PrepareAttemptAsync(fixture);
        var targetAttemptGuid = Guid.Parse(attempt.AttemptId);

        var faultReachedBoundary = false;
        interceptor.Arm(targetAttemptGuid, (id, _, _) =>
        {
            faultReachedBoundary = id == targetAttemptGuid;
            throw new CatalogException("storage_busy");
        });

        using var request = new HttpRequestMessage(HttpMethod.Post, Login)
        {
            Content = JsonContent.Create(new
            {
                username = CatalogApiFactory.BootstrapUsername,
                password = "WrongPassword!999",
            }),
        };
        request.Headers.TryAddWithoutValidation("Origin", Origin);
        request.Headers.TryAddWithoutValidation(SessionReplacementHelper.AttemptIdHeader, attempt.AttemptId);
        request.Headers.TryAddWithoutValidation(SessionReplacementHelper.SessionIdHeader, active.FamilyId);
        request.Headers.TryAddWithoutValidation("Cookie", $"{attempt.AttemptCookie}; {active.RefreshCookie}");

        using var response = await client.SendAsync(request);
        var rawBody = await response.Content.ReadAsStringAsync();
        Assert.False(string.IsNullOrWhiteSpace(rawBody), "Expected RFC 7807 problem response body.");
        using var doc = JsonDocument.Parse(rawBody);
        var root = doc.RootElement;
        var problemCode = root.TryGetProperty("code", out var codeProp) ? codeProp.GetString() : null;

        Assert.True(faultReachedBoundary, "Fault must be reached at TryCloseUnusedAttemptOnRejectionAsync after definitive credential rejection.");
        Assert.True(
            response.StatusCode == HttpStatusCode.Unauthorized && problemCode == "invalid_credentials",
            $"Expected 401 invalid_credentials on terminal-verification storage_busy fault, got {(int)response.StatusCode} ({response.StatusCode}) code='{problemCode}'.");
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal(401, root.GetProperty("status").GetInt32());
        Assert.Equal("/problems/invalid_credentials", root.GetProperty("type").GetString());
        Assert.False(string.IsNullOrWhiteSpace(root.GetProperty("title").GetString()));
        // Problem response must contain no login grant fields.
        Assert.False(root.TryGetProperty("accessToken", out _), "Problem response must not contain accessToken.");
        Assert.False(root.TryGetProperty("tokenType", out _), "Problem response must not contain tokenType.");
        Assert.False(root.TryGetProperty("expiresIn", out _), "Problem response must not contain expiresIn.");
        Assert.True(response.Headers.CacheControl?.NoStore);
        Assert.False(response.Headers.Contains(SessionReplacementHelper.AttemptClosedHeader));
        Assert.False(response.Headers.Contains(SessionReplacementHelper.SessionIdHeader));
        Assert.False(response.Headers.Contains(SessionReplacementHelper.SessionExpiresAtHeader));
        var setCookies = SessionReplacementHelper.ReadAllSetCookies(response);
        Assert.Empty(setCookies);

        // Prior session remains intact for both bearer access and renewal.
        using var priorMe = await fixture.SendAsync(HttpMethod.Get, Me, bearer: active.AccessToken);
        Assert.Equal(HttpStatusCode.OK, priorMe.StatusCode);
        using var priorRefresh = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture, HttpMethod.Post, Refresh,
            headers: new() { [SessionReplacementHelper.SessionIdHeader] = active.FamilyId },
            cookie: active.RefreshCookie);
        _ = await SessionReplacementHelper.ReadScopedGrantAsync(priorRefresh);
    }

    [Fact]
    public async Task WSSR_CONV_01_Cancellation_at_terminal_verification_propagates_without_synthesized_rejection_receipt_or_cookie_mutation()
    {
        using var fixture = new SessionLifecycleFixture();
        var active = await SessionReplacementHelper.OpenPreparedSessionAsync(fixture);
        var attempt = await SessionReplacementHelper.PrepareAttemptAsync(fixture);
        var targetAttemptGuid = Guid.Parse(attempt.AttemptId);

        var interceptor = new VerificationBoundaryInterceptor();
        var witness = new ServerResponseWitnessFilter(attempt.AttemptId);
        using var client = OpenInterceptedClient(fixture, interceptor, witness);

        var enteredVerification = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var serverObservedCancellation = new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);

        interceptor.Arm(targetAttemptGuid, async (_, _, ct) =>
        {
            enteredVerification.TrySetResult();
            try
            {
                await Task.Delay(Timeout.InfiniteTimeSpan, ct);
                serverObservedCancellation.TrySetResult(false);
                return false;
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested)
            {
                serverObservedCancellation.TrySetResult(true);
                throw;
            }
        });

        using var requestCts = new CancellationTokenSource();
        using var request = new HttpRequestMessage(HttpMethod.Post, Login)
        {
            Content = JsonContent.Create(new
            {
                username = CatalogApiFactory.BootstrapUsername,
                password = "WrongPassword!999",
            }),
        };
        request.Headers.TryAddWithoutValidation("Origin", Origin);
        request.Headers.TryAddWithoutValidation(SessionReplacementHelper.AttemptIdHeader, attempt.AttemptId);
        request.Headers.TryAddWithoutValidation(SessionReplacementHelper.SessionIdHeader, active.FamilyId);
        request.Headers.TryAddWithoutValidation("Cookie", $"{attempt.AttemptCookie}; {active.RefreshCookie}");

        var sendTask = client.SendAsync(request, requestCts.Token);
        var entered = await Task.WhenAny(enteredVerification.Task, Task.Delay(TimeSpan.FromSeconds(10)));
        Assert.Same(enteredVerification.Task, entered);

        requestCts.Cancel();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => sendTask);

        var observedCancelTask = await Task.WhenAny(serverObservedCancellation.Task, Task.Delay(TimeSpan.FromSeconds(10)));
        Assert.Same(serverObservedCancellation.Task, observedCancelTask);
        Assert.True(await serverObservedCancellation.Task, "Server-side terminal verification must observe cancellation propagation.");

        // Await the completed server pipeline outcome after middleware unwind before asserting response state.
        var outcomeTask = await Task.WhenAny(witness.CompletedOutcome, Task.Delay(TimeSpan.FromSeconds(10)));
        Assert.Same(witness.CompletedOutcome, outcomeTask);
        var outcome = await witness.CompletedOutcome;
        Assert.True(outcome.RequestObserved);
        Assert.True(
            outcome.RequestAborted || outcome.ThrewOperationCanceled,
            "Completed server outcome must record request abort or OperationCanceledException unwind.");
        Assert.True(
            outcome.ThrewOperationCanceled || outcome.ResponseStatusCode == StatusCodes.Status499ClientClosedRequest,
            $"Expected host abort semantics (OperationCanceledException unwind or 499 Client Closed Request) without synthesized rejection, got status {outcome.ResponseStatusCode}.");
        Assert.False(outcome.ResponseStarted, $"Expected no synthesized response body on cancellation, got status {outcome.ResponseStatusCode}.");
        Assert.False(outcome.HadTerminalReceipt);
        Assert.False(outcome.HadSetCookie);

        // Prior session remains intact for both bearer access and renewal.
        using var priorMe = await fixture.SendAsync(HttpMethod.Get, Me, bearer: active.AccessToken);
        Assert.Equal(HttpStatusCode.OK, priorMe.StatusCode);
        using var priorRefresh = await SessionReplacementHelper.SendWithHeadersAsync(
            fixture, HttpMethod.Post, Refresh,
            headers: new() { [SessionReplacementHelper.SessionIdHeader] = active.FamilyId },
            cookie: active.RefreshCookie);
        _ = await SessionReplacementHelper.ReadScopedGrantAsync(priorRefresh);
    }
}
