using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using static EYMManagement.Api.LessonScheduling.Tests.LessonSchedulingFixture;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;

namespace EYMManagement.Api.LessonScheduling.Tests;

public sealed class LessonScheduleContractTests
{
    [Fact]
    public async Task Live_schedule_pages_filter_and_sort_before_slicing_and_preserve_cancelled_details()
    {
        await using var fixture = new LessonSchedulingFixture();
        await fixture.VerifyRoutesAsync();
        await fixture.LoginAdminAsync();
        var caller = await fixture.UserAsync("live-schedule", Actions);
        var firstRule = Rule("A lịch", "2026-12-06", "2026-12-13", "08:00:00.0000001", "09:00:00.7654321");
        firstRule["note"] = "Đọc nguyên dấu phần trăm %";
        firstRule["earlyAttendanceMinutesText"] = "9223372036854775807";
        firstRule["lateAttendanceMinutesText"] = "17";
        var first = Id(await CreateDetailAsync(caller, firstRule));
        var secondRule = Rule("B lịch", "2026-12-20", "2026-12-20");
        secondRule["note"] = "DOC mẫu";
        var second = Id(await CreateDetailAsync(caller, secondRule));
        await CreateDetailAsync(caller, Rule("C không khớp", "2026-12-27", "2026-12-27"));

        var firstPage = await ExpectJsonAsync(caller.GetAsync(
            $"{SchedulePath}?q=doc&status=active&sort=name-desc&pageSize=1&page=1"), HttpStatusCode.OK);
        var secondPage = await ExpectJsonAsync(caller.GetAsync(
            $"{SchedulePath}?q=doc&status=active&sort=name-desc&pageSize=1&page=2"), HttpStatusCode.OK);
        Assert.Equal(2, firstPage.GetProperty("totalCount").GetInt32());
        Assert.Equal(second, Id(Assert.Single(firstPage.GetProperty("items").EnumerateArray())));
        var item = Assert.Single(secondPage.GetProperty("items").EnumerateArray());
        Assert.Equal(first, Id(item));
        Assert.Equal(2, item.GetProperty("sessionCount").GetInt32());
        var occurrence = item.GetProperty("firstLesson");
        Assert.Equal("2026-12-06", occurrence.GetProperty("date").GetString());
        Assert.Equal("08:00:00.0000001", occurrence.GetProperty("startTime").GetString());
        Assert.Equal("09:00:00.7654321", occurrence.GetProperty("endTime").GetString());
        Assert.Equal("9223372036854775807", item.GetProperty("earlyAttendanceMinutesText").GetString());

        var literal = await ExpectJsonAsync(caller.GetAsync($"{SchedulePath}?q=%25"), HttpStatusCode.OK);
        Assert.Equal(first, Id(Assert.Single(literal.GetProperty("items").EnumerateArray())));
        firstRule["name"] = "A lịch đã sửa";
        var reread = await ExpectJsonAsync(UpdateAsync(caller, first, firstRule), HttpStatusCode.OK);
        Assert.Equal("9223372036854775807", reread.GetProperty("earlyAttendanceMinutesText").GetString());
        using var cancelled = await CancelAsync(caller, first);
        Assert.Equal(HttpStatusCode.NoContent, cancelled.StatusCode);
        var archived = await ExpectJsonAsync(caller.GetAsync($"{SchedulePath}?status=cancelled"), HttpStatusCode.OK);
        Assert.Equal(first, Id(Assert.Single(archived.GetProperty("items").EnumerateArray())));
        var detail = await GetDetailAsync(caller, first);
        Assert.Equal(new[] { "2026-12-06", "2026-12-13" }, Dates(detail));
        Assert.Equal("08:00:00.0000001", detail.GetProperty("lessons")[0].GetProperty("startTime").GetString());

        var duplicate = new Dictionary<string, object?>(firstRule) { ["earlyAttendanceMinutes"] = 0 };
        await ExpectProblemAsync(await UpdateAsync(caller, first, duplicate), HttpStatusCode.BadRequest);
        using var invalidSort = await caller.GetAsync($"{SchedulePath}?sort=name");
        Assert.Equal(HttpStatusCode.BadRequest, invalidSort.StatusCode);
    }

    [Fact]
    public async Task Each_action_requires_its_own_grant_for_a_schedule_created_by_someone_else()
    {
        await using var fixture = new LessonSchedulingFixture();
        await fixture.VerifyRoutesAsync();
        await fixture.LoginAdminAsync();
        using var anonymous = OpenClient(fixture.Host);
        var unknown = Guid.NewGuid();
        await DeniedAsync(anonymous, unknown, HttpStatusCode.Unauthorized, "unauthenticated");
        await DeniedAsync(fixture.Admin, unknown, HttpStatusCode.Forbidden, "forbidden");
        var unrelated = await fixture.UserAsync("other-catalog", ["VIEW"], "CATECHIST");
        await DeniedAsync(unrelated, unknown, HttpStatusCode.Forbidden, "forbidden");
        using var malformed = new StringContent("{", Encoding.UTF8, "application/json");
        await ExpectProblemAsync(await unrelated.PostAsync(SchedulePath, malformed), HttpStatusCode.Forbidden, "forbidden");

        var creator = await fixture.UserAsync("lesson-creator", ["CREATE"]);
        var viewer = await fixture.UserAsync("lesson-viewer", ["VIEW"]);
        var editor = await fixture.UserAsync("lesson-editor", ["UPDATE"]);
        var canceller = await fixture.UserAsync("lesson-canceller", ["CANCEL"]);
        var id = Id(await CreateDetailAsync(creator, Rule()));
        await ExpectProblemAsync(await creator.GetAsync(Item(id)), HttpStatusCode.Forbidden, "forbidden");
        await ExpectProblemAsync(await CreateAsync(viewer, Rule()), HttpStatusCode.Forbidden, "forbidden");
        await ExpectProblemAsync(await UpdateAsync(canceller, id, Rule()), HttpStatusCode.Forbidden, "forbidden");
        await ExpectProblemAsync(await CancelAsync(editor, id), HttpStatusCode.Forbidden, "forbidden");
        Assert.Single((await ExpectJsonAsync(viewer.GetAsync(SchedulePath), HttpStatusCode.OK)).GetProperty("items").EnumerateArray());
        Assert.Equal(id, Id(await GetDetailAsync(viewer, id)));
        Assert.Equal(id, Id(await ExpectJsonAsync(UpdateAsync(editor, id, Rule("Edited")), HttpStatusCode.OK)));
        using var cancelled = await CancelAsync(canceller, id);
        Assert.Equal(HttpStatusCode.NoContent, cancelled.StatusCode);

        var administrator = fixture.Factory.AdministratorId();
        await SetGrantAsync(fixture.Admin, administrator, Function, "VIEW");
        Assert.Equal(id, Id(await GetDetailAsync(fixture.Admin, id)));
        await SetGrantAsync(fixture.Admin, administrator, Function, "VIEW", grant: false);
        await ExpectProblemAsync(await fixture.Admin.GetAsync(Item(id)), HttpStatusCode.Forbidden, "forbidden");
        await ExpectProblemAsync(await viewer.GetAsync(Item(unknown)), HttpStatusCode.NotFound, "resource_not_found");
    }

    [Fact]
    public async Task Create_saves_the_December_example_and_inclusive_canonical_recurrence()
    {
        await using var fixture = new LessonSchedulingFixture();
        await fixture.VerifyRoutesAsync();
        await fixture.LoginAdminAsync();
        fixture.Clock.SetVietnam("2026-11-30T23:59:00");
        await fixture.LoginAdminAsync();
        var caller = await fixture.UserAsync("lesson-staff", Actions);

        using var response = await CreateAsync(caller, Rule("  December lessons  ", "2026-12-01", "2026-12-31"));
        var location = response.Headers.Location?.OriginalString;
        var detail = await ExpectJsonAsync(response, HttpStatusCode.Created);
        var id = Id(detail);
        Assert.NotEqual(Guid.Empty, id);
        Assert.NotNull(location);
        Assert.EndsWith(Item(id), location, StringComparison.OrdinalIgnoreCase);
        Assert.Equal("December lessons", detail.GetProperty("name").GetString());
        Assert.Equal(JsonValueKind.Null, detail.GetProperty("note").ValueKind);
        Assert.Equal(0, detail.GetProperty("earlyAttendanceMinutes").GetInt64());
        Assert.Equal(0, detail.GetProperty("lateAttendanceMinutes").GetInt64());
        Assert.Equal(new[] { "2026-12-06", "2026-12-13", "2026-12-20", "2026-12-27" }, Dates(detail));
        Assert.All(detail.GetProperty("lessons").EnumerateArray(), lesson =>
        {
            Assert.Equal("08:00:00", lesson.GetProperty("startTime").GetString());
            Assert.Equal("11:00:00", lesson.GetProperty("endTime").GetString());
        });
        var retrieved = await ExpectJsonAsync(caller.GetAsync(location), HttpStatusCode.OK);
        Assert.Equal(Dates(detail), Dates(retrieved));

        var inclusive = await CreateDetailAsync(caller, Rule("Inclusive", "2026-12-07", "2026-12-13",
            "11:00:00", "11:00:00.0000001", ["sunday", "monday", "sunday"]));
        Assert.Equal(new[] { "2026-12-07", "2026-12-13" }, Dates(inclusive));
        Assert.Equal(new[] { "monday", "sunday" },
            inclusive.GetProperty("weekdays").EnumerateArray().Select(day => day.GetString()));
        using var db = fixture.OpenSql();
        Assert.Equal(2, fixture.Count(db, "schedules"));
        Assert.Equal(6, fixture.Count(db, "lessons"));
        Assert.Equal(new[] { "11:00:00.0000001", "11:00:00.0000001" },
            EYMManagement.Api.Tests.Acceptance.CatalogSql.ReadStrings(db, """
                SELECT CONVERT(varchar(16), EndTime) FROM dbo.LessonScheduleLessons
                WHERE ScheduleId = @id ORDER BY LessonDate
                """, command => command.Parameters.AddWithValue("@id", Id(inclusive))));
    }

    [Fact]
    public async Task Invalid_rules_and_allowances_leave_the_committed_schedule_unchanged()
    {
        await using var fixture = new LessonSchedulingFixture();
        await fixture.VerifyRoutesAsync();
        await fixture.LoginAdminAsync();
        var caller = await fixture.UserAsync("lesson-validator", Actions);
        var original = await CreateDetailAsync(caller, Rule());
        var id = Id(original);
        var missingName = Rule();
        missingName.Remove("name");
        var publishOnly = new[]
        {
            missingName,
            Rule(name: "  "),
            Rule(start: "2026-12-07", end: "2026-12-06"),
            Rule(weekdays: []),
            Rule(weekdays: ["monday"]),
            Rule(weekdays: ["Sunday"])
        };
        foreach (var invalid in publishOnly)
            await ExpectProblemAsync(await CreateAsync(caller, invalid), HttpStatusCode.BadRequest);

        var invalidWrites = new[]
        {
            Rule(finishes: "08:00:00"),
            Rule(begins: "23:00:00"),
            With("earlyAttendanceMinutes", -1),
            With("lateAttendanceMinutes", null),
            With("earlyAttendanceMinutes", 1.25),
            With("lateAttendanceMinutes", 9223372036854775808UL)
        };
        foreach (var invalid in invalidWrites)
        {
            await ExpectProblemAsync(await CreateAsync(caller, invalid), HttpStatusCode.BadRequest);
            await ExpectProblemAsync(await UpdateAsync(caller, id, invalid), HttpStatusCode.BadRequest);
        }
        using var unsupported = new StringContent("{}", Encoding.UTF8, "text/plain");
        await ExpectProblemAsync(await caller.PostAsync(SchedulePath, unsupported), HttpStatusCode.UnsupportedMediaType, "unsupported_media_type");
        Assert.True(JsonElement.DeepEquals(original, await GetDetailAsync(caller, id)));
        using var db = fixture.OpenSql();
        Assert.Equal(1, fixture.Count(db, "schedules"));
        Assert.Equal(1, fixture.Count(db, "lessons"));

        static Dictionary<string, object?> With(string key, object? value)
        {
            var rule = Rule();
            rule[key] = value;
            return rule;
        }
    }

    [Fact]
    public async Task Recurrence_accepts_the_last_SQL_date_and_more_than_2100_occurrences()
    {
        await using var fixture = new LessonSchedulingFixture();
        await fixture.VerifyRoutesAsync();
        await fixture.LoginAdminAsync();
        var caller = await fixture.UserAsync("lesson-long-series", Actions);
        var last = await CreateDetailAsync(caller, Rule(start: "9999-12-31", end: "9999-12-31", weekdays: ["friday"]));
        Assert.Equal(new[] { "9999-12-31" }, Dates(last));
        var start = new DateOnly(2030, 1, 1);
        var end = start.AddDays(2100);
        string[] all = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
        var series = await CreateDetailAsync(caller, Rule(start: start.ToString("yyyy-MM-dd"),
            end: end.ToString("yyyy-MM-dd"), weekdays: all));
        var dates = Dates(series);
        Assert.Equal(2101, dates.Length);
        Assert.Equal(Enumerable.Range(0, 2101).Select(offset => start.AddDays(offset).ToString("yyyy-MM-dd")), dates);
        using var db = fixture.OpenSql();
        Assert.Equal(2102, fixture.Count(db, "lessons"));
    }

    private static async Task DeniedAsync(HttpClient caller, Guid id, HttpStatusCode status, string problem)
    {
        await ExpectProblemAsync(await caller.GetAsync(SchedulePath), status, problem);
        await ExpectProblemAsync(await caller.GetAsync(Item(id)), status, problem);
        await ExpectProblemAsync(await CreateAsync(caller, Rule()), status, problem);
        await ExpectProblemAsync(await UpdateAsync(caller, id, Rule()), status, problem);
        await ExpectProblemAsync(await CancelAsync(caller, id), status, problem);
    }
}
