using System.Net;
using EYMManagement.Api.Tests.Acceptance;
using static EYMManagement.Api.SessionLifecycle.Tests.SessionLifecycleFixture;

namespace EYMManagement.Api.SessionLifecycle.Tests;

public sealed class SessionLifecycleHttpTests
{
    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Retired_login_returns_not_found_without_issuing_credentials(bool enabled)
    {
        using var fixture = new SessionLifecycleFixture(enabled: enabled);
        using var sql = CatalogApiFactory.OpenCatalogConnection(fixture.Factory);
        using var count = sql.CreateCommand();
        count.CommandText = "SELECT COUNT(*) FROM [AccessSession]";
        var before = await count.ExecuteScalarAsync();

        using var login = await fixture.SignInAsync("/api/access/login");

        Assert.Equal(HttpStatusCode.NotFound, login.StatusCode);
        Assert.False(login.Headers.Contains("Set-Cookie"));
        Assert.False((await login.Content.ReadAsStringAsync()).Contains("accessToken", StringComparison.Ordinal),
            "The retired route returned bearer material.");
        Assert.Equal(before, await count.ExecuteScalarAsync());
    }

    [Fact]
    public async Task Renewable_login_without_configuration_fails_closed()
    {
        using var fixture = new SessionLifecycleFixture(enabled: false);
        using var login = await fixture.SignInAsync();
        Assert.Equal(HttpStatusCode.Forbidden, login.StatusCode);
        Assert.False(login.Headers.Contains("Set-Cookie"));
        Assert.False((await login.Content.ReadAsStringAsync()).Contains("accessToken", StringComparison.Ordinal),
            "Sign-in without renewal configuration returned bearer material.");
    }

    [Fact]
    public async Task Trusted_browser_sign_in_issues_a_secure_refresh_cookie_and_valid_bearer()
    {
        using var fixture = new SessionLifecycleFixture();
        using var login = await fixture.SignInAsync();
        var grant = await ReadGrantAsync(login, expectCookie: true);
        Assert.Equal(Start.AddDays(7), ReadCookie(login).Expires);

        using var me = await fixture.SendAsync(HttpMethod.Get, Me, bearer: grant.AccessToken);
        Assert.Equal(HttpStatusCode.OK, me.StatusCode);
        using var cookieOnly = await fixture.SendAsync(HttpMethod.Get, Me, cookie: grant.Cookie);
        Assert.Equal(HttpStatusCode.Unauthorized, cookieOnly.StatusCode);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("null")]
    [InlineData("https://sibling.localhost")]
    public async Task Browser_sign_in_rejects_missing_or_untrusted_origin(string? origin)
    {
        using var fixture = new SessionLifecycleFixture();
        using var login = await fixture.SignInAsync(origin: origin);
        Assert.Equal(HttpStatusCode.Forbidden, login.StatusCode);
        Assert.False(login.Headers.Contains("Set-Cookie"));
    }

    [Fact]
    public async Task Cookie_actions_reject_cross_origin_and_leave_the_session_active()
    {
        using var fixture = new SessionLifecycleFixture();
        var grant = await fixture.OpenRenewableAsync();
        using var deniedRenewal = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: grant.Cookie,
            origin: "https://sibling.localhost");
        using var deniedLogout = await fixture.SendAsync(HttpMethod.Post, Logout, grant.Cookie, null,
            [Origin, "https://sibling.localhost"]);
        foreach (var denied in new[] { deniedRenewal, deniedLogout })
        {
            Assert.Equal(HttpStatusCode.Forbidden, denied.StatusCode);
            Assert.False(denied.Headers.Contains("Set-Cookie"));
        }

        using var renew = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: grant.Cookie, origin: Origin);
        _ = await ReadGrantAsync(renew, expectCookie: true);
    }

    [Fact]
    public async Task Trusted_origin_does_not_enable_cookie_actions_over_http()
    {
        using var fixture = new SessionLifecycleFixture();
        using var login = await fixture.SendAsync(HttpMethod.Post, "http://localhost" + Login, origin: Origin,
            body: System.Net.Http.Json.JsonContent.Create(new
            {
                username = CatalogApiFactory.BootstrapUsername,
                password = CatalogApiFactory.FixturePassword,
            }));
        Assert.Equal(HttpStatusCode.Forbidden, login.StatusCode);
        Assert.False(login.Headers.Contains("Set-Cookie"));
    }

    [Fact]
    public async Task Renewal_after_bearer_expiry_keeps_the_original_deadline_and_caps_the_last_bearer()
    {
        using var fixture = new SessionLifecycleFixture();
        var initial = await fixture.OpenRenewableAsync();
        var deadline = Start.AddDays(7);
        fixture.Clock.Set(deadline.AddSeconds(-1));
        using var expired = await fixture.SendAsync(HttpMethod.Get, Me, bearer: initial.AccessToken);
        await AssertUnauthenticatedAsync(expired, initial.AccessToken);

        using var renewed = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: initial.Cookie, origin: Origin);
        var replacement = await ReadGrantAsync(renewed, expectCookie: true, ttl: 1);
        Assert.False(initial.Cookie == replacement.Cookie, "The refresh credential was reused.");
        Assert.False(initial.AccessToken == replacement.AccessToken, "The expired bearer was reissued.");
        Assert.Equal(deadline, ReadCookie(renewed).Expires);
        using var beforeDeadline = await fixture.SendAsync(HttpMethod.Get, Me, bearer: replacement.AccessToken);
        Assert.Equal(HttpStatusCode.OK, beforeDeadline.StatusCode);

        fixture.Clock.Set(deadline);
        using var atDeadline = await fixture.SendAsync(HttpMethod.Get, Me, bearer: replacement.AccessToken);
        await AssertUnauthenticatedAsync(atDeadline, replacement.AccessToken);
        using var rejected = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: replacement.Cookie, origin: Origin);
        await AssertUnauthenticatedAsync(rejected, replacement.Cookie!);
    }

    [Fact]
    public async Task Logout_after_bearer_expiry_revokes_the_cookie_but_preserves_another_session()
    {
        using var fixture = new SessionLifecycleFixture();
        var ended = await fixture.OpenRenewableAsync();
        fixture.Clock.Set(Start.AddMinutes(16));
        var retained = await fixture.OpenRenewableAsync();

        using var loggedOut = await fixture.SendAsync(HttpMethod.Post, Logout, cookie: ended.Cookie, origin: Origin);
        Assert.Equal(HttpStatusCode.NoContent, loggedOut.StatusCode);
        Assert.True(loggedOut.Headers.CacheControl?.NoStore);
        var cleared = ReadCookie(loggedOut);
        Assert.True(cleared.MaxAge <= TimeSpan.Zero || cleared.Expires < Start);

        using var afterLogout = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: ended.Cookie, origin: Origin);
        await AssertUnauthenticatedAsync(afterLogout, ended.Cookie!);
        using var repeat = await fixture.SendAsync(HttpMethod.Post, Logout, cookie: ended.Cookie, origin: Origin);
        Assert.Contains(repeat.StatusCode, new[] { HttpStatusCode.NoContent, HttpStatusCode.Unauthorized });
        using var independent = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: retained.Cookie, origin: Origin);
        _ = await ReadGrantAsync(independent, expectCookie: true);
    }

    [Fact]
    public async Task Valid_renewable_bearer_logs_out_only_its_family()
    {
        using var fixture = new SessionLifecycleFixture();
        var ended = await fixture.OpenRenewableAsync();
        var retained = await fixture.OpenRenewableAsync();

        using var logout = await fixture.SendAsync(HttpMethod.Post, Logout, bearer: ended.AccessToken);
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);
        Assert.False(logout.Headers.Contains("Set-Cookie"));
        using var denied = await fixture.SendAsync(HttpMethod.Get, Me, bearer: ended.AccessToken);
        await AssertUnauthenticatedAsync(denied, ended.AccessToken);
        Assert.Equal("Bearer", Assert.Single(denied.Headers.WwwAuthenticate).Scheme);
        using var deniedRenewal = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: ended.Cookie, origin: Origin);
        await AssertUnauthenticatedAsync(deniedRenewal, ended.Cookie!);
        using var allowed = await fixture.SendAsync(HttpMethod.Get, Me, bearer: retained.AccessToken);
        Assert.Equal(HttpStatusCode.OK, allowed.StatusCode);
    }

    [Fact]
    public async Task Logout_with_cookie_and_bearer_is_ambiguous_and_changes_neither_session()
    {
        using var fixture = new SessionLifecycleFixture();
        var cookieSession = await fixture.OpenRenewableAsync();
        var bearerSession = await fixture.OpenRenewableAsync();
        using var denied = await fixture.SendAsync(HttpMethod.Post, Logout, cookie: cookieSession.Cookie,
            bearer: bearerSession.AccessToken, origin: Origin);
        Assert.Equal(HttpStatusCode.BadRequest, denied.StatusCode);
        Assert.False(denied.Headers.Contains("Set-Cookie"));

        using var cookieStillValid = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: cookieSession.Cookie, origin: Origin);
        _ = await ReadGrantAsync(cookieStillValid, expectCookie: true);
        using var bearerStillValid = await fixture.SendAsync(HttpMethod.Get, Me, bearer: bearerSession.AccessToken);
        Assert.Equal(HttpStatusCode.OK, bearerStillValid.StatusCode);
    }

    [Fact]
    public async Task Missing_malformed_and_duplicate_refresh_cookies_are_generic_failures()
    {
        using var fixture = new SessionLifecycleFixture();
        var active = await fixture.OpenRenewableAsync();
        const string malformed = CookieName + "=not-a-valid-refresh";
        foreach (var cookie in new[] { null, malformed, $"{active.Cookie}; {active.Cookie}" })
        {
            using var rejected = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: cookie, origin: Origin);
            await AssertUnauthenticatedAsync(rejected, malformed, active.Cookie!);
        }
        using var genuine = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: active.Cookie, origin: Origin);
        _ = await ReadGrantAsync(genuine, expectCookie: true);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Account_inactivation_or_security_stamp_change_invalidates_refresh_and_bearer(bool deactivate)
    {
        using var fixture = new SessionLifecycleFixture();
        var grant = await fixture.OpenRenewableAsync();
        using var sql = CatalogApiFactory.OpenCatalogConnection(fixture.Factory);
        using var command = sql.CreateCommand();
        command.CommandText = deactivate
            ? "UPDATE [AccessUser] SET Status = 'Inactive' WHERE Id = @account"
            : "UPDATE [AccessUser] SET SecurityStamp = CONVERT(nvarchar(36), NEWID()) WHERE Id = @account";
        command.Parameters.AddWithValue("@account", fixture.Factory.AccountId(CatalogApiFactory.BootstrapUsername));
        Assert.Equal(1, await command.ExecuteNonQueryAsync());

        using var refresh = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: grant.Cookie, origin: Origin);
        await AssertUnauthenticatedAsync(refresh, grant.Cookie!);
        using var bearer = await fixture.SendAsync(HttpMethod.Get, Me, bearer: grant.AccessToken);
        await AssertUnauthenticatedAsync(bearer, grant.AccessToken);
    }

    [Fact]
    public async Task Access_diagnostics_keep_credentials_out_of_success_and_failure_logs()
    {
        var log = new SessionLog();
        using var fixture = new SessionLifecycleFixture(log: log);
        var initial = await fixture.OpenRenewableAsync();
        using var rotated = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: initial.Cookie, origin: Origin);
        var replacement = await ReadGrantAsync(rotated, expectCookie: true);
        using var bad = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: initial.Cookie, origin: Origin);
        await AssertUnauthenticatedAsync(bad, initial.Cookie![(CookieName.Length + 1)..]);
        using var rejected = await fixture.SendAsync(HttpMethod.Get, Me, bearer: replacement.AccessToken);
        await AssertUnauthenticatedAsync(rejected, replacement.AccessToken);

        var output = log.Output;
        Assert.True(output.Contains(Login, StringComparison.Ordinal) && output.Contains(Refresh, StringComparison.Ordinal),
            "Expected captured request diagnostics for login and refresh.");
        AssertCredentialAbsent(output, CatalogApiFactory.FixturePassword);
        AssertCredentialAbsent(output, initial.AccessToken);
        AssertCredentialAbsent(output, replacement.AccessToken);
        AssertCredentialAbsent(output, initial.Cookie![(CookieName.Length + 1)..]);
        AssertCredentialAbsent(output, replacement.Cookie![(CookieName.Length + 1)..]);
    }

    [Fact]
    public async Task Changing_the_renewal_epoch_retires_existing_renewable_credentials()
    {
        using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        using var initial = new SessionLifecycleFixture(database: owner);
        var renewable = await initial.OpenRenewableAsync();

        using var restarted = new SessionLifecycleFixture(database: owner, epoch: Guid.NewGuid().ToString("D"));
        using var oldRefresh = await restarted.SendAsync(HttpMethod.Post, Refresh, cookie: renewable.Cookie, origin: Origin);
        await AssertUnauthenticatedAsync(oldRefresh, renewable.Cookie!);
        using var oldAccess = await restarted.SendAsync(HttpMethod.Get, Me, bearer: renewable.AccessToken);
        await AssertUnauthenticatedAsync(oldAccess, renewable.AccessToken);
        _ = await restarted.OpenRenewableAsync();
    }

    [Fact]
    public async Task Cleanup_preserves_old_consumed_credentials_until_their_family_deadline()
    {
        using var fixture = new SessionLifecycleFixture();
        var original = await fixture.OpenRenewableAsync();
        fixture.Clock.Set(Start.AddDays(1));
        using var first = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: original.Cookie, origin: Origin);
        var successor = await ReadGrantAsync(first, expectCookie: true);
        fixture.Clock.Set(Start.AddDays(6));
        var independent = await fixture.OpenRenewableAsync();
        using var second = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: successor.Cookie, origin: Origin);
        var current = await ReadGrantAsync(second, expectCookie: true);
        using var oldReuse = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: original.Cookie, origin: Origin);
        await AssertUnauthenticatedAsync(oldReuse, original.Cookie!);
        using var currentBearer = await fixture.SendAsync(HttpMethod.Get, Me, bearer: current.AccessToken);
        await AssertUnauthenticatedAsync(currentBearer, current.AccessToken);
        using var otherBearer = await fixture.SendAsync(HttpMethod.Get, Me, bearer: independent.AccessToken);
        Assert.Equal(HttpStatusCode.OK, otherBearer.StatusCode);
    }

    [Fact]
    public async Task Development_openapi_documents_the_session_routes_and_preserves_the_bearer_scheme()
    {
        using var fixture = new SessionLifecycleFixture();
        using var response = await fixture.Client.GetAsync("/openapi/v1.json");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using var document = System.Text.Json.JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var paths = document.RootElement.GetProperty("paths");
        Assert.False(paths.TryGetProperty("/api/access/login", out _));
        var schemes = document.RootElement.GetProperty("components").GetProperty("securitySchemes");
        var bearer = Assert.Single(schemes.EnumerateObject());
        Assert.Equal("bearer", bearer.Value.GetProperty("scheme").GetString());
        foreach (var path in new[] { Login, Refresh })
        {
            var post = paths.GetProperty(path).GetProperty("post");
            Assert.Empty(post.GetProperty("security").EnumerateArray());
            Assert.True(post.GetProperty("responses").TryGetProperty("200", out _));
        }
        var logout = paths.GetProperty(Logout).GetProperty("post");
        Assert.True(logout.GetProperty("responses").TryGetProperty("204", out _));
        Assert.Contains(logout.GetProperty("security").EnumerateArray(),
            requirement => requirement.TryGetProperty(bearer.Name, out _));
    }

    [Fact]
    public async Task Refresh_and_logout_reject_unknown_length_bodies_and_allow_empty_streams()
    {
        using var fixture = new SessionLifecycleFixture();
        var grant = await fixture.OpenRenewableAsync();

        using var refreshWithBody = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: grant.Cookie,
            origin: Origin, body: new UnknownLengthBodyContent("{}"u8.ToArray()));
        Assert.Equal(HttpStatusCode.BadRequest, refreshWithBody.StatusCode);
        Assert.False(refreshWithBody.Headers.Contains("Set-Cookie"));

        using var cookieLogoutWithBody = await fixture.SendAsync(HttpMethod.Post, Logout, cookie: grant.Cookie,
            origin: Origin, body: new UnknownLengthBodyContent("{}"u8.ToArray()));
        Assert.Equal(HttpStatusCode.BadRequest, cookieLogoutWithBody.StatusCode);
        Assert.False(cookieLogoutWithBody.Headers.Contains("Set-Cookie"));

        using var bearerLogoutWithBody = await fixture.SendAsync(HttpMethod.Post, Logout, bearer: grant.AccessToken,
            body: new UnknownLengthBodyContent("{}"u8.ToArray()));
        Assert.Equal(HttpStatusCode.BadRequest, bearerLogoutWithBody.StatusCode);

        using var emptyStreamRefresh = await fixture.SendAsync(HttpMethod.Post, Refresh, cookie: grant.Cookie,
            origin: Origin, body: new UnknownLengthBodyContent([]));
        var replacement = await ReadGrantAsync(emptyStreamRefresh, expectCookie: true);

        using var emptyStreamLogout = await fixture.SendAsync(HttpMethod.Post, Logout, cookie: replacement.Cookie,
            origin: Origin, body: new UnknownLengthBodyContent([]));
        Assert.Equal(HttpStatusCode.NoContent, emptyStreamLogout.StatusCode);

        using var afterLogout = await fixture.SendAsync(HttpMethod.Get, Me, bearer: replacement.AccessToken);
        await AssertUnauthenticatedAsync(afterLogout, replacement.AccessToken);
    }

    private sealed class UnknownLengthBodyContent(byte[] payload) : HttpContent
    {
        protected override Task SerializeToStreamAsync(Stream stream, TransportContext? context) =>
            payload.Length == 0 ? Task.CompletedTask : stream.WriteAsync(payload, 0, payload.Length);

        protected override bool TryComputeLength(out long length)
        {
            length = 0;
            return false;
        }
    }
}
