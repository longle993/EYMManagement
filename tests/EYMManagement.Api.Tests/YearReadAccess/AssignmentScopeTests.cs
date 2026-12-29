using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EYMManagement.Api.Tests.Acceptance;
using EYMManagement.Application.Access;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;
using static EYMManagement.Api.Tests.YearReadAccess.YearReadScopeTests;

namespace EYMManagement.Api.Tests.YearReadAccess;

public sealed class AssignmentScopeTests
{
    private const string ScopedAssignments = "/api/catalog/catechist-assignments";

    [Fact]
    public async Task Implicit_and_explicit_assignment_routes_enforce_scope_filters_and_independent_grants()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();

        var yearA = await CreateYearAsync(admin, "2026-2027", "2026-09-01", "2027-05-31", isCurrent: true);
        var yearB = await CreateYearAsync(admin, "2025-2026", "2025-09-01", "2026-05-31", isCurrent: false);
        var emptyYear = await CreateYearAsync(admin, "2024-2025", "2024-09-01", "2025-05-31", isCurrent: false);
        var div = await FeatureTestApi.CreateDivisionAsync(admin, "Thiếu Nhi");

        var roomA1 = await CreateClassroomAsync(admin, yearA, "A-01", "Room A1", div);
        var roomA2 = await CreateClassroomAsync(admin, yearA, "A-02", "Room A2", div);
        var roomB1 = await CreateClassroomAsync(admin, yearB, "B-01", "Room B1", div);

        var firstCat = await FeatureTestApi.CreatePersonIdAsync(admin, "catechists", "An");
        var secondCat = await FeatureTestApi.CreatePersonIdAsync(admin, "catechists", "An");
        var orderedCats = new[] { firstCat, secondCat }
            .OrderBy(id => id.ToString("D"), StringComparer.Ordinal)
            .ToArray();
        var catLow = orderedCats[0];
        var catHigh = orderedCats[1];
        await FeatureTestApi.AddAssignmentAsync(admin, yearA, roomA1, catHigh);
        await FeatureTestApi.AddAssignmentAsync(admin, yearA, roomA1, catLow);
        await FeatureTestApi.AddAssignmentAsync(admin, yearA, roomA2, catLow);
        await FeatureTestApi.AddAssignmentAsync(admin, yearB, roomB1, catLow);
        var unknown = Guid.NewGuid();
        var expectedYearA = new[]
        {
            (yearA, roomA1, catLow),
            (yearA, roomA1, catHigh),
            (yearA, roomA2, catLow)
        };
        var expectedAll = expectedYearA.Concat([(yearB, roomB1, catLow)]).ToArray();

        // Restricted caller has ONLY CATECHIST_ASSIGNMENT:VIEW (no ACADEMIC_YEAR, CLASS, or CATECHIST view)
        using var restricted = await CreateScopedClientAsync(
            fixture, admin, "assign.restricted",
            (CatalogFunctions.CatechistAssignment, CatalogActions.View));

        // Unrestricted caller has CATECHIST_ASSIGNMENT:VIEW + ACADEMIC_YEAR:CREATE (still no ACADEMIC_YEAR:VIEW)
        using var manager = await CreateScopedClientAsync(
            fixture, admin, "assign.manager",
            (CatalogFunctions.CatechistAssignment, CatalogActions.View),
            (CatalogFunctions.AcademicYear, CatalogActions.Create));

        var currentMarker = CurrentMarker(yearA);

        // Implicit collection: restricted sees only current year A in stable canonical tuple order
        using (var resp = await restricted.GetAsync(ScopedAssignments))
        {
            AssertScopeHeaders(resp, currentMarker);
            Assert.Equal(expectedYearA, ReadPairs(await FeatureTestApi.ReadJsonAsync(resp)));
        }

        // Implicit collection with catechistId filter excludes historical year B
        using (var resp = await restricted.GetAsync($"{ScopedAssignments}?catechistId={catLow}"))
        {
            AssertScopeHeaders(resp, currentMarker);
            Assert.Equal(
                [(yearA, roomA1, catLow), (yearA, roomA2, catLow)],
                ReadPairs(await FeatureTestApi.ReadJsonAsync(resp)));
        }

        // Implicit collection with historical classroomId vs unknown classroomId both return empty
        foreach (var roomFilter in new[] { roomB1, unknown })
        {
            using var resp = await restricted.GetAsync($"{ScopedAssignments}?classroomId={roomFilter}");
            AssertScopeHeaders(resp, currentMarker);
            Assert.Empty(ReadPairs(await FeatureTestApi.ReadJsonAsync(resp)));
        }

        // Implicit collection: unrestricted sees all years (A + B) in stable order and can filter by historical classroom
        using (var resp = await manager.GetAsync(ScopedAssignments))
        {
            AssertScopeHeaders(resp, "all");
            Assert.Equal(expectedAll, ReadPairs(await FeatureTestApi.ReadJsonAsync(resp)));
        }

        using (var resp = await manager.GetAsync($"{ScopedAssignments}?classroomId={roomB1}"))
        {
            AssertScopeHeaders(resp, "all");
            Assert.Equal([(yearB, roomB1, catLow)], ReadPairs(await FeatureTestApi.ReadJsonAsync(resp)));
        }

        // Explicit year routes for restricted caller: current year succeeds in stable order; historical & unknown both return 404 resource_not_found
        using (var listA = await restricted.GetAsync(FeatureTestApi.Assignments(yearA)))
        {
            AssertScopeHeaders(listA, currentMarker);
            Assert.Equal(expectedYearA, ReadPairs(await FeatureTestApi.ReadJsonAsync(listA)));
        }

        (Guid YearId, Guid ClassroomId, Guid CatechistId)[] page1Items;
        using (var page1 = await restricted.GetAsync($"{FeatureTestApi.Assignments(yearA)}/paged?page=1&pageSize=2"))
        {
            AssertScopeHeaders(page1, currentMarker);
            var body = await FeatureTestApi.ReadJsonAsync(page1);
            Assert.Equal(3, body.GetProperty("totalCount").GetInt64());
            page1Items = ReadPairs(body.GetProperty("items"));
            Assert.Equal(expectedYearA[..2], page1Items);
        }

        using (var page2 = await restricted.GetAsync($"{FeatureTestApi.Assignments(yearA)}/paged?page=2&pageSize=2"))
        {
            AssertScopeHeaders(page2, currentMarker);
            var body = await FeatureTestApi.ReadJsonAsync(page2);
            Assert.Equal(3, body.GetProperty("totalCount").GetInt64());
            var page2Items = ReadPairs(body.GetProperty("items"));
            Assert.Equal(expectedYearA[2..], page2Items);
            Assert.Equal(expectedYearA, page1Items.Concat(page2Items).ToArray());
        }

        foreach (var deniedYear in new[] { yearB, emptyYear, unknown })
        {
            using var listDenied = await restricted.GetAsync(FeatureTestApi.Assignments(deniedYear));
            await AssertProblemAsync(listDenied, HttpStatusCode.NotFound, "resource_not_found");

            using var pageDenied = await restricted.GetAsync($"{FeatureTestApi.Assignments(deniedYear)}/paged?page=1&pageSize=10");
            await AssertProblemAsync(pageDenied, HttpStatusCode.NotFound, "resource_not_found");
        }

        // Explicit year routes for unrestricted caller: B and emptyYear succeed with marker "all"; unknown returns 404
        using (var listB = await manager.GetAsync(FeatureTestApi.Assignments(yearB)))
        {
            AssertScopeHeaders(listB, "all");
            Assert.Equal([(yearB, roomB1, catLow)], ReadPairs(await FeatureTestApi.ReadJsonAsync(listB)));
        }

        using (var listEmpty = await manager.GetAsync(FeatureTestApi.Assignments(emptyYear)))
        {
            AssertScopeHeaders(listEmpty, "all");
            Assert.Empty(ReadPairs(await FeatureTestApi.ReadJsonAsync(listEmpty)));
        }

        using (var unknownExplicit = await manager.GetAsync(FeatureTestApi.Assignments(unknown)))
            await AssertProblemAsync(unknownExplicit, HttpStatusCode.NotFound, "resource_not_found");

        // Authorization and malformed filter checks on implicit route
        using (var anonymous = OpenClient(fixture))
        using (var anonResp = await anonymous.GetAsync(ScopedAssignments))
            await AssertProblemAsync(anonResp, HttpStatusCode.Unauthorized, "unauthenticated");

        using (var noGrant = await CreateScopedClientAsync(
            fixture, admin, "assign.denied", (CatalogFunctions.AcademicYear, CatalogActions.Update)))
        using (var deniedResp = await noGrant.GetAsync(ScopedAssignments))
            await AssertProblemAsync(deniedResp, HttpStatusCode.Forbidden, "forbidden");

        foreach (var bad in new[]
        {
            $"{ScopedAssignments}?classroomId=bad",
            $"{ScopedAssignments}?classroomId={Guid.Empty}",
            $"{ScopedAssignments}?catechistId={catLow}&catechistId={catHigh}"
        })
        {
            using var badResp = await restricted.GetAsync(bad);
            Assert.Equal(HttpStatusCode.BadRequest, badResp.StatusCode);
        }
    }

    [Fact]
    public async Task Assignments_reflect_grant_loss_designation_switch_and_missing_current_year()
    {
        using var fixture = new CatalogApiFactory();
        using var admin = fixture.CreateAuthorizedClient();

        var yearA = await CreateYearAsync(admin, "2026-2027", "2026-09-01", "2027-05-31", isCurrent: false);
        var yearB = await CreateYearAsync(admin, "2025-2026", "2025-09-01", "2026-05-31", isCurrent: false);
        var div = await FeatureTestApi.CreateDivisionAsync(admin, "Ấu Nhi");
        var roomA = await CreateClassroomAsync(admin, yearA, "A-01", "Room A", div);
        var roomB = await CreateClassroomAsync(admin, yearB, "B-01", "Room B", div);
        var cat = await FeatureTestApi.CreatePersonIdAsync(admin, "catechists", "Minh");
        await FeatureTestApi.AddAssignmentAsync(admin, yearA, roomA, cat);
        await FeatureTestApi.AddAssignmentAsync(admin, yearB, roomB, cat);

        var userId = await RegisterAsync(admin, "assign.lifecycle");
        var roleId = await CreateRoleAsync(admin, "Assignment Lifecycle");
        await AssignAsync(admin, userId, roleId);
        await SetGrantAsync(admin, roleId, CatalogFunctions.CatechistAssignment, CatalogActions.View);

        using var client = OpenClient(fixture);
        await AuthenticateAsync(client, "assign.lifecycle");

        // No current year designated: restricted caller gets 404 current_academic_year_not_selected
        foreach (var path in new[]
        {
            ScopedAssignments,
            FeatureTestApi.Assignments(yearA),
            $"{FeatureTestApi.Assignments(yearA)}/paged?page=1&pageSize=10"
        })
        {
            using var resp = await client.GetAsync(path);
            await AssertProblemAsync(resp, HttpStatusCode.NotFound, NotSelectedCode);
            Assert.False(resp.Headers.Contains(ScopeHeader));
        }

        // Grant ACADEMIC_YEAR:UPDATE -> unrestricted caller succeeds even without a current designation
        await SetGrantAsync(admin, roleId, CatalogFunctions.AcademicYear, CatalogActions.Update);
        using (var unrestricted = await client.GetAsync(ScopedAssignments))
        {
            AssertScopeHeaders(unrestricted, "all");
            Assert.Equal(2, ReadPairs(await FeatureTestApi.ReadJsonAsync(unrestricted)).Length);
        }

        // Designate yearA as current, then revoke ACADEMIC_YEAR:UPDATE -> narrows to yearA
        using (var designateA = await admin.PutAsJsonAsync($"{FeatureTestApi.Years}/{yearA}", new
        {
            name = "2026-2027", startDate = "2026-09-01", endDate = "2027-05-31", isCurrent = true
        }))
            Assert.Equal(HttpStatusCode.OK, designateA.StatusCode);

        await SetGrantAsync(admin, roleId, CatalogFunctions.AcademicYear, CatalogActions.Update, enabled: false);

        using (var onlyA = await client.GetAsync(ScopedAssignments))
        {
            AssertScopeHeaders(onlyA, CurrentMarker(yearA));
            Assert.Equal([(yearA, roomA, cat)], ReadPairs(await FeatureTestApi.ReadJsonAsync(onlyA)));
        }

        using (var deniedB = await client.GetAsync(FeatureTestApi.Assignments(yearB)))
            await AssertProblemAsync(deniedB, HttpStatusCode.NotFound, "resource_not_found");

        // Switch designation from yearA to yearB -> shifts immediately to yearB
        using (var designateB = await admin.PutAsJsonAsync($"{FeatureTestApi.Years}/{yearB}", new
        {
            name = "2025-2026", startDate = "2025-09-01", endDate = "2026-05-31", isCurrent = true
        }))
            Assert.Equal(HttpStatusCode.OK, designateB.StatusCode);

        using (var onlyB = await client.GetAsync(ScopedAssignments))
        {
            AssertScopeHeaders(onlyB, CurrentMarker(yearB));
            Assert.Equal([(yearB, roomB, cat)], ReadPairs(await FeatureTestApi.ReadJsonAsync(onlyB)));
        }

        using (var deniedA = await client.GetAsync(FeatureTestApi.Assignments(yearA)))
            await AssertProblemAsync(deniedA, HttpStatusCode.NotFound, "resource_not_found");
    }

    [Fact]
    public async Task OpenApi_documents_implicit_assignments_and_year_scope_headers_on_scoped_reads()
    {
        using var fixture = new CatalogApiFactory(environment: "Development");
        using var client = OpenClient(fixture);
        using var response = await client.GetAsync("/openapi/v1.json");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var document = await FeatureTestApi.ReadJsonAsync(response);
        var paths = document.GetProperty("paths");

        // Implicit collection endpoint (TC-07)
        Assert.True(paths.TryGetProperty(ScopedAssignments, out var implicitPath), $"Missing OpenAPI path {ScopedAssignments}.");
        var implicitGet = implicitPath.GetProperty("get");
        var paramNames = implicitGet.GetProperty("parameters").EnumerateArray()
            .Select(p => p.GetProperty("name").GetString()!).Order(StringComparer.Ordinal).ToArray();
        Assert.Equal(["catechistId", "classroomId"], paramNames);
        var responses = implicitGet.GetProperty("responses");
        foreach (var status in new[] { "200", "400", "401", "403", "404", "503" })
            Assert.True(responses.TryGetProperty(status, out _), $"Missing status {status} on {ScopedAssignments}.");

        // Scoped read endpoints document EYM-Year-Scope and Cache-Control headers on 200 (TC-10)
        foreach (var path in new[]
        {
            FeatureTestApi.Years,
            $"{FeatureTestApi.Years}/paged",
            FeatureTestApi.Classrooms,
            $"{FeatureTestApi.Classrooms}/paged",
            "/api/catalog/classrooms/export/templates/{templateId}/workbook",
            ScopedAssignments,
            "/api/catalog/academic-years/{academicYearId}/catechist-assignments",
            "/api/catalog/academic-years/{academicYearId}/catechist-assignments/paged"
        })
        {
            var okHeaders = paths.GetProperty(path).GetProperty("get")
                .GetProperty("responses").GetProperty("200").GetProperty("headers");
            Assert.True(okHeaders.TryGetProperty(ScopeHeader, out _), $"Missing {ScopeHeader} header in OpenAPI for {path}.");
            Assert.True(okHeaders.TryGetProperty("Cache-Control", out _), $"Missing Cache-Control header in OpenAPI for {path}.");
        }
    }

    private static (Guid YearId, Guid ClassroomId, Guid CatechistId)[] ReadPairs(JsonElement array) =>
        array.EnumerateArray().Select(item => (
            item.GetProperty("academicYearId").GetGuid(),
            item.GetProperty("classroomId").GetGuid(),
            item.GetProperty("catechistId").GetGuid())).ToArray();
}
