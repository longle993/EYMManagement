using System.Data.SqlTypes;
using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.CatechistAttendance.AttendanceFixture;
using static EYMManagement.Api.Tests.Acceptance.CatechistQrAttendance.QrFixture;

namespace EYMManagement.Api.Tests.Acceptance.CatechistQrAttendance;

public sealed class QrScanTests
{
    [Fact]
    public async Task Scan_window_boundaries_and_clock_offset_are_applied_to_the_selected_lesson()
    {
        await using var qr = new QrFixture();
        await qr.StartAsync();
        await qr.GrantAdminAsync("LESSON_SCHEDULE", "CREATE");
        await qr.GrantAdminAsync("CATECHIST_QR", "ISSUE");
        var schedule = await qr.ScheduleAsync();
        var lesson = Lesson(schedule);
        var first = await qr.CatechistAsync("Mở");
        var last = await qr.CatechistAsync("Cuối");
        var firstToken = await qr.SeedScanTokenAsync(first);
        var lastToken = await qr.SeedScanTokenAsync(last);
        foreach (var (clock, token, expected) in new[]
        {
            ("07:44:59.9999999", firstToken, "qr_window_closed"),
            ("07:45:00", firstToken, ""),
            ("08:10:59.9999999", lastToken, ""),
            ("08:11:00", lastToken, "qr_window_closed"),
            ("09:00:00", lastToken, "qr_lesson_unavailable")
        })
        {
            qr.Clock.SetVietnam($"{Date}T{clock}");
            await qr.StartAsync();
            var user = $"window-{clock.Replace(":", "").Replace(".", "")}";
            using var scanner = await qr.StaffAsync(user, "QR_ATTENDANCE", "SCAN");
            if (expected.Length > 0)
            {
                await ProblemAsync(ScanAsync(scanner, lesson, token), HttpStatusCode.Conflict, expected);
                continue;
            }
            var receipt = await JsonAsync(ScanAsync(scanner, lesson, token), HttpStatusCode.OK);
            var at = receipt.GetProperty("checkedInAt").GetDateTimeOffset();
            Assert.Equal(TimeSpan.FromHours(7), at.Offset);
            Assert.Equal(DateTime.Parse($"{Date}T{clock}", CultureInfo.InvariantCulture), at.DateTime);
            Assert.Equal(new[] { "checkedInAt", "displayName" },
                receipt.EnumerateObject().Select(p => p.Name).Order(StringComparer.Ordinal));
            using var rowDb = OpenCatalogConnection(qr.Factory);
            Assert.Equal(["1"], CatalogSql.ReadStrings(rowDb, """
                SELECT COUNT(*) FROM [202612].CatechistAttendance
                WHERE ScheduleId=@schedule AND CheckedInAt=@local AND CreatedAt=@utc AND UpdatedAt=@utc
                AND TRY_CONVERT(uniqueidentifier, CreatedBy)=@actor AND TRY_CONVERT(uniqueidentifier, UpdatedBy)=@actor
                """, command =>
                {
                    command.Parameters.AddWithValue("@schedule", schedule);
                    command.Parameters.Add("@local", System.Data.SqlDbType.DateTime2).Value = at.DateTime;
                    command.Parameters.Add("@utc", System.Data.SqlDbType.DateTime2).Value = at.UtcDateTime;
                    command.Parameters.AddWithValue("@actor", qr.Factory.AccountId(user));
                }));
            await ProblemAsync(ScanAsync(scanner, lesson, token), HttpStatusCode.Conflict, "qr_already_checked_in");
        }
        using var sql = OpenCatalogConnection(qr.Factory);
        Assert.Equal(["2"], CatalogSql.ReadStrings(sql, "SELECT COUNT(*) FROM dbo.AttendanceReferences"));
        Assert.Equal(["2"], CatalogSql.ReadStrings(sql, "SELECT COUNT(*) FROM [202612].CatechistAttendance"));
    }

    [Fact]
    public async Task Zero_and_bigint_allowances_preserve_inclusive_minutes_and_the_vietnam_date_boundary()
    {
        await using var qr = new QrFixture();
        await qr.StartAsync();
        await qr.GrantAdminAsync("LESSON_SCHEDULE", "CREATE");
        await qr.GrantAdminAsync("CATECHIST_QR", "ISSUE");
        var zero = await qr.ScheduleAsync(starts: "08:00:00.5000000", ends: "08:30:00", early: 0, late: 0);
        var longWindow = await qr.ScheduleAsync("2026-12-07", starts: "00:03:00", ends: "00:20:00",
            early: long.MaxValue, late: long.MaxValue);
        var first = await qr.CatechistAsync("Phút");
        var later = await qr.CatechistAsync("Ngày");
        var firstToken = await qr.SeedScanTokenAsync(first);
        var laterToken = await qr.SeedScanTokenAsync(later);
        var scenarios = new[]
        {
            ("2026-12-06T07:59:59.9999999", Lesson(zero), firstToken, "qr_window_closed"),
            ("2026-12-06T08:00:00", Lesson(zero), firstToken, null),
            ("2026-12-06T08:01:00", Lesson(zero), laterToken, "qr_window_closed"),
            ("2026-12-06T23:59:59.9999999", Lesson(longWindow, "2026-12-07"), laterToken, "qr_window_closed"),
            ("2026-12-07T00:00:00", Lesson(longWindow, "2026-12-07"), laterToken, null),
            ("2026-12-07T00:20:00", Lesson(longWindow, "2026-12-07"), firstToken, "qr_lesson_unavailable"),
        };

        for (var index = 0; index < scenarios.Length; index++)
        {
            var (time, lesson, token, expected) = scenarios[index];
            qr.Clock.SetVietnam(time);
            await qr.StartAsync();
            using var scanner = await qr.StaffAsync($"boundary-{index}", "QR_ATTENDANCE", "SCAN");
            if (expected is not null)
                await ProblemAsync(ScanAsync(scanner, lesson, token), HttpStatusCode.Conflict, expected);
            else
                await SensitiveStatusAsync(ScanAsync(scanner, lesson, token), HttpStatusCode.OK);
        }
        using var sql = OpenCatalogConnection(qr.Factory);
        Assert.Equal(["2026-12-06T08:00:00", "2026-12-07T00:00:00"], CatalogSql.ReadStrings(sql, """
            SELECT CONVERT(varchar(19), CheckedInAt, 126)
            FROM [202612].CatechistAttendance ORDER BY CheckedInAt
            """));
    }

    [Fact]
    public async Task Lessons_exclude_finished_cancelled_and_day_nine_and_keep_touching_windows_distinct()
    {
        await using var qr = new QrFixture();
        await qr.StartAsync();
        await qr.GrantAdminAsync("LESSON_SCHEDULE", "CREATE", "CANCEL");
        var first = await qr.ScheduleAsync(ends: "08:30:00", late: 20, name: "First");
        var second = await qr.ScheduleAsync(starts: "08:30:00", ends: "09:00:00", name: "Second");
        await qr.ScheduleAsync(starts: "06:30:00", ends: "07:00:00", name: "Finished");
        var cancelled = await qr.ScheduleAsync(starts: "10:00:00", ends: "11:00:00", name: "Cancelled");
        var seventh = await qr.ScheduleAsync("2026-12-13", name: "Last in horizon");
        await qr.ScheduleAsync("2026-12-14", name: "Outside horizon");
        await ExpectAsync(qr.Admin.PostAsync($"{Schedule}/{cancelled:D}/cancel", null), HttpStatusCode.NoContent);
        qr.Clock.SetVietnam($"{Date}T08:15:00");
        await qr.StartAsync();
        using var scanner = await qr.StaffAsync("calendar-scanner", "QR_ATTENDANCE", "SCAN");
        var result = await JsonAsync(scanner.GetAsync(Lessons), HttpStatusCode.OK);
        var lessons = result.GetProperty("items").EnumerateArray().ToArray();
        Assert.Equal(new[] { first, second, seventh }, lessons.Select(item => item.GetProperty("scheduleId").GetGuid()));
        Assert.Equal(new[] { "open", "open", "upcoming" }, lessons.Select(item => item.GetProperty("windowStatus").GetString()));
        Assert.All(lessons, item => Assert.Equal(TimeSpan.FromHours(7), item.GetProperty("startsAt").GetDateTimeOffset().Offset));
    }

    [Fact]
    public async Task Manual_records_prevent_QR_until_the_last_record_is_deleted_and_unknown_tokens_reveal_no_identity()
    {
        await using var qr = new QrFixture();
        await qr.StartAsync();
        await qr.GrantAdminAsync("LESSON_SCHEDULE", "CREATE");
        await qr.GrantAdminAsync("CATECHIST_QR", "ISSUE");
        await qr.GrantAdminAsync("CATECHIST_ATTENDANCE", "CREATE", "DELETE");
        var person = await qr.CatechistAsync("Kiểm");
        var schedule = await qr.ScheduleAsync();
        var token = await qr.SeedScanTokenAsync(person);
        var lesson = Lesson(schedule);
        qr.Clock.SetVietnam($"{Date}T07:55:00");
        await qr.StartAsync();
        using var scanner = await qr.StaffAsync("manual-scanner", "QR_ATTENDANCE", "SCAN");
        var first = await ManualAsync(qr, person, schedule, "07:43:56");
        var second = await ManualAsync(qr, person, schedule, "07:43:57");

        var bogus = await ProblemAsync(ScanAsync(scanner, lesson, "non-qr-input"), HttpStatusCode.NotFound, "qr_code_unusable");
        var unknown = await ProblemAsync(ScanAsync(scanner, lesson, "eym-qr-v1." + new string('A', 43)),
            HttpStatusCode.NotFound, "qr_code_unusable");
        Assert.Equal(bogus.GetProperty("title").GetString(), unknown.GetProperty("title").GetString());
        Assert.DoesNotContain("non-qr-input", bogus.GetRawText(), StringComparison.Ordinal);
        Assert.DoesNotContain(person.ToString("D"), unknown.GetRawText(), StringComparison.OrdinalIgnoreCase);
        await ProblemAsync(ScanAsync(scanner, lesson, token), HttpStatusCode.Conflict, "qr_already_checked_in");
        await ExpectAsync(qr.Admin.DeleteAsync($"{Attendance}/202612/{first:D}"), HttpStatusCode.NoContent);
        await ProblemAsync(ScanAsync(scanner, lesson, token), HttpStatusCode.Conflict, "qr_already_checked_in");
        await ExpectAsync(qr.Admin.DeleteAsync($"{Attendance}/202612/{second:D}"), HttpStatusCode.NoContent);
        await SensitiveStatusAsync(ScanAsync(scanner, lesson, token), HttpStatusCode.OK);
        await ManualAsync(qr, person, schedule, "07:43:58");
    }

    [Fact]
    public async Task Summary_returns_full_distinct_total_and_exact_top_ten_with_a_stable_tie_break()
    {
        await using var qr = new QrFixture();
        await qr.StartAsync();
        await qr.GrantAdminAsync("LESSON_SCHEDULE", "CREATE");
        await qr.GrantAdminAsync("CATECHIST_ATTENDANCE", "CREATE");
        var schedule = await qr.ScheduleAsync();
        var neighboring = await qr.ScheduleAsync(starts: "09:00:00", ends: "10:00:00");
        var lesson = Lesson(schedule);
        qr.Clock.SetVietnam($"{Date}T08:00:00");
        await qr.StartAsync();
        using var scanner = await qr.StaffAsync("summary-scanner", "QR_ATTENDANCE", "SCAN");
        var empty = await JsonAsync(scanner.GetAsync($"{lesson}/summary"), HttpStatusCode.OK);
        Assert.Equal(0, empty.GetProperty("total").GetInt32());
        Assert.Empty(empty.GetProperty("recent").EnumerateArray());

        var expected = new List<(Guid Id, string DisplayName, DateTimeOffset Latest)>();
        for (var i = 0; i < 12; i++)
        {
            var given = $"Người {i:D2}";
            var person = await qr.CatechistAsync(given);
            var time = $"07:50:{(i is 1 or 2 ? 10 : i * 5):D2}";
            await ManualAsync(qr, person, schedule, time);
            if (i == 11)
                await ManualAsync(qr, person, schedule, "07:49:00");
            using var sql = OpenCatalogConnection(qr.Factory);
            var display = Assert.Single(CatalogSql.ReadStrings(sql, """
                SELECT CONCAT_WS(N' ', NULLIF(SaintName,N''), SurnameAndMiddleName, GivenName)
                FROM dbo.Catechists WHERE Id=@id
                """, cmd => cmd.Parameters.AddWithValue("@id", person)));
            expected.Add((person, display, DateTimeOffset.Parse($"{Date}T{time}+07:00", CultureInfo.InvariantCulture)));
        }
        var neighbor = await qr.CatechistAsync("Riêng");
        await ManualAsync(qr, neighbor, neighboring, "07:50:59");
        var recent = expected.OrderByDescending(item => item.Latest).ThenBy(item => new SqlGuid(item.Id)).Take(10)
            .Select(item => (item.DisplayName, item.Latest));

        for (var attempt = 0; attempt < 2; attempt++)
        {
            var report = await JsonAsync(scanner.GetAsync($"{lesson}/summary"), HttpStatusCode.OK);
            Assert.Equal(12, report.GetProperty("total").GetInt32());
            var rows = report.GetProperty("recent").EnumerateArray().ToArray();
            Assert.Equal(recent, rows.Select(row =>
                (row.GetProperty("displayName").GetString()!, row.GetProperty("checkedInAt").GetDateTimeOffset())));
            Assert.All(rows, row => Assert.Equal(new[] { "checkedInAt", "displayName" },
                row.EnumerateObject().Select(pair => pair.Name).Order(StringComparer.Ordinal)));
        }
        await SensitiveStatusAsync(qr.Admin.GetAsync($"{lesson}/summary"), HttpStatusCode.Forbidden);
    }

    private static async Task<Guid> ManualAsync(QrFixture qr, Guid person, Guid schedule, string clock) =>
        Id(await JsonAsync(qr.Admin.PostAsJsonAsync(Attendance, CheckInBody(person, schedule, $"{Date}T{clock}")),
            HttpStatusCode.Created));
}
