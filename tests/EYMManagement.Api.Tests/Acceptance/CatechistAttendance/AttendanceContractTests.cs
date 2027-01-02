using System.Data.SqlTypes;
using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.CatechistAttendance.AttendanceFixture;

namespace EYMManagement.Api.Tests.Acceptance.CatechistAttendance;

public sealed class AttendanceContractTests
{
    [Fact]
    public async Task Monthly_list_requires_authentication_and_its_own_grant()
    {
        await using var factory = new CatalogApiFactory();
        using var anonymous = OpenClient(factory);
        await ProblemAsync(anonymous.GetAsync($"{Attendance}/202612"), HttpStatusCode.Unauthorized, "unauthenticated");

        using var admin = factory.CreateAuthorizedClient();
        await ProblemAsync(admin.GetAsync($"{Attendance}/202612"), HttpStatusCode.Forbidden, "forbidden");

        await GrantAsync(admin, factory.AdministratorId(), Function, "VIEW");
        var page = await JsonAsync(admin.GetAsync($"{Attendance}/202612"), HttpStatusCode.OK);
        Assert.Empty(page.GetProperty("items").EnumerateArray());
        Assert.Equal(0, page.GetProperty("totalCount").GetInt64());
    }

    [Fact]
    public async Task OpenAPI_describes_all_attendance_routes_and_their_responses()
    {
        await using var factory = new CatalogApiFactory(environment: "Development");
        using var client = OpenClient(factory);
        var document = await JsonAsync(client.GetAsync("/openapi/v1.json"), HttpStatusCode.OK);
        var paths = document.GetProperty("paths");
        var operations = new (string Path, string Method, string Success, string[] Errors)[]
        {
            (Attendance, "post", "201", ["400", "409", "415", "503"]),
            ($"{Attendance}/{{month}}", "get", "200", ["400", "503"]),
            ($"{Attendance}/{{month}}/{{id}}", "get", "200", ["400", "404", "503"]),
            ($"{Attendance}/{{month}}/{{id}}", "put", "200", ["400", "404", "409", "415", "503"]),
            ($"{Attendance}/{{month}}/{{id}}", "delete", "204", ["400", "404", "503"])
        };

        foreach (var (path, method, success, errors) in operations)
        {
            var operation = paths.GetProperty(path).GetProperty(method);
            var responses = operation.GetProperty("responses");
            Assert.True(responses.TryGetProperty(success, out var result), $"{method} {path} must declare {success}.");
            if (success == "201")
                Assert.True(result.GetProperty("headers").TryGetProperty("Location", out _));
            foreach (var error in errors.Concat(["401", "403"]))
                Assert.True(responses.GetProperty(error).GetProperty("content").TryGetProperty("application/problem+json", out _));
        }
    }

    [Fact]
    public async Task Backfill_read_correct_delete_and_page_use_the_lesson_month_and_distinct_seconds()
    {
        await using var fixture = new AttendanceFixture();
        await fixture.StartAsync();
        var catechist = await fixture.CatechistAsync("first");
        var other = await fixture.CatechistAsync("second");
        var december = await fixture.ScheduleAsync();
        var laterDecember = await fixture.ScheduleAsync("2026-12-13");
        var january = await fixture.ScheduleAsync("2027-01-03");

        await fixture.AtAsync("2027-01-03T09:00:00");
        var (id, location, body) = await fixture.CheckInAsync(catechist, december, "2026-12-06T08:20:00.1234567");
        Assert.Equal($"{Attendance}/202612/{id:D}", location);
        Assert.Equal("202612", body.GetProperty("month").GetString());
        Assert.Equal(catechist, body.GetProperty("catechistId").GetGuid());
        Assert.Equal(december, body.GetProperty("scheduleId").GetGuid());
        Assert.Equal("2026-12-06", body.GetProperty("lessonDate").GetString());
        Assert.Equal("2026-12-06T08:20:00.1234567", body.GetProperty("checkedInAt").GetString());

        var (next, nextPath, _) = await fixture.CheckInAsync(catechist, december, "2026-12-06T08:20:01");
        Assert.NotEqual(id, next);
        var (sameTime, _, _) = await fixture.CheckInAsync(other, december, "2026-12-06T08:20:00.1234567");
        var (later, _, _) = await fixture.CheckInAsync(catechist, laterDecember, "2026-12-13T08:25:00");
        var unfiltered = await JsonAsync(fixture.Admin.GetAsync($"{Attendance}/202612"), HttpStatusCode.OK);
        var tieOrder = new[] { id, sameTime }.OrderByDescending(value => new SqlGuid(value));
        Assert.Equal(new[] { later, next }.Concat(tieOrder), unfiltered.GetProperty("items").EnumerateArray().Select(Id));
        foreach (var filter in new[] { $"scheduleId={laterDecember:D}", "lessonDate=2026-12-13" })
        {
            var filtered = await JsonAsync(fixture.Admin.GetAsync($"{Attendance}/202612?{filter}"), HttpStatusCode.OK);
            Assert.Equal(1, filtered.GetProperty("totalCount").GetInt64());
            Assert.Equal(later, Id(Assert.Single(filtered.GetProperty("items").EnumerateArray())));
        }
        await fixture.CheckInAsync(catechist, january, "2027-01-03T08:30:00");

        await ProblemAsync(fixture.Admin.PostAsJsonAsync(Attendance,
            CheckInBody(catechist, december, "2026-12-06T08:20:00.9999999")),
            HttpStatusCode.Conflict, "duplicate_attendance");
        await ProblemAsync(fixture.Admin.PutAsJsonAsync(nextPath, TimeBody("2026-12-06T08:20:00")),
            HttpStatusCode.Conflict, "duplicate_attendance");
        await ProblemAsync(fixture.Admin.GetAsync($"{Attendance}/202701/{id:D}"),
            HttpStatusCode.NotFound, "resource_not_found");

        var filters = $"catechistId={catechist:D}&scheduleId={december:D}&lessonDate=2026-12-06&pageSize=1";
        foreach (var pageNumber in new[] { 1, 2, 3 })
        {
            var page = await JsonAsync(fixture.Admin.GetAsync($"{Attendance}/202612?{filters}&page={pageNumber}"), HttpStatusCode.OK);
            Assert.Equal(2, page.GetProperty("totalCount").GetInt64());
            Assert.Equal(pageNumber, page.GetProperty("page").GetInt32());
            Assert.Equal(1, page.GetProperty("pageSize").GetInt32());
            var ids = page.GetProperty("items").EnumerateArray().Select(Id).ToArray();
            Assert.Equal(pageNumber == 1 ? [next] : pageNumber == 2 ? [id] : Array.Empty<Guid>(), ids);
        }

        var wrongDate = await JsonAsync(fixture.Admin.GetAsync($"{Attendance}/202612?lessonDate=2027-01-03"), HttpStatusCode.OK);
        Assert.Equal(0, wrongDate.GetProperty("totalCount").GetInt64());
        var corrected = await JsonAsync(fixture.Admin.PutAsJsonAsync(location, TimeBody("2026-12-06T07:25:00")), HttpStatusCode.OK);
        Assert.Equal(id, Id(corrected));
        Assert.Equal(catechist, corrected.GetProperty("catechistId").GetGuid());
        Assert.Equal(december, corrected.GetProperty("scheduleId").GetGuid());
        Assert.Equal("2026-12-06", corrected.GetProperty("lessonDate").GetString());
        Assert.Equal("2026-12-06T07:25:00", corrected.GetProperty("checkedInAt").GetString());

        await ExpectAsync(fixture.Admin.DeleteAsync(location), HttpStatusCode.NoContent);
        await ProblemAsync(fixture.Admin.GetAsync(location), HttpStatusCode.NotFound, "resource_not_found");
        await ProblemAsync(fixture.Admin.DeleteAsync(location), HttpStatusCode.NotFound, "resource_not_found");
        Assert.Equal(next, Id(await JsonAsync(fixture.Admin.GetAsync(nextPath), HttpStatusCode.OK)));
    }

    [Fact]
    public async Task Invalid_times_and_reference_choices_do_not_provision_a_month_or_modify_a_check_in()
    {
        await using var fixture = new AttendanceFixture();
        await fixture.StartAsync();
        var catechist = await fixture.CatechistAsync();
        var schedule = await fixture.ScheduleAsync();
        var cancelled = await fixture.ScheduleAsync("2026-12-13");
        await ExpectAsync(fixture.Admin.PostAsync($"{Schedule}/{cancelled:D}/cancel", null), HttpStatusCode.NoContent);
        await fixture.AtAsync("2026-12-06T07:45:00");

        foreach (var time in new[]
        {
            "2026-12-06T07:45:00.0000001", "2026-12-05T07:45:00",
            "2026-12-06T00:45:00Z", "2026-12-06T07:45:00+07:00", "2026-12-06T07:45"
        })
        {
            await ProblemAsync(fixture.Admin.PostAsJsonAsync(Attendance,
                CheckInBody(catechist, schedule, time, "2026-12-06")), HttpStatusCode.BadRequest);
        }
        await ProblemAsync(fixture.Admin.PostAsJsonAsync(Attendance, new
        {
            catechistId = catechist, scheduleId = schedule, lessonDate = "2026-12-06",
            checkedInAt = "2026-12-06T07:00:00", month = "202701"
        }), HttpStatusCode.BadRequest);
        await ExpectFieldAsync(Guid.NewGuid(), schedule, "2026-12-06T07:00:00", "catechistId");
        await ExpectFieldAsync(catechist, Guid.NewGuid(), "2026-12-06T07:00:00", "scheduleId");
        await ExpectFieldAsync(catechist, schedule, "2026-12-05T07:00:00", "lessonDate");

        using (var db = fixture.OpenSql())
            Assert.Equal(["0"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.AttendanceMonths"));

        var (_, location, original) = await fixture.CheckInAsync(catechist, schedule, "2026-12-06T07:45:00");
        foreach (var time in new[] { "2026-12-06T07:45:00.0000001", "2026-12-05T07:45:00" })
            await ProblemAsync(fixture.Admin.PutAsJsonAsync(location, TimeBody(time)), HttpStatusCode.BadRequest);
        await ProblemAsync(fixture.Admin.PutAsJsonAsync(location,
            new { checkedInAt = "2026-12-06T07:44:00", catechistId = Guid.NewGuid() }), HttpStatusCode.BadRequest);
        var reread = await JsonAsync(fixture.Admin.GetAsync(location), HttpStatusCode.OK);
        Assert.Equal(original.GetProperty("checkedInAt").GetString(), reread.GetProperty("checkedInAt").GetString());

        await fixture.AtAsync("2026-12-13T09:00:00");
        await ProblemAsync(fixture.Admin.PostAsJsonAsync(Attendance,
            CheckInBody(catechist, cancelled, "2026-12-13T08:20:00")), HttpStatusCode.Conflict, "lesson_schedule_cancelled");
        foreach (var month in new[] { "202613", "20261", "000012", "２０２６１２", "2026%5D12" })
            await ProblemAsync(fixture.Admin.GetAsync($"{Attendance}/{month}"), HttpStatusCode.BadRequest);
        await ProblemAsync(fixture.Admin.GetAsync($"{Attendance}/202612?pageSize=101"), HttpStatusCode.BadRequest);

        async Task ExpectFieldAsync(Guid person, Guid lesson, string time, string field)
        {
            var problem = await ProblemAsync(fixture.Admin.PostAsJsonAsync(Attendance,
                CheckInBody(person, lesson, time)), HttpStatusCode.BadRequest, "validation_failed");
            Assert.True(problem.GetProperty("errors").TryGetProperty(field, out _), problem.GetRawText());
        }
    }

    [Fact]
    public async Task Each_attendance_operation_checks_its_exact_grant()
    {
        await using var fixture = new AttendanceFixture();
        await fixture.StartAsync();
        var catechist = await fixture.CatechistAsync();
        var schedule = await fixture.ScheduleAsync();
        await fixture.AtAsync("2026-12-06T07:45:00");
        var (_, location, _) = await fixture.CheckInAsync(catechist, schedule, "2026-12-06T07:43:00");

        var operations = new (string Action, Func<HttpClient, Task<HttpResponseMessage>> Send, HttpStatusCode Status)[]
        {
            ("VIEW", c => c.GetAsync($"{Attendance}/202612"), HttpStatusCode.OK),
            ("VIEW", c => c.GetAsync(location), HttpStatusCode.OK),
            ("CREATE", c => c.PostAsJsonAsync(Attendance, CheckInBody(catechist, schedule, "2026-12-06T07:44:00")), HttpStatusCode.Created),
            ("UPDATE", c => c.PutAsJsonAsync(location, TimeBody("2026-12-06T07:42:00")), HttpStatusCode.OK),
            ("DELETE", c => c.DeleteAsync(location), HttpStatusCode.NoContent)
        };

        using var scheduleOnly = await fixture.StaffAsync("schedule-only-staff", "LESSON_SCHEDULE", "VIEW", "CREATE", "UPDATE", "CANCEL");
        foreach (var operation in operations)
            await ProblemAsync(operation.Send(scheduleOnly), HttpStatusCode.Forbidden, "forbidden");

        foreach (var action in Actions)
        {
            using var staff = await fixture.StaffAsync($"attendance-{action.ToLowerInvariant()}", Function, action);
            foreach (var operation in operations.Where(operation => operation.Action != action))
                await ProblemAsync(operation.Send(staff), HttpStatusCode.Forbidden, "forbidden");
            foreach (var operation in operations.Where(operation => operation.Action == action))
                await ExpectAsync(operation.Send(staff), operation.Status);
        }
    }

    [Fact]
    public async Task Schedule_and_catechist_protection_follows_the_last_check_in_and_the_normal_cutoff()
    {
        await using var fixture = new AttendanceFixture();
        await fixture.StartAsync();
        var catechist = await fixture.CatechistAsync();
        var schedule = await fixture.ScheduleAsync();
        var later = await fixture.ScheduleAsync("2026-12-13");
        await fixture.AtAsync("2026-12-06T07:45:00");
        var (_, first, _) = await fixture.CheckInAsync(catechist, schedule, "2026-12-06T07:43:00");
        var (_, second, _) = await fixture.CheckInAsync(catechist, schedule, "2026-12-06T07:44:00");
        var schedulePath = $"{Schedule}/{schedule:D}";
        var catechistPath = $"{FeatureTestApi.Catechists}/{catechist:D}";
        await ProblemAsync(fixture.Admin.PostAsync($"{schedulePath}/cancel", null), HttpStatusCode.Conflict, "resource_in_use");
        await ProblemAsync(fixture.Admin.PutAsJsonAsync(schedulePath, Rule("2026-12-06", begins: "08:05:00")),
            HttpStatusCode.Conflict, "resource_in_use");
        await ExpectAsync(fixture.Admin.PutAsJsonAsync(schedulePath, Rule("2026-12-06", "Revised name")), HttpStatusCode.OK);
        await ProblemAsync(fixture.Admin.DeleteAsync(catechistPath), HttpStatusCode.Conflict, "resource_in_use");

        await ExpectAsync(fixture.Admin.DeleteAsync(first), HttpStatusCode.NoContent);
        await ProblemAsync(fixture.Admin.PostAsync($"{schedulePath}/cancel", null), HttpStatusCode.Conflict, "resource_in_use");
        await ExpectAsync(fixture.Admin.DeleteAsync(second), HttpStatusCode.NoContent);
        await ExpectAsync(fixture.Admin.PostAsync($"{schedulePath}/cancel", null), HttpStatusCode.NoContent);

        await fixture.AtAsync("2026-12-13T08:00:00");
        var (_, final, _) = await fixture.CheckInAsync(catechist, later, "2026-12-13T07:45:00");
        await ExpectAsync(fixture.Admin.DeleteAsync(final), HttpStatusCode.NoContent);
        await fixture.AtAsync("2026-12-13T11:00:00");
        await ProblemAsync(fixture.Admin.PostAsync($"{Schedule}/{later:D}/cancel", null), HttpStatusCode.Conflict, "lesson_schedule_ended");
        await ExpectAsync(fixture.Admin.DeleteAsync(catechistPath), HttpStatusCode.NoContent);
    }
}

internal sealed class AttendanceFixture : IAsyncDisposable
{
    internal const string Attendance = "/api/catalog/catechist-attendance";
    internal const string Schedule = "/api/catalog/lesson-schedules";
    internal const string Function = "CATECHIST_ATTENDANCE";
    internal static readonly string[] Actions = ["VIEW", "CREATE", "UPDATE", "DELETE"];
    internal CatalogApiFactory Factory { get; }
    internal AttendanceClock Clock { get; } = new();
    internal WebApplicationFactory<Program> Host { get; }
    internal HttpClient Admin { get; }

    internal AttendanceFixture(CatalogDatabaseOwner? owner = null, Serilog.Core.ILogEventSink? logSink = null)
    {
        Factory = new CatalogApiFactory(database: owner);
        Host = NewHost(logSink: logSink);
        Admin = OpenClient(Host);
    }

    internal WebApplicationFactory<Program> NewHost(DbConnectionInterceptor? interceptor = null, Serilog.Core.ILogEventSink? logSink = null) =>
        Factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.Replace(ServiceDescriptor.Singleton<TimeProvider>(Clock));
            if (logSink is not null)
            {
                services.RemoveAll<Serilog.ILogger>();
                services.AddSingleton<Serilog.ILogger>(_ => new Serilog.LoggerConfiguration().WriteTo.Sink(logSink).CreateLogger());
                services.Replace(ServiceDescriptor.Singleton<Microsoft.Extensions.Logging.ILoggerFactory>(provider =>
                    new Serilog.Extensions.Logging.SerilogLoggerFactory(provider.GetRequiredService<Serilog.ILogger>())));
            }
            if (interceptor is not null)
                services.ConfigureDbContext<CatalogDbContext>(options =>
                    options.UseSqlServer(new SqlConnectionStringBuilder(Factory.CatalogConnectionString) { Pooling = false }.ConnectionString)
                        .AddInterceptors(interceptor));
        }));

    internal async Task StartAsync()
    {
        await AuthenticateAsync(Admin, BootstrapUsername);
        var role = Factory.AdministratorId();
        foreach (var action in Actions)
            await GrantAsync(Admin, role, Function, action);
        foreach (var action in new[] { "VIEW", "CREATE", "UPDATE", "CANCEL" })
            await GrantAsync(Admin, role, "LESSON_SCHEDULE", action);
    }

    internal async Task AtAsync(string localTime)
    {
        Clock.SetVietnam(localTime);
        await AuthenticateAsync(Admin, BootstrapUsername);
    }

    internal static Task GrantAsync(HttpClient admin, Guid role, string function, string action) =>
        ExpectAsync(admin.PutAsync(Grant(role, function, action), null), HttpStatusCode.NoContent);

    internal async Task<HttpClient> StaffAsync(string username, string function, params string[] actions)
    {
        var id = await RegisterAsync(Admin, username);
        var role = Id(await JsonAsync(Admin.PostAsJsonAsync(Roles, new { name = username }), HttpStatusCode.Created));
        await ExpectAsync(Admin.PutAsync(Membership(id, role), null), HttpStatusCode.NoContent);
        foreach (var action in actions)
            await GrantAsync(Admin, role, function, action);

        var client = OpenClient(Host);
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

    internal Task<Guid> CatechistAsync(string given = "fixture") =>
        FeatureTestApi.CreatePersonIdAsync(Admin, "catechists", given);

    internal async Task<Guid> ScheduleAsync(string date = "2026-12-06") =>
        Id(await JsonAsync(Admin.PostAsJsonAsync(Schedule, Rule(date)), HttpStatusCode.Created));

    internal async Task<(Guid Id, string Location, JsonElement Body)> CheckInAsync(Guid catechist, Guid schedule, string time)
    {
        using var response = await Admin.PostAsJsonAsync(Attendance, CheckInBody(catechist, schedule, time));
        var location = response.Headers.Location?.OriginalString;
        var body = await ReadAsync(response, HttpStatusCode.Created);
        Assert.NotNull(location);
        return (Id(body), location, body);
    }

    internal static object Rule(string date, string name = "Attendance fixture lesson", string begins = "08:00:00") =>
        new
        {
            name, startDate = date, endDate = date, weekdays = new[] { "sunday" },
            startTime = begins, endTime = "11:00:00", earlyAttendanceMinutes = 15, lateAttendanceMinutes = 10
        };

    internal static object CheckInBody(Guid catechist, Guid schedule, string time, string? date = null) =>
        new { catechistId = catechist, scheduleId = schedule, lessonDate = date ?? time[..10], checkedInAt = time };

    internal static object TimeBody(string time) => new { checkedInAt = time };

    internal static Guid Id(JsonElement body) => body.GetProperty("id").GetGuid();

    internal SqlConnection OpenSql() => OpenCatalogConnection(Factory);

    internal static async Task ExpectAsync(Task<HttpResponseMessage> pending, HttpStatusCode status)
    {
        using var response = await pending;
        var content = await response.Content.ReadAsStringAsync();
        Assert.True(response.StatusCode == status, $"Expected {status}; received {response.StatusCode}: {content}");
    }

    internal static async Task<JsonElement> JsonAsync(Task<HttpResponseMessage> pending, HttpStatusCode status)
    {
        using var response = await pending;
        return await ReadAsync(response, status);
    }

    internal static async Task<JsonElement> ProblemAsync(Task<HttpResponseMessage> pending, HttpStatusCode status, string? code = null)
    {
        using var response = await pending;
        var problem = await ReadAsync(response, status);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var actualCode = problem.GetProperty("code").GetString();
        if (code is null)
            Assert.Contains(actualCode, new[] { "binding_failed", "validation_failed" });
        else
            Assert.Equal(code, actualCode);
        Assert.False(string.IsNullOrWhiteSpace(problem.GetProperty("traceId").GetString()));
        return problem;
    }

    private static async Task<JsonElement> ReadAsync(HttpResponseMessage response, HttpStatusCode status)
    {
        var content = await response.Content.ReadAsStringAsync();
        Assert.True(response.StatusCode == status, $"Expected {status}; received {response.StatusCode}: {content}");
        using var json = JsonDocument.Parse(content);
        return json.RootElement.Clone();
    }

    public async ValueTask DisposeAsync()
    {
        Admin.Dispose();
        await Factory.DisposeAsync();
    }
}

internal sealed class AttendanceClock : TimeProvider
{
    private long ticks = new DateTimeOffset(2026, 11, 30, 16, 59, 0, TimeSpan.Zero).Ticks;
    public override DateTimeOffset GetUtcNow() => new(Interlocked.Read(ref ticks), TimeSpan.Zero);

    internal void SetVietnam(string time) =>
        Interlocked.Exchange(ref ticks, DateTimeOffset.Parse(time + "+07:00", CultureInfo.InvariantCulture).UtcTicks);
}
