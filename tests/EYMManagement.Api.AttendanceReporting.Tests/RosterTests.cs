using System.IO.Compression;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using System.Xml.Linq;
using EYMManagement.Api.Tests.Acceptance;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Data.SqlClient;
using static EYMManagement.Api.AttendanceReporting.Tests.ReportingFixture;

namespace EYMManagement.Api.AttendanceReporting.Tests;

public sealed class RosterTests
{
    [Fact]
    public async Task Roster_creation_and_adjustment_enforce_year_and_cohort_scope_without_partial_writes()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var current = await fixture.YearAsync();
        var future = await fixture.YearAsync("Unselected future year", "2027-09-01", "2028-05-31", isCurrent: false);
        var division = await fixture.DivisionAsync("Scoped roster division");
        var room = await fixture.ClassroomAsync(current, division, "LOCAL", "Selected year classroom");
        var outOfYearRoom = await fixture.ClassroomAsync(future, division, "FUTURE", "Other year classroom");
        var person = await fixture.CatechistAsync("ScopeRosterPerson");
        await fixture.AssignAsync(current, room, person);
        var legacy = await fixture.SaveAsync(Rule("Roster adjustment target", startTime: "06:00:00", endTime: "07:00:00"));
        var legacyPath = $"{Schedules}/{legacy:D}";
        var before = await JsonAsync(fixture.Admin.GetAsync(legacyPath));
        var role = await fixture.RoleAsync("Scoped schedule writer",
            [.. CohortRead, ("ACADEMIC_YEAR", "VIEW"), ("CATECHIST", "VIEW"), ("LESSON_SCHEDULE", "VIEW"),
                ("LESSON_SCHEDULE", "CREATE"), ("LESSON_SCHEDULE", "UPDATE")]);
        using var writer = await fixture.UserAsync("scoped-roster", role);
        await ReplyAsync(writer.GetAsync($"{Years}/{future:D}"), HttpStatusCode.NotFound);

        var outsideScope = Rule("Unselected academic year", "2027-09-05", roster: Roster(future));
        await ReplyAsync(writer.PostAsJsonAsync(Schedules, outsideScope), HttpStatusCode.NotFound);
        await fixture.GrantsAsync(role, ("ACADEMIC_YEAR", "UPDATE"));
        var allowedFuture = Id(await JsonAsync(writer.PostAsJsonAsync(Schedules, outsideScope), HttpStatusCode.Created));

        var wrongRoom = Rule("Classroom belongs to another year", roster: Roster(current, "classrooms", [outOfYearRoom]));
        await ReplyAsync(fixture.Admin.PostAsJsonAsync(Schedules, wrongRoom), HttpStatusCode.NotFound);
        var currentSelection = Roster(current, "classrooms", [room]);
        var currentRule = Rule("Staff roster save", roster: currentSelection);
        await ReplyAsync(fixture.Admin.DeleteAsync(CatalogApiFactory.Grant(role, "CATECHIST_ASSIGNMENT", "VIEW")),
            HttpStatusCode.NoContent);
        await ReplyAsync(writer.GetAsync($"/api/catalog/classrooms/{room:D}"), HttpStatusCode.OK);
        await ReplyAsync(writer.PostAsJsonAsync(Schedules, currentRule), HttpStatusCode.Forbidden);
        await ReplyAsync(fixture.Admin.DeleteAsync(CatalogApiFactory.Grant(role, "CLASS", "VIEW")),
            HttpStatusCode.NoContent);
        await fixture.GrantsAsync(role, ("CATECHIST_ASSIGNMENT", "VIEW"));
        await ReplyAsync(writer.PostAsJsonAsync(Schedules, currentRule), HttpStatusCode.Forbidden);
        await fixture.GrantsAsync(role, ("CLASS", "VIEW"));
        await ReplyAsync(writer.PutAsJsonAsync(legacyPath + "/roster", currentSelection), HttpStatusCode.Forbidden);
        Assert.True(JsonElement.DeepEquals(before, await JsonAsync(fixture.Admin.GetAsync(legacyPath))));

        using (var database = fixture.OpenSql())
        {
            Assert.Equal(new[] { "Roster adjustment target", "Unselected academic year" },
                CatalogSql.ReadStrings(database, "SELECT Name FROM dbo.LessonSchedules ORDER BY Name"));
            Assert.Equal(new[] { DefaultLesson, "2027-09-05" }, CatalogSql.ReadStrings(database,
                "SELECT CONVERT(char(10), LessonDate, 23) FROM dbo.LessonScheduleLessons ORDER BY LessonDate"));
        }
        var saved = await JsonAsync(writer.PostAsJsonAsync(Schedules, currentRule), HttpStatusCode.Created);
        var adjusted = await JsonAsync(fixture.Admin.PutAsJsonAsync(legacyPath + "/roster", currentSelection));
        Assert.Equal(current, saved.GetProperty("roster").GetProperty("academicYearId").GetGuid());
        Assert.Equal(current, adjusted.GetProperty("roster").GetProperty("academicYearId").GetGuid());
        Assert.True(JsonElement.DeepEquals(before.GetProperty("lessons"), adjusted.GetProperty("lessons")));
        var futureDetail = await JsonAsync(fixture.Admin.GetAsync($"{Schedules}/{allowedFuture:D}"));
        Assert.Equal(future, futureDetail.GetProperty("roster").GetProperty("academicYearId").GetGuid());

        await fixture.AtAsync("2026-12-06T12:00:00");
        await fixture.GrantAdminAsync(("REPORT", "VIEW"));
        var report = await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details&classroomId={room:D}"));
        Assert.Equal(2, Items(report).Length);
        Assert.Equal(new[] { legacy, Id(saved) }.Order(), Items(report).Select(ReportTests.ScheduleId).Order());
        Assert.All(Items(report), item => Assert.Equal(person, item.GetProperty("catechistId").GetGuid()));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Classroom_workbook_confirmation_updates_future_memberships_and_keeps_frozen_labels(bool rostered)
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync();
        var original = await fixture.DivisionAsync("Original roster division");
        var replacement = await fixture.DivisionAsync("Updated roster division");
        var room = await fixture.ClassroomAsync(year, original, "ROSTER", "Original roster class");
        var person = await fixture.CatechistAsync("WorkbookPerson");
        await fixture.AssignAsync(year, room, person);
        if (rostered)
            await fixture.SaveAsync(Rule("Classroom workbook dates", to: "2026-12-13", roster: Roster(year)));
        await fixture.AtAsync("2026-12-06T07:45:00");
        await fixture.GrantAdminAsync(("CLASS", "IMPORT"));

        const string workbookPath = "/api/catalog/classrooms/import/templates/roster";
        using var blank = await fixture.Admin.GetAsync(workbookPath + "/blank");
        await AssertStatusAsync(blank, HttpStatusCode.OK);
        var bytes = PopulateClassroom(await blank.Content.ReadAsByteArrayAsync(), new Dictionary<string, string>
        {
            ["ID lớp học"] = room.ToString("D"),
            ["Mã lớp"] = "ROSTER",
            ["Tên lớp học"] = "Workbook roster class",
            ["ID ngành"] = replacement.ToString("D"),
        });
        var review = await JsonAsync(UploadAsync(fixture.Admin, workbookPath + "/preview?report=detailed&mode=overwrite", bytes));
        Assert.True(review.GetProperty("valid").GetBoolean());
        var before = await JsonAsync(fixture.Admin.GetAsync($"/api/catalog/classrooms/{room:D}"));
        Assert.Equal("Original roster class", before.GetProperty("name").GetString());
        var result = await JsonAsync(UploadAsync(fixture.Admin, workbookPath + "/confirm?mode=overwrite", bytes,
            review.GetProperty("previewToken").GetString()));
        Assert.Equal(1, Count(result, "updated"));
        var after = await JsonAsync(fixture.Admin.GetAsync($"/api/catalog/classrooms/{room:D}"));
        Assert.Equal("Workbook roster class", after.GetProperty("name").GetString());
        Assert.Equal(replacement, after.GetProperty("divisionId").GetGuid());
        if (!rostered)
            return;
        await fixture.AtAsync("2026-12-13T12:00:00");
        await fixture.GrantAdminAsync(("REPORT", "VIEW"));

        await AssertDivisionAsync(original, DefaultLesson, "Original roster class");
        await AssertDivisionAsync(replacement, "2026-12-13", "Workbook roster class");

        async Task AssertDivisionAsync(Guid division, string date, string classroom)
        {
            var report = await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details&divisionId={division:D}"));
            var row = Assert.Single(Items(report));
            Assert.Equal(person, row.GetProperty("catechistId").GetGuid());
            Assert.Equal(date, Date(row));
            Assert.Equal(classroom, Assert.Single(row.GetProperty("classroomLabels").EnumerateArray()).GetString());
        }
    }

    [Fact]
    public async Task Bulk_delete_rolls_back_on_conflict_and_removes_only_future_selection_of_a_deleted_person()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync();
        var division = await fixture.DivisionAsync("Bulk delete division");
        var classroom = await fixture.ClassroomAsync(year, division, "BULK", "Bulk classroom");
        var removable = await fixture.CatechistAsync("BulkRemovable");
        var assigned = await fixture.CatechistAsync("BulkAssigned");
        await fixture.AssignAsync(year, classroom, assigned);
        await fixture.SaveAsync(Rule("Bulk roster dates", to: "2026-12-13",
            roster: Roster(year, "catechists", [removable, assigned])));
        await fixture.GrantAdminAsync(("CATECHIST", "DELETE"), ("REPORT", "VIEW"));
        const string catechists = "/api/catalog/catechists";
        await fixture.AtAsync("2026-12-06T12:00:00");

        await ReplyAsync(fixture.Admin.PostAsJsonAsync(catechists + "/bulk-delete", new { ids = new[] { removable, assigned } }),
            HttpStatusCode.Conflict);
        await ReplyAsync(fixture.Admin.GetAsync($"{catechists}/{removable:D}"), HttpStatusCode.OK);
        var blocked = await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details"));
        Assert.Equal(2, Items(blocked).Length);

        await ReplyAsync(fixture.Admin.PostAsJsonAsync(catechists + "/bulk-delete", new { ids = new[] { removable } }),
            HttpStatusCode.NoContent);
        await ReplyAsync(fixture.Admin.GetAsync($"{catechists}/{removable:D}"), HttpStatusCode.NotFound);
        await fixture.AtAsync("2026-12-13T12:00:00");
        var rows = Items(await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details")));
        Assert.Equal(3, rows.Length);
        var historical = Assert.Single(rows, row => row.GetProperty("catechistId").GetGuid() == removable);
        Assert.Equal(DefaultLesson, Date(historical));
        Assert.Contains("BulkRemovable", Name(historical), StringComparison.Ordinal);
        var future = Assert.Single(rows, row => Date(row) == "2026-12-13");
        Assert.Equal(assigned, future.GetProperty("catechistId").GetGuid());
    }

    [Fact]
    public async Task Full_range_is_validated_even_when_generated_lessons_stop_inside_the_year()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync(isCurrent: false);
        var prior = await fixture.SaveAsync(Rule("Legacy range", "2027-05-30", "2027-06-01", startTime: "06:00:00", endTime: "07:00:00"));

        await ReplyAsync(fixture.Admin.PutAsJsonAsync($"{Schedules}/{prior:D}/roster", Roster(year)),
            HttpStatusCode.BadRequest);
        await ReplyAsync(fixture.Admin.PostAsJsonAsync(Schedules,
            Rule("Invalid range", "2027-05-30", "2027-06-01", roster: Roster(year))), HttpStatusCode.BadRequest);
        using var sql = fixture.OpenSql();
        Assert.Equal(["Legacy range"], CatalogSql.ReadStrings(sql, "SELECT Name FROM dbo.LessonSchedules ORDER BY Name"));

        var valid = await fixture.SaveAsync(Rule("Valid in-year range", "2027-05-30", YearEnd, roster: Roster(year)));
        var detail = await JsonAsync(fixture.Admin.GetAsync($"{Schedules}/{valid:D}"));
        Assert.Equal(year, detail.GetProperty("roster").GetProperty("academicYearId").GetGuid());
        Assert.Equal("2027-05-30", Assert.Single(detail.GetProperty("lessons").EnumerateArray()).GetProperty("date").GetString());

        await ReplyAsync(fixture.Admin.PutAsJsonAsync($"{Years}/{year:D}", new
        {
            name = "Still valid year", startDate = YearStart, endDate = "2027-05-30", isCurrent = false
        }), HttpStatusCode.Conflict);
        await ReplyAsync(fixture.Admin.DeleteAsync($"{Years}/{year:D}"), HttpStatusCode.Conflict);
        Assert.Equal(YearEnd, (await JsonAsync(fixture.Admin.GetAsync($"{Years}/{year:D}"))).GetProperty("endDate").GetString());
    }

    [Fact]
    public async Task Opened_roster_keeps_both_saved_labels_and_future_roster_uses_changed_memberships()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync();
        var division = await fixture.DivisionAsync("Historic division");
        var old = await fixture.ClassroomAsync(year, division, "OLD", "Historic class");
        var other = await fixture.ClassroomAsync(year, division, "NEW", "Other class");
        var catechist = await fixture.CatechistAsync("RosterPerson");
        await fixture.AssignAsync(year, old, catechist);
        await fixture.AssignAsync(year, other, catechist);
        await fixture.SaveAsync(Rule("Two Sundays", to: "2026-12-13", roster: Roster(year)));

        // The first occurrence opened at 07:45. There are no check-ins at either occurrence.
        await fixture.AtAsync("2026-12-06T07:45:00");
        await fixture.UnassignAsync(year, old, catechist);
        await ReplyAsync(fixture.Admin.PutAsJsonAsync($"/api/catalog/classrooms/{other:D}",
            new { name = "New class label", divisionId = division }), HttpStatusCode.OK);
        await fixture.AtAsync("2026-12-13T12:00:00");
        await fixture.GrantAdminAsync(("REPORT", "VIEW"));

        var rows = Items(await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details"))).OrderBy(Date).ToArray();
        Assert.Equal([DefaultLesson, "2026-12-13"], rows.Select(Date));
        Assert.All(rows, row => Assert.Equal(catechist, row.GetProperty("catechistId").GetGuid()));
        Assert.Equal(["Historic class", "Other class"], Labels(rows[0]));
        Assert.Equal(["New class label"], Labels(rows[1]));

        var historicOnly = Items(await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details&classroomId={old:D}")));
        Assert.Equal(DefaultLesson, Date(Assert.Single(historicOnly)));

        static string[] Labels(System.Text.Json.JsonElement row) =>
            row.GetProperty("classroomLabels").EnumerateArray().Select(label => label.GetString()!).Order().ToArray();
    }

    [Fact]
    public async Task Initializing_known_empty_roster_leaves_existing_recurrence_and_legacy_lessons_intact()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync();
        var legacy = await fixture.SaveAsync(Rule("Existing schedule", to: "2026-12-13"));
        var before = await JsonAsync(fixture.Admin.GetAsync($"{Schedules}/{legacy:D}"));
        Assert.True(!before.TryGetProperty("roster", out var unrostered) || unrostered.ValueKind == System.Text.Json.JsonValueKind.Null);
        await fixture.AtAsync("2026-12-06T08:00:00");

        var after = await JsonAsync(fixture.Admin.PutAsJsonAsync($"{Schedules}/{legacy:D}/roster", Roster(year)));
        Assert.Equal(year, after.GetProperty("roster").GetProperty("academicYearId").GetGuid());
        Assert.Equal(new[] { DefaultLesson, "2026-12-13" },
            after.GetProperty("lessons").EnumerateArray().Select(lesson => lesson.GetProperty("date").GetString()));
        await fixture.AtAsync("2026-12-13T11:00:00");
        await fixture.GrantAdminAsync(("REPORT", "VIEW"));
        var lessons = Items(await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=lessons"))).OrderBy(Date).ToArray();
        Assert.Equal(2, lessons.Length);
        Assert.Equal(System.Text.Json.JsonValueKind.Null, lessons[0].GetProperty("expected").ValueKind);
        Assert.Equal(0, Count(lessons[1], "expected"));
    }

    [Theory]
    [InlineData(false, false)]
    [InlineData(false, true)]
    [InlineData(true, false)]
    [InlineData(true, true)]
    public async Task Cancellation_and_check_in_serialize_and_keep_the_roster(bool qr, bool checkInFirst)
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        await fixture.GrantAdminAsync(("QR_ATTENDANCE", "SCAN"));
        var year = await fixture.YearAsync();
        var person = await fixture.CatechistAsync("Race member");
        var schedule = await fixture.SaveAsync(Rule("Cancellation race", roster: Roster(year, "catechists", [person])));
        var path = $"{Schedules}/{schedule:D}";
        var before = await JsonAsync(fixture.Admin.GetAsync(path));
        await fixture.AtAsync("2026-12-06T07:59:00");

        using var observer = fixture.OpenSql();
        var secret = RandomNumberGenerator.GetBytes(32);
        var token = "eym-qr-v1." + WebEncoders.Base64UrlEncode(secret);
        if (qr)
        {
            using var seed = observer.CreateCommand();
            // Seed a known code for this disposable database, independent of QR rendering.
            seed.CommandText = """
                INSERT dbo.CatechistQrCodes
                    (CatechistId, TokenDigest, ProtectedPayload, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
                VALUES (@person, @digest, 0x00, SYSUTCDATETIME(), SYSUTCDATETIME(), N'fixture', N'fixture');
                """;
            seed.Parameters.AddWithValue("@person", person);
            seed.Parameters.AddWithValue("@digest", SHA256.HashData(secret));
            Assert.Equal(1, await seed.ExecuteNonQueryAsync());
        }

        if (checkInFirst)
        {
            await RunSqlAsync(observer, """
                CREATE TABLE dbo.RosterCancellationBarrier (Step int NOT NULL);
                INSERT dbo.RosterCancellationBarrier VALUES (0);
                """);
            await RunSqlAsync(observer, """
                CREATE TRIGGER dbo.PauseRosterCancellation ON dbo.AttendanceReferences AFTER INSERT AS
                BEGIN
                    SET NOCOUNT ON;
                    UPDATE dbo.RosterCancellationBarrier SET Step = Step + 1;
                END
                """);
        }

        using var blocker = fixture.OpenSql();
        var blockingSession = CatalogSql.GetSessionId(blocker);
        await using var transaction = (SqlTransaction)await blocker.BeginTransactionAsync();
        using var hold = blocker.CreateCommand();
        hold.Transaction = transaction;
        if (checkInFirst)
        {
            hold.CommandText = "UPDATE dbo.RosterCancellationBarrier SET Step = Step + 1;";
            await hold.ExecuteNonQueryAsync();
        }
        else
        {
            hold.CommandText = "SELECT Id FROM dbo.LessonSchedules WITH (UPDLOCK, HOLDLOCK) WHERE Id = @schedule;";
            hold.Parameters.AddWithValue("@schedule", schedule);
            Assert.Equal(schedule, await hold.ExecuteScalarAsync());
        }

        var first = checkInFirst ? CheckIn() : Cancel();
        await WaitForBlockerAsync(blockingSession);
        using var blocked = observer.CreateCommand();
        blocked.CommandText = """
            SELECT session_id FROM sys.dm_exec_requests
            WHERE database_id = DB_ID() AND blocking_session_id = @blocker AND wait_type LIKE 'LCK_M_%';
            """;
        blocked.Parameters.AddWithValue("@blocker", blockingSession);
        var leader = Assert.IsType<short>(await blocked.ExecuteScalarAsync());
        var second = checkInFirst ? Cancel() : CheckIn();
        try
        {
            await WaitForBlockerAsync(leader);
        }
        finally
        {
            await transaction.RollbackAsync();
        }

        await ReplyAsync(first.WaitAsync(TimeSpan.FromSeconds(20)), checkInFirst
            ? qr ? HttpStatusCode.OK : HttpStatusCode.Created
            : HttpStatusCode.NoContent);
        await ExpectCodeAsync(second.WaitAsync(TimeSpan.FromSeconds(20)), HttpStatusCode.Conflict, checkInFirst
            ? "resource_in_use"
            : qr ? "qr_lesson_unavailable" : "lesson_schedule_cancelled");
        var after = await JsonAsync(fixture.Admin.GetAsync(path));
        Assert.Equal(checkInFirst ? "active" : "cancelled", Status(after));
        Assert.True(JsonElement.DeepEquals(before.GetProperty("roster"), after.GetProperty("roster")));
        Assert.True(JsonElement.DeepEquals(before.GetProperty("lessons"), after.GetProperty("lessons")));
        Assert.Equal([checkInFirst ? "1" : "0"], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM dbo.AttendanceReferences;"));
        if (checkInFirst)
            Assert.Equal(["1"], CatalogSql.ReadStrings(observer, "SELECT COUNT(*) FROM [202612].CatechistAttendance;"));

        Task<HttpResponseMessage> Cancel() => fixture.Admin.PostAsync(path + "/cancel", null);
        Task<HttpResponseMessage> CheckIn() => qr
            ? fixture.Admin.PostAsJsonAsync($"/api/catalog/qr-attendance/lessons/{schedule:D}/{DefaultLesson}/scan", new { token })
            : fixture.Admin.PostAsJsonAsync(Attendance,
                new { catechistId = person, scheduleId = schedule, lessonDate = DefaultLesson, checkedInAt = DefaultLesson + "T07:59:00" });
        Task WaitForBlockerAsync(short session) => CatalogSql.WaitUntilBlockedBySessionAsync(observer,
            session, fixture.Factory.CatalogDatabaseName, TimeSpan.FromSeconds(5));
    }

    [Fact]
    public async Task Attendance_blocks_cancel_and_suppresses_the_projected_deadline()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync();
        var person = await fixture.CatechistAsync("Attended member");
        var schedule = await fixture.SaveAsync(Rule("Attended lesson", roster: Roster(year, "catechists", [person])));
        await fixture.AtAsync("2026-12-06T08:02:00");
        await fixture.CheckInAsync(person, schedule, "2026-12-06T08:00:00");
        var path = $"{Schedules}/{schedule:D}";
        var before = await JsonAsync(fixture.Admin.GetAsync(path));
        await ExpectCodeAsync(fixture.Admin.PostAsync(path + "/cancel", null), HttpStatusCode.Conflict, "resource_in_use");
        var row = Assert.Single(Items(await JsonAsync(fixture.Admin.GetAsync(Schedules))));
        Assert.Equal(JsonValueKind.Null, row.GetProperty("cancellationDeadline").ValueKind);
        Assert.True(JsonElement.DeepEquals(before, await JsonAsync(fixture.Admin.GetAsync(path))));
        using var sql = fixture.OpenSql();
        Assert.Equal(["1"], CatalogSql.ReadStrings(sql, "SELECT COUNT(*) FROM dbo.AttendanceReferences;"));
    }

    [Fact]
    public async Task Registration_context_discloses_only_the_current_id_to_a_schedule_creator()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync();
        var creatorRole = await fixture.RoleAsync("Context creator", ("LESSON_SCHEDULE", "CREATE"));
        var viewerRole = await fixture.RoleAsync("Context viewer", ("LESSON_SCHEDULE", "VIEW"));
        using var creator = await fixture.UserAsync("context-creator", creatorRole);
        using var viewer = await fixture.UserAsync("context-viewer", viewerRole);
        await ExpectCodeAsync(creator.GetAsync($"{Years}/current"), HttpStatusCode.Forbidden, "forbidden");
        var context = await JsonAsync(creator.GetAsync($"{Schedules}/registration-context"));
        Assert.Equal("academicYearId", Assert.Single(context.EnumerateObject()).Name);
        Assert.Equal(year, context.GetProperty("academicYearId").GetGuid());
        await ExpectCodeAsync(viewer.GetAsync($"{Schedules}/registration-context"), HttpStatusCode.Forbidden, "forbidden");
    }

    [Fact]
    public async Task Current_registration_supports_granted_rosters_and_create_only_registration()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync();
        var person = await fixture.CatechistAsync("Unassigned registration member");
        var role = await fixture.RoleAsync("Restricted registration creator", ("LESSON_SCHEDULE", "CREATE"));
        using var creator = await fixture.UserAsync("restricted-registration", role);
        var rostered = Rule("Explicit individual registration", roster: Roster(year, "catechists", [person]));
        rostered["expectedCurrentAcademicYearId"] = year;
        await ExpectCodeAsync(creator.PostAsJsonAsync(Schedules, rostered), HttpStatusCode.Forbidden, "forbidden");

        var unrostered = Rule("Create-only registration", startTime: "06:00:00", endTime: "07:00:00");
        unrostered["expectedCurrentAcademicYearId"] = year;
        var empty = await JsonAsync(creator.PostAsJsonAsync(Schedules, unrostered), HttpStatusCode.Created);
        Assert.Equal(JsonValueKind.Null, empty.GetProperty("roster").ValueKind);

        await fixture.GrantsAsync(role, ("CATECHIST", "VIEW"));
        var division = await fixture.DivisionAsync("Registration division");
        await fixture.ClassroomAsync(year, division, "REG", "Registration room");
        var deniedMode = Rule("Division mode without view", roster: Roster(year, "divisions", [division]));
        deniedMode["expectedCurrentAcademicYearId"] = year;
        await ExpectCodeAsync(creator.PostAsJsonAsync(Schedules, deniedMode), HttpStatusCode.Forbidden, "forbidden");
        var saved = await JsonAsync(creator.PostAsJsonAsync(Schedules, rostered), HttpStatusCode.Created);
        var persisted = await JsonAsync(fixture.Admin.GetAsync($"{Schedules}/{Id(saved):D}"));
        var roster = persisted.GetProperty("roster");
        Assert.Equal(year, roster.GetProperty("academicYearId").GetGuid());
        Assert.Equal(person, Assert.Single(roster.GetProperty("ids").EnumerateArray()).GetGuid());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Stale_registration_does_not_write_and_legacy_callers_keep_their_saved_year(bool rostered)
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var originalYear = await fixture.YearAsync();
        var nextYear = await fixture.YearAsync("Next year", "2027-09-01", "2028-05-31", isCurrent: false);
        var existing = await fixture.SaveAsync(Rule("Keep this roster", roster: Roster(originalYear)));
        await ReplyAsync(fixture.Admin.PutAsJsonAsync($"{Years}/{nextYear:D}",
            new { name = "Next year", startDate = "2027-09-01", endDate = "2028-05-31", isCurrent = true }),
            HttpStatusCode.OK);

        var candidate = Rule("Registration opened before switch", "2027-09-05", roster: rostered ? Roster(nextYear) : null);
        candidate["expectedCurrentAcademicYearId"] = originalYear;
        await ExpectCodeAsync(fixture.Admin.PostAsJsonAsync(Schedules, candidate),
            HttpStatusCode.Conflict, "current_academic_year_changed");
        using var sql = fixture.OpenSql();
        Assert.Equal(["Keep this roster"], CatalogSql.ReadStrings(sql, "SELECT Name FROM dbo.LessonSchedules;"));
        Assert.Equal(["1"], CatalogSql.ReadStrings(sql, "SELECT COUNT(*) FROM dbo.LessonScheduleLessons;"));
        var previous = await JsonAsync(fixture.Admin.GetAsync($"{Schedules}/{existing:D}"));
        Assert.Equal(originalYear, previous.GetProperty("roster").GetProperty("academicYearId").GetGuid());

        candidate.Remove("expectedCurrentAcademicYearId");
        await JsonAsync(fixture.Admin.PostAsJsonAsync(Schedules, candidate), HttpStatusCode.Created);
        var legacyRule = Rule("Legacy explicit old year", startTime: "13:00:00", endTime: "14:00:00",
            roster: Roster(originalYear));
        legacyRule["expectedCurrentAcademicYearId"] = nextYear;
        using var mismatch = await fixture.Admin.PostAsJsonAsync(Schedules, legacyRule);
        Assert.Contains(mismatch.StatusCode, new[] { HttpStatusCode.BadRequest, HttpStatusCode.Conflict });
        Assert.DoesNotContain("Legacy explicit old year", CatalogSql.ReadStrings(sql, "SELECT Name FROM dbo.LessonSchedules;"));
        legacyRule.Remove("expectedCurrentAcademicYearId");
        var legacy = await JsonAsync(fixture.Admin.PostAsJsonAsync(Schedules, legacyRule), HttpStatusCode.Created);
        Assert.Equal(originalYear, legacy.GetProperty("roster").GetProperty("academicYearId").GetGuid());
    }

    [Theory]
    [InlineData("lookup")]
    [InlineData("create")]
    [InlineData("empty marker")]
    public async Task Registration_handles_missing_current_year_and_rejects_an_empty_marker(string operation)
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var year = await fixture.YearAsync(isCurrent: false);
        var candidate = Rule("No current year");
        candidate["expectedCurrentAcademicYearId"] = operation == "empty marker" ? Guid.Empty : year;
        if (operation == "lookup")
        {
            await ExpectCodeAsync(fixture.Admin.GetAsync($"{Schedules}/registration-context"),
                HttpStatusCode.NotFound, "current_academic_year_not_selected");
        }
        else
        {
            await ExpectCodeAsync(fixture.Admin.PostAsJsonAsync(Schedules, candidate),
                operation == "empty marker" ? HttpStatusCode.BadRequest : HttpStatusCode.NotFound,
                operation == "empty marker" ? "validation_failed" : "current_academic_year_not_selected");
        }
        using var sql = fixture.OpenSql();
        Assert.Equal(["0"], CatalogSql.ReadStrings(sql, "SELECT COUNT(*) FROM dbo.LessonSchedules;"));
    }

    [Fact]
    public async Task Filtered_divisions_use_explicit_year_scope_and_keep_the_unfiltered_catalog()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var current = await fixture.YearAsync();
        var other = await fixture.YearAsync("Other year", "2027-09-01", "2028-05-31", isCurrent: false);
        var currentDivision = await fixture.DivisionAsync("Only current");
        var otherDivision = await fixture.DivisionAsync("Only other");
        var emptyDivision = await fixture.DivisionAsync("Without classes");
        await fixture.ClassroomAsync(current, currentDivision, "D1", "Current room one");
        await fixture.ClassroomAsync(current, currentDivision, "D2", "Current room two");
        await fixture.ClassroomAsync(other, otherDivision, "D3", "Other room");
        var role = await fixture.RoleAsync("Division choices", ("DIVISION", "VIEW"));
        using var reader = await fixture.UserAsync("division-choice-reader", role);
        const string path = "/api/catalog/divisions";
        await ReplyAsync(reader.GetAsync("/api/catalog/classrooms"), HttpStatusCode.Forbidden);
        Assert.Equal(new[] { currentDivision, otherDivision, emptyDivision }.Order(),
            (await JsonAsync(reader.GetAsync(path))).EnumerateArray().Select(Id).Order());
        var currentChoice = Assert.Single((await JsonAsync(reader.GetAsync($"{path}?academicYearId={current:D}"))).EnumerateArray());
        Assert.Equal(currentDivision, Id(currentChoice));
        Assert.Equal(new[] { "id", "name" }, currentChoice.EnumerateObject().Select(property => property.Name).Order());
        Assert.Empty((await JsonAsync(reader.GetAsync($"{path}?academicYearId={other:D}"))).EnumerateArray());
        Assert.Equal(otherDivision, Id(Assert.Single(
            (await JsonAsync(fixture.Admin.GetAsync($"{path}?academicYearId={other:D}"))).EnumerateArray())));
    }

    [Fact]
    public async Task Viewer_cannot_switch_current_year_and_authorized_update_leaves_exactly_one_current()
    {
        await using var fixture = new ReportingFixture();
        await fixture.StartAsync();
        var first = await fixture.YearAsync("Original year", isCurrent: false);
        var second = await fixture.YearAsync("Eligible year", "2027-09-01", "2028-05-31", isCurrent: false);
        var role = await fixture.RoleAsync("Academic-year viewer", ("ACADEMIC_YEAR", "VIEW"));
        using var viewer = await fixture.UserAsync("designation-viewer", role);
        var original = new { name = "Original year", startDate = YearStart, endDate = YearEnd, isCurrent = true };
        await JsonAsync(fixture.Admin.PutAsJsonAsync($"{Years}/{first:D}", original));
        await AssertSoleCurrentAsync(first);

        var secondPath = $"{Years}/{second:D}";
        var before = await JsonAsync(fixture.Admin.GetAsync(secondPath));
        var designation = new { name = "Edited eligible year", startDate = "2027-09-01", endDate = "2028-05-31", isCurrent = true };
        await ExpectCodeAsync(viewer.PutAsJsonAsync(secondPath, designation), HttpStatusCode.Forbidden, "forbidden");
        await AssertSoleCurrentAsync(first);
        Assert.True(JsonElement.DeepEquals(before, await JsonAsync(fixture.Admin.GetAsync(secondPath))));

        var ordinaryEdit = new { name = "Ordinary edit", startDate = "2027-09-01", endDate = "2028-05-31" };
        Assert.False((await JsonAsync(fixture.Admin.PutAsJsonAsync(secondPath, ordinaryEdit))).GetProperty("isCurrent").GetBoolean());
        await AssertSoleCurrentAsync(first);
        var switched = await JsonAsync(fixture.Admin.PutAsJsonAsync(secondPath, designation));
        Assert.Equal(designation.name, switched.GetProperty("name").GetString());
        await AssertSoleCurrentAsync(second);

        async Task AssertSoleCurrentAsync(Guid expected)
        {
            Assert.Equal(expected, Id(await JsonAsync(fixture.Admin.GetAsync($"{Years}/current"))));
            var years = (await JsonAsync(fixture.Admin.GetAsync(Years))).EnumerateArray();
            Assert.Equal(expected, Id(Assert.Single(years, year => year.GetProperty("isCurrent").GetBoolean())));
        }
    }

    private static async Task ExpectCodeAsync(Task<HttpResponseMessage> request, HttpStatusCode status, string code)
    {
        using var response = await request;
        await AssertStatusAsync(response, status);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(code, problem.GetProperty("code").GetString());
    }

    private static async Task<HttpResponseMessage> UploadAsync(HttpClient client, string path, byte[] workbook, string? proof = null)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, path) { Content = new ByteArrayContent(workbook) };
        request.Content.Headers.ContentType = new MediaTypeHeaderValue("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        if (proof is not null)
            request.Headers.Add("X-Import-Preview", proof);
        return await client.SendAsync(request);
    }

    private static byte[] PopulateClassroom(byte[] blank, IReadOnlyDictionary<string, string> values)
    {
        using var buffer = new MemoryStream();
        buffer.Write(blank);
        buffer.Position = 0;
        using (var book = new ZipArchive(buffer, ZipArchiveMode.Update, leaveOpen: true))
        {
            const string sheetName = "xl/worksheets/sheet1.xml";
            XNamespace sheet = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
            var entry = book.GetEntry(sheetName)!;
            var strings = book.GetEntry("xl/sharedStrings.xml") is { } shared
                ? Read(shared).Descendants(sheet + "si").Select(Text).ToArray() : [];
            var document = Read(entry);
            var rows = document.Root!.Element(sheet + "sheetData")!;
            var header = Assert.Single(rows.Elements(sheet + "row"),
                row => row.Elements(sheet + "c").Any(cell => Value(cell) == "ID lớp học"));
            var number = (int)header.Attribute("r")! + 1;
            var populated = new XElement(sheet + "row", new XAttribute("r", number));
            foreach (var cell in header.Elements(sheet + "c"))
            {
                if (!values.TryGetValue(Value(cell), out var value))
                    continue;
                var column = new string(cell.Attribute("r")!.Value.TakeWhile(char.IsAsciiLetter).ToArray());
                populated.Add(new XElement(sheet + "c", new XAttribute("r", column + number),
                    new XAttribute("t", "inlineStr"), new XElement(sheet + "is", new XElement(sheet + "t", value))));
            }
            Assert.Equal(values.Count, populated.Elements().Count());
            header.AddAfterSelf(populated);
            entry.Delete();
            using var output = book.CreateEntry(sheetName).Open();
            document.Save(output);

            string Text(XElement node) => string.Concat(node.Descendants(sheet + "t").Select(text => text.Value));
            string Value(XElement cell) => (string?)cell.Attribute("t") == "s"
                ? strings[(int)cell.Element(sheet + "v")!] : Text(cell);
        }
        return buffer.ToArray();

        static XDocument Read(ZipArchiveEntry entry)
        {
            using var stream = entry.Open();
            return XDocument.Load(stream);
        }
    }
}
