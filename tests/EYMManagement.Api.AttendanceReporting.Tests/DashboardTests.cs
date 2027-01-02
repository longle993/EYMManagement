using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EYMManagement.Api.Tests.Acceptance;
using static EYMManagement.Api.AttendanceReporting.Tests.ReportingFixture;

namespace EYMManagement.Api.AttendanceReporting.Tests;

public sealed class DashboardTests
{
    [Fact]
    public async Task Layout_selection_uses_role_union_and_rechecks_saved_choice_in_a_new_session()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        using var anonymous = CatalogApiFactory.OpenClient(fixture.Host);
        await ReplyAsync(anonymous.GetAsync($"{Dashboard}/eligible"), HttpStatusCode.Unauthorized);
        await fixture.GrantAdminAsync(("DASHBOARD", "VIEW"));
        var firstRole = await fixture.RoleAsync("First layout role", ("DASHBOARD", "VIEW"));
        var secondRole = await fixture.RoleAsync("Second layout role", ("DASHBOARD", "VIEW"));
        using var viewer = await fixture.UserAsync("layout-viewer", firstRole, secondRole);
        using var editor = await fixture.UserAsync("layout-admin", fixture.Factory.AdministratorId());
        var shared = await CreateLayoutAsync(fixture.Admin, "Shared layout", [firstRole, secondRole]);
        var additional = await CreateLayoutAsync(fixture.Admin, "Additional layout", [firstRole]);
        var disabled = await CreateLayoutAsync(fixture.Admin, "Disabled layout", [secondRole], enabled: false);
        var single = await CreateLayoutAsync(fixture.Admin, "Second only", [secondRole]);
        Assert.Empty(Items(await JsonAsync(viewer.GetAsync($"{Dashboard}/eligible"))));
        await ReplyAsync(viewer.PostAsJsonAsync($"{Dashboard}/layouts", Layout("Unauthorized", [firstRole])), HttpStatusCode.Forbidden);
        await ReplyAsync(fixture.Admin.PostAsJsonAsync($"{Dashboard}/layouts", Layout("Unknown role", [Guid.NewGuid()])), HttpStatusCode.BadRequest);
        await ReplyAsync(fixture.Admin.PostAsJsonAsync($"{Dashboard}/layouts",
            Layout("Unsupported Widget", [firstRole], widgets: [new { kind = "unknown", size = "full" }])), HttpStatusCode.BadRequest);

        await ArrangeAsync(fixture.Admin, shared, [additional, shared, disabled, single]);
        var eligible = await JsonAsync(viewer.GetAsync($"{Dashboard}/eligible"));
        Assert.Equal(new[] { additional, shared, single }, Items(eligible).Select(Id));
        Assert.Equal(shared, eligible.GetProperty("activeLayoutId").GetGuid());
        await ReplyAsync(viewer.PutAsJsonAsync($"{Dashboard}/selection", new { layoutId = single }), HttpStatusCode.NoContent);
        await ReplyAsync(viewer.PutAsJsonAsync($"{Dashboard}/selection", new { layoutId = disabled }), HttpStatusCode.NotFound);
        using var nextSession = CatalogApiFactory.OpenClient(fixture.Host);
        await CatalogApiFactory.AuthenticateAsync(nextSession, "layout-viewer");
        Assert.Equal(single, (await JsonAsync(nextSession.GetAsync($"{Dashboard}/eligible"))).GetProperty("activeLayoutId").GetGuid());

        var arrangement = await JsonAsync(fixture.Admin.GetAsync($"{Dashboard}/arrangement"));
        var expectedVersion = Count(arrangement, "version");
        var candidates = new[]
        {
            new { expectedVersion, orderedLayoutIds = new[] { shared, additional, disabled, single }, defaultLayoutId = additional },
            new { expectedVersion, orderedLayoutIds = new[] { disabled, single, shared, additional }, defaultLayoutId = single }
        };
        var writes = await Task.WhenAll(
            fixture.Admin.PutAsJsonAsync($"{Dashboard}/arrangement", candidates[0]),
            editor.PutAsJsonAsync($"{Dashboard}/arrangement", candidates[1]));
        int winner;
        try
        {
            var committed = Assert.Single(writes, response => response.StatusCode == HttpStatusCode.OK);
            Assert.Single(writes, response => response.StatusCode == HttpStatusCode.Conflict);
            winner = Array.IndexOf(writes, committed);
            Assert.Equal(expectedVersion + 1, Count(await committed.Content.ReadFromJsonAsync<JsonElement>(), "version"));
        }
        finally
        {
            foreach (var response in writes) response.Dispose();
        }

        var saved = await JsonAsync(fixture.Admin.GetAsync($"{Dashboard}/arrangement"));
        Assert.Equal(expectedVersion + 1, Count(saved, "version"));
        Assert.Equal(candidates[winner].orderedLayoutIds, saved.GetProperty("orderedLayoutIds").EnumerateArray().Select(id => id.GetGuid()));
        Assert.Equal(candidates[winner].defaultLayoutId, saved.GetProperty("defaultLayoutId").GetGuid());
        var chosen = await JsonAsync(nextSession.GetAsync($"{Dashboard}/eligible"));
        Assert.Equal(single, chosen.GetProperty("activeLayoutId").GetGuid());
        await ReplyAsync(fixture.Admin.DeleteAsync(CatalogApiFactory.Membership(fixture.Factory.AccountId("layout-viewer"), secondRole)),
            HttpStatusCode.NoContent);
        var after = await JsonAsync(nextSession.GetAsync($"{Dashboard}/eligible"));
        Assert.Equal(new[] { shared, additional }, Items(after).Select(Id));
        Assert.Equal(winner == 0 ? additional : shared, after.GetProperty("activeLayoutId").GetGuid());
        await ReplyAsync(nextSession.PutAsJsonAsync($"{Dashboard}/selection", new { layoutId = single }), HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Widgets_use_independent_filters_and_current_grants_on_an_eligible_layout()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync();
        var division = await fixture.DivisionAsync("Widget groups");
        var classA = await fixture.ClassroomAsync(year, division, "W1", "Widget class one");
        var classB = await fixture.ClassroomAsync(year, division, "W2", "Widget class two");
        var person = await fixture.CatechistAsync("FirstWidget");
        var late = await fixture.CatechistAsync("LateWidget");
        await fixture.AssignAsync(year, classA, person);
        await fixture.AssignAsync(year, classB, person);
        await fixture.AssignAsync(year, classB, late);
        var tieOne = await fixture.SaveAsync(Rule("Tied legacy one", startTime: "06:00:00", endTime: "07:00:00"));
        var tieTwo = await fixture.SaveAsync(Rule("Tied legacy two", startTime: "07:00:00", endTime: "08:00:00"));
        // The current writer rejects overlaps; this fixture represents older actual hours already in storage.
        using (var sql = fixture.OpenSql())
        using (var command = sql.CreateCommand())
        {
            command.CommandText = """
                UPDATE dbo.LessonScheduleLessons SET StartTime = '06:00', EndTime = '07:00'
                WHERE ScheduleId = @id AND LessonDate = '20261206'
                """;
            command.Parameters.AddWithValue("@id", tieTwo);
            Assert.Equal(1, await command.ExecuteNonQueryAsync());
        }
        var first = await fixture.SaveAsync(Rule("Widget first", roster: Roster(year)));
        var future = await fixture.SaveAsync(Rule("Widget upcoming", "2026-12-13", roster: Roster(year)));
        var cancelled = await fixture.SaveAsync(Rule("Widget cancelled", "2026-12-13", roster: Roster(year),
            startTime: "13:00:00", endTime: "14:00:00"));
        await ReplyAsync(fixture.Admin.PostAsync($"{Schedules}/{cancelled:D}/cancel", null), HttpStatusCode.NoContent);
        await fixture.AtAsync("2026-12-06T12:00:00");
        await fixture.CheckInAsync(person, first, "2026-12-06T08:00:00");
        var access = await fixture.RoleAsync("Widget reader", [.. CoreRead, .. CohortRead, ("DASHBOARD", "VIEW"), ("REPORT", "VIEW")]);
        using var viewer = await fixture.UserAsync("widget-reader", access);
        var layout = await CreateLayoutAsync(fixture.Admin, "Attendance Overview layout", [access], widgets:
        [
            new { kind = "statistics", size = "half", options = new { classroomId = classA } },
            new { kind = "statistics", size = "half", options = new { classroomId = classB } },
            new { kind = "bars", size = "full", options = new { groupBy = "classroom" } },
            new { kind = "line", size = "full", options = new { interval = "day" } },
            new { kind = "timeline", size = "half" }, new { kind = "calendar", size = "half" },
            new { kind = "late-and-absent", size = "full" },
            new { kind = "bars", size = "full", options = new { groupBy = "division" } }
        ]);
        await ArrangeAsync(fixture.Admin, layout, [layout]);
        var endpoint = $"{Dashboard}/layouts/{layout:D}/widgets?academicYearId={year:D}&lessonFromDate={DefaultLesson}&lessonToDate=2026-12-13";
        var widgets = Items(await JsonAsync(viewer.GetAsync(endpoint)));
        Assert.Equal(new[] { "statistics", "statistics", "bars", "line", "timeline", "calendar", "late-and-absent", "bars" },
            widgets.Select(widget => widget.GetProperty("kind").GetString()));
        Assert.Equal(new[] { "half", "half", "full", "full", "half", "half", "full", "full" },
            widgets.Select(widget => widget.GetProperty("size").GetString()));
        ReportTests.CheckRate(widgets[0].GetProperty("data"), 1, 1);
        ReportTests.CheckRate(widgets[1].GetProperty("data"), 1, 2);
        var groups = widgets[2].GetProperty("data").EnumerateArray()
            .ToDictionary(group => group.GetProperty("groupId").GetGuid());
        Assert.Equal(2, groups.Count);
        ReportTests.CheckRate(groups[classA], 1, 1);
        ReportTests.CheckRate(groups[classB], 1, 2);
        Assert.Equal(division, Assert.Single(widgets[7].GetProperty("data").EnumerateArray()).GetProperty("groupId").GetGuid());
        ReportTests.CheckRate(Assert.Single(widgets[3].GetProperty("data").EnumerateArray()), 1, 2);
        var orderedLessons = new[] { tieOne, tieTwo }.OrderBy(id => id.ToString("D"), StringComparer.Ordinal)
            .Append(first).Append(future);
        foreach (var item in widgets[4..6])
            Assert.Equal(orderedLessons, item.GetProperty("data").EnumerateArray().Select(ReportTests.ScheduleId));
        Assert.Equal("unexcused", Status(Assert.Single(widgets[6].GetProperty("data").EnumerateArray())));
        var drilldown = widgets[0].GetProperty("reportPath").GetString();
        Assert.StartsWith("/reports/catechist-attendance?", drilldown);
        Assert.Contains($"classroomId={classA:D}", drilldown);
        var reportPath = $"{Report}?academicYearId={year:D}&classroomId={classA:D}";
        var report = await JsonAsync(viewer.GetAsync(reportPath));
        ReportTests.CheckRate(report.GetProperty("summary"), 1, 1);

        await ReplyAsync(fixture.Admin.DeleteAsync(CatalogApiFactory.Grant(access, "REPORT", "VIEW")), HttpStatusCode.NoContent);
        Assert.Equal(layout, (await JsonAsync(viewer.GetAsync($"{Dashboard}/eligible"))).GetProperty("activeLayoutId").GetGuid());
        var withoutReport = Items(await JsonAsync(viewer.GetAsync(endpoint)));
        Assert.Equal(widgets.Length, withoutReport.Length);
        Assert.All(withoutReport, item =>
            Assert.True(!item.TryGetProperty("reportPath", out var path) || path.ValueKind == JsonValueKind.Null));
        Assert.True(JsonElement.DeepEquals(widgets[0].GetProperty("data"), withoutReport[0].GetProperty("data")));
        await ReplyAsync(viewer.GetAsync(reportPath), HttpStatusCode.Forbidden);
        await fixture.GrantsAsync(access, ("REPORT", "VIEW"));
        await ReplyAsync(viewer.GetAsync(reportPath), HttpStatusCode.OK);

        await AssertCohortGrantAsync("CLASS", [3, 4, 5, 6, 7], [division]);
        await AssertCohortGrantAsync("DIVISION", [0, 1, 2, 3, 4, 5, 6], [classA, classB]);
        await AssertCohortGrantAsync("CATECHIST_ASSIGNMENT", [3, 4, 5, 6], []);

        await ReplyAsync(fixture.Admin.DeleteAsync(CatalogApiFactory.Grant(access, "CATECHIST_ATTENDANCE", "VIEW")), HttpStatusCode.NoContent);
        Assert.Equal(layout, (await JsonAsync(viewer.GetAsync($"{Dashboard}/eligible"))).GetProperty("activeLayoutId").GetGuid());
        using var response = await viewer.GetAsync(endpoint);
        if (response.IsSuccessStatusCode)
            Assert.Empty(Items(await response.Content.ReadFromJsonAsync<JsonElement>()));
        else
            await AssertStatusAsync(response, HttpStatusCode.Forbidden);
        await ReplyAsync(viewer.GetAsync(Report), HttpStatusCode.Forbidden);

        async Task AssertCohortGrantAsync(string function, int[] expectedWidgetIndexes, Guid[] expectedGroupIds)
        {
            await ReplyAsync(fixture.Admin.DeleteAsync(CatalogApiFactory.Grant(access, function, "VIEW")), HttpStatusCode.NoContent);
            Assert.Equal(layout, (await JsonAsync(viewer.GetAsync($"{Dashboard}/eligible"))).GetProperty("activeLayoutId").GetGuid());
            var visible = Items(await JsonAsync(viewer.GetAsync(endpoint)));
            Assert.Equal(expectedWidgetIndexes.Select(index => Kind(widgets[index])), visible.Select(Kind));
            var visibleGroupIds = visible.Where(widget => Kind(widget) == "bars")
                .SelectMany(widget => widget.GetProperty("data").EnumerateArray())
                .Select(group => group.GetProperty("groupId").GetGuid());
            Assert.Equal(expectedGroupIds.Order(), visibleGroupIds.Order());
            var unfiltered = Assert.Single(visible, widget => Kind(widget) == "line");
            Assert.True(JsonElement.DeepEquals(widgets[3].GetProperty("data"), unfiltered.GetProperty("data")));
            await fixture.GrantsAsync(access, (function, "VIEW"));
        }

        static string? Kind(JsonElement widget) => widget.GetProperty("kind").GetString();
    }

    [Fact]
    public async Task Day_week_and_month_widgets_sum_attendance_in_their_own_buckets()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync();
        var alpha = await fixture.CatechistAsync("ChartAlpha");
        var beta = await fixture.CatechistAsync("ChartBeta");
        var gamma = await fixture.CatechistAsync("ChartGamma");
        var prior = await fixture.SaveAsync(Rule("Previous week", "2026-11-29", roster: Roster(year, "catechists", [alpha, beta])));
        var monday = await fixture.SaveAsync(Rule("First day of new week", "2026-11-30", weekdays: ["monday"],
            roster: Roster(year, "catechists", [alpha])));
        await fixture.SaveAsync(Rule("New month zero attendance", "2026-12-01", weekdays: ["tuesday"],
            roster: Roster(year, "catechists", [alpha, beta, gamma])));
        var sunday = await fixture.SaveAsync(Rule("End of new week", roster: Roster(year, "catechists", [beta])));
        await fixture.SaveAsync(Rule("Upcoming outside statistics", "2026-12-13", roster: Roster(year, "catechists", [alpha])));
        await fixture.AtAsync("2026-12-06T12:00:00");
        await fixture.CheckInAsync(alpha, prior, "2026-11-29T08:00:00");
        await fixture.CheckInAsync(beta, prior, "2026-11-29T08:00:00");
        await fixture.CheckInAsync(alpha, monday, "2026-11-30T08:00:00");
        await fixture.CheckInAsync(beta, sunday, "2026-12-06T08:00:00");
        var readerRole = await fixture.RoleAsync("Chart intervals", [.. CoreRead, ("DASHBOARD", "VIEW"), ("REPORT", "VIEW")]);
        using var viewer = await fixture.UserAsync("interval-reader", readerRole);
        var intervals = new[] { "day", "week", "month" };
        var layout = await CreateLayoutAsync(fixture.Admin, "Chart interval comparison", [readerRole],
            widgets: intervals.Select(interval => new { kind = "line", size = "full", options = new { interval } }).ToArray());
        await ArrangeAsync(fixture.Admin, layout, [layout]);
        const string filters = "fromDate=2026-11-23&toDate=2026-12-13";
        var visible = await JsonAsync(viewer.GetAsync($"{Dashboard}/layouts/{layout:D}/widgets?{filters}"));
        var lines = Items(visible);
        Assert.Equal(3, lines.Length);
        AssertLine(lines[0], [("2026-11-29", 2, 2), ("2026-11-30", 1, 1), ("2026-12-01", 0, 3), ("2026-12-06", 1, 1)]);
        AssertLine(lines[1], [("2026-11-23", 2, 2), ("2026-11-30", 2, 5)]);
        AssertLine(lines[2], [("2026-11-01", 3, 3), ("2026-12-01", 1, 4)]);
        var report = await JsonAsync(viewer.GetAsync($"{Report}?{filters}"));
        ReportTests.CheckRate(report.GetProperty("summary"), 4, 7);

        static void AssertLine(JsonElement widget, (string Date, int Present, int Required)[] expected)
        {
            Assert.Equal("line", widget.GetProperty("kind").GetString());
            var buckets = widget.GetProperty("data").EnumerateArray().ToArray();
            Assert.Equal(expected.Select(bucket => bucket.Date), buckets.Select(bucket => bucket.GetProperty("bucketStart").GetString()));
            for (var index = 0; index < expected.Length; index++)
                ReportTests.CheckRate(buckets[index], expected[index].Present, expected[index].Required);
        }
    }

    [Fact]
    public async Task Eligibility_is_ordered_without_a_current_year_and_only_widget_data_reports_the_missing_year()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        await fixture.YearAsync(isCurrent: false);
        var matching = await fixture.RoleAsync("Authorized missing-year viewer", [.. CoreRead, ("DASHBOARD", "VIEW")]);
        var other = await fixture.RoleAsync("Other layout viewer", ("DASHBOARD", "VIEW"));
        var denied = await fixture.RoleAsync("Viewer without dashboard grant");
        using var viewer = await fixture.UserAsync("overview-missing-year", matching);
        using var noMatch = await fixture.UserAsync("overview-no-match", other);
        using var noGrant = await fixture.UserAsync("overview-no-grant", denied);
        var first = await CreateLayoutAsync(fixture.Admin, "First ordered", [matching],
            widgets: [new { kind = "statistics", size = "half" }]);
        var second = await CreateLayoutAsync(fixture.Admin, "Configured default", [matching]);
        var disabled = await CreateLayoutAsync(fixture.Admin, "Disabled layout", [matching], enabled: false);
        var unarranged = await CreateLayoutAsync(fixture.Admin, "Unarranged layout", [matching]);
        var restricted = await CreateLayoutAsync(fixture.Admin, "Restricted layout", [denied]);
        await ArrangeAsync(fixture.Admin, second, [disabled, first, restricted, second]);

        var eligiblePath = Dashboard + "/eligible";
        var eligible = await JsonAsync(viewer.GetAsync(eligiblePath));
        Assert.Equal(new[] { first, second }, Items(eligible).Select(Id));
        Assert.Equal(second, eligible.GetProperty("activeLayoutId").GetGuid());
        await ReplyAsync(viewer.PutAsJsonAsync(Dashboard + "/selection", new { layoutId = first }), HttpStatusCode.NoContent);
        var selected = await JsonAsync(viewer.GetAsync(eligiblePath));
        Assert.Equal(first, selected.GetProperty("activeLayoutId").GetGuid());

        var missing = await JsonAsync(viewer.GetAsync($"{Dashboard}/layouts/{first:D}/widgets"), HttpStatusCode.NotFound);
        Assert.Equal("current_academic_year_not_selected", missing.GetProperty("code").GetString());
        Assert.True(JsonElement.DeepEquals(selected, await JsonAsync(viewer.GetAsync(eligiblePath))));
        Assert.Empty(Items(await JsonAsync(noMatch.GetAsync(eligiblePath))));
        await ReplyAsync(noGrant.GetAsync(eligiblePath), HttpStatusCode.Forbidden);
        foreach (var id in new[] { disabled, unarranged, restricted })
            await ReplyAsync(viewer.GetAsync($"{Dashboard}/layouts/{id:D}/widgets"), HttpStatusCode.NotFound);
    }

    internal static object Layout(string name, Guid[] roleIds, bool enabled = true, object[]? widgets = null) =>
        new { name, roleIds, enabled, widgets = widgets ?? [] };

    internal static async Task<Guid> CreateLayoutAsync(HttpClient client, string name, Guid[] roles, bool enabled = true, object[]? widgets = null) =>
        Id(await JsonAsync(client.PostAsJsonAsync($"{Dashboard}/layouts", Layout(name, roles, enabled, widgets)), HttpStatusCode.Created));

    internal static async Task ArrangeAsync(HttpClient client, Guid defaultLayoutId, Guid[] orderedLayoutIds)
    {
        var arrangement = await JsonAsync(client.GetAsync($"{Dashboard}/arrangement"));
        var expectedVersion = Count(arrangement, "version");
        await JsonAsync(client.PutAsJsonAsync($"{Dashboard}/arrangement", new { expectedVersion, orderedLayoutIds, defaultLayoutId }));
    }
}
