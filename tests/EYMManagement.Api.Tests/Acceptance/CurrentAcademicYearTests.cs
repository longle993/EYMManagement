using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Xml.Linq;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.WorkbookFixture;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class CurrentAcademicYearTests
{
    private const string Years = "/api/catalog/academic-years";
    private const string CurrentYear = "/api/catalog/academic-years/current";
    private const string ClassroomsPath = "/api/catalog/classrooms";
    private const string DivisionsPath = "/api/catalog/divisions";
    private const string LessonSchedulesPath = "/api/catalog/lesson-schedules";
    private const string OpenApiDocument = "/openapi/v1.json";

    private const string NotSelectedCode = "current_academic_year_not_selected";
    private const string NotSelectedTitle = "Select a current academic year first.";
    private const string RequiresReplacementCode = "current_academic_year_requires_replacement";
    private const string RequiresReplacementTitle = "Select a replacement current academic year first.";

    [Fact]
    public async Task Current_lookup_returns_not_selected_problem_until_designated_and_projects_isCurrent_everywhere()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();

        using var initial = await client.GetAsync(CurrentYear);
        await AssertProblemAsync(initial, HttpStatusCode.NotFound, NotSelectedCode, NotSelectedTitle);

        // Full catalog remains usable before any selection exists.
        var ordinary = await CreateYearAsync(client, "2025-2026", "2025-09-01", "2026-08-31", isCurrent: null);
        Assert.False(ordinary.GetProperty("isCurrent").GetBoolean());

        using var stillUnselected = await client.GetAsync(CurrentYear);
        await AssertProblemAsync(stillUnselected, HttpStatusCode.NotFound, NotSelectedCode, NotSelectedTitle);

        using var createResponse = await client.PostAsJsonAsync(
            Years,
            new { name = "2026-2027", startDate = "2026-09-01", endDate = "2027-08-31", isCurrent = true });
        Assert.Equal(HttpStatusCode.Created, createResponse.StatusCode);
        Assert.NotNull(createResponse.Headers.Location);
        var selected = await createResponse.Content.ReadFromJsonAsync<JsonElement>();
        var selectedId = selected.GetProperty("id").GetGuid();
        Assert.True(selected.GetProperty("isCurrent").GetBoolean());

        using var locationDetail = await client.GetAsync(createResponse.Headers.Location);
        Assert.Equal(HttpStatusCode.OK, locationDetail.StatusCode);
        var detail = await locationDetail.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(selectedId, detail.GetProperty("id").GetGuid());
        Assert.True(detail.GetProperty("isCurrent").GetBoolean());

        using var currentResponse = await client.GetAsync(CurrentYear);
        Assert.Equal(HttpStatusCode.OK, currentResponse.StatusCode);
        var current = await currentResponse.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(selectedId, current.GetProperty("id").GetGuid());
        Assert.Equal("2026-2027", current.GetProperty("name").GetString());
        Assert.Equal("2026-09-01", current.GetProperty("startDate").GetString());
        Assert.Equal("2027-08-31", current.GetProperty("endDate").GetString());
        Assert.True(current.GetProperty("isCurrent").GetBoolean());

        using var listResponse = await client.GetAsync(Years);
        Assert.Equal(HttpStatusCode.OK, listResponse.StatusCode);
        var list = (await listResponse.Content.ReadFromJsonAsync<JsonElement>()).EnumerateArray().ToArray();
        Assert.Equal(2, list.Length);
        Assert.Single(list, item => item.GetProperty("id").GetGuid() == selectedId && item.GetProperty("isCurrent").GetBoolean());
        Assert.Single(list, item => item.GetProperty("id").GetGuid() == ordinary.GetProperty("id").GetGuid() && !item.GetProperty("isCurrent").GetBoolean());

        using var pagedResponse = await client.GetAsync($"{Years}/paged?page=1&pageSize=10");
        Assert.Equal(HttpStatusCode.OK, pagedResponse.StatusCode);
        var page = await pagedResponse.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(2, page.GetProperty("totalCount").GetInt64());
        var pageItems = page.GetProperty("items").EnumerateArray().ToArray();
        Assert.Single(pageItems, item => item.GetProperty("id").GetGuid() == selectedId && item.GetProperty("isCurrent").GetBoolean());
        Assert.Single(pageItems, item => item.GetProperty("id").GetGuid() == ordinary.GetProperty("id").GetGuid() && !item.GetProperty("isCurrent").GetBoolean());
    }

    [Fact]
    public async Task Create_handles_nullable_isCurrent_inputs_malformed_values_and_validation_conflicts()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();

        var initial = await CreateYearAsync(client, "2026-2027", "2026-09-01", "2027-08-31", isCurrent: true);
        var initialId = initial.GetProperty("id").GetGuid();

        // Omitted, null, and false all create ordinary years and preserve the existing current year.
        using (var omitted = await client.PostAsJsonAsync(
            Years, new { name = "2027-2028", startDate = "2027-09-01", endDate = "2028-08-31" }))
        {
            Assert.Equal(HttpStatusCode.Created, omitted.StatusCode);
            Assert.False((await omitted.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("isCurrent").GetBoolean());
        }

        using (var explicitNull = await client.PostAsJsonAsync(
            Years, new { name = "2028-2029", startDate = "2028-09-01", endDate = "2029-08-31", isCurrent = (bool?)null }))
        {
            Assert.Equal(HttpStatusCode.Created, explicitNull.StatusCode);
            Assert.False((await explicitNull.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("isCurrent").GetBoolean());
        }

        using (var explicitFalse = await client.PostAsJsonAsync(
            Years, new { name = "2029-2030", startDate = "2029-09-01", endDate = "2030-08-31", isCurrent = false }))
        {
            Assert.Equal(HttpStatusCode.Created, explicitFalse.StatusCode);
            Assert.False((await explicitFalse.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("isCurrent").GetBoolean());
        }

        Assert.Equal(initialId, (await GetCurrentAsync(client)).GetProperty("id").GetGuid());

        // Malformed isCurrent fails binding and preserves existing state.
        foreach (var raw in new[]
        {
            """{"name":"2030-2031","startDate":"2030-09-01","endDate":"2031-08-31","isCurrent":"true"}""",
            """{"name":"2030-2031","startDate":"2030-09-01","endDate":"2031-08-31","isCurrent":1}"""
        })
        {
            using var content = new StringContent(raw, Encoding.UTF8, "application/json");
            using var bad = await client.PostAsync(Years, content);
            await AssertProblemAsync(bad, HttpStatusCode.BadRequest, "binding_failed");
        }

        // Validation and conflict failures on isCurrent: true preserve the prior selection.
        using (var reversed = await client.PostAsJsonAsync(
            Years, new { name = "2030-2031", startDate = "2031-08-31", endDate = "2030-09-01", isCurrent = true }))
        {
            await AssertProblemAsync(reversed, HttpStatusCode.BadRequest, "validation_failed");
        }

        using (var duplicate = await client.PostAsJsonAsync(
            Years, new { name = "2026-2027", startDate = "2030-09-01", endDate = "2031-08-31", isCurrent = true }))
        {
            await AssertProblemAsync(duplicate, HttpStatusCode.Conflict, "duplicate_name");
        }

        using (var overlap = await client.PostAsJsonAsync(
            Years, new { name = "2026 Overlap", startDate = "2026-10-01", endDate = "2027-07-01", isCurrent = true }))
        {
            await AssertProblemAsync(overlap, HttpStatusCode.Conflict, "overlapping_academic_year");
        }

        Assert.Equal(initialId, (await GetCurrentAsync(client)).GetProperty("id").GetGuid());

        // Creating a valid year with isCurrent: true switches the sole current designation.
        var replacement = await CreateYearAsync(client, "2030-2031", "2030-09-01", "2031-08-31", isCurrent: true);
        var replacementId = replacement.GetProperty("id").GetGuid();
        Assert.True(replacement.GetProperty("isCurrent").GetBoolean());
        Assert.Equal(replacementId, (await GetCurrentAsync(client)).GetProperty("id").GetGuid());

        var oldDetail = await GetYearAsync(client, initialId);
        Assert.False(oldDetail.GetProperty("isCurrent").GetBoolean());
    }

    [Fact]
    public async Task Update_handles_keep_select_switch_and_refuses_direct_clear()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();

        var yearA = await CreateYearAsync(client, "2026-2027", "2026-09-01", "2027-08-31", isCurrent: true);
        var yearB = await CreateYearAsync(client, "2027-2028", "2027-09-01", "2028-08-31", isCurrent: false);
        var idA = yearA.GetProperty("id").GetGuid();
        var idB = yearB.GetProperty("id").GetGuid();

        // Omitted isCurrent preserves current designation on legacy-style edit.
        using (var omitted = await client.PutAsJsonAsync(
            $"{Years}/{idA}", new { name = "2026-2027 Legacy Edit", startDate = "2026-09-02", endDate = "2027-08-30" }))
        {
            Assert.Equal(HttpStatusCode.OK, omitted.StatusCode);
            var body = await omitted.Content.ReadFromJsonAsync<JsonElement>();
            Assert.Equal("2026-2027 Legacy Edit", body.GetProperty("name").GetString());
            Assert.True(body.GetProperty("isCurrent").GetBoolean());
        }

        // Null isCurrent preserves current designation.
        using (var explicitNull = await client.PutAsJsonAsync(
            $"{Years}/{idA}", new { name = "2026-2027 Null Edit", startDate = "2026-09-02", endDate = "2027-08-30", isCurrent = (bool?)null }))
        {
            Assert.Equal(HttpStatusCode.OK, explicitNull.StatusCode);
            Assert.True((await explicitNull.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("isCurrent").GetBoolean());
        }

        // Reselecting already-current year succeeds and keeps it selected.
        using (var reselect = await client.PutAsJsonAsync(
            $"{Years}/{idA}", new { name = "2026-2027 Reselected", startDate = "2026-09-02", endDate = "2027-08-30", isCurrent = true }))
        {
            Assert.Equal(HttpStatusCode.OK, reselect.StatusCode);
            Assert.True((await reselect.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("isCurrent").GetBoolean());
        }

        // Updating non-current year with isCurrent: false succeeds and preserves A as current.
        using (var nonCurrentFalse = await client.PutAsJsonAsync(
            $"{Years}/{idB}", new { name = "2027-2028 Ordinary", startDate = "2027-09-01", endDate = "2028-08-31", isCurrent = false }))
        {
            Assert.Equal(HttpStatusCode.OK, nonCurrentFalse.StatusCode);
            Assert.False((await nonCurrentFalse.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("isCurrent").GetBoolean());
        }

        // Attempting to clear current year directly with isCurrent: false is refused with 409.
        using (var clearAttempt = await client.PutAsJsonAsync(
            $"{Years}/{idA}", new { name = "Attempted Clear", startDate = "2026-09-02", endDate = "2027-08-30", isCurrent = false }))
        {
            await AssertProblemAsync(clearAttempt, HttpStatusCode.Conflict, RequiresReplacementCode, RequiresReplacementTitle);
        }

        var preservedA = await GetYearAsync(client, idA);
        Assert.Equal("2026-2027 Reselected", preservedA.GetProperty("name").GetString());
        Assert.True(preservedA.GetProperty("isCurrent").GetBoolean());

        // Malformed isCurrent fails binding; unknown ID returns 404; overlap conflict preserves A.
        using (var malformed = await client.PutAsync(
            $"{Years}/{idB}",
            new StringContent("""{"name":"Bad","startDate":"2027-09-01","endDate":"2028-08-31","isCurrent":"false"}""", Encoding.UTF8, "application/json")))
        {
            await AssertProblemAsync(malformed, HttpStatusCode.BadRequest, "binding_failed");
        }

        using (var unknown = await client.PutAsJsonAsync(
            $"{Years}/{Guid.NewGuid()}", new { name = "Missing", startDate = "2030-09-01", endDate = "2031-08-31", isCurrent = true }))
        {
            await AssertProblemAsync(unknown, HttpStatusCode.NotFound, "resource_not_found");
        }

        using (var conflict = await client.PutAsJsonAsync(
            $"{Years}/{idB}", new { name = "Overlap", startDate = "2026-10-01", endDate = "2027-07-01", isCurrent = true }))
        {
            await AssertProblemAsync(conflict, HttpStatusCode.Conflict, "overlapping_academic_year");
        }

        Assert.Equal(idA, (await GetCurrentAsync(client)).GetProperty("id").GetGuid());

        // Switching to B via PUT with isCurrent: true replaces A in one save.
        using (var switchToB = await client.PutAsJsonAsync(
            $"{Years}/{idB}", new { name = "2027-2028 Selected", startDate = "2027-09-01", endDate = "2028-08-31", isCurrent = true }))
        {
            Assert.Equal(HttpStatusCode.OK, switchToB.StatusCode);
            var body = await switchToB.Content.ReadFromJsonAsync<JsonElement>();
            Assert.True(body.GetProperty("isCurrent").GetBoolean());
            Assert.Equal("2027-2028 Selected", body.GetProperty("name").GetString());
        }

        Assert.Equal(idB, (await GetCurrentAsync(client)).GetProperty("id").GetGuid());
        Assert.False((await GetYearAsync(client, idA)).GetProperty("isCurrent").GetBoolean());
    }

    [Fact]
    public async Task Delete_refuses_current_year_and_applies_dependency_checks_after_replacement()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();

        var yearWithRoom = await CreateYearAsync(client, "2026-2027", "2026-09-01", "2027-08-31", isCurrent: true);
        var replacement = await CreateYearAsync(client, "2027-2028", "2027-09-01", "2028-08-31", isCurrent: false);
        var yearWithoutRoom = await CreateYearAsync(client, "2028-2029", "2028-09-01", "2029-08-31", isCurrent: false);
        var idWithRoom = yearWithRoom.GetProperty("id").GetGuid();
        var replacementId = replacement.GetProperty("id").GetGuid();
        var idWithoutRoom = yearWithoutRoom.GetProperty("id").GetGuid();

        var division = await FeatureTestApi.CreateDivisionAsync(client, "Delete Guard Division");
        await FeatureTestApi.CreateClassroomAsync(client, idWithRoom, "DG1", division);

        // Deleting the current year is refused with 409 replacement conflict (even when it also has classrooms).
        using (var deleteCurrent = await client.DeleteAsync($"{Years}/{idWithRoom}"))
        {
            await AssertProblemAsync(deleteCurrent, HttpStatusCode.Conflict, RequiresReplacementCode, RequiresReplacementTitle);
        }

        Assert.Equal(idWithRoom, (await GetCurrentAsync(client)).GetProperty("id").GetGuid());

        // Select replacement; former current year with classrooms now hits existing resource_in_use check.
        using (var switchToReplacement = await client.PutAsJsonAsync(
            $"{Years}/{replacementId}", new { name = "2027-2028", startDate = "2027-09-01", endDate = "2028-08-31", isCurrent = true }))
        {
            Assert.Equal(HttpStatusCode.OK, switchToReplacement.StatusCode);
        }

        using (var deleteWithDeps = await client.DeleteAsync($"{Years}/{idWithRoom}"))
        {
            await AssertProblemAsync(deleteWithDeps, HttpStatusCode.Conflict, "resource_in_use");
        }

        // Select yearWithoutRoom, confirm direct delete is refused, then switch back to replacement and delete it.
        using (var switchToEmpty = await client.PutAsJsonAsync(
            $"{Years}/{idWithoutRoom}", new { name = "2028-2029", startDate = "2028-09-01", endDate = "2029-08-31", isCurrent = true }))
        {
            Assert.Equal(HttpStatusCode.OK, switchToEmpty.StatusCode);
        }

        using (var deleteCurrentEmpty = await client.DeleteAsync($"{Years}/{idWithoutRoom}"))
        {
            await AssertProblemAsync(deleteCurrentEmpty, HttpStatusCode.Conflict, RequiresReplacementCode, RequiresReplacementTitle);
        }

        using (var switchBack = await client.PutAsJsonAsync(
            $"{Years}/{replacementId}", new { name = "2027-2028", startDate = "2027-09-01", endDate = "2028-08-31", isCurrent = true }))
        {
            Assert.Equal(HttpStatusCode.OK, switchBack.StatusCode);
        }

        using (var deleteFormerEmpty = await client.DeleteAsync($"{Years}/{idWithoutRoom}"))
        {
            Assert.Equal(HttpStatusCode.NoContent, deleteFormerEmpty.StatusCode);
        }

        Assert.Equal(replacementId, (await GetCurrentAsync(client)).GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task Current_designation_persists_across_calendar_rollover_and_host_restart()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        var clock = new AdjustableClock(new DateTimeOffset(2026, 10, 15, 12, 0, 0, TimeSpan.Zero));
        Guid selectedId;

        using (var firstFactory = new CatalogApiFactory(database: owner))
        using (var firstHost = firstFactory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(clock);
        })))
        using (var client = firstFactory.CreateAuthorizedClient(firstHost))
        {
            // Manual designation works regardless of today's date (selecting a past 2024-2025 year in Oct 2026).
            var pastYear = await CreateYearAsync(client, "2024-2025", "2024-09-01", "2025-08-31", isCurrent: true);
            await CreateYearAsync(client, "2026-2027", "2026-09-01", "2027-08-31", isCurrent: false);
            selectedId = pastYear.GetProperty("id").GetGuid();
        }

        // Advance calendar across multiple year rollovers and restart host from persisted database.
        var rolledOverClock = new AdjustableClock(new DateTimeOffset(2029, 01, 02, 00, 05, 00, TimeSpan.Zero));
        using var restartedFactory = new CatalogApiFactory(database: owner);
        using var restartedHost = restartedFactory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(rolledOverClock);
        }));
        using var restartedClient = restartedFactory.CreateAuthorizedClient(restartedHost);

        var current = await GetCurrentAsync(restartedClient);
        Assert.Equal(selectedId, current.GetProperty("id").GetGuid());
        Assert.Equal("2024-2025", current.GetProperty("name").GetString());
        Assert.True(current.GetProperty("isCurrent").GetBoolean());
    }

    [Fact]
    public async Task Related_classroom_export_and_assignment_reads_honor_supplied_year_across_switches_and_empty_states()
    {
        using var factory = new CatalogApiFactory();
        using var client = await WorkbookClient(factory, Classrooms, "EXPORT");

        var yearA = (await CreateYearAsync(client, "2026-2027", "2026-09-01", "2027-08-31", isCurrent: null)).GetProperty("id").GetGuid();
        var yearB = (await CreateYearAsync(client, "2027-2028", "2027-09-01", "2028-08-31", isCurrent: null)).GetProperty("id").GetGuid();
        var emptyYear = (await CreateYearAsync(client, "2028-2029", "2028-09-01", "2029-08-31", isCurrent: null)).GetProperty("id").GetGuid();

        var divisionOne = await FeatureTestApi.CreateDivisionAsync(client, "Division One");
        var divisionTwo = await FeatureTestApi.CreateDivisionAsync(client, "Division Two");
        var roomA1 = await FeatureTestApi.CreateClassroomAsync(client, yearA, "A1", divisionOne);
        var roomA2 = await FeatureTestApi.CreateClassroomAsync(client, yearA, "A2", divisionTwo);
        var roomB1 = await FeatureTestApi.CreateClassroomAsync(client, yearB, "B1", divisionOne);

        var cat1 = await FeatureTestApi.CreatePersonIdAsync(client, "catechists", "Alpha");
        var cat2 = await FeatureTestApi.CreatePersonIdAsync(client, "catechists", "Beta");
        await FeatureTestApi.AddAssignmentAsync(client, yearA, roomA1, cat1);
        await FeatureTestApi.AddAssignmentAsync(client, yearA, roomA1, cat2);
        await FeatureTestApi.AddAssignmentAsync(client, yearA, roomA2, cat1);
        await FeatureTestApi.AddAssignmentAsync(client, yearB, roomB1, cat1);

        // Before any current year is selected: explicit-year and omitted-filter reads remain available.
        var allBefore = await ReadArrayAsync(client, ClassroomsPath);
        Assert.Equal(3, allBefore.Length);
        var explicitBefore = await ReadArrayAsync(client, $"{ClassroomsPath}?academicYearId={yearA}");
        Assert.Equal(2, explicitBefore.Length);

        // Designate year A and retrieve its ID from the dedicated lookup.
        using (var selectA = await client.PutAsJsonAsync(
            $"{Years}/{yearA}", new { name = "2026-2027", startDate = "2026-09-01", endDate = "2027-08-31", isCurrent = true }))
        {
            Assert.Equal(HttpStatusCode.OK, selectA.StatusCode);
        }

        var fetchedCurrentId = (await GetCurrentAsync(client)).GetProperty("id").GetGuid();
        Assert.Equal(yearA, fetchedCurrentId);

        // Classroom list, paged list, and workbook export using the lookup ID.
        var roomsForA = await ReadArrayAsync(client, $"{ClassroomsPath}?academicYearId={fetchedCurrentId}");
        Assert.Equal(
            new[] { roomA1, roomA2 }.Order().ToArray(),
            roomsForA.Select(r => r.GetProperty("id").GetGuid()).Order().ToArray());

        var pagedRoomsA = await ReadObjectAsync(client, $"{ClassroomsPath}/paged?academicYearId={fetchedCurrentId}&page=1&pageSize=1");
        Assert.Equal(2, pagedRoomsA.GetProperty("totalCount").GetInt64());
        var pagedRoomA = Assert.Single(pagedRoomsA.GetProperty("items").EnumerateArray());
        Assert.Equal(yearA, pagedRoomA.GetProperty("academicYearId").GetGuid());

        var workbookA = await DownloadClassroomRosterAsync(client, $"?academicYearId={fetchedCurrentId}");
        var workbookRowsA = DataRows(workbookA);
        Assert.Equal(2, workbookRowsA.Length);
        var exportedTextA = string.Join(" ", workbookRowsA.SelectMany(row => row.Select(workbookA.Value)));
        Assert.Contains(roomA1.ToString(), exportedTextA);
        Assert.Contains(roomA2.ToString(), exportedTextA);
        Assert.DoesNotContain(roomB1.ToString(), exportedTextA);

        // Catechist assignments list and paged list with classroom and catechist filters applied before totals.
        var assignmentsA = await ReadArrayAsync(client, FeatureTestApi.Assignments(fetchedCurrentId));
        Assert.Equal(3, assignmentsA.Length);
        var filteredAssignmentsA = await ReadObjectAsync(
            client, $"{FeatureTestApi.Assignments(fetchedCurrentId)}/paged?classroomId={roomA1}&catechistId={cat2}&page=1&pageSize=10");
        Assert.Equal(1, filteredAssignmentsA.GetProperty("totalCount").GetInt64());
        var filteredItem = Assert.Single(filteredAssignmentsA.GetProperty("items").EnumerateArray());
        Assert.Equal(yearA, filteredItem.GetProperty("academicYearId").GetGuid());
        Assert.Equal(roomA1, filteredItem.GetProperty("classroomId").GetGuid());
        Assert.Equal(cat2, filteredItem.GetProperty("catechistId").GetGuid());

        // Empty year returns empty list, 0 totalCount, empty workbook, and empty assignments.
        Assert.Empty(await ReadArrayAsync(client, $"{ClassroomsPath}?academicYearId={emptyYear}"));
        Assert.Equal(0, (await ReadObjectAsync(client, $"{ClassroomsPath}/paged?academicYearId={emptyYear}")).GetProperty("totalCount").GetInt64());
        Assert.Empty(DataRows(await DownloadClassroomRosterAsync(client, $"?academicYearId={emptyYear}")));
        Assert.Empty(await ReadArrayAsync(client, FeatureTestApi.Assignments(emptyYear)));
        Assert.Equal(0, (await ReadObjectAsync(client, $"{FeatureTestApi.Assignments(emptyYear)}/paged")).GetProperty("totalCount").GetInt64());

        // Invalid and unknown IDs retain established behavior.
        using (var nilClassroomFilter = await client.GetAsync($"{ClassroomsPath}?academicYearId={Guid.Empty}"))
            await AssertProblemAsync(nilClassroomFilter, HttpStatusCode.BadRequest, "validation_failed");
        using (var invalidExportFilter = await client.GetAsync($"{ExportPath(Classrooms)}/roster/workbook?academicYearId=not-a-guid"))
            await AssertProblemAsync(invalidExportFilter, HttpStatusCode.BadRequest, "invalid_excel_request");
        using (var unknownAssignments = await client.GetAsync(FeatureTestApi.Assignments(Guid.NewGuid())))
            await AssertProblemAsync(unknownAssignments, HttpStatusCode.NotFound, "resource_not_found");
        Assert.Empty(await ReadArrayAsync(client, $"{ClassroomsPath}?academicYearId={Guid.NewGuid()}"));

        // AC-12: Switch current year to B; previously fetched ID (A) still reads year A data, while fresh lookup returns B.
        using (var selectB = await client.PutAsJsonAsync(
            $"{Years}/{yearB}", new { name = "2027-2028", startDate = "2027-09-01", endDate = "2028-08-31", isCurrent = true }))
        {
            Assert.Equal(HttpStatusCode.OK, selectB.StatusCode);
        }

        var staleIdRooms = await ReadArrayAsync(client, $"{ClassroomsPath}?academicYearId={fetchedCurrentId}");
        Assert.Equal(2, staleIdRooms.Length);
        Assert.All(staleIdRooms, room => Assert.Equal(yearA, room.GetProperty("academicYearId").GetGuid()));

        var staleIdAssignments = await ReadArrayAsync(client, FeatureTestApi.Assignments(fetchedCurrentId));
        Assert.Equal(3, staleIdAssignments.Length);
        Assert.All(staleIdAssignments, row => Assert.Equal(yearA, row.GetProperty("academicYearId").GetGuid()));

        var freshCurrentId = (await GetCurrentAsync(client)).GetProperty("id").GetGuid();
        Assert.Equal(yearB, freshCurrentId);
        var freshRooms = await ReadArrayAsync(client, $"{ClassroomsPath}?academicYearId={freshCurrentId}");
        Assert.Equal(roomB1, Assert.Single(freshRooms).GetProperty("id").GetGuid());
        var freshAssignments = await ReadArrayAsync(client, FeatureTestApi.Assignments(freshCurrentId));
        Assert.Equal(roomB1, Assert.Single(freshAssignments).GetProperty("classroomId").GetGuid());

        // Omitting academicYearId on classrooms still returns rooms across all years.
        Assert.Equal(3, (await ReadArrayAsync(client, ClassroomsPath)).Length);
    }

    [Fact]
    public async Task Permission_matrix_enforces_view_create_update_delete_and_related_read_grants()
    {
        using var factory = new CatalogApiFactory();
        using var admin = factory.CreateAuthorizedClient();
        using var anonymous = OpenClient(factory);
        using var caller = OpenClient(factory);

        var yearA = (await CreateYearAsync(admin, "2026-2027", "2026-09-01", "2027-08-31", isCurrent: true)).GetProperty("id").GetGuid();
        var yearB = (await CreateYearAsync(admin, "2027-2028", "2027-09-01", "2028-08-31", isCurrent: false)).GetProperty("id").GetGuid();

        var userId = await RegisterAsync(admin, "current-year-perm-user");
        var roleId = await CreateRoleAsync(admin, "Current Year Perm Role");
        await AssignAsync(admin, userId, roleId);
        await AuthenticateAsync(caller, "current-year-perm-user");

        // Anonymous cannot call GET /current.
        using (var unauth = await anonymous.GetAsync(CurrentYear))
            await AssertProblemAsync(unauth, HttpStatusCode.Unauthorized, "unauthenticated");

        // No grants: forbidden on GET /current, POST, PUT, DELETE.
        using (var noGrantCurrent = await caller.GetAsync(CurrentYear))
            await AssertProblemAsync(noGrantCurrent, HttpStatusCode.Forbidden, "forbidden");

        // ACADEMIC_YEAR:VIEW allows GET /current, denies related reads lacking their own grants.
        await SetGrantAsync(admin, roleId, "ACADEMIC_YEAR", "VIEW");
        using (var viewCurrent = await caller.GetAsync(CurrentYear))
        {
            Assert.Equal(HttpStatusCode.OK, viewCurrent.StatusCode);
            Assert.Equal(yearA, (await viewCurrent.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid());
        }

        using (var deniedClassrooms = await caller.GetAsync($"{ClassroomsPath}?academicYearId={yearA}"))
            await AssertProblemAsync(deniedClassrooms, HttpStatusCode.Forbidden, "forbidden");
        using (var deniedExport = await caller.GetAsync($"{ExportPath(Classrooms)}/roster/workbook?academicYearId={yearA}"))
            await AssertProblemAsync(deniedExport, HttpStatusCode.Forbidden, "forbidden");
        using (var deniedAssignments = await caller.GetAsync(FeatureTestApi.Assignments(yearA)))
            await AssertProblemAsync(deniedAssignments, HttpStatusCode.Forbidden, "forbidden");

        // ACADEMIC_YEAR:CREATE alone allows ordinary POST, refuses POST with isCurrent: true and preserves selection.
        await SetGrantAsync(admin, roleId, "ACADEMIC_YEAR", "CREATE");
        using (var ordinaryPost = await caller.PostAsJsonAsync(
            Years, new { name = "2028-2029", startDate = "2028-09-01", endDate = "2029-08-31", isCurrent = false }))
        {
            Assert.Equal(HttpStatusCode.Created, ordinaryPost.StatusCode);
            Assert.False((await ordinaryPost.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("isCurrent").GetBoolean());
        }

        using (var deniedCreateCurrent = await caller.PostAsJsonAsync(
            Years, new { name = "2029-2030", startDate = "2029-09-01", endDate = "2030-08-31", isCurrent = true }))
        {
            await AssertProblemAsync(deniedCreateCurrent, HttpStatusCode.Forbidden, "forbidden");
        }

        Assert.Equal(yearA, (await GetCurrentAsync(admin)).GetProperty("id").GetGuid());
        Assert.Equal(3, (await ReadArrayAsync(admin, Years)).Length);

        // ACADEMIC_YEAR:UPDATE alone denies POST (ordinary or true), allows PUT with isCurrent: true.
        await SetGrantAsync(admin, roleId, "ACADEMIC_YEAR", "CREATE", enabled: false);
        await SetGrantAsync(admin, roleId, "ACADEMIC_YEAR", "UPDATE");
        using (var deniedPostTrue = await caller.PostAsJsonAsync(
            Years, new { name = "2029-2030", startDate = "2029-09-01", endDate = "2030-08-31", isCurrent = true }))
        {
            await AssertProblemAsync(deniedPostTrue, HttpStatusCode.Forbidden, "forbidden");
        }

        using (var allowedPutTrue = await caller.PutAsJsonAsync(
            $"{Years}/{yearB}", new { name = "2027-2028", startDate = "2027-09-01", endDate = "2028-08-31", isCurrent = true }))
        {
            Assert.Equal(HttpStatusCode.OK, allowedPutTrue.StatusCode);
            Assert.True((await allowedPutTrue.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("isCurrent").GetBoolean());
        }

        // Both CREATE and UPDATE allow POST with isCurrent: true.
        await SetGrantAsync(admin, roleId, "ACADEMIC_YEAR", "CREATE");
        using (var allowedPostTrue = await caller.PostAsJsonAsync(
            Years, new { name = "2030-2031", startDate = "2030-09-01", endDate = "2031-08-31", isCurrent = true }))
        {
            Assert.Equal(HttpStatusCode.Created, allowedPostTrue.StatusCode);
            var created = await allowedPostTrue.Content.ReadFromJsonAsync<JsonElement>();
            Assert.True(created.GetProperty("isCurrent").GetBoolean());
            Assert.Equal(created.GetProperty("id").GetGuid(), (await GetCurrentAsync(admin)).GetProperty("id").GetGuid());
        }

        // Administrator role has no bypass when ACADEMIC_YEAR:UPDATE is revoked from Administrator.
        await SetGrantAsync(admin, factory.AdministratorId(), "ACADEMIC_YEAR", "UPDATE", enabled: false);
        using (var adminWithoutUpdate = await admin.PostAsJsonAsync(
            Years, new { name = "2031-2032", startDate = "2031-09-01", endDate = "2032-08-31", isCurrent = true }))
        {
            await AssertProblemAsync(adminWithoutUpdate, HttpStatusCode.Forbidden, "forbidden");
        }

        await SetGrantAsync(admin, factory.AdministratorId(), "ACADEMIC_YEAR", "UPDATE");
    }

    [Fact]
    public async Task Switching_current_year_preserves_global_reads_lesson_schedules_and_recorded_ownership()
    {
        using var factory = new CatalogApiFactory();
        using var admin = factory.CreateAuthorizedClient();
        await SetGrantAsync(admin, factory.AdministratorId(), "LESSON_SCHEDULE", "CREATE");
        await SetGrantAsync(admin, factory.AdministratorId(), "LESSON_SCHEDULE", "VIEW");

        var yearA = (await CreateYearAsync(admin, "2026-2027", "2026-09-01", "2027-08-31", isCurrent: true)).GetProperty("id").GetGuid();
        var yearB = (await CreateYearAsync(admin, "2027-2028", "2027-09-01", "2028-08-31", isCurrent: false)).GetProperty("id").GetGuid();
        var divisionId = await FeatureTestApi.CreateDivisionAsync(admin, "Global Division");
        var childId = await FeatureTestApi.CreatePersonIdAsync(admin, "children", "Global Child");
        var catechistId = await FeatureTestApi.CreatePersonIdAsync(admin, "catechists", "Global Catechist");
        var roomA = await FeatureTestApi.CreateClassroomAsync(admin, yearA, "G1", divisionId);
        await FeatureTestApi.AddAssignmentAsync(admin, yearA, roomA, catechistId);

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var daysUntilSunday = ((int)DayOfWeek.Sunday - (int)today.DayOfWeek + 7) % 7;
        var nextSunday = today.AddDays(daysUntilSunday == 0 ? 7 : daysUntilSunday).ToString("yyyy-MM-dd");

        using var createSchedule = await admin.PostAsJsonAsync(LessonSchedulesPath, new
        {
            name = "Sunday Schedule",
            startDate = nextSunday,
            endDate = nextSunday,
            weekdays = new[] { "sunday" },
            startTime = "08:00:00",
            endTime = "11:00:00"
        });
        Assert.Equal(HttpStatusCode.Created, createSchedule.StatusCode);
        var scheduleId = (await createSchedule.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();

        // Switch current year to B.
        using (var switchToB = await admin.PutAsJsonAsync(
            $"{Years}/{yearB}", new { name = "2027-2028", startDate = "2027-09-01", endDate = "2028-08-31", isCurrent = true }))
        {
            Assert.Equal(HttpStatusCode.OK, switchToB.StatusCode);
        }

        // Global reads, date-based lesson schedules, and earlier-year ownership remain unchanged.
        Assert.Single(await ReadArrayAsync(admin, FeatureTestApi.Children), row => row.GetProperty("id").GetGuid() == childId);
        Assert.Single(await ReadArrayAsync(admin, FeatureTestApi.Catechists), row => row.GetProperty("id").GetGuid() == catechistId);
        Assert.Single(await ReadArrayAsync(admin, DivisionsPath), row => row.GetProperty("id").GetGuid() == divisionId);
        Assert.Single(
            (await ReadObjectAsync(admin, LessonSchedulesPath)).GetProperty("items").EnumerateArray(),
            row => row.GetProperty("id").GetGuid() == scheduleId);

        var roomDetail = await ReadObjectAsync(admin, $"{ClassroomsPath}/{roomA}");
        Assert.Equal(yearA, roomDetail.GetProperty("academicYearId").GetGuid());
        var yearAAssignments = await ReadArrayAsync(admin, FeatureTestApi.Assignments(yearA));
        Assert.Single(yearAAssignments, row =>
            row.GetProperty("academicYearId").GetGuid() == yearA &&
            row.GetProperty("classroomId").GetGuid() == roomA &&
            row.GetProperty("catechistId").GetGuid() == catechistId);
    }

    [Fact]
    public async Task Development_openapi_documents_current_academic_year_route_and_isCurrent_contracts()
    {
        using var factory = new CatalogApiFactory(environment: "Development");
        using var client = OpenClient(factory);
        using var response = await client.GetAsync(OpenApiDocument);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var document = await response.Content.ReadFromJsonAsync<JsonElement>();

        var paths = document.GetProperty("paths");
        Assert.True(paths.TryGetProperty(CurrentYear, out var currentPath), "OpenAPI must publish /api/catalog/academic-years/current.");
        var getCurrent = currentPath.GetProperty("get");

        var security = getCurrent.TryGetProperty("security", out var opSecurity)
            ? opSecurity
            : document.GetProperty("security");
        Assert.NotEmpty(security.EnumerateArray());

        var responses = getCurrent.GetProperty("responses");
        foreach (var status in new[] { "200", "401", "403", "404", "503" })
            Assert.True(responses.TryGetProperty(status, out _), $"GET {CurrentYear} must publish {status}.");

        var currentDtoSchema = responses.GetProperty("200").GetProperty("content")
            .GetProperty("application/json").GetProperty("schema");
        Assert.Contains("isCurrent", PropertyNames(document, currentDtoSchema));

        var collection = paths.GetProperty(Years);
        var postRequestSchema = collection.GetProperty("post").GetProperty("requestBody")
            .GetProperty("content").GetProperty("application/json").GetProperty("schema");
        Assert.Contains("isCurrent", PropertyNames(document, postRequestSchema));

        var detail = paths.GetProperty($"{Years}/{{id}}");
        var putRequestSchema = detail.GetProperty("put").GetProperty("requestBody")
            .GetProperty("content").GetProperty("application/json").GetProperty("schema");
        Assert.Contains("isCurrent", PropertyNames(document, putRequestSchema));
    }

    private static async Task<JsonElement> CreateYearAsync(
        HttpClient client, string name, string startDate, string endDate, bool? isCurrent)
    {
        object payload = isCurrent is null
            ? new { name, startDate, endDate }
            : new { name, startDate, endDate, isCurrent };
        using var response = await client.PostAsJsonAsync(Years, payload);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static async Task<JsonElement> GetCurrentAsync(HttpClient client)
    {
        using var response = await client.GetAsync(CurrentYear);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static async Task<JsonElement> GetYearAsync(HttpClient client, Guid id)
    {
        using var response = await client.GetAsync($"{Years}/{id}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static async Task<JsonElement[]> ReadArrayAsync(HttpClient client, string url)
    {
        using var response = await client.GetAsync(url);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).EnumerateArray().ToArray();
    }

    private static async Task<JsonElement> ReadObjectAsync(HttpClient client, string url)
    {
        using var response = await client.GetAsync(url);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static async Task<ChildExportWorkbookAssertions> DownloadClassroomRosterAsync(HttpClient client, string query)
    {
        using var response = await client.GetAsync($"{ExportPath(Classrooms)}/roster/workbook{query}");
        await FeatureTestApi.RequireAsync(response, HttpStatusCode.OK, "Download classroom roster workbook");
        return new ChildExportWorkbookAssertions(await response.Content.ReadAsByteArrayAsync());
    }

    private static XElement[][] DataRows(ChildExportWorkbookAssertions workbook) => workbook.Worksheet
        .Descendants(Sheet + "row")
        .Where(row => (int)row.Attribute("r")! > Header(workbook))
        .Select(row => row.Elements(Sheet + "c").ToArray())
        .ToArray();

    private static async Task AssertProblemAsync(
        HttpResponseMessage response, HttpStatusCode status, string code, string? expectedTitle = null)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal((int)status, problem.GetProperty("status").GetInt32());
        Assert.Equal(code, problem.GetProperty("code").GetString());
        Assert.Equal($"/problems/{code}", problem.GetProperty("type").GetString());
        Assert.False(string.IsNullOrWhiteSpace(problem.GetProperty("traceId").GetString()));
        if (expectedTitle is not null)
            Assert.Equal(expectedTitle, problem.GetProperty("title").GetString());
    }

    private static JsonElement Resolve(JsonElement document, JsonElement schema)
    {
        while (schema.TryGetProperty("$ref", out var reference))
        {
            var current = document;
            foreach (var part in reference.GetString()!.TrimStart('#', '/').Split('/'))
                current = current.GetProperty(part.Replace("~1", "/", StringComparison.Ordinal).Replace("~0", "~", StringComparison.Ordinal));
            schema = current;
        }
        return schema;
    }

    private static string[] PropertyNames(JsonElement document, JsonElement schema)
    {
        var resolved = Resolve(document, schema);
        var names = new List<string>();
        if (resolved.TryGetProperty("properties", out var properties))
            names.AddRange(properties.EnumerateObject().Select(p => p.Name));
        if (resolved.TryGetProperty("allOf", out var parts))
        {
            foreach (var part in parts.EnumerateArray())
                names.AddRange(PropertyNames(document, part));
        }
        return [.. names.Distinct(StringComparer.Ordinal)];
    }

    private sealed class AdjustableClock(DateTimeOffset initial) : TimeProvider
    {
        private long _ticks = initial.UtcTicks;
        public override DateTimeOffset GetUtcNow() => new(Interlocked.Read(ref _ticks), TimeSpan.Zero);
    }
}
