using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using System.Text.Json;
using EYMManagement.Api.Tests.Acceptance.CatechistAttendance;
using Microsoft.AspNetCore.TestHost;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.CatechistAttendance.AttendanceFixture;

namespace EYMManagement.Api.Tests.Acceptance.CatechistQrAttendance;

public sealed class QrAuthorizationTests
{
    [Fact]
    public async Task Each_grant_opens_only_its_own_action_and_roster_never_grants_scanning()
    {
        await using var qr = new QrFixture();
        await qr.StartAsync();
        var id = Guid.NewGuid();
        var lesson = QrFixture.Lesson(id);
        var operations = new (string Function, string Action, Func<HttpClient, Task<HttpResponseMessage>> Send, HttpStatusCode Allowed)[]
        {
            ("CATECHIST_QR", "VIEW", c => c.GetAsync($"{QrFixture.Codes}/{id:D}/image"), HttpStatusCode.NotFound),
            ("CATECHIST_QR", "ISSUE", c => c.PostAsJsonAsync($"{QrFixture.Codes}/issue", new { catechistIds = new[] { id } }), HttpStatusCode.OK),
            ("CATECHIST_QR", "REISSUE", c => c.PostAsync($"{QrFixture.Codes}/{id:D}/reissue", null), HttpStatusCode.NotFound),
            ("CATECHIST_QR", "EXPORT", c => c.GetAsync($"{QrFixture.Codes}/{id:D}/export"), HttpStatusCode.NotFound),
            ("CATECHIST_QR", "EXPORT", c => c.PostAsJsonAsync($"{QrFixture.Codes}/export", new { catechistIds = new[] { id } }), HttpStatusCode.OK),
            ("QR_ATTENDANCE", "SCAN", c => c.GetAsync(QrFixture.Lessons), HttpStatusCode.OK),
            ("QR_ATTENDANCE", "SCAN", c => c.GetAsync($"{lesson}/summary"), HttpStatusCode.Conflict),
            ("QR_ATTENDANCE", "SCAN", c => QrFixture.ScanAsync(c, lesson, "invalid"), HttpStatusCode.NotFound)
        };
        using var anonymous = OpenClient(qr.Host);
        using var member = await qr.StaffAsync("plain-member");
        foreach (var operation in operations)
        {
            await QrFixture.SensitiveStatusAsync(operation.Send(anonymous), HttpStatusCode.Unauthorized);
            await QrFixture.SensitiveStatusAsync(operation.Send(member), HttpStatusCode.Forbidden);
            await QrFixture.SensitiveStatusAsync(operation.Send(qr.Admin), HttpStatusCode.Forbidden);
        }
        await QrFixture.SensitiveStatusAsync(anonymous.GetAsync(QrFixture.Roster), HttpStatusCode.Unauthorized);
        await QrFixture.SensitiveStatusAsync(qr.Admin.GetAsync(QrFixture.Roster), HttpStatusCode.Forbidden);
        await QrFixture.SensitiveStatusAsync(member.GetAsync(QrFixture.Roster), HttpStatusCode.Forbidden);
        await QrFixture.SensitiveStatusAsync(member.GetAsync(QrFixture.Self), HttpStatusCode.OK);

        foreach (var (function, action) in operations.Select(o => (o.Function, o.Action)).Distinct())
        {
            using var staff = await qr.StaffAsync($"qr-{action}", function, action);
            await QrFixture.SensitiveStatusAsync(staff.GetAsync(QrFixture.Roster),
                function == "CATECHIST_QR" ? HttpStatusCode.OK : HttpStatusCode.Forbidden);
            foreach (var operation in operations)
                await QrFixture.SensitiveStatusAsync(operation.Send(staff),
                    operation.Action == action ? operation.Allowed : HttpStatusCode.Forbidden);
        }
    }

    [Fact]
    public async Task Startup_adds_only_the_five_QR_permission_pairs_without_bootstrap_grants()
    {
        await using var api = new CatalogApiFactory();
        using var admin = api.CreateAuthorizedClient();
        using var sql = OpenCatalogConnection(api);
        Assert.Equal(["CATECHIST_QR:EXPORT", "CATECHIST_QR:ISSUE", "CATECHIST_QR:REISSUE", "CATECHIST_QR:VIEW", "QR_ATTENDANCE:SCAN"],
            CatalogSql.ReadStrings(sql, """
                SELECT CONCAT(f.Code, ':', a.Code)
                FROM dbo.ActionInFunction pair
                JOIN dbo.[Function] f ON f.Id = pair.FunctionId
                JOIN dbo.SystemAction a ON a.Id = pair.SystemActionId
                WHERE f.Code IN ('CATECHIST_QR','QR_ATTENDANCE')
                ORDER BY f.Code, a.Code
                """));
        Assert.Equal(["23"], CatalogSql.ReadStrings(sql, "SELECT COUNT(*) FROM dbo.Permission"));
    }
}

internal sealed class QrFixture : IAsyncDisposable
{
    internal const string Codes = "/api/catalog/catechist-qr";
    internal const string Roster = "/api/access/catechist-qr/roster";
    internal const string Self = "/api/access/me/catechist-qr";
    internal const string Lessons = "/api/catalog/qr-attendance/lessons";
    internal const string Date = "2026-12-06";
    internal string KeyDirectory { get; }
    internal CatalogApiFactory Factory { get; }
    internal WebApplicationFactory<Program> Host { get; }
    internal HttpClient Admin { get; }
    internal AttendanceClock Clock { get; } = new();
    internal IReadOnlyDictionary<string, string?> KeySettings { get; }
    private readonly DirectoryInfo _temp = Directory.CreateTempSubdirectory("eym-qr-test-");

    internal QrFixture(CatalogDatabaseOwner? owner = null, bool withCertificate = true,
        IReadOnlyDictionary<string, string?>? additionalSettings = null, string? storageDirectory = null)
    {
        KeyDirectory = Directory.CreateDirectory(storageDirectory ?? Path.Combine(_temp.FullName, "qr")).FullName;
        using var rsa = RSA.Create(2048);
        var request = new CertificateRequest("CN=EYM QR Integration Fixture", rsa,
            HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
        using var certificate = request.CreateSelfSigned(DateTimeOffset.UtcNow.AddDays(-1), DateTimeOffset.UtcNow.AddDays(1));
        var certificatePath = Path.Combine(_temp.FullName, "qr-fixture.pfx");
        var password = Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
        if (withCertificate)
            File.WriteAllBytes(certificatePath, certificate.Export(X509ContentType.Pfx, password));
        var configuration = new Dictionary<string, string?>
        {
            ["CatechistQr:KeyPath"] = KeyDirectory,
            ["CatechistQr:KeyCertificatePath"] = certificatePath,
            ["CatechistQr:KeyCertificatePassword"] = password,
            ["CatechistQr:AllowInitializeKeyRing"] = "true"
        };
        if (additionalSettings is not null)
            foreach (var (key, value) in additionalSettings)
                configuration[key] = value;
        KeySettings = configuration;
        Factory = new CatalogApiFactory(database: owner, extraConfiguration: configuration);
        Host = Factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.Replace(ServiceDescriptor.Singleton<TimeProvider>(Clock))));
        Admin = OpenClient(Host);
    }

    internal Task StartAsync() => AuthenticateAsync(Admin, BootstrapUsername);

    internal async Task<HttpClient> StaffAsync(string user, string? function = null, params string[] actions)
    {
        var id = await RegisterAsync(Admin, user);
        if (function is not null)
        {
            var role = Id(await JsonAsync(Admin.PostAsJsonAsync(Roles, new { name = user }), HttpStatusCode.Created));
            await ExpectAsync(Admin.PutAsync(Membership(id, role), null), HttpStatusCode.NoContent);
            foreach (var action in actions)
                await GrantAsync(Admin, role, function, action);
        }
        var client = OpenClient(Host);
        try
        {
            await AuthenticateAsync(client, user);
            return client;
        }
        catch
        {
            client.Dispose();
            throw;
        }
    }

    internal async Task GrantAdminAsync(string function, params string[] actions)
    {
        foreach (var action in actions)
            await GrantAsync(Admin, Factory.AdministratorId(), function, action);
    }

    internal Task<Guid> CatechistAsync(string given) => FeatureTestApi.CreatePersonIdAsync(Admin, "catechists", given);

    internal async Task<Guid> ScheduleAsync(string date = Date, string starts = "08:00:00", string ends = "09:00:00",
        long early = 15, long late = 10, string name = "QR fixture lesson")
    {
        var weekday = DateOnly.ParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture).DayOfWeek.ToString().ToLowerInvariant();
        return Id(await JsonAsync(Admin.PostAsJsonAsync(Schedule, new
        {
            name, startDate = date, endDate = date, startTime = starts, endTime = ends, weekdays = new[] { weekday },
            earlyAttendanceMinutes = early, lateAttendanceMinutes = late
        }), HttpStatusCode.Created));
    }

    internal static string Lesson(Guid schedule, string date = Date) => $"{Lessons}/{schedule:D}/{date}";
    internal static Task<HttpResponseMessage> ScanAsync(HttpClient client, string lesson, string token) =>
        client.PostAsJsonAsync($"{lesson}/scan", new { token });

    internal static Task<JsonElement> IssueAsync(HttpClient client, params Guid[] ids) =>
        JsonAsync(client.PostAsJsonAsync($"{Codes}/issue", new { catechistIds = ids }), HttpStatusCode.OK);

    internal async Task<string> SeedScanTokenAsync(Guid catechist)
    {
        await IssueAsync(Admin, catechist);
        var secret = RandomNumberGenerator.GetBytes(32);
        using var sql = OpenCatalogConnection(Factory);
        using var command = sql.CreateCommand();
        command.CommandText = """
            DECLARE @column sysname = (
                SELECT name FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.CatechistQrCodes')
                AND system_type_id = TYPE_ID(N'binary') AND max_length = 32
            );
            DECLARE @statement nvarchar(4000) = N'UPDATE dbo.CatechistQrCodes SET '
                + QUOTENAME(@column) + N' = @digest WHERE CatechistId = @catechist';
            EXEC sp_executesql @statement, N'@digest binary(32),@catechist uniqueidentifier', @digest, @catechist;
            """;
        command.Parameters.AddWithValue("@catechist", catechist);
        command.Parameters.AddWithValue("@digest", SHA256.HashData(secret));
        Assert.Equal(1, await command.ExecuteNonQueryAsync());
        return "eym-qr-v1." + Convert.ToBase64String(secret).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    }

    internal static async Task<byte[]> PngAsync(HttpClient client, string path, bool download = false)
    {
        using var response = await client.GetAsync(path);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("image/png", response.Content.Headers.ContentType?.MediaType);
        Assert.True(response.Headers.CacheControl?.NoStore);
        if (download)
            Assert.Equal("catechist-qr.png", response.Content.Headers.ContentDisposition?.FileName?.Trim('"'));
        var image = await response.Content.ReadAsByteArrayAsync();
        Assert.Equal(new byte[] { 137, 80, 78, 71, 13, 10, 26, 10 }, image[..8]);
        return image;
    }

    internal static async Task SensitiveStatusAsync(Task<HttpResponseMessage> pending, HttpStatusCode status)
    {
        using var response = await pending;
        Assert.Equal(status, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
    }

    public async ValueTask DisposeAsync()
    {
        Admin.Dispose();
        await Factory.DisposeAsync();
        _temp.Delete(recursive: true);
    }
}
