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

namespace EYMManagement.Api.LessonScheduling.Tests;

internal sealed class LessonSchedulingFixture : IAsyncDisposable
{
    internal const string SchedulePath = "/api/catalog/lesson-schedules";
    internal const string Function = "LESSON_SCHEDULE";
    internal const string WriterLock = "EYMManagement.Catalog.LessonSchedules.Write";
    internal static readonly string[] Actions = ["VIEW", "CREATE", "UPDATE", "CANCEL"];

    internal CatalogApiFactory Factory { get; } = new();
    internal ScheduleClock Clock { get; } = new();
    internal WebApplicationFactory<Program> Host { get; }
    internal HttpClient Admin { get; }
    private readonly List<HttpClient> _clients = [];

    internal LessonSchedulingFixture()
    {
        Host = CreateHost();
        Admin = OpenClient(Host);
    }

    internal WebApplicationFactory<Program> CreateHost() =>
        Factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.Replace(ServiceDescriptor.Singleton<TimeProvider>(Clock))));

    internal async Task VerifyRoutesAsync()
    {
        using var anonymous = OpenClient(Host);
        await ExpectProblemAsync(await anonymous.GetAsync(SchedulePath), HttpStatusCode.Unauthorized, "unauthenticated");
    }

    internal Task LoginAdminAsync() => AuthenticateAsync(Admin, BootstrapUsername);

    internal async Task<HttpClient> UserAsync(string username, string[] actions, string function = Function,
        WebApplicationFactory<Program>? host = null)
    {
        var user = await RegisterAsync(Admin, username);
        using var roleResponse = await Admin.PostAsJsonAsync(Roles, new { name = username + " role" });
        var role = (await ExpectJsonAsync(roleResponse, HttpStatusCode.Created)).GetProperty("id").GetGuid();
        using var membership = await Admin.PutAsync(Membership(user, role), null);
        Assert.Equal(HttpStatusCode.NoContent, membership.StatusCode);
        foreach (var action in actions)
            await SetGrantAsync(Admin, role, function, action);

        var client = OpenClient(host ?? Host);
        _clients.Add(client);
        await AuthenticateAsync(client, username);
        return client;
    }

    internal static async Task SetGrantAsync(HttpClient admin, Guid role, string function, string action,
        bool grant = true)
    {
        using var response = grant ? await admin.PutAsync(Grant(role, function, action), null)
            : await admin.DeleteAsync(Grant(role, function, action));
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    internal static Dictionary<string, object?> Rule(string name = "Sunday lesson",
        string start = "2026-12-06", string end = "2026-12-06",
        string begins = "08:00:00", string finishes = "11:00:00", string[]? weekdays = null) =>
        new()
        {
            ["name"] = name, ["startDate"] = start, ["endDate"] = end,
            ["weekdays"] = weekdays ?? ["sunday"], ["startTime"] = begins, ["endTime"] = finishes
        };

    internal static string Item(Guid id) => $"{SchedulePath}/{id}";
    internal static Task<HttpResponseMessage> CreateAsync(HttpClient client, object rule) =>
        client.PostAsJsonAsync(SchedulePath, rule);
    internal static Task<HttpResponseMessage> UpdateAsync(HttpClient client, Guid id, object rule) =>
        client.PutAsJsonAsync(Item(id), rule);
    internal static Task<HttpResponseMessage> CancelAsync(HttpClient client, Guid id) =>
        client.PostAsync($"{Item(id)}/cancel", null);

    internal static Task<JsonElement> CreateDetailAsync(HttpClient client, object rule) =>
        ExpectJsonAsync(CreateAsync(client, rule), HttpStatusCode.Created);
    internal static Task<JsonElement> GetDetailAsync(HttpClient client, Guid id) =>
        ExpectJsonAsync(client.GetAsync(Item(id)), HttpStatusCode.OK);
    internal static Guid Id(JsonElement detail) => detail.GetProperty("id").GetGuid();
    internal static string[] Dates(JsonElement detail) => detail.GetProperty("lessons").EnumerateArray()
        .Select(lesson => lesson.GetProperty("date").GetString()!).ToArray();

    internal static async Task<JsonElement> ExpectJsonAsync(Task<HttpResponseMessage> pending, HttpStatusCode status) =>
        await ExpectJsonAsync(await pending, status);

    internal static async Task<JsonElement> ExpectJsonAsync(HttpResponseMessage response, HttpStatusCode status)
    {
        using (response)
        {
            Assert.Equal(status, response.StatusCode);
            return await response.Content.ReadFromJsonAsync<JsonElement>();
        }
    }

    internal static async Task<JsonElement> ExpectProblemAsync(HttpResponseMessage response, HttpStatusCode status,
        string? code = null)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await ExpectJsonAsync(response, status);
        if (code is not null)
            Assert.Equal(code, problem.GetProperty("code").GetString());
        else
            Assert.Contains(problem.GetProperty("code").GetString(), new[] { "validation_failed", "binding_failed" });
        Assert.False(string.IsNullOrWhiteSpace(problem.GetProperty("traceId").GetString()));
        return problem;
    }

    internal SqlConnection OpenSql() => OpenCatalogConnection(Factory);

    internal int Count(SqlConnection connection, string table)
    {
        using var command = connection.CreateCommand();
        command.CommandText = table switch
        {
            "schedules" => "SELECT COUNT(*) FROM dbo.LessonSchedules",
            "lessons" => "SELECT COUNT(*) FROM dbo.LessonScheduleLessons",
            _ => throw new ArgumentOutOfRangeException(nameof(table))
        };
        return (int)command.ExecuteScalar()!;
    }

    internal static async Task HoldGateAsync(SqlConnection connection, SqlTransaction transaction)
    {
        using var command = connection.CreateCommand();
        command.Transaction = transaction;
        command.CommandText = """
            DECLARE @result int;
            EXEC @result = sys.sp_getapplock @Resource = @resource, @LockMode = 'Exclusive',
                @LockOwner = 'Transaction', @LockTimeout = 5000, @DbPrincipal = 'public';
            SELECT @result;
            """;
        command.Parameters.AddWithValue("@resource", WriterLock);
        Assert.True(Convert.ToInt32(await command.ExecuteScalarAsync()) >= 0, "Fixture must own the scheduling writer gate.");
    }

    public async ValueTask DisposeAsync()
    {
        foreach (var client in _clients)
            client.Dispose();
        Admin.Dispose();
        await Factory.DisposeAsync();
    }
}

internal sealed class ScheduleClock : TimeProvider
{
    private long _ticks = new DateTimeOffset(2026, 12, 5, 16, 59, 0, TimeSpan.Zero).Ticks;

    public override DateTimeOffset GetUtcNow() => new(Interlocked.Read(ref _ticks), TimeSpan.Zero);

    internal void SetVietnam(string dateAndTime) =>
        Interlocked.Exchange(ref _ticks, DateTimeOffset.Parse(dateAndTime + "+07:00",
            global::System.Globalization.CultureInfo.InvariantCulture).UtcTicks);
}
