using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace EYMManagement.Api.Cutover.Tests;

public sealed class CutoverCatalogTests
{
    [Fact]
    public async Task Default_paging_omitting_new_filters_preserves_existing_shape_and_order_for_all_three_catalogs()
    {
        using var fixture = new CutoverFixture();
        using var admin = fixture.CreateAuthorizedClient();

        var childB = await CutoverFixture.CreateChildAsync(admin, null, "Nguyễn Văn", "Bình", "2016-02-01");
        var childA = await CutoverFixture.CreateChildAsync(admin, null, "Nguyễn Văn", "An", "2016-01-01");

        var catB = await CutoverFixture.CreateCatechistAsync(admin, null, "Trần Thị", "Hoa", "1996-02-01");
        var catA = await CutoverFixture.CreateCatechistAsync(admin, null, "Trần Thị", "Anh", "1996-01-01");

        var yearId = await CutoverFixture.CreateAcademicYearAsync(admin, "2026-2027", "2026-09-01", "2027-05-31");
        var divId = await CutoverFixture.CreateDivisionAsync(admin, "Thiếu Nhi");
        var classB = await CutoverFixture.CreateClassroomAsync(admin, yearId, "TN-02", "Lớp 2", divId);
        var classA = await CutoverFixture.CreateClassroomAsync(admin, yearId, "TN-01", "Lớp 1", divId);

        foreach (var (route, expectedCount, expectedFirst) in new (string, int, Guid)[]
        {
            ("/api/catalog/children/paged?page=1&pageSize=10", 2, childA),
            ("/api/catalog/catechists/paged?page=1&pageSize=10", 2, catA),
            ("/api/catalog/classrooms/paged?page=1&pageSize=10", 2, classA),
        })
        {
            using var resp = await admin.GetAsync(route);
            Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
            var page = await resp.Content.ReadFromJsonAsync<JsonElement>();
            Assert.Equal(1, page.GetProperty("page").GetInt32());
            Assert.Equal(10, page.GetProperty("pageSize").GetInt32());
            Assert.Equal(expectedCount, page.GetProperty("totalCount").GetInt32());
            var items = page.GetProperty("items").EnumerateArray().ToArray();
            Assert.Equal(expectedCount, items.Length);
            Assert.Equal(expectedFirst, items[0].GetProperty("id").GetGuid());
        }

        Assert.NotEqual(childA, childB);
        Assert.NotEqual(catA, catB);
        Assert.NotEqual(classA, classB);
    }

    [Fact]
    public async Task Catalog_paged_deterministic_tie_breaker_produces_disjoint_complete_pages_across_ties()
    {
        using var fixture = new CutoverFixture();
        using var admin = fixture.CreateAuthorizedClient();

        // Three Children with identical dateOfBirth to force tie-breaking across pages (TQ-07, TC-08).
        var id1 = await CutoverFixture.CreateChildAsync(admin, null, "Nguyễn Văn", "Tý", "2015-05-10");
        var id2 = await CutoverFixture.CreateChildAsync(admin, null, "Lê Thị", "Mão", "2015-05-10");
        var id3 = await CutoverFixture.CreateChildAsync(admin, null, "Trần Minh", "Dần", "2015-05-10");
        var expectedSet = new HashSet<Guid> { id1, id2, id3 };

        static async Task<Guid[]> CollectSingleItemPagesAsync(HttpClient client, string sort)
        {
            var collected = new List<Guid>();
            for (var p = 1; p <= 3; p++)
            {
                using var resp = await client.GetAsync($"/api/catalog/children/paged?sort={sort}&page={p}&pageSize=1");
                Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
                var body = await resp.Content.ReadFromJsonAsync<JsonElement>();
                Assert.Equal(3, body.GetProperty("totalCount").GetInt32());
                var item = Assert.Single(body.GetProperty("items").EnumerateArray());
                collected.Add(item.GetProperty("id").GetGuid());
            }
            return collected.ToArray();
        }

        var ascFirstRun = await CollectSingleItemPagesAsync(admin, "birth-date-asc");
        var ascSecondRun = await CollectSingleItemPagesAsync(admin, "birth-date-asc");
        Assert.Equal(expectedSet, ascFirstRun.ToHashSet());
        Assert.Equal(ascFirstRun, ascSecondRun);

        var descFirstRun = await CollectSingleItemPagesAsync(admin, "birth-date-desc");
        var descSecondRun = await CollectSingleItemPagesAsync(admin, "birth-date-desc");
        Assert.Equal(expectedSet, descFirstRun.ToHashSet());
        Assert.Equal(descFirstRun, descSecondRun);

        // Verify sort parameter was actually applied: alphabetically LAST name ("Yến") but OLDEST birth date (2010-01-01).
        var olderId = await CutoverFixture.CreateChildAsync(admin, null, "Vũ Văn", "Yến", "2010-01-01");
        using var oldestFirst = await admin.GetAsync("/api/catalog/children/paged?sort=birth-date-asc&page=1&pageSize=1");
        Assert.Equal(HttpStatusCode.OK, oldestFirst.StatusCode);
        var oldestItem = Assert.Single((await oldestFirst.Content.ReadFromJsonAsync<JsonElement>())
            .GetProperty("items").EnumerateArray());
        Assert.Equal(olderId, oldestItem.GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task Children_paged_supports_accent_insensitive_literal_search_date_range_and_sorting_before_paging()
    {
        using var fixture = new CutoverFixture();
        using var admin = fixture.CreateAuthorizedClient();

        var datId = await CutoverFixture.CreateChildAsync(admin, "Giuse", "Nguyễn Văn", "Đạt", "2015-05-10", "0901000001");
        var literalId = await CutoverFixture.CreateChildAsync(admin, null, "Lê %_Literal", "Bình", "2015-05-10", null);
        var anhId = await CutoverFixture.CreateChildAsync(admin, "Maria", "Trần Thị", "Ánh", "2016-01-20", "0901000002");

        // Accent-insensitive Vietnamese search including đ/d equivalence across the whole set before paging.
        using var searchResp = await admin.GetAsync("/api/catalog/children/paged?q=dat&page=1&pageSize=1");
        Assert.Equal(HttpStatusCode.OK, searchResp.StatusCode);
        var searchPage = await searchResp.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(1, searchPage.GetProperty("totalCount").GetInt32());
        var searchItem = Assert.Single(searchPage.GetProperty("items").EnumerateArray());
        Assert.Equal(datId, searchItem.GetProperty("id").GetGuid());
        Assert.False(searchItem.TryGetProperty("division", out _), "Live Child DTO must not include demo Division field (AC-11).");
        Assert.False(searchItem.TryGetProperty("classroom", out _), "Live Child DTO must not include demo Classroom field (AC-11).");

        // Search text must be treated literally (% and _ are not SQL wildcards).
        using var literalResp = await admin.GetAsync("/api/catalog/children/paged?q=%25_Literal&page=1&pageSize=10");
        Assert.Equal(HttpStatusCode.OK, literalResp.StatusCode);
        var literalPage = await literalResp.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(1, literalPage.GetProperty("totalCount").GetInt32());
        Assert.Equal(literalId, Assert.Single(literalPage.GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid());

        // Inclusive date range + deterministic birth-date-desc sorting.
        using var rangeResp = await admin.GetAsync(
            "/api/catalog/children/paged?bornFrom=2015-05-10&bornTo=2016-01-20&sort=birth-date-desc&page=1&pageSize=1");
        Assert.Equal(HttpStatusCode.OK, rangeResp.StatusCode);
        var rangePage = await rangeResp.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(3, rangePage.GetProperty("totalCount").GetInt32());
        Assert.Equal(anhId, Assert.Single(rangePage.GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid());

        // Reversed date range and invalid sort must be rejected with 400.
        using var reversedResp = await admin.GetAsync("/api/catalog/children/paged?bornFrom=2016-01-20&bornTo=2015-05-10");
        Assert.Equal(HttpStatusCode.BadRequest, reversedResp.StatusCode);
        using var badSortResp = await admin.GetAsync("/api/catalog/children/paged?sort=division-asc");
        Assert.Equal(HttpStatusCode.BadRequest, badSortResp.StatusCode);
    }

    [Fact]
    public async Task Catechists_paged_filters_and_sorts_blank_saint_names_after_named_values()
    {
        using var fixture = new CutoverFixture();
        using var admin = fixture.CreateAuthorizedClient();

        var blankId = await CutoverFixture.CreateCatechistAsync(admin, null, "Phạm Minh", "Cường", "1998-03-15");
        var giuseId = await CutoverFixture.CreateCatechistAsync(admin, "Giuse", "Nguyễn Văn", "Đức", "1997-07-01");
        var mariaId = await CutoverFixture.CreateCatechistAsync(admin, "Maria", "Trần Thị", "Hoa", "1999-11-20");

        // saint-name-asc: Giuse, Maria, then blank last.
        using var ascResp = await admin.GetAsync("/api/catalog/catechists/paged?sort=saint-name-asc&page=1&pageSize=10");
        Assert.Equal(HttpStatusCode.OK, ascResp.StatusCode);
        var ascIds = (await ascResp.Content.ReadFromJsonAsync<JsonElement>())
            .GetProperty("items").EnumerateArray().Select(x => x.GetProperty("id").GetGuid()).ToArray();
        Assert.Equal([giuseId, mariaId, blankId], ascIds);

        // saint-name-desc: Maria, Giuse, then blank STILL last (TC-08).
        using var descResp = await admin.GetAsync("/api/catalog/catechists/paged?sort=saint-name-desc&page=1&pageSize=10");
        Assert.Equal(HttpStatusCode.OK, descResp.StatusCode);
        var descIds = (await descResp.Content.ReadFromJsonAsync<JsonElement>())
            .GetProperty("items").EnumerateArray().Select(x => x.GetProperty("id").GetGuid()).ToArray();
        Assert.Equal([mariaId, giuseId, blankId], descIds);

        // Search across đ/d equivalence.
        using var searchResp = await admin.GetAsync("/api/catalog/catechists/paged?q=duc&page=1&pageSize=10");
        Assert.Equal(HttpStatusCode.OK, searchResp.StatusCode);
        var searchPage = await searchResp.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(1, searchPage.GetProperty("totalCount").GetInt32());
        Assert.Equal(giuseId, Assert.Single(searchPage.GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task Classrooms_paged_supports_division_filter_and_search()
    {
        using var fixture = new CutoverFixture();
        using var admin = fixture.CreateAuthorizedClient();

        var yearA = await CutoverFixture.CreateAcademicYearAsync(admin, "2024-2025", "2024-09-01", "2025-05-31");
        var yearB = await CutoverFixture.CreateAcademicYearAsync(admin, "2025-2026", "2025-09-01", "2026-05-31");
        var divAu = await CutoverFixture.CreateDivisionAsync(admin, "Ấu Nhi");
        var divThieu = await CutoverFixture.CreateDivisionAsync(admin, "Thiếu Nhi");

        var class1 = await CutoverFixture.CreateClassroomAsync(admin, yearA, "AN-01", "Ấu Nhi 1", divAu);
        var class2 = await CutoverFixture.CreateClassroomAsync(admin, yearB, "TN-01", "Thiếu Nhi 1", divThieu);

        using var divResp = await admin.GetAsync($"/api/catalog/classrooms/paged?divisionId={divThieu:D}&page=1&pageSize=10");
        Assert.Equal(HttpStatusCode.OK, divResp.StatusCode);
        var divPage = await divResp.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(1, divPage.GetProperty("totalCount").GetInt32());
        Assert.Equal(class2, Assert.Single(divPage.GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid());

        using var qResp = await admin.GetAsync("/api/catalog/classrooms/paged?q=AN-01&page=1&pageSize=10");
        Assert.Equal(HttpStatusCode.OK, qResp.StatusCode);
        var qPage = await qResp.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(1, qPage.GetProperty("totalCount").GetInt32());
        Assert.Equal(class1, Assert.Single(qPage.GetProperty("items").EnumerateArray()).GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task Classrooms_paged_reference_sort_academic_year_requires_ACADEMIC_YEAR_VIEW_grant()
    {
        using var fixture = new CutoverFixture();
        using var admin = fixture.CreateAuthorizedClient();

        var yearA = await CutoverFixture.CreateAcademicYearAsync(admin, "2024-2025", "2024-09-01", "2025-05-31");
        var yearB = await CreateCurrentAcademicYearAsync(admin, "2025-2026", "2025-09-01", "2026-05-31");
        var divAu = await CutoverFixture.CreateDivisionAsync(admin, "Ấu Nhi");
        var class1 = await CutoverFixture.CreateClassroomAsync(admin, yearA, "AN-01", "Ấu Nhi 1", divAu);
        var class2 = await CutoverFixture.CreateClassroomAsync(admin, yearB, "AN-02", "Ấu Nhi 2", divAu);

        using var classOnly = await fixture.CreateScopedClientAsync(admin, "class.only.yr", ("CLASS", "VIEW"));
        using var withDiv = await fixture.CreateScopedClientAsync(admin, "class.div.yr", ("CLASS", "VIEW"), ("DIVISION", "VIEW"));
        using var withYear = await fixture.CreateScopedClientAsync(admin, "class.year.yr", ("CLASS", "VIEW"), ("ACADEMIC_YEAR", "VIEW"));
        using var withYearWrite = await fixture.CreateScopedClientAsync(
            admin, "class.year.write.yr", ("CLASS", "VIEW"), ("ACADEMIC_YEAR", "VIEW"), ("ACADEMIC_YEAR", "UPDATE"));

        using var okCode = await classOnly.GetAsync("/api/catalog/classrooms/paged?sort=code-asc");
        Assert.Equal(HttpStatusCode.OK, okCode.StatusCode);

        using var denyAsc = await classOnly.GetAsync("/api/catalog/classrooms/paged?sort=academic-year-asc");
        Assert.Equal(HttpStatusCode.Forbidden, denyAsc.StatusCode);
        using var denyDesc = await classOnly.GetAsync("/api/catalog/classrooms/paged?sort=academic-year-desc");
        Assert.Equal(HttpStatusCode.Forbidden, denyDesc.StatusCode);
        using var divDeniedYear = await withDiv.GetAsync("/api/catalog/classrooms/paged?sort=academic-year-asc");
        Assert.Equal(HttpStatusCode.Forbidden, divDeniedYear.StatusCode);

        using var allowViewOnly = await withYear.GetAsync("/api/catalog/classrooms/paged?sort=academic-year-desc");
        Assert.Equal(HttpStatusCode.OK, allowViewOnly.StatusCode);
        var viewOnlyOrdered = (await allowViewOnly.Content.ReadFromJsonAsync<JsonElement>())
            .GetProperty("items").EnumerateArray().Select(x => x.GetProperty("id").GetGuid()).ToArray();
        Assert.Equal([class2], viewOnlyOrdered);

        using var allowDesc = await withYearWrite.GetAsync("/api/catalog/classrooms/paged?sort=academic-year-desc");
        Assert.Equal(HttpStatusCode.OK, allowDesc.StatusCode);
        var yearOrdered = (await allowDesc.Content.ReadFromJsonAsync<JsonElement>())
            .GetProperty("items").EnumerateArray().Select(x => x.GetProperty("id").GetGuid()).ToArray();
        Assert.Equal([class2, class1], yearOrdered);
    }

    [Fact]
    public async Task Classrooms_paged_reference_sort_division_requires_DIVISION_VIEW_grant()
    {
        using var fixture = new CutoverFixture();
        using var admin = fixture.CreateAuthorizedClient();

        var yearA = await CreateCurrentAcademicYearAsync(admin, "2024-2025", "2024-09-01", "2025-05-31");
        var divAu = await CutoverFixture.CreateDivisionAsync(admin, "Ấu Nhi");
        var divThieu = await CutoverFixture.CreateDivisionAsync(admin, "Thiếu Nhi");
        var class1 = await CutoverFixture.CreateClassroomAsync(admin, yearA, "AN-01", "Ấu Nhi 1", divAu);
        var class2 = await CutoverFixture.CreateClassroomAsync(admin, yearA, "TN-01", "Thiếu Nhi 1", divThieu);

        using var classOnly = await fixture.CreateScopedClientAsync(admin, "class.only.dv", ("CLASS", "VIEW"));
        using var withYear = await fixture.CreateScopedClientAsync(admin, "class.year.dv", ("CLASS", "VIEW"), ("ACADEMIC_YEAR", "VIEW"));
        using var withDiv = await fixture.CreateScopedClientAsync(admin, "class.div.dv", ("CLASS", "VIEW"), ("DIVISION", "VIEW"));

        using var denyAsc = await classOnly.GetAsync("/api/catalog/classrooms/paged?sort=division-asc");
        Assert.Equal(HttpStatusCode.Forbidden, denyAsc.StatusCode);
        using var denyDesc = await classOnly.GetAsync("/api/catalog/classrooms/paged?sort=division-desc");
        Assert.Equal(HttpStatusCode.Forbidden, denyDesc.StatusCode);
        using var yearDeniedDiv = await withYear.GetAsync("/api/catalog/classrooms/paged?sort=division-asc");
        Assert.Equal(HttpStatusCode.Forbidden, yearDeniedDiv.StatusCode);

        using var allowDesc = await withDiv.GetAsync("/api/catalog/classrooms/paged?sort=division-desc");
        Assert.Equal(HttpStatusCode.OK, allowDesc.StatusCode);
        var divOrdered = (await allowDesc.Content.ReadFromJsonAsync<JsonElement>())
            .GetProperty("items").EnumerateArray().Select(x => x.GetProperty("id").GetGuid()).ToArray();
        Assert.Equal([class2, class1], divOrdered);
    }

    [Fact]
    public async Task Bulk_delete_confirmed_pre_commit_rollback_preserves_sql_rows_and_emits_header()
    {
        // Injection boundary: SaveChangesInterceptor.SavingChangesAsync (strictly before SQL COMMIT).
        var preCommitFault = new CutoverFixture.PreCommitSaveFailureInterceptor();
        using var fixture = new CutoverFixture(dbInterceptors: [preCommitFault]);
        using var admin = fixture.CreateAuthorizedClient();

        var first = await CutoverFixture.CreateChildAsync(admin, null, "Nguyễn Văn", "An", "2016-04-01");
        var second = await CutoverFixture.CreateChildAsync(admin, null, "Nguyễn Văn", "Bình", "2016-04-02");

        const string secretMarker = "SENSITIVE_SQL_PRE_COMMIT_FAULT_MARKER";
        preCommitFault.Arm(new InvalidOperationException(secretMarker));

        using var response = await admin.PostAsJsonAsync("/api/catalog/children/bulk-delete", new { ids = new[] { first, second } });

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        var raw = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain(secretMarker, raw, StringComparison.Ordinal);
        using var problem = JsonDocument.Parse(raw);
        Assert.Equal("server_error", problem.RootElement.GetProperty("code").GetString());

        // TQ-08: Prove persisted SQL state via independent connection BEFORE optional rollback header assertion.
        Assert.Equal(1, fixture.CountRowsById("Children", first));
        Assert.Equal(1, fixture.CountRowsById("Children", second));

        Assert.Equal("rolled-back", CutoverFixture.TryGetSingleHeader(response, CutoverFixture.BulkDeleteOutcomeHeader));
    }

    [Fact]
    public async Task Bulk_delete_after_commit_failure_commits_sql_deletion_and_omits_rollback_header_as_uncertain()
    {
        // Injection boundary: DbTransactionInterceptor.TransactionCommittedAsync (genuinely AFTER SQL Server COMMIT completes).
        var afterCommitFault = new CutoverFixture.AfterCommitFailureInterceptor();
        using var fixture = new CutoverFixture(dbInterceptors: [afterCommitFault]);
        using var admin = fixture.CreateAuthorizedClient();

        var childId = await CutoverFixture.CreateChildAsync(admin, null, "Trần Văn", "Cường", "2016-05-01");
        const string secretMarker = "SENSITIVE_AFTER_COMMIT_FAULT_MARKER";
        afterCommitFault.Arm(new InvalidOperationException(secretMarker));

        using var response = await admin.PostAsJsonAsync("/api/catalog/children/bulk-delete", new { ids = new[] { childId } });

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        var raw = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain(secretMarker, raw, StringComparison.Ordinal);

        // TQ-08: Prove persisted SQL state via independent connection BEFORE header assertion (row is genuinely deleted).
        Assert.Equal(0, fixture.CountRowsById("Children", childId));

        Assert.Null(CutoverFixture.TryGetSingleHeader(response, CutoverFixture.BulkDeleteOutcomeHeader));
    }

    [Fact]
    public async Task Bulk_delete_missing_takes_precedence_over_cross_year_assignment_conflict()
    {
        using var fixture = new CutoverFixture();
        using var admin = fixture.CreateAuthorizedClient();

        var year2024 = await CutoverFixture.CreateAcademicYearAsync(admin, "2024-2025", "2024-09-01", "2025-05-31");
        var div = await CutoverFixture.CreateDivisionAsync(admin, "Thiếu Nhi");
        var classroom = await CutoverFixture.CreateClassroomAsync(admin, year2024, "TN-99", "Lớp Thiếu 99", div);
        var catechist = await CutoverFixture.CreateCatechistAsync(admin, "Phaolo", "Lê Văn", "Dũng", "1995-02-10");
        await CutoverFixture.AssignCatechistAsync(admin, year2024, classroom, catechist);

        using var inUse = await admin.PostAsJsonAsync("/api/catalog/classrooms/bulk-delete", new { ids = new[] { classroom } });
        Assert.Equal(HttpStatusCode.Conflict, inUse.StatusCode);
        Assert.Equal("resource_in_use", (await inUse.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("code").GetString());

        using var missingWins = await admin.PostAsJsonAsync(
            "/api/catalog/classrooms/bulk-delete", new { ids = new[] { classroom, Guid.NewGuid() } });
        Assert.Equal(HttpStatusCode.NotFound, missingWins.StatusCode);
        Assert.Equal("resource_not_found", (await missingWins.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("code").GetString());

        Assert.Equal(1, fixture.CountRowsById("Classrooms", classroom));
        Assert.Equal(1, fixture.CountRowsById("Catechists", catechist));
    }

    private static async Task<Guid> CreateCurrentAcademicYearAsync(
        HttpClient client, string name, string startDate, string endDate)
    {
        using var response = await client.PostAsJsonAsync("/api/catalog/academic-years", new
        {
            name,
            startDate,
            endDate,
            isCurrent = true
        });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }
}
