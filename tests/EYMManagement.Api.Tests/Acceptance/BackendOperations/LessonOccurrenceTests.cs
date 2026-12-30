using System.Data;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EYMManagement.Api.Tests.Acceptance.CatechistQrAttendance;
using EYMManagement.Application.Catalog;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.DependencyInjection;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.CatechistAttendance.AttendanceFixture;
using static EYMManagement.Api.Tests.Acceptance.CatechistQrAttendance.QrFixture;

namespace EYMManagement.Api.Tests.Acceptance.BackendOperations;

public sealed class LessonOccurrenceTests
{
    private const string NextDate = "2026-12-13";
    private const string ScheduleGate = "EYMManagement.Catalog.LessonSchedules.Write";
    private const string MonthGate = "EYMManagement.Catalog.CatechistAttendance.Month.202612";

    [Fact]
    public async Task Schedule_update_grant_edits_only_the_selected_future_lesson_and_updates_its_QR_window()
    {
        await using var qr = new QrFixture();
        await StartAsync(qr);
        var schedule = Id(await JsonAsync(qr.Admin.PostAsJsonAsync(Schedule, Rule(Date, NextDate)),
            HttpStatusCode.Created));

        qr.Clock.SetVietnam($"{Date}T08:01:00");
        await qr.StartAsync();
        using var editor = await qr.StaffAsync("occurrence-editor", "LESSON_SCHEDULE", "UPDATE");
        using var viewer = await qr.StaffAsync("occurrence-viewer", "LESSON_SCHEDULE", "VIEW");
        using var scanner = await qr.StaffAsync("occurrence-scanner", "QR_ATTENDANCE", "SCAN");
        using var anonymous = OpenClient(qr.Host);
        await ProblemAsync(EditAsync(anonymous, schedule, NextDate, "10:00:00", "11:00:00"),
            HttpStatusCode.Unauthorized, "unauthenticated");
        await ProblemAsync(EditAsync(viewer, schedule, NextDate, "10:00:00", "11:00:00"),
            HttpStatusCode.Forbidden, "forbidden");

        var changed = await JsonAsync(EditAsync(editor, schedule, NextDate, "10:00:00", "11:00:00"),
            HttpStatusCode.OK);
        Assert.Equal(schedule, Id(changed));
        Assert.Equal("08:00:00", changed.GetProperty("startTime").GetString());
        Assert.Equal(2, changed.GetProperty("lessons").GetArrayLength());
        AssertHours(changed, Date, "08:00:00", "09:00:00");
        AssertHours(changed, NextDate, "10:00:00", "11:00:00");
        Assert.True(JsonElement.DeepEquals(changed, await ReadAsync(qr, schedule)));

        var list = await JsonAsync(scanner.GetAsync(Lessons), HttpStatusCode.OK);
        var lesson = Assert.Single(list.GetProperty("items").EnumerateArray(), row =>
            row.GetProperty("scheduleId").GetGuid() == schedule &&
            row.GetProperty("lessonDate").GetString() == NextDate);
        Assert.Equal("upcoming", lesson.GetProperty("windowStatus").GetString());
        Assert.Equal(new DateTimeOffset(2026, 12, 13, 9, 45, 0, TimeSpan.FromHours(7)),
            lesson.GetProperty("checkInOpensAt").GetDateTimeOffset());
        Assert.Equal(new DateTimeOffset(2026, 12, 13, 10, 11, 0, TimeSpan.FromHours(7)),
            lesson.GetProperty("checkInClosesAt").GetDateTimeOffset());
    }

    [Theory]
    [InlineData("07:35:00", "07:50:00", "08:30:00")]
    [InlineData("07:45:00", "10:00:00", "11:00:00")]
    [InlineData("08:00:00", "10:00:00", "11:00:00")]
    public async Task A_reached_current_start_or_current_or_proposed_QR_opening_leaves_times_unchanged(
        string now, string proposedStart, string proposedEnd)
    {
        await using var qr = new QrFixture();
        await StartAsync(qr);
        var schedule = await qr.ScheduleAsync();
        qr.Clock.SetVietnam($"{Date}T{now}");
        await qr.StartAsync();

        await ExpectAsync(EditAsync(qr.Admin, schedule, Date, proposedStart, proposedEnd), HttpStatusCode.Conflict);
        AssertHours(await ReadAsync(qr, schedule), Date, "08:00:00", "09:00:00");
    }

    [Fact]
    public async Task Missing_invalid_cancelled_and_overlapping_edits_fail_but_adjacency_succeeds()
    {
        await using var qr = new QrFixture();
        await StartAsync(qr);
        var schedule = await qr.ScheduleAsync();
        var neighboring = await qr.ScheduleAsync(starts: "09:00:00", ends: "10:00:00", name: "Neighbor");
        var cancelled = await qr.ScheduleAsync(starts: "11:00:00", ends: "12:00:00", name: "Cancelled");
        await ExpectAsync(qr.Admin.PostAsync($"{Schedule}/{cancelled:D}/cancel", null), HttpStatusCode.NoContent);

        await ProblemAsync(EditAsync(qr.Admin, schedule, "2026-02-30", "07:00:00", "08:00:00"),
            HttpStatusCode.BadRequest);
        await ProblemAsync(EditAsync(qr.Admin, schedule, Date, "07:00", "08:00:00"), HttpStatusCode.BadRequest);
        await ProblemAsync(EditAsync(qr.Admin, schedule, Date, "08:00:00", "07:00:00"), HttpStatusCode.BadRequest);
        await ProblemAsync(EditAsync(qr.Admin, schedule, NextDate, "07:00:00", "08:00:00"),
            HttpStatusCode.NotFound, "resource_not_found");
        await ProblemAsync(EditAsync(qr.Admin, Guid.NewGuid(), Date, "07:00:00", "08:00:00"),
            HttpStatusCode.NotFound, "resource_not_found");
        await ProblemAsync(EditAsync(qr.Admin, cancelled, Date, "07:00:00", "08:00:00"),
            HttpStatusCode.Conflict, "lesson_schedule_cancelled");
        await ProblemAsync(EditAsync(qr.Admin, schedule, Date, "08:30:00", "09:00:00.0000001"),
            HttpStatusCode.Conflict, "lesson_schedule_overlap");
        AssertHours(await ReadAsync(qr, schedule), Date, "08:00:00", "09:00:00");

        var adjacent = await JsonAsync(EditAsync(qr.Admin, schedule, Date, "08:30:00", "09:00:00"),
            HttpStatusCode.OK);
        AssertHours(adjacent, Date, "08:30:00", "09:00:00");
        AssertHours(await ReadAsync(qr, neighboring), Date, "09:00:00", "10:00:00");
        AssertHours(await ReadAsync(qr, cancelled), Date, "11:00:00", "12:00:00");
    }

    [Fact]
    public async Task Metadata_edit_uses_saved_hours_and_structural_regeneration_replaces_the_override()
    {
        await using var qr = new QrFixture();
        await StartAsync(qr);
        var schedule = Id(await JsonAsync(qr.Admin.PostAsJsonAsync(Schedule, Rule(Date, NextDate)),
            HttpStatusCode.Created));
        await ExpectAsync(EditAsync(qr.Admin, schedule, Date, "09:00:00", "10:00:00"), HttpStatusCode.OK);
        await qr.ScheduleAsync(name: "Occupies vacated hours");

        qr.Clock.SetVietnam($"{Date}T08:15:00");
        await qr.StartAsync();
        var metadata = await JsonAsync(qr.Admin.PutAsJsonAsync($"{Schedule}/{schedule:D}",
            Rule(Date, NextDate, name: "New description", early: 20)), HttpStatusCode.OK);
        Assert.Equal("New description", metadata.GetProperty("name").GetString());
        Assert.Equal(20, metadata.GetProperty("earlyAttendanceMinutes").GetInt64());
        AssertHours(metadata, Date, "09:00:00", "10:00:00");
        AssertHours(metadata, NextDate, "08:00:00", "09:00:00");

        var regenerated = await JsonAsync(qr.Admin.PutAsJsonAsync($"{Schedule}/{schedule:D}",
            Rule(Date, NextDate, starts: "11:00:00", ends: "12:00:00")), HttpStatusCode.OK);
        AssertHours(regenerated, Date, "11:00:00", "12:00:00");
        AssertHours(regenerated, NextDate, "11:00:00", "12:00:00");
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Occurrence_edit_and_manual_attendance_respect_both_commit_orders(bool attendanceFirst)
    {
        await using var qr = new QrFixture();
        await StartAsync(qr);
        await qr.GrantAdminAsync("CATECHIST_ATTENDANCE", "CREATE");
        var person = await qr.CatechistAsync("Manual attendance");
        var schedule = await qr.ScheduleAsync();
        qr.Clock.SetVietnam($"{Date}T07:40:00");
        await qr.StartAsync();

        using var blocker = OpenCatalogConnection(qr.Factory);
        using var observer = OpenCatalogConnection(qr.Factory);
        var blockerId = CatalogSql.GetSessionId(blocker);
        await using var transaction = (SqlTransaction)await blocker.BeginTransactionAsync();
        if (attendanceFirst)
            await HoldGateAsync(blocker, transaction, MonthGate);
        else
            await HoldOccurrenceAsync(blocker, transaction, schedule);

        Task<HttpResponseMessage> RecordAttendance() => qr.Admin.PostAsJsonAsync(Attendance,
            CheckInBody(person, schedule, $"{Date}T07:39:00"));
        Task<HttpResponseMessage> Edit() => EditAsync(qr.Admin, schedule, Date, "08:30:00", "09:30:00");
        var first = attendanceFirst ? RecordAttendance() : Edit();
        await WaitForBlockedAsync(observer, blockerId, 1, first);
        var second = attendanceFirst ? Edit() : RecordAttendance();
        await WaitForBlockedAsync(observer, blockerId, 2, first, second);
        await transaction.CommitAsync();

        var recorded = await JsonAsync((attendanceFirst ? first : second).WaitAsync(TimeSpan.FromSeconds(30)),
            HttpStatusCode.Created);
        var edit = (attendanceFirst ? second : first).WaitAsync(TimeSpan.FromSeconds(30));
        if (attendanceFirst)
            await ProblemAsync(edit, HttpStatusCode.Conflict, "resource_in_use");
        else
            await ExpectAsync(edit, HttpStatusCode.OK);
        AssertHours(await ReadAsync(qr, schedule), Date,
            attendanceFirst ? "08:00:00" : "08:30:00", attendanceFirst ? "09:00:00" : "09:30:00");
        Assert.Equal(["1"], CatalogSql.ReadStrings(observer, """
            SELECT COUNT(*) FROM dbo.AttendanceReferences
            WHERE Id = @attendance AND ScheduleId = @schedule AND LessonDate = '20261206'
            """, command =>
            {
                command.Parameters.AddWithValue("@attendance", Id(recorded));
                command.Parameters.AddWithValue("@schedule", schedule);
            }));
    }

    [Fact]
    public async Task A_waiting_edit_that_reaches_the_QR_cutoff_rolls_back_the_time_change()
    {
        await using var qr = new QrFixture();
        await StartAsync(qr);
        var schedule = await qr.ScheduleAsync();
        qr.Clock.SetVietnam($"{Date}T07:44:59");
        await qr.StartAsync();

        using var blocker = OpenCatalogConnection(qr.Factory);
        using var observer = OpenCatalogConnection(qr.Factory);
        var blockerId = CatalogSql.GetSessionId(blocker);
        await using var transaction = (SqlTransaction)await blocker.BeginTransactionAsync();
        await HoldOccurrenceAsync(blocker, transaction, schedule);
        var edit = EditAsync(qr.Admin, schedule, Date, "08:30:00", "09:30:00");
        await WaitForBlockedAsync(observer, blockerId, 1, edit);
        qr.Clock.SetVietnam($"{Date}T07:45:00");
        await transaction.CommitAsync();

        await ExpectAsync(edit.WaitAsync(TimeSpan.FromSeconds(30)), HttpStatusCode.Conflict);
        AssertHours(await ReadAsync(qr, schedule), Date, "08:00:00", "09:00:00");
    }

    [Fact]
    public async Task Competing_edits_cannot_both_commit_overlapping_new_times()
    {
        await using var qr = new QrFixture();
        await StartAsync(qr);
        var firstSchedule = await qr.ScheduleAsync();
        var secondSchedule = await qr.ScheduleAsync(starts: "09:00:00", ends: "10:00:00", name: "Second");

        using var blocker = OpenCatalogConnection(qr.Factory);
        using var observer = OpenCatalogConnection(qr.Factory);
        var blockerId = CatalogSql.GetSessionId(blocker);
        await using var transaction = (SqlTransaction)await blocker.BeginTransactionAsync();
        await HoldGateAsync(blocker, transaction, ScheduleGate);
        var first = EditAsync(qr.Admin, firstSchedule, Date, "11:00:00", "12:00:00");
        var second = EditAsync(qr.Admin, secondSchedule, Date, "11:00:00", "12:00:00");
        await WaitForBlockedAsync(observer, blockerId, 2, first, second);
        await transaction.CommitAsync();

        var responses = await Task.WhenAll(first, second).WaitAsync(TimeSpan.FromSeconds(30));
        using var firstResponse = responses[0];
        using var secondResponse = responses[1];
        Assert.Single(responses, response => response.StatusCode == HttpStatusCode.OK);
        using var conflict = Assert.Single(responses, response => response.StatusCode == HttpStatusCode.Conflict);
        await ProblemAsync(Task.FromResult(conflict), HttpStatusCode.Conflict, "lesson_schedule_overlap");
        Assert.Equal(["1"], CatalogSql.ReadStrings(observer, """
            SELECT COUNT(*) FROM dbo.LessonScheduleLessons
            WHERE LessonDate = '20261206' AND StartTime = '11:00' AND EndTime = '12:00'
            """));
    }

    [Fact]
    public async Task An_existing_QR_attendance_reference_prevents_editing_even_before_opening()
    {
        await using var qr = new QrFixture();
        await StartAsync(qr);
        await qr.GrantAdminAsync("CATECHIST_QR", "ISSUE");
        var catechist = await qr.CatechistAsync("QR attendance");
        var token = await qr.SeedScanTokenAsync(catechist);
        var schedule = await qr.ScheduleAsync();
        qr.Clock.SetVietnam($"{Date}T07:50:00");
        await qr.StartAsync();
        using var scanner = await qr.StaffAsync("occurrence-locked-qr", "QR_ATTENDANCE", "SCAN");
        await ExpectAsync(ScanAsync(scanner, Lesson(schedule), token), HttpStatusCode.OK);

        qr.Clock.SetVietnam($"{Date}T07:40:00");
        await qr.StartAsync();
        await ProblemAsync(EditAsync(qr.Admin, schedule, Date, "08:30:00", "09:30:00"),
            HttpStatusCode.Conflict, "resource_in_use");
        AssertHours(await ReadAsync(qr, schedule), Date, "08:00:00", "09:00:00");
        using var db = OpenCatalogConnection(qr.Factory);
        Assert.Equal(["1"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.AttendanceReferences"));
    }

    [Fact]
    public async Task Maximum_SQL_date_keeps_QR_closing_and_selection_horizon_representable()
    {
        const string maximumDate = "9999-12-31";
        await using var qr = new QrFixture();
        await StartAsync(qr);
        var schedule = await qr.ScheduleAsync(maximumDate, "23:50:00", "23:59:00", late: 30);
        using var scanner = await qr.StaffAsync("max-date-scanner", "QR_ATTENDANCE", "SCAN");
        await ProblemAsync(scanner.GetAsync($"{Lesson(schedule, maximumDate)}/summary"),
            HttpStatusCode.Conflict, "qr_lesson_unavailable");

        var updated = await JsonAsync(EditAsync(qr.Admin, schedule, maximumDate, "23:45:00", "23:58:00"),
            HttpStatusCode.OK);
        AssertHours(updated, maximumDate, "23:45:00", "23:58:00");

        // Session creation uses an expiry after the maximum date here, so exercise the actual query without a session.
        qr.Clock.SetVietnam($"{maximumDate}T23:45:00");
        await using var scope = qr.Host.Services.CreateAsyncScope();
        var reader = scope.ServiceProvider.GetRequiredService<IQrAttendanceReader>();
        var lesson = Assert.Single((await reader.ListLessonsAsync(CancellationToken.None)).Items);
        Assert.Equal(schedule, lesson.ScheduleId);
        Assert.Equal(new DateTimeOffset(9999, 12, 31, 23, 58, 0, TimeSpan.FromHours(7)), lesson.CheckInClosesAt);
        Assert.Equal("open", lesson.WindowStatus);
    }

    private static async Task StartAsync(QrFixture qr)
    {
        await qr.StartAsync();
        await qr.GrantAdminAsync("LESSON_SCHEDULE", "VIEW", "CREATE", "UPDATE", "CANCEL");
    }

    private static object Rule(string startDate, string endDate, string name = "Recurring lesson",
        string starts = "08:00:00", string ends = "09:00:00", int early = 15) =>
        new
        {
            name, startDate, endDate, weekdays = new[] { "sunday" }, startTime = starts, endTime = ends,
            earlyAttendanceMinutes = early, lateAttendanceMinutes = 10
        };

    private static Task<HttpResponseMessage> EditAsync(HttpClient client, Guid schedule, string date,
        string startTime, string endTime) =>
        client.PutAsJsonAsync($"{Schedule}/{schedule:D}/lessons/{date}", new { startTime, endTime });

    private static Task<JsonElement> ReadAsync(QrFixture qr, Guid schedule) =>
        JsonAsync(qr.Admin.GetAsync($"{Schedule}/{schedule:D}"), HttpStatusCode.OK);

    private static void AssertHours(JsonElement detail, string date, string starts, string ends)
    {
        var lesson = Assert.Single(detail.GetProperty("lessons").EnumerateArray(),
            item => item.GetProperty("date").GetString() == date);
        Assert.Equal(starts, lesson.GetProperty("startTime").GetString());
        Assert.Equal(ends, lesson.GetProperty("endTime").GetString());
    }

    private static async Task HoldGateAsync(SqlConnection db, SqlTransaction transaction, string key)
    {
        using var command = db.CreateCommand();
        command.Transaction = transaction;
        command.CommandText = """
            DECLARE @result int;
            EXEC @result = sys.sp_getapplock @Resource = @key, @LockMode = 'Exclusive',
                @LockOwner = 'Transaction', @LockTimeout = 5000, @DbPrincipal = 'public';
            SELECT @result;
            """;
        command.Parameters.Add("@key", SqlDbType.NVarChar, 255).Value = key;
        Assert.True(Convert.ToInt32(await command.ExecuteScalarAsync()) >= 0, "Could not hold the fixture gate.");
    }

    private static async Task HoldOccurrenceAsync(SqlConnection db, SqlTransaction transaction, Guid schedule)
    {
        using var command = db.CreateCommand();
        command.Transaction = transaction;
        command.CommandText = """
            SELECT 1 FROM dbo.LessonScheduleLessons WITH (XLOCK, HOLDLOCK)
                WHERE ScheduleId = @schedule AND LessonDate = '20261206';
            """;
        command.Parameters.AddWithValue("@schedule", schedule);
        Assert.Equal(1, await command.ExecuteScalarAsync());
    }

    private static async Task WaitForBlockedAsync(SqlConnection db, int blocker, int expected,
        params Task<HttpResponseMessage>[] pending)
    {
        using var command = db.CreateCommand();
        command.CommandText = """
            WITH blocked_requests AS (
                SELECT session_id FROM sys.dm_exec_requests
                    WHERE database_id = DB_ID() AND blocking_session_id = @blocker
                UNION ALL
                SELECT waiting.session_id FROM sys.dm_exec_requests AS waiting
                    JOIN blocked_requests AS leading ON waiting.blocking_session_id = leading.session_id
                    WHERE waiting.database_id = DB_ID()
            )
            SELECT COUNT(DISTINCT session_id) FROM blocked_requests;
            """;
        command.Parameters.Add("@blocker", SqlDbType.Int).Value = blocker;
        var deadline = DateTime.UtcNow.AddSeconds(10);
        while (DateTime.UtcNow < deadline)
        {
            foreach (var request in pending)
            {
                if (request.IsCompleted)
                {
                    using var early = await request;
                    Assert.Fail($"Expected a request waiting on the fixture barrier. HTTP {(int)early.StatusCode}.");
                }
            }
            if (Convert.ToInt32(await command.ExecuteScalarAsync()) >= expected)
                return;
            await Task.Delay(25);
        }
        throw new TimeoutException($"Expected {expected} requests to reach the fixture barrier.");
    }
}
