using System.Data;
using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using EYMManagement.Api.Tests.Acceptance;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;

namespace EYMManagement.Api.Tests.YearReadAccess;

public sealed class YearReadScopeTests
{
    internal const string ScopeHeader = "EYM-Year-Scope";
    internal const string NotSelectedCode = "current_academic_year_not_selected";

    [Fact]
    public async Task Restricted_viewer_sees_only_current_year_and_matches_historical_with_unknown_across_lists_pages_and_details()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();

        var yearA = await CreateYearAsync(admin, "2026-2027", "2026-09-01", "2027-05-31", isCurrent: true);
        var yearB = await CreateYearAsync(admin, "2025-2026", "2025-09-01", "2026-05-31", isCurrent: false);
        var emptyYear = await CreateYearAsync(admin, "2024-2025", "2024-09-01", "2025-05-31", isCurrent: false);

        var divAlpha = await FeatureTestApi.CreateDivisionAsync(admin, "Ấu Nhi");
        var divBeta = await FeatureTestApi.CreateDivisionAsync(admin, "Thiếu Nhi");

        var roomA1 = await CreateClassroomAsync(admin, yearA, "A-01", "SharedToken Alpha", divAlpha);
        var roomA2 = await CreateClassroomAsync(admin, yearA, "A-02", "SharedToken Beta", divBeta);
        var roomA3 = await CreateClassroomAsync(admin, yearA, "A-03", "Other Room", divAlpha);
        var roomB1 = await CreateClassroomAsync(admin, yearB, "B-01", "SharedToken Historical", divAlpha);
        var roomB2 = await CreateClassroomAsync(admin, yearB, "B-02", "SharedToken Historical Beta", divBeta);
        var unknown = Guid.NewGuid();

        using var viewer = await CreateScopedClientAsync(
            fixture, admin, "scope.readonly",
            (CatalogFunctions.AcademicYear, CatalogActions.View),
            (CatalogFunctions.Class, CatalogActions.View),
            (CatalogFunctions.Division, CatalogActions.View));

        var expectedMarker = CurrentMarker(yearA);

        // Academic years list & page
        using (var yearsResp = await viewer.GetAsync(FeatureTestApi.Years))
        {
            AssertScopeHeaders(yearsResp, expectedMarker);
            var ids = ReadIds(await FeatureTestApi.ReadJsonAsync(yearsResp));
            Assert.Equal([yearA], ids);
        }

        using (var yearsPageResp = await viewer.GetAsync($"{FeatureTestApi.Years}/paged?page=1&pageSize=10"))
        {
            AssertScopeHeaders(yearsPageResp, expectedMarker);
            var page = await FeatureTestApi.ReadJsonAsync(yearsPageResp);
            Assert.Equal(1, page.GetProperty("totalCount").GetInt64());
            Assert.Equal([yearA], ReadIds(page.GetProperty("items")));
        }

        // Academic year detail: current succeeds; historical & unknown behave identically (404 resource_not_found)
        using (var currentDetail = await viewer.GetAsync($"{FeatureTestApi.Years}/{yearA}"))
            Assert.Equal(HttpStatusCode.OK, currentDetail.StatusCode);

        using (var historicalDetail = await viewer.GetAsync($"{FeatureTestApi.Years}/{yearB}"))
        using (var unknownDetail = await viewer.GetAsync($"{FeatureTestApi.Years}/{unknown}"))
        {
            await AssertProblemAsync(historicalDetail, HttpStatusCode.NotFound, "resource_not_found");
            await AssertProblemAsync(unknownDetail, HttpStatusCode.NotFound, "resource_not_found");
        }

        // Classroom list: omitted and current return A's rooms; historical & unknown both return empty array
        foreach (var path in new[] { FeatureTestApi.Classrooms, $"{FeatureTestApi.Classrooms}?academicYearId={yearA}" })
        {
            using var resp = await viewer.GetAsync(path);
            AssertScopeHeaders(resp, expectedMarker);
            var ids = ReadIds(await FeatureTestApi.ReadJsonAsync(resp));
            Assert.Equal([roomA1, roomA2, roomA3], ids);
        }

        foreach (var filterId in new[] { yearB, emptyYear, unknown })
        {
            using var resp = await viewer.GetAsync($"{FeatureTestApi.Classrooms}?academicYearId={filterId}");
            AssertScopeHeaders(resp, expectedMarker);
            var body = await FeatureTestApi.ReadJsonAsync(resp);
            Assert.Equal(JsonValueKind.Array, body.ValueKind);
            Assert.Empty(body.EnumerateArray());
        }

        // Classroom paging: ordinary path respects page boundaries, totals, and out-of-range empty page with marker
        using (var page1Resp = await viewer.GetAsync($"{FeatureTestApi.Classrooms}/paged?page=1&pageSize=2"))
        {
            AssertScopeHeaders(page1Resp, expectedMarker);
            var page1 = await FeatureTestApi.ReadJsonAsync(page1Resp);
            Assert.Equal(3, page1.GetProperty("totalCount").GetInt64());
            Assert.Equal([roomA1, roomA2], ReadIds(page1.GetProperty("items")));
        }

        using (var page2Resp = await viewer.GetAsync($"{FeatureTestApi.Classrooms}/paged?page=2&pageSize=2"))
        {
            AssertScopeHeaders(page2Resp, expectedMarker);
            var page2 = await FeatureTestApi.ReadJsonAsync(page2Resp);
            Assert.Equal(3, page2.GetProperty("totalCount").GetInt64());
            Assert.Equal([roomA3], ReadIds(page2.GetProperty("items")));
        }

        using (var pastEndResp = await viewer.GetAsync($"{FeatureTestApi.Classrooms}/paged?page=5&pageSize=2"))
        {
            AssertScopeHeaders(pastEndResp, expectedMarker);
            var pastEnd = await FeatureTestApi.ReadJsonAsync(pastEndResp);
            Assert.Equal(3, pastEnd.GetProperty("totalCount").GetInt64());
            Assert.Empty(pastEnd.GetProperty("items").EnumerateArray());
        }

        // Classroom paging: specialized search, division, and sort paths exclude historical rows
        using (var filteredResp = await viewer.GetAsync(
            $"{FeatureTestApi.Classrooms}/paged?q=SharedToken&divisionId={divAlpha}&sort=code-desc&page=1&pageSize=10"))
        {
            AssertScopeHeaders(filteredResp, expectedMarker);
            var filtered = await FeatureTestApi.ReadJsonAsync(filteredResp);
            Assert.Equal(1, filtered.GetProperty("totalCount").GetInt64());
            Assert.Equal([roomA1], ReadIds(filtered.GetProperty("items")));
        }

        using (var sortedResp = await viewer.GetAsync(
            $"{FeatureTestApi.Classrooms}/paged?q=SharedToken&sort=division-desc&page=1&pageSize=1"))
        {
            AssertScopeHeaders(sortedResp, expectedMarker);
            var sorted = await FeatureTestApi.ReadJsonAsync(sortedResp);
            Assert.Equal(2, sorted.GetProperty("totalCount").GetInt64());
            Assert.Equal([roomA2], ReadIds(sorted.GetProperty("items")));
        }

        // Historical vs unknown pair on both ordinary and filtered classroom paging
        foreach (var suffix in new[]
        {
            $"academicYearId={yearB}&page=1&pageSize=10",
            $"academicYearId={unknown}&page=1&pageSize=10",
            $"academicYearId={yearB}&q=SharedToken&divisionId={divAlpha}&sort=code-asc&page=1&pageSize=10",
            $"academicYearId={unknown}&q=SharedToken&divisionId={divAlpha}&sort=code-asc&page=1&pageSize=10"
        })
        {
            using var resp = await viewer.GetAsync($"{FeatureTestApi.Classrooms}/paged?{suffix}");
            AssertScopeHeaders(resp, expectedMarker);
            var page = await FeatureTestApi.ReadJsonAsync(resp);
            Assert.Equal(0, page.GetProperty("totalCount").GetInt64());
            Assert.Empty(page.GetProperty("items").EnumerateArray());
        }

        // Classroom detail: current succeeds; historical & unknown both return 404 resource_not_found
        using (var currentRoom = await viewer.GetAsync($"{FeatureTestApi.Classrooms}/{roomA1}"))
            Assert.Equal(HttpStatusCode.OK, currentRoom.StatusCode);

        foreach (var deniedRoom in new[] { roomB1, roomB2, unknown })
        {
            using var resp = await viewer.GetAsync($"{FeatureTestApi.Classrooms}/{deniedRoom}");
            await AssertProblemAsync(resp, HttpStatusCode.NotFound, "resource_not_found");
        }

        // Malformed / repeated year filters still return 400
        foreach (var bad in new[]
        {
            $"{FeatureTestApi.Classrooms}?academicYearId=not-a-guid",
            $"{FeatureTestApi.Classrooms}?academicYearId={yearA}&academicYearId={yearB}",
            $"{FeatureTestApi.Classrooms}/paged?academicYearId={Guid.Empty}"
        })
        {
            using var resp = await viewer.GetAsync(bad);
            Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
        }
    }

    [Fact]
    public async Task Effective_grants_govern_all_years_across_single_writes_split_roles_inactive_roles_and_administrator()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();

        var yearA = await CreateYearAsync(admin, "2026-2027", "2026-09-01", "2027-05-31", isCurrent: true);
        var yearB = await CreateYearAsync(admin, "2025-2026", "2025-09-01", "2026-05-31", isCurrent: false);
        var div = await FeatureTestApi.CreateDivisionAsync(admin, "Thiếu Nhi");
        var roomA = await CreateClassroomAsync(admin, yearA, "A-01", "Room A", div);
        var roomB = await CreateClassroomAsync(admin, yearB, "B-01", "Room B", div);

        // Each single ACADEMIC_YEAR write grant (CREATE, UPDATE, DELETE) grants AllYears
        foreach (var writeAction in new[] { CatalogActions.Create, CatalogActions.Update, CatalogActions.Delete })
        {
            using var writer = await CreateScopedClientAsync(
                fixture, admin, $"year.write.{writeAction.ToLowerInvariant()}",
                (CatalogFunctions.AcademicYear, CatalogActions.View),
                (CatalogFunctions.Class, CatalogActions.View),
                (CatalogFunctions.AcademicYear, writeAction));

            using var yearsResp = await writer.GetAsync(FeatureTestApi.Years);
            AssertScopeHeaders(yearsResp, "all");
            Assert.Equal(2, ReadIds(await FeatureTestApi.ReadJsonAsync(yearsResp)).Length);

            using var roomsResp = await writer.GetAsync(FeatureTestApi.Classrooms);
            AssertScopeHeaders(roomsResp, "all");
            Assert.Equal(new HashSet<Guid> { roomA, roomB }, ReadIds(await FeatureTestApi.ReadJsonAsync(roomsResp)).ToHashSet());

            using var histDetail = await writer.GetAsync($"{FeatureTestApi.Classrooms}/{roomB}");
            Assert.Equal(HttpStatusCode.OK, histDetail.StatusCode);
        }

        // Split grants across two active roles (CLASS:VIEW in role 1, ACADEMIC_YEAR:UPDATE in role 2) -> AllYears without ACADEMIC_YEAR:VIEW
        var splitUserId = await RegisterAsync(admin, "scope.split.roles");
        var roleView = await CreateRoleAsync(admin, "Split Class View");
        var roleYearWrite = await CreateRoleAsync(admin, "Split Year Update");
        await AssignAsync(admin, splitUserId, roleView);
        await AssignAsync(admin, splitUserId, roleYearWrite);
        await SetGrantAsync(admin, roleView, CatalogFunctions.Class, CatalogActions.View);
        await SetGrantAsync(admin, roleYearWrite, CatalogFunctions.AcademicYear, CatalogActions.Update);

        using (var splitClient = OpenClient(fixture))
        {
            await AuthenticateAsync(splitClient, "scope.split.roles");
            using var roomsResp = await splitClient.GetAsync(FeatureTestApi.Classrooms);
            AssertScopeHeaders(roomsResp, "all");
            Assert.Equal(new HashSet<Guid> { roomA, roomB }, ReadIds(await FeatureTestApi.ReadJsonAsync(roomsResp)).ToHashSet());

            // Inactivating only the membership to the ACADEMIC_YEAR:UPDATE role restricts the session while the role stays active
            using (var db = OpenCatalogConnection(fixture))
                Assert.Equal(1, Execute(db, "UPDATE [AccessUserRole] SET Status = 'Inactive' WHERE RoleId = @target", roleYearWrite));

            using (var inactiveMembershipResp = await splitClient.GetAsync(FeatureTestApi.Classrooms))
            {
                AssertScopeHeaders(inactiveMembershipResp, CurrentMarker(yearA));
                Assert.Equal([roomA], ReadIds(await FeatureTestApi.ReadJsonAsync(inactiveMembershipResp)));
            }

            // Reactivating the membership restores AllYears; inactivating the role itself then restricts the same session to CurrentOnly(A)
            using (var db = OpenCatalogConnection(fixture))
                Assert.Equal(1, Execute(db, "UPDATE [AccessUserRole] SET Status = 'Active' WHERE RoleId = @target", roleYearWrite));

            using (var restoredResp = await splitClient.GetAsync(FeatureTestApi.Classrooms))
            {
                AssertScopeHeaders(restoredResp, "all");
                Assert.Equal(new HashSet<Guid> { roomA, roomB }, ReadIds(await FeatureTestApi.ReadJsonAsync(restoredResp)).ToHashSet());
            }

            using (var db = OpenCatalogConnection(fixture))
                Assert.Equal(1, Execute(db, "UPDATE [Roles] SET Status = 'Inactive' WHERE Id = @target", roleYearWrite));

            using var restrictedResp = await splitClient.GetAsync(FeatureTestApi.Classrooms);
            AssertScopeHeaders(restrictedResp, CurrentMarker(yearA));
            Assert.Equal([roomA], ReadIds(await FeatureTestApi.ReadJsonAsync(restrictedResp)));
        }

        // Independent CLASS:VIEW without ACADEMIC_YEAR:VIEW succeeds for current year and still denies academic-year sort
        using (var classOnly = await CreateScopedClientAsync(
            fixture, admin, "scope.class.only", (CatalogFunctions.Class, CatalogActions.View)))
        {
            using var roomsResp = await classOnly.GetAsync(FeatureTestApi.Classrooms);
            AssertScopeHeaders(roomsResp, CurrentMarker(yearA));
            Assert.Equal([roomA], ReadIds(await FeatureTestApi.ReadJsonAsync(roomsResp)));

            using var deniedSort = await classOnly.GetAsync($"{FeatureTestApi.Classrooms}/paged?sort=academic-year-asc");
            await AssertProblemAsync(deniedSort, HttpStatusCode.Forbidden, "forbidden");
        }

        // Caller with ACADEMIC_YEAR:UPDATE but missing CLASS:VIEW is still forbidden on classrooms
        using (var missingOp = await CreateScopedClientAsync(
            fixture, admin, "scope.missing.op", (CatalogFunctions.AcademicYear, CatalogActions.Update)))
        {
            using var denied = await missingOp.GetAsync(FeatureTestApi.Classrooms);
            await AssertProblemAsync(denied, HttpStatusCode.Forbidden, "forbidden");
        }

        // Administrator role without any ACADEMIC_YEAR write grants is restricted to CurrentOnly(A)
        var adminRoleId = fixture.AdministratorId();
        await SetGrantAsync(admin, adminRoleId, CatalogFunctions.AcademicYear, CatalogActions.Create, enabled: false);
        await SetGrantAsync(admin, adminRoleId, CatalogFunctions.AcademicYear, CatalogActions.Update, enabled: false);
        await SetGrantAsync(admin, adminRoleId, CatalogFunctions.AcademicYear, CatalogActions.Delete, enabled: false);

        using (var adminRooms = await admin.GetAsync(FeatureTestApi.Classrooms))
        {
            AssertScopeHeaders(adminRooms, CurrentMarker(yearA));
            Assert.Equal([roomA], ReadIds(await FeatureTestApi.ReadJsonAsync(adminRooms)));
        }

        using (var adminHistYear = await admin.GetAsync($"{FeatureTestApi.Years}/{yearB}"))
            await AssertProblemAsync(adminHistYear, HttpStatusCode.NotFound, "resource_not_found");
    }

    [Fact]
    public async Task Existing_session_reflects_grant_loss_and_current_year_designation_switch()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();

        var yearA = await CreateYearAsync(admin, "2026-2027", "2026-09-01", "2027-05-31", isCurrent: true);
        var yearB = await CreateYearAsync(admin, "2025-2026", "2025-09-01", "2026-05-31", isCurrent: false);
        var div = await FeatureTestApi.CreateDivisionAsync(admin, "Ấu Nhi");
        var roomA = await CreateClassroomAsync(admin, yearA, "A-01", "Room A", div);
        var roomB = await CreateClassroomAsync(admin, yearB, "B-01", "Room B", div);

        var userId = await RegisterAsync(admin, "scope.dynamic");
        var roleId = await CreateRoleAsync(admin, "Dynamic Scope Role");
        await AssignAsync(admin, userId, roleId);
        await SetGrantAsync(admin, roleId, CatalogFunctions.AcademicYear, CatalogActions.View);
        await SetGrantAsync(admin, roleId, CatalogFunctions.Class, CatalogActions.View);
        await SetGrantAsync(admin, roleId, CatalogFunctions.AcademicYear, CatalogActions.Update);

        using var session = OpenClient(fixture);
        await AuthenticateAsync(session, "scope.dynamic");

        // Initially unrestricted
        using (var before = await session.GetAsync(FeatureTestApi.Classrooms))
        {
            AssertScopeHeaders(before, "all");
            Assert.Equal(2, ReadIds(await FeatureTestApi.ReadJsonAsync(before)).Length);
        }

        // Revoke ACADEMIC_YEAR:UPDATE -> same session immediately narrows to yearA
        await SetGrantAsync(admin, roleId, CatalogFunctions.AcademicYear, CatalogActions.Update, enabled: false);

        using (var afterLoss = await session.GetAsync(FeatureTestApi.Classrooms))
        {
            AssertScopeHeaders(afterLoss, CurrentMarker(yearA));
            Assert.Equal([roomA], ReadIds(await FeatureTestApi.ReadJsonAsync(afterLoss)));
        }

        using (var deniedB = await session.GetAsync($"{FeatureTestApi.Classrooms}/{roomB}"))
            await AssertProblemAsync(deniedB, HttpStatusCode.NotFound, "resource_not_found");

        // Switch current designation from yearA to yearB -> same session immediately switches to yearB
        using (var switchResp = await admin.PutAsJsonAsync($"{FeatureTestApi.Years}/{yearB}", new
        {
            name = "2025-2026", startDate = "2025-09-01", endDate = "2026-05-31", isCurrent = true
        }))
            Assert.Equal(HttpStatusCode.OK, switchResp.StatusCode);

        using (var afterSwitch = await session.GetAsync(FeatureTestApi.Classrooms))
        {
            AssertScopeHeaders(afterSwitch, CurrentMarker(yearB));
            Assert.Equal([roomB], ReadIds(await FeatureTestApi.ReadJsonAsync(afterSwitch)));
        }

        using (var deniedA = await session.GetAsync($"{FeatureTestApi.Classrooms}/{roomA}"))
            await AssertProblemAsync(deniedA, HttpStatusCode.NotFound, "resource_not_found");
        using (var allowedB = await session.GetAsync($"{FeatureTestApi.Classrooms}/{roomB}"))
            Assert.Equal(HttpStatusCode.OK, allowedB.StatusCode);
        using (var deniedYearA = await session.GetAsync($"{FeatureTestApi.Years}/{yearA}"))
            await AssertProblemAsync(deniedYearA, HttpStatusCode.NotFound, "resource_not_found");
        using (var allowedYearB = await session.GetAsync($"{FeatureTestApi.Years}/{yearB}"))
            Assert.Equal(HttpStatusCode.OK, allowedYearB.StatusCode);
    }

    [Fact]
    public async Task Missing_current_designation_fails_restricted_reads_but_allows_unrestricted_reads()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();

        var yearB = await CreateYearAsync(admin, "2025-2026", "2025-09-01", "2026-05-31", isCurrent: false);
        var div = await FeatureTestApi.CreateDivisionAsync(admin, "Thiếu Nhi");
        var roomB = await CreateClassroomAsync(admin, yearB, "B-01", "Room B", div);

        using var restricted = await CreateScopedClientAsync(
            fixture, admin, "nocurrent.restricted",
            (CatalogFunctions.AcademicYear, CatalogActions.View),
            (CatalogFunctions.Class, CatalogActions.View));

        using var unrestricted = await CreateScopedClientAsync(
            fixture, admin, "nocurrent.manager",
            (CatalogFunctions.AcademicYear, CatalogActions.View),
            (CatalogFunctions.AcademicYear, CatalogActions.Update),
            (CatalogFunctions.Class, CatalogActions.View));

        foreach (var path in new[]
        {
            FeatureTestApi.Years,
            $"{FeatureTestApi.Years}/paged?page=1&pageSize=10",
            $"{FeatureTestApi.Years}/current",
            $"{FeatureTestApi.Years}/{yearB}",
            FeatureTestApi.Classrooms,
            $"{FeatureTestApi.Classrooms}?academicYearId={yearB}",
            $"{FeatureTestApi.Classrooms}/paged?page=1&pageSize=10",
            $"{FeatureTestApi.Classrooms}/paged?academicYearId={yearB}&q=Room&page=1&pageSize=10",
            $"{FeatureTestApi.Classrooms}/{roomB}"
        })
        {
            using var resp = await restricted.GetAsync(path);
            await AssertProblemAsync(resp, HttpStatusCode.NotFound, NotSelectedCode);
            Assert.False(resp.Headers.Contains(ScopeHeader));
        }

        // Unrestricted reads succeed without a current designation (except /academic-years/current itself)
        using (var yearsResp = await unrestricted.GetAsync(FeatureTestApi.Years))
        {
            AssertScopeHeaders(yearsResp, "all");
            Assert.Equal([yearB], ReadIds(await FeatureTestApi.ReadJsonAsync(yearsResp)));
        }

        using (var roomsResp = await unrestricted.GetAsync($"{FeatureTestApi.Classrooms}/paged?page=1&pageSize=10"))
        {
            AssertScopeHeaders(roomsResp, "all");
            var page = await FeatureTestApi.ReadJsonAsync(roomsResp);
            Assert.Equal(1, page.GetProperty("totalCount").GetInt64());
            Assert.Equal([roomB], ReadIds(page.GetProperty("items")));
        }

        using (var roomDetail = await unrestricted.GetAsync($"{FeatureTestApi.Classrooms}/{roomB}"))
            Assert.Equal(HttpStatusCode.OK, roomDetail.StatusCode);

        using (var currentLookup = await unrestricted.GetAsync($"{FeatureTestApi.Years}/current"))
            await AssertProblemAsync(currentLookup, HttpStatusCode.NotFound, NotSelectedCode);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Scope_resolution_failure_returns_safe_unavailable_outcome_without_rows(bool storageBusy)
    {
        const string scopeFailureMarker = "scope-resolution-internal-secret";
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();

        var yearA = await CreateYearAsync(admin, "2026-2027", "2026-09-01", "2027-05-31", isCurrent: true);
        var yearB = await CreateYearAsync(admin, "2025-2026", "2025-09-01", "2026-05-31", isCurrent: false);
        var div = await FeatureTestApi.CreateDivisionAsync(admin, "Thiếu Nhi");
        var roomA = await CreateClassroomAsync(admin, yearA, "A-01", "Room Alpha", div);
        await CreateClassroomAsync(admin, yearB, "B-01", "Room Beta", div);
        var catechist = await FeatureTestApi.CreatePersonIdAsync(admin, "catechists", "An");
        await FeatureTestApi.AddAssignmentAsync(admin, yearA, roomA, catechist);

        using var baseline = await CreateScopedClientAsync(
            fixture, admin, storageBusy ? "scope.busy" : "scope.error",
            (CatalogFunctions.AcademicYear, CatalogActions.View),
            (CatalogFunctions.Class, CatalogActions.View),
            (CatalogFunctions.CatechistAssignment, CatalogActions.View));

        using (var ok = await baseline.GetAsync(FeatureTestApi.Classrooms))
            AssertScopeHeaders(ok, CurrentMarker(yearA));

        var token = baseline.DefaultRequestHeaders.Authorization!.Parameter!;
        Func<Exception> failure = storageBusy
            ? () => new CatalogException("storage_busy")
            : () => new InvalidOperationException(scopeFailureMarker);
        var expectedStatus = storageBusy ? HttpStatusCode.ServiceUnavailable : HttpStatusCode.InternalServerError;
        var expectedCode = storageBusy ? "storage_busy" : "server_error";

        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            ReplacePolicyReaderWithScopeFailure(services, failure)));
        using var failing = OpenClient(host);
        UseBearer(failing, token);

        foreach (var path in new[]
        {
            FeatureTestApi.Years,
            $"{FeatureTestApi.Years}/paged?page=1&pageSize=10",
            $"{FeatureTestApi.Years}/{yearA}",
            FeatureTestApi.Classrooms,
            $"{FeatureTestApi.Classrooms}/paged?page=1&pageSize=10",
            $"{FeatureTestApi.Classrooms}/{roomA}",
            "/api/catalog/catechist-assignments",
            $"{FeatureTestApi.Years}/{yearA}/catechist-assignments"
        })
        {
            using var resp = await failing.GetAsync(path);
            await AssertProblemAsync(
                resp, expectedStatus, expectedCode,
                scopeFailureMarker, "2026-2027", "2025-2026", "Room Alpha", "Room Beta", "A-01", "B-01");
            Assert.False(resp.Headers.Contains(ScopeHeader));
        }
    }

    [Fact]
    public async Task Current_year_lookup_lock_timeout_returns_storage_busy_without_rows_for_restricted_caller()
    {
        using var fixture = new CatalogApiFactory(recordSqlExceptions: true);
        using var admin = fixture.CreateAuthorizedClient();

        var yearA = await CreateYearAsync(admin, "2026-2027", "2026-09-01", "2027-05-31", isCurrent: true);
        var yearB = await CreateYearAsync(admin, "2025-2026", "2025-09-01", "2026-05-31", isCurrent: false);
        var div = await FeatureTestApi.CreateDivisionAsync(admin, "Thiếu Nhi");
        var roomA = await CreateClassroomAsync(admin, yearA, "A-01", "Room Alpha", div);
        await CreateClassroomAsync(admin, yearB, "B-01", "Room Beta", div);

        using var restricted = await CreateScopedClientAsync(
            fixture, admin, "scope.locktimeout",
            (CatalogFunctions.Class, CatalogActions.View));

        using (var blocker = OpenCatalogConnection(fixture))
        using (var transaction = blocker.BeginTransaction(IsolationLevel.ReadCommitted))
        {
            using (var schema = blocker.CreateCommand())
            {
                schema.Transaction = transaction;
                schema.CommandText = "ALTER TABLE dbo.AcademicYears ADD [FixtureScopeReadBlock] int NULL;";
                schema.ExecuteNonQuery();
            }

            using var blocked = await restricted.GetAsync(FeatureTestApi.Classrooms);
            await AssertProblemAsync(
                blocked, HttpStatusCode.ServiceUnavailable, "storage_busy",
                "Room Alpha", "Room Beta", "A-01", "B-01");
            Assert.False(blocked.Headers.Contains(ScopeHeader));
            Assert.Contains(fixture.WriteSignals, signal => signal.SqlErrorNumber == 1222);
            transaction.Rollback();
        }

        using var recovered = await restricted.GetAsync(FeatureTestApi.Classrooms);
        AssertScopeHeaders(recovered, CurrentMarker(yearA));
        Assert.Equal([roomA], ReadIds(await FeatureTestApi.ReadJsonAsync(recovered)));
    }

    internal static void ReplacePolicyReaderWithScopeFailure(
        IServiceCollection services, Func<Exception> failureFactory)
    {
        var descriptor = services.Single(service => service.ServiceType == typeof(IAccessPolicyReader));
        services.Remove(descriptor);
        services.AddScoped<IAccessPolicyReader>(sp =>
        {
            var inner = descriptor.ImplementationType is not null
                ? (IAccessPolicyReader)ActivatorUtilities.CreateInstance(sp, descriptor.ImplementationType)
                : descriptor.ImplementationFactory is not null
                    ? (IAccessPolicyReader)descriptor.ImplementationFactory(sp)
                    : (IAccessPolicyReader)descriptor.ImplementationInstance!;
            return new FailingScopePolicyReader(inner, failureFactory);
        });
    }

    private sealed class FailingScopePolicyReader(
        IAccessPolicyReader inner, Func<Exception> failureFactory) : IAccessPolicyReader
    {
        public Task<bool> IsAdministratorAsync(Guid accountId, CancellationToken ct) =>
            inner.IsAdministratorAsync(accountId, ct);

        public Task<bool> HasGrantAsync(Guid accountId, string function, string action, CancellationToken ct) =>
            inner.HasGrantAsync(accountId, function, action, ct);

        public Task<bool> HasAnyGrantAsync(
            Guid accountId, string function, IReadOnlyCollection<string> actions, CancellationToken ct) =>
            Task.FromException<bool>(failureFactory());
    }

    internal static string CurrentMarker(Guid academicYearId)
    {
        var bytes = Encoding.UTF8.GetBytes(academicYearId.ToString("D"));
        return $"current-{Convert.ToHexStringLower(SHA256.HashData(bytes))}";
    }

    internal static void AssertScopeHeaders(HttpResponseMessage response, string expectedScope)
    {
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.TryGetValues(ScopeHeader, out var values), $"Missing {ScopeHeader} header.");
        Assert.Equal(expectedScope, Assert.Single(values));
        Assert.True(response.Headers.CacheControl?.NoStore, "Scoped read must include Cache-Control: no-store.");
    }

    internal static async Task<Guid> CreateYearAsync(
        HttpClient admin, string name, string startDate, string endDate, bool isCurrent)
    {
        using var response = await admin.PostAsJsonAsync(FeatureTestApi.Years, new
        {
            name, startDate, endDate, isCurrent
        });
        await FeatureTestApi.RequireAsync(response, HttpStatusCode.Created, $"Create year {name}");
        return (await FeatureTestApi.ReadJsonAsync(response)).GetProperty("id").GetGuid();
    }

    internal static async Task<Guid> CreateClassroomAsync(
        HttpClient admin, Guid academicYearId, string classCode, string name, Guid divisionId)
    {
        using var response = await admin.PostAsJsonAsync(FeatureTestApi.Classrooms, new
        {
            academicYearId, classCode, name, divisionId
        });
        await FeatureTestApi.RequireAsync(response, HttpStatusCode.Created, $"Create classroom {classCode}");
        return (await FeatureTestApi.ReadJsonAsync(response)).GetProperty("id").GetGuid();
    }

    internal static async Task<HttpClient> CreateScopedClientAsync(
        CatalogApiFactory fixture,
        HttpClient admin,
        string username,
        params (string Function, string Action)[] grants)
    {
        var userId = await RegisterAsync(admin, username);
        var roleId = await CreateRoleAsync(admin, $"Role {username}");
        await AssignAsync(admin, userId, roleId);
        foreach (var (function, action) in grants)
            await SetGrantAsync(admin, roleId, function, action);

        var client = OpenClient(fixture);
        try
        {
            await AuthenticateAsync(client, username);
            return client;
        }
        catch
        {
            client.Dispose();
            throw;
        }
    }

    internal static Guid[] ReadIds(JsonElement array) =>
        array.EnumerateArray().Select(item => item.GetProperty("id").GetGuid()).ToArray();
}
