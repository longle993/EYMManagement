using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EYMManagement.Api.Tests.Acceptance;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;

namespace EYMManagement.Api.AttendanceReporting.Tests;

internal sealed class ReportingFixture : IAsyncDisposable
{
    internal const string Report = "/api/catalog/reports/catechist-attendance";
    internal const string Schedules = "/api/catalog/lesson-schedules";
    internal const string Attendance = "/api/catalog/catechist-attendance";
    internal const string Years = "/api/catalog/academic-years";
    internal const string Dashboard = "/api/dashboards";
    internal const string DefaultLesson = "2026-12-06";
    internal const string YearStart = "2026-09-01";
    internal const string YearEnd = "2027-05-31";
    internal static readonly (string Function, string Action)[] CoreRead =
        [("CATECHIST", "VIEW"), ("CATECHIST_ATTENDANCE", "VIEW"), ("LESSON_SCHEDULE", "VIEW")];
    internal static readonly (string Function, string Action)[] CohortRead =
        [("DIVISION", "VIEW"), ("CLASS", "VIEW"), ("CATECHIST_ASSIGNMENT", "VIEW")];

    internal CatalogApiFactory Factory { get; }
    internal WebApplicationFactory<Program> Host { get; }
    internal HttpClient Admin { get; }
    internal ReportingClock Clock { get; } = new();

    internal ReportingFixture(CatalogDatabaseOwner? database = null, Action<IServiceCollection>? configureServices = null)
    {
        Factory = new CatalogApiFactory(database: database);
        Host = Factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.Replace(ServiceDescriptor.Singleton<TimeProvider>(Clock));
            configureServices?.Invoke(services);
        }));
        Admin = OpenClient(Host);
    }

    internal async Task StartAsync()
    {
        await AuthenticateAsync(Admin, BootstrapUsername);
        var adminRole = Factory.AdministratorId();
        await GrantsAsync(adminRole,
        [
            .. CoreRead, .. CohortRead, ("CATECHIST", "CREATE"),
            ("ACADEMIC_YEAR", "VIEW"), ("ACADEMIC_YEAR", "CREATE"), ("ACADEMIC_YEAR", "UPDATE"),
            ("ACADEMIC_YEAR", "DELETE"), ("DIVISION", "CREATE"), ("DIVISION", "UPDATE"),
            ("CLASS", "CREATE"), ("CLASS", "UPDATE"), ("CATECHIST_ASSIGNMENT", "CREATE"),
            ("CATECHIST_ASSIGNMENT", "DELETE"), ("LESSON_SCHEDULE", "CREATE"),
            ("LESSON_SCHEDULE", "UPDATE"), ("LESSON_SCHEDULE", "CANCEL"),
            ("CATECHIST_ATTENDANCE", "CREATE"), ("CATECHIST_ATTENDANCE", "UPDATE"),
            ("CATECHIST_ATTENDANCE", "DELETE")
        ]);
    }

    internal async Task AtAsync(string localDateTime, params (HttpClient Client, string Username)[] callers)
    {
        Clock.Set(localDateTime);
        await AuthenticateAsync(Admin, BootstrapUsername);
        foreach (var (client, username) in callers)
            await AuthenticateAsync(client, username);
    }

    internal Task GrantAdminAsync(params (string Function, string Action)[] grants) =>
        GrantsAsync(Factory.AdministratorId(), grants);

    internal async Task GrantsAsync(Guid role, params (string Function, string Action)[] grants)
    {
        foreach (var (function, action) in grants)
            await ReplyAsync(Admin.PutAsync(Grant(role, function, action), null), HttpStatusCode.NoContent);
    }

    internal async Task<Guid> RoleAsync(string name, params (string Function, string Action)[] grants)
    {
        var id = Id(await JsonAsync(Admin.PostAsJsonAsync(Roles, new { name }), HttpStatusCode.Created));
        await GrantsAsync(id, grants);
        return id;
    }

    internal async Task<HttpClient> UserAsync(string username, params Guid[] roles)
    {
        var id = await RegisterAsync(Admin, username);
        foreach (var role in roles)
            await ReplyAsync(Admin.PutAsync(Membership(id, role), null), HttpStatusCode.NoContent);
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

    internal async Task<Guid> YearAsync(string name = "Attendance fixture year", string startDate = YearStart,
        string endDate = YearEnd, bool isCurrent = true) =>
        Id(await JsonAsync(Admin.PostAsJsonAsync(Years, new { name, startDate, endDate, isCurrent }),
            HttpStatusCode.Created));

    internal async Task<Guid> DivisionAsync(string name) =>
        Id(await JsonAsync(Admin.PostAsJsonAsync("/api/catalog/divisions", new { name }), HttpStatusCode.Created));

    internal async Task<Guid> ClassroomAsync(Guid academicYearId, Guid divisionId, string classCode, string name) =>
        Id(await JsonAsync(Admin.PostAsJsonAsync("/api/catalog/classrooms",
            new { academicYearId, divisionId, classCode, name }), HttpStatusCode.Created));

    internal async Task<Guid> CatechistAsync(string givenName) =>
        Id(await JsonAsync(Admin.PostAsJsonAsync("/api/catalog/catechists",
            new { givenName, saintName = "Maria", surnameAndMiddleName = "Tran", dateOfBirth = "1995-01-01" }),
            HttpStatusCode.Created));

    internal Task AssignAsync(Guid year, Guid classroomId, Guid catechistId) =>
        ReplyAsync(Admin.PostAsJsonAsync(Assignments(year), new { classroomId, catechistId }), HttpStatusCode.NoContent);

    internal Task UnassignAsync(Guid year, Guid classroom, Guid catechist) =>
        ReplyAsync(Admin.DeleteAsync($"{Assignments(year)}/{classroom:D}/{catechist:D}"), HttpStatusCode.NoContent);

    internal static string Assignments(Guid year) => $"{Years}/{year:D}/catechist-assignments";

    internal static object Roster(Guid academicYearId, string mode = "all-assigned", Guid[]? ids = null) =>
        new { academicYearId, mode, ids = ids ?? [] };

    internal static Dictionary<string, object> Rule(string name, string from = DefaultLesson, string? to = null,
        string[]? weekdays = null, object? roster = null, string startTime = "08:00:00", string endTime = "11:00:00")
    {
        var rule = new Dictionary<string, object>
        {
            ["name"] = name, ["startDate"] = from, ["endDate"] = to ?? from,
            ["weekdays"] = weekdays ?? ["sunday"], ["startTime"] = startTime, ["endTime"] = endTime,
            ["earlyAttendanceMinutes"] = 15, ["lateAttendanceMinutes"] = 15
        };
        if (roster is not null) rule.Add("roster", roster);
        return rule;
    }

    internal async Task<Guid> SaveAsync(object rule) =>
        Id(await JsonAsync(Admin.PostAsJsonAsync(Schedules, rule), HttpStatusCode.Created));

    internal async Task<string> CheckInAsync(Guid catechistId, Guid scheduleId, string checkedInAt)
    {
        var lessonDate = checkedInAt[..10];
        using var response = await Admin.PostAsJsonAsync(Attendance, new { catechistId, scheduleId, lessonDate, checkedInAt });
        await AssertStatusAsync(response, HttpStatusCode.Created);
        Assert.NotNull(response.Headers.Location);
        return response.Headers.Location.OriginalString;
    }

    internal static string Leave(Guid lesson, Guid catechist, string date = DefaultLesson) =>
        $"{Attendance}/lessons/{lesson:D}/{date}/leave/{catechist:D}";

    internal static async Task<JsonElement> JsonAsync(Task<HttpResponseMessage> request, HttpStatusCode expected = HttpStatusCode.OK)
    {
        using var response = await request;
        await AssertStatusAsync(response, expected);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    internal static async Task ReplyAsync(Task<HttpResponseMessage> request, HttpStatusCode expected)
    {
        using var response = await request;
        await AssertStatusAsync(response, expected);
    }

    internal static async Task AssertStatusAsync(HttpResponseMessage response, HttpStatusCode expected)
    {
        if (response.StatusCode != expected)
        {
            var code = response.Content.Headers.ContentType?.MediaType == "application/problem+json"
                ? (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("code").GetString()
                : response.Content.Headers.ContentType?.MediaType ?? "no content type";
            Assert.Fail($"Expected {(int)expected} {expected}; received {(int)response.StatusCode} {response.StatusCode} ({code}).");
        }
    }

    internal static Guid Id(JsonElement json) => json.GetProperty("id").GetGuid();
    internal static JsonElement[] Items(JsonElement json) => json.GetProperty("items").EnumerateArray().ToArray();
    internal static long Count(JsonElement json, string property) => json.GetProperty(property).GetInt64();
    internal static string Name(JsonElement json) => json.GetProperty("catechistName").GetString()!;
    internal static string Date(JsonElement json) => json.GetProperty("lessonDate").GetString()!;
    internal static string Status(JsonElement json) => json.GetProperty("status").GetString()!;

    internal static async Task RunSqlAsync(SqlConnection connection, string sql)
    {
        using var command = connection.CreateCommand();
        command.CommandText = sql;
        await command.ExecuteNonQueryAsync();
    }

    internal SqlConnection OpenSql() => OpenCatalogConnection(Factory);

    public async ValueTask DisposeAsync()
    {
        Admin.Dispose();
        await Host.DisposeAsync();
        await Factory.DisposeAsync();
    }
}

internal sealed class ReportingClock : TimeProvider
{
    private long _utcTicks = new DateTimeOffset(2026, 8, 1, 0, 0, 0, TimeSpan.Zero).UtcTicks;
    public override DateTimeOffset GetUtcNow() => new(Interlocked.Read(ref _utcTicks), TimeSpan.Zero);
    internal void Set(string vietnamTime) => Interlocked.Exchange(ref _utcTicks,
        DateTimeOffset.Parse(vietnamTime + "+07:00", CultureInfo.InvariantCulture).UtcTicks);
}
