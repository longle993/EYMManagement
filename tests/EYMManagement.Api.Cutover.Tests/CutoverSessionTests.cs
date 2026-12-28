using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace EYMManagement.Api.Cutover.Tests;

public sealed class CutoverSessionTests
{
    [Fact]
    public async Task Compatibility_release_exposes_all_four_legacy_operations_and_their_replacements()
    {
        using var fixture = new CutoverFixture();
        using var admin = fixture.CreateAuthorizedClient();

        // 1) Legacy login (POST /api/access/login) + replacement session login/refresh/logout.
        using var legacy = await fixture.SignInLegacyAsync();
        Assert.Equal(HttpStatusCode.OK, legacy.StatusCode);
        var legacyBody = await legacy.Content.ReadFromJsonAsync<JsonElement>();
        var legacyToken = legacyBody.GetProperty("accessToken").GetString();
        Assert.False(string.IsNullOrWhiteSpace(legacyToken));

        using var me = await fixture.SendAsync(HttpMethod.Get, CutoverFixture.AccessMe, bearer: legacyToken);
        Assert.Equal(HttpStatusCode.OK, me.StatusCode);

        using var session = await fixture.SignInSessionAsync();
        var grant = await CutoverFixture.ReadSessionGrantAsync(session);
        using var refresh = await fixture.RefreshAsync(grant.Cookie);
        var rotated = await CutoverFixture.ReadSessionGrantAsync(refresh);
        using var logout = await fixture.LogoutAsync(cookie: rotated.Cookie);
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);

        // 2) Legacy single DELETE + replacement POST /bulk-delete for Children.
        var childLegacy = await CutoverFixture.CreateChildAsync(admin, null, "Compat", "ChildLegacy", "2016-01-01");
        var childBulk = await CutoverFixture.CreateChildAsync(admin, null, "Compat", "ChildBulk", "2016-01-02");
        using (var del = await admin.DeleteAsync($"/api/catalog/children/{childLegacy:D}"))
            Assert.Equal(HttpStatusCode.NoContent, del.StatusCode);
        using (var bulk = await admin.PostAsJsonAsync("/api/catalog/children/bulk-delete", new { ids = new[] { childBulk } }))
            Assert.Equal(HttpStatusCode.NoContent, bulk.StatusCode);

        // 3) Legacy single DELETE + replacement POST /bulk-delete for Catechists.
        var catLegacy = await CutoverFixture.CreateCatechistAsync(admin, null, "Compat", "CatLegacy", "1996-01-01");
        var catBulk = await CutoverFixture.CreateCatechistAsync(admin, null, "Compat", "CatBulk", "1996-01-02");
        using (var del = await admin.DeleteAsync($"/api/catalog/catechists/{catLegacy:D}"))
            Assert.Equal(HttpStatusCode.NoContent, del.StatusCode);
        using (var bulk = await admin.PostAsJsonAsync("/api/catalog/catechists/bulk-delete", new { ids = new[] { catBulk } }))
            Assert.Equal(HttpStatusCode.NoContent, bulk.StatusCode);

        // 4) Legacy single DELETE + replacement POST /bulk-delete for Classrooms.
        var yearId = await CutoverFixture.CreateAcademicYearAsync(admin, "2026-2027", "2026-09-01", "2027-05-31");
        var divId = await CutoverFixture.CreateDivisionAsync(admin, "CompatDiv");
        var classLegacy = await CutoverFixture.CreateClassroomAsync(admin, yearId, "CMP-1", "Compat 1", divId);
        var classBulk = await CutoverFixture.CreateClassroomAsync(admin, yearId, "CMP-2", "Compat 2", divId);
        using (var del = await admin.DeleteAsync($"/api/catalog/classrooms/{classLegacy:D}"))
            Assert.Equal(HttpStatusCode.NoContent, del.StatusCode);
        using (var bulk = await admin.PostAsJsonAsync("/api/catalog/classrooms/bulk-delete", new { ids = new[] { classBulk } }))
            Assert.Equal(HttpStatusCode.NoContent, bulk.StatusCode);
    }

    [Fact]
    public async Task Compatibility_openapi_documents_legacy_and_replacement_routes_session_metadata_and_paged_filters()
    {
        using var fixture = new CutoverFixture();
        using var response = await fixture.Client.GetAsync("/openapi/v1.json");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        using var doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var paths = doc.RootElement.GetProperty("paths");

        // All four legacy routes and all replacements remain present in the compatibility OpenAPI document (AC-01, TC-01).
        Assert.True(paths.GetProperty("/api/access/login").TryGetProperty("post", out _));
        Assert.True(paths.GetProperty("/api/access/session/login").TryGetProperty("post", out _));
        Assert.True(paths.GetProperty("/api/access/session/refresh").TryGetProperty("post", out _));
        Assert.True(paths.GetProperty("/api/access/session/logout").TryGetProperty("post", out var logoutOp));
        Assert.True(paths.GetProperty("/api/catalog/children/{id}").TryGetProperty("delete", out _));
        Assert.True(paths.GetProperty("/api/catalog/catechists/{id}").TryGetProperty("delete", out _));
        Assert.True(paths.GetProperty("/api/catalog/classrooms/{id}").TryGetProperty("delete", out _));
        Assert.True(paths.GetProperty("/api/catalog/children/bulk-delete").TryGetProperty("post", out _));
        Assert.True(paths.GetProperty("/api/catalog/catechists/bulk-delete").TryGetProperty("post", out _));
        Assert.True(paths.GetProperty("/api/catalog/classrooms/bulk-delete").TryGetProperty("post", out _));

        // Targeted logout 409 response documented (TC-04).
        Assert.True(logoutOp.GetProperty("responses").TryGetProperty("409", out _),
            "POST /api/access/session/logout must document 409 logout_unconfirmed in OpenAPI.");

        // Filtered paged query parameters documented (TC-08).
        static HashSet<string> QueryNames(JsonElement pathsRoot, string route) =>
            pathsRoot.GetProperty(route).GetProperty("get").GetProperty("parameters").EnumerateArray()
                .Where(p => p.GetProperty("in").GetString() == "query")
                .Select(p => p.GetProperty("name").GetString()!)
                .ToHashSet(StringComparer.Ordinal);

        var childParams = QueryNames(paths, "/api/catalog/children/paged");
        Assert.Superset(new HashSet<string>(["q", "bornFrom", "bornTo", "sort"]), childParams);

        var catParams = QueryNames(paths, "/api/catalog/catechists/paged");
        Assert.Superset(new HashSet<string>(["q", "bornFrom", "bornTo", "sort"]), catParams);

        var classParams = QueryNames(paths, "/api/catalog/classrooms/paged");
        Assert.Superset(new HashSet<string>(["q", "divisionId", "academicYearId", "sort"]), classParams);
    }

    [Fact]
    public async Task Session_login_and_refresh_emit_canonical_family_metadata_and_preserve_original_seven_day_deadline()
    {
        using var fixture = new CutoverFixture();

        using var loginResponse = await fixture.SignInSessionAsync();
        var first = await CutoverFixture.ReadSessionGrantAsync(loginResponse, expectedTtl: 900);

        Assert.False(string.IsNullOrWhiteSpace(first.SessionId),
            "POST /api/access/session/login must return Eym-Session-Id header (TC-02).");
        Assert.True(Guid.TryParseExact(first.SessionId, "D", out var familyId) && familyId != Guid.Empty,
            "Eym-Session-Id must be a canonical nonempty UUID.");
        Assert.Equal(familyId.ToString("D"), first.SessionId);

        Assert.False(string.IsNullOrWhiteSpace(first.SessionExpiresAt),
            "POST /api/access/session/login must return Eym-Session-Expires-At header (TC-02).");
        Assert.True(DateTimeOffset.TryParse(
            first.SessionExpiresAt, CultureInfo.InvariantCulture,
            DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal, out var originalDeadline));
        Assert.Equal(CutoverFixture.Start.AddDays(7), originalDeadline);

        // Advance near the 7-day boundary (120s remaining) and refresh with pinned family header.
        fixture.Clock.Set(originalDeadline.AddSeconds(-120));
        using var refreshResponse = await fixture.RefreshAsync(first.Cookie, sessionId: first.SessionId);
        var rotated = await CutoverFixture.ReadSessionGrantAsync(refreshResponse, expectedTtl: 120);

        Assert.Equal(first.SessionId, rotated.SessionId);
        Assert.Equal(first.SessionExpiresAt, rotated.SessionExpiresAt);

        // At the original 7-day deadline, both refresh and access must stop (AC-06).
        fixture.Clock.Set(originalDeadline);
        using var expiredRefresh = await fixture.RefreshAsync(rotated.Cookie, sessionId: first.SessionId);
        Assert.Equal(HttpStatusCode.Unauthorized, expiredRefresh.StatusCode);
        using var expiredMe = await fixture.SendAsync(HttpMethod.Get, CutoverFixture.AccessMe, bearer: rotated.AccessToken);
        Assert.Equal(HttpStatusCode.Unauthorized, expiredMe.StatusCode);
    }

    [Fact]
    public async Task Targeted_refresh_rejects_mismatched_family_without_revoking_other_family_and_rejects_malformed_id()
    {
        using var fixture = new CutoverFixture();

        // Seed two distinct server families via ordinary login and read IDs directly from disposable DB (TQ-06).
        using var loginA = await fixture.SignInSessionAsync();
        var familyA = await CutoverFixture.ReadSessionGrantAsync(loginA);
        var familyAId = fixture.FindFamilyIdByCookie(familyA.Cookie);

        using var loginB = await fixture.SignInSessionAsync();
        var familyB = await CutoverFixture.ReadSessionGrantAsync(loginB);
        var familyBId = fixture.FindFamilyIdByCookie(familyB.Cookie);
        Assert.NotEqual(familyAId, familyBId);

        // Mismatched Eym-Session-Id (A) with family B's cookie must be rejected without mutating family B.
        using var mismatched = await fixture.RefreshAsync(familyB.Cookie, sessionId: familyAId.ToString("D"));
        Assert.Equal(HttpStatusCode.Unauthorized, mismatched.StatusCode);

        // Malformed Eym-Session-Id must be rejected with 400.
        using var malformed = await fixture.RefreshAsync(familyB.Cookie, sessionId: "not-a-uuid");
        Assert.Equal(HttpStatusCode.BadRequest, malformed.StatusCode);

        // Family B must still be intact and able to refresh with its own ID; family A's bearer also survives.
        using var validB = await fixture.RefreshAsync(familyB.Cookie, sessionId: familyBId.ToString("D"));
        var rotatedB = await CutoverFixture.ReadSessionGrantAsync(validB);
        Assert.Equal(familyBId.ToString("D"), rotatedB.SessionId);

        using var meA = await fixture.SendAsync(HttpMethod.Get, CutoverFixture.AccessMe, bearer: familyA.AccessToken);
        Assert.Equal(HttpStatusCode.OK, meA.StatusCode);
        using var meB = await fixture.SendAsync(HttpMethod.Get, CutoverFixture.AccessMe, bearer: rotatedB.AccessToken);
        Assert.Equal(HttpStatusCode.OK, meB.StatusCode);
    }

    [Fact]
    public async Task Targeted_logout_missing_or_mismatched_cookie_returns_409_unconfirmed_and_preserves_both_families()
    {
        using var fixture = new CutoverFixture();

        // Seed two distinct server families independent of Eym-Session-Id response headers (TQ-06).
        using var loginA = await fixture.SignInSessionAsync();
        var familyA = await CutoverFixture.ReadSessionGrantAsync(loginA);
        var familyAId = fixture.FindFamilyIdByCookie(familyA.Cookie);

        using var loginB = await fixture.SignInSessionAsync();
        var familyB = await CutoverFixture.ReadSessionGrantAsync(loginB);
        var familyBId = fixture.FindFamilyIdByCookie(familyB.Cookie);
        Assert.NotEqual(familyAId, familyBId);

        // Both bearers are initially valid on protected endpoint.
        using (var initMeA = await fixture.SendAsync(HttpMethod.Get, CutoverFixture.AccessMe, bearer: familyA.AccessToken))
            Assert.Equal(HttpStatusCode.OK, initMeA.StatusCode);
        using (var initMeB = await fixture.SendAsync(HttpMethod.Get, CutoverFixture.AccessMe, bearer: familyB.AccessToken))
            Assert.Equal(HttpStatusCode.OK, initMeB.StatusCode);

        // 1) Missing cookie while family A is active -> 409 logout_unconfirmed; family A remains active.
        using var missingCookie = await fixture.LogoutAsync(cookie: null, sessionId: familyAId.ToString("D"));
        Assert.Equal(HttpStatusCode.Conflict, missingCookie.StatusCode);
        var missingProblem = await missingCookie.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("logout_unconfirmed", missingProblem.GetProperty("code").GetString());
        Assert.False(missingCookie.Headers.Contains("Set-Cookie"));

        using (var stillMeA = await fixture.SendAsync(HttpMethod.Get, CutoverFixture.AccessMe, bearer: familyA.AccessToken))
            Assert.Equal(HttpStatusCode.OK, stillMeA.StatusCode);

        // 2) Mismatched cookie (B) while targeting active family A -> 409 logout_unconfirmed; no cookie cleared; neither revoked.
        using var mismatchedCookie = await fixture.LogoutAsync(cookie: familyB.Cookie, sessionId: familyAId.ToString("D"));
        Assert.Equal(HttpStatusCode.Conflict, mismatchedCookie.StatusCode);
        var mismatchedProblem = await mismatchedCookie.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("logout_unconfirmed", mismatchedProblem.GetProperty("code").GetString());
        Assert.False(mismatchedCookie.Headers.Contains("Set-Cookie"),
            "Targeted logout with mismatched cookie must not clear an unrelated family's cookie.");

        using (var afterMismatchMeA = await fixture.SendAsync(HttpMethod.Get, CutoverFixture.AccessMe, bearer: familyA.AccessToken))
            Assert.Equal(HttpStatusCode.OK, afterMismatchMeA.StatusCode);
        using (var afterMismatchMeB = await fixture.SendAsync(HttpMethod.Get, CutoverFixture.AccessMe, bearer: familyB.AccessToken))
            Assert.Equal(HttpStatusCode.OK, afterMismatchMeB.StatusCode);
    }

    [Fact]
    public async Task Targeted_logout_spent_or_matching_cookie_revokes_target_bearer_and_preserves_other_family()
    {
        using var fixture = new CutoverFixture();

        // Seed two distinct server families independent of Eym-Session-Id response headers (TQ-06).
        using var loginA = await fixture.SignInSessionAsync();
        var familyA = await CutoverFixture.ReadSessionGrantAsync(loginA);
        var familyAId = fixture.FindFamilyIdByCookie(familyA.Cookie);
        var familyAIdText = familyAId.ToString("D");

        using var loginB = await fixture.SignInSessionAsync();
        var familyB = await CutoverFixture.ReadSessionGrantAsync(loginB);
        var familyBId = fixture.FindFamilyIdByCookie(familyB.Cookie);
        var familyBIdText = familyBId.ToString("D");
        Assert.NotEqual(familyAId, familyBId);

        // Rotate family A once so familyA.Cookie is a SPENT cookie from family A while rotatedA.Cookie is current.
        using var rotateA = await fixture.RefreshAsync(familyA.Cookie);
        var rotatedA = await CutoverFixture.ReadSessionGrantAsync(rotateA);

        // 1) Spent cookie from family A targeting family A revokes family A -> 204 with Eym-Session-Id: A.
        using var spentLogoutA = await fixture.LogoutAsync(cookie: familyA.Cookie, sessionId: familyAIdText);
        Assert.Equal(HttpStatusCode.NoContent, spentLogoutA.StatusCode);
        Assert.Equal(familyAIdText, CutoverFixture.TryGetSingleHeader(spentLogoutA, CutoverFixture.SessionIdHeader));

        // Verify protected bearer rejection for the exact revoked target (both pre- and post-rotation bearers) + refresh denial.
        using (var revokedBearerA1 = await fixture.SendAsync(HttpMethod.Get, CutoverFixture.AccessMe, bearer: familyA.AccessToken))
            Assert.Equal(HttpStatusCode.Unauthorized, revokedBearerA1.StatusCode);
        using (var revokedBearerA2 = await fixture.SendAsync(HttpMethod.Get, CutoverFixture.AccessMe, bearer: rotatedA.AccessToken))
            Assert.Equal(HttpStatusCode.Unauthorized, revokedBearerA2.StatusCode);
        using (var revokedRefreshA = await fixture.RefreshAsync(rotatedA.Cookie))
            Assert.Equal(HttpStatusCode.Unauthorized, revokedRefreshA.StatusCode);

        // 2) Dropped-response retry for terminal family A with no cookie or mismatched cookie B confirms 204 without clearing B.
        using var replayNoCookie = await fixture.LogoutAsync(cookie: null, sessionId: familyAIdText);
        Assert.Equal(HttpStatusCode.NoContent, replayNoCookie.StatusCode);
        Assert.Equal(familyAIdText, CutoverFixture.TryGetSingleHeader(replayNoCookie, CutoverFixture.SessionIdHeader));

        using var replayWithB = await fixture.LogoutAsync(cookie: familyB.Cookie, sessionId: familyAIdText);
        Assert.Equal(HttpStatusCode.NoContent, replayWithB.StatusCode);
        Assert.Equal(familyAIdText, CutoverFixture.TryGetSingleHeader(replayWithB, CutoverFixture.SessionIdHeader));
        Assert.False(replayWithB.Headers.Contains("Set-Cookie"),
            "Confirming an already-ended family must not clear an unrelated active family's cookie.");

        // 3) Independent family B survives: both its protected bearer and refresh remain valid (AC-07).
        using (var survivingMeB = await fixture.SendAsync(HttpMethod.Get, CutoverFixture.AccessMe, bearer: familyB.AccessToken))
            Assert.Equal(HttpStatusCode.OK, survivingMeB.StatusCode);
        using var refreshB = await fixture.RefreshAsync(familyB.Cookie);
        var rotatedB = await CutoverFixture.ReadSessionGrantAsync(refreshB);

        // 4) Matching current cookie for family B revokes family B -> 204 with Eym-Session-Id: B and rejects B's bearer.
        using var matchingLogoutB = await fixture.LogoutAsync(cookie: rotatedB.Cookie, sessionId: familyBIdText);
        Assert.Equal(HttpStatusCode.NoContent, matchingLogoutB.StatusCode);
        Assert.Equal(familyBIdText, CutoverFixture.TryGetSingleHeader(matchingLogoutB, CutoverFixture.SessionIdHeader));

        using (var revokedBearerB = await fixture.SendAsync(HttpMethod.Get, CutoverFixture.AccessMe, bearer: rotatedB.AccessToken))
            Assert.Equal(HttpStatusCode.Unauthorized, revokedBearerB.StatusCode);
        using (var revokedRefreshB = await fixture.RefreshAsync(rotatedB.Cookie))
            Assert.Equal(HttpStatusCode.Unauthorized, revokedRefreshB.StatusCode);
    }

    [Fact]
    public async Task Non_targeted_logout_preserves_existing_contract_for_other_clients()
    {
        using var fixture = new CutoverFixture();

        using var noCookie = await fixture.LogoutAsync(cookie: null, sessionId: null);
        Assert.Equal(HttpStatusCode.NoContent, noCookie.StatusCode);

        using var login = await fixture.SignInSessionAsync();
        var grant = await CutoverFixture.ReadSessionGrantAsync(login);
        using var logout = await fixture.LogoutAsync(cookie: grant.Cookie, sessionId: null);
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);
    }
}
