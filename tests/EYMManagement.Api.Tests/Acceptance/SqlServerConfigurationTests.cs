using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Data.SqlClient;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class SqlServerConfigurationTests
{
    private const string Years = "/api/catalog/academic-years";

    [Theory]
    [InlineData("Development")]
    [InlineData("Production")]
    public async Task Active_environment_selects_competing_key_and_keeps_base_only_key(string environment)
    {
        await using var baseOwner = CatalogDatabaseOwner.CreateUnprovisioned();
        await using var developmentOwner = CatalogDatabaseOwner.CreateUnprovisioned();
        await using var productionOwner = CatalogDatabaseOwner.CreateUnprovisioned();
        var active = environment == "Development" ? developmentOwner : productionOwner;
        var inactive = environment == "Development" ? productionOwner : developmentOwner;
        await using var factory = new CatalogApiFactory(
            environment: environment,
            database: active,
            bindConnectionFromConfiguration: true,
            fixtureFiles: new CatalogFixtureFiles
            {
                BaseJson = FixtureJson(baseOwner.ConnectionString, sharedOnlyInBase: "retained"),
                DevelopmentJson = FixtureJson(developmentOwner.ConnectionString, selected: "Development"),
                ProductionJson = FixtureJson(productionOwner.ConnectionString, selected: "Production")
            });

        using var client = factory.CreateAuthorizedClient();
        var configuration = factory.Services.GetRequiredService<IConfiguration>();
        Assert.Equal(active.ConnectionString, configuration.GetConnectionString("Catalog"));
        Assert.Equal(environment, configuration["CatalogFixture:Selected"]);
        Assert.Equal("retained", configuration["CatalogFixture:SharedOnlyInBase"]);
        Assert.NotEqual(inactive.ConnectionString, configuration.GetConnectionString("Catalog"));
        Assert.False(CatalogApiFactory.CatalogDatabaseExists(baseOwner.DatabaseName));
        Assert.False(CatalogApiFactory.CatalogDatabaseExists(inactive.DatabaseName));
        Assert.True(CatalogApiFactory.CatalogDatabaseExists(active.DatabaseName));
        _ = client;
    }

    [Theory]
    [InlineData("Development")]
    [InlineData("Production")]
    public async Task Operator_environment_override_wins_without_shadowing_fixture_json(string environment)
    {
        await using var baseOwner = CatalogDatabaseOwner.CreateUnprovisioned();
        await using var developmentOwner = CatalogDatabaseOwner.CreateUnprovisioned();
        await using var productionOwner = CatalogDatabaseOwner.CreateUnprovisioned();
        await using var overrideOwner = CatalogDatabaseOwner.CreateUnprovisioned();
        await using var factory = new CatalogApiFactory(
            environment: environment,
            database: overrideOwner,
            bindConnectionFromConfiguration: true,
            fixtureFiles: new CatalogFixtureFiles
            {
                BaseJson = FixtureJson(baseOwner.ConnectionString, sharedOnlyInBase: "retained"),
                DevelopmentJson = FixtureJson(developmentOwner.ConnectionString, selected: "Development"),
                ProductionJson = FixtureJson(productionOwner.ConnectionString, selected: "Production")
            },
            fixtureEnvironmentVariables: new Dictionary<string, string?>
            {
                ["ConnectionStrings__Catalog"] = overrideOwner.ConnectionString
            });

        using var client = factory.CreateAuthorizedClient();
        var configuration = factory.Services.GetRequiredService<IConfiguration>();
        Assert.Equal(overrideOwner.ConnectionString, configuration.GetConnectionString("Catalog"));
        Assert.Equal(environment, configuration["CatalogFixture:Selected"]);
        Assert.Equal("retained", configuration["CatalogFixture:SharedOnlyInBase"]);
        Assert.False(CatalogApiFactory.CatalogDatabaseExists(baseOwner.DatabaseName));
        Assert.False(CatalogApiFactory.CatalogDatabaseExists(developmentOwner.DatabaseName));
        Assert.False(CatalogApiFactory.CatalogDatabaseExists(productionOwner.DatabaseName));
        Assert.True(CatalogApiFactory.CatalogDatabaseExists(overrideOwner.DatabaseName));

        var input = new { name = "Operator override year", startDate = "2036-09-01", endDate = "2037-08-31" };
        using var response = await client.PostAsJsonAsync(Years, input);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        await using var catalog = new SqlConnection(overrideOwner.ConnectionString);
        await catalog.OpenAsync();
        Assert.Equal(
            "Operator override year",
            Assert.Single(CatalogSql.ReadStrings(catalog, "SELECT Name FROM AcademicYears")));
    }

    [Fact]
    public async Task Development_host_migrates_and_persists_rows_restarted_in_production_on_same_database()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        var contentRoot = Directory.CreateTempSubdirectory("eym-catalog-restart-");
        var sentinelPath = Path.Combine(contentRoot.FullName, "catalog.db");
        var originalBytes = CatalogSqliteSentinel.Bytes.ToArray();
        try
        {
            File.WriteAllBytes(sentinelPath, originalBytes);
            Assert.False(CatalogApiFactory.CatalogDatabaseExists(owner.DatabaseName));
            var sentinel = new FileInfo(sentinelPath);
            var createdAt = sentinel.CreationTimeUtc;
            var writtenAt = sentinel.LastWriteTimeUtc;
            YearSummary expected;

            await using (var development = new CatalogApiFactory(
                environment: "Development",
                database: owner,
                contentRoot: contentRoot))
            {
                using var developmentClient = development.CreateAuthorizedClient();
                Assert.Equal(Path.GetFullPath(sentinelPath), Path.GetFullPath(development.DatabasePath));
                AssertSameSentinel(sentinelPath, originalBytes, createdAt, writtenAt);
                Assert.Empty(await ListYearsAsync(developmentClient));
                var created = await CreateYearAsync(
                    developmentClient, "Restart preserved", "2031-09-01", "2032-08-31");
                expected = new YearSummary(created.Id, "Restart preserved", "2031-09-01", "2032-08-31");
                Assert.Equal([expected], await ListYearsAsync(developmentClient));
                AssertSameSentinel(sentinelPath, originalBytes, createdAt, writtenAt);

                await using var catalog = CatalogApiFactory.OpenCatalogConnection(development);
                Assert.Equal(
                    ["20261211000000_InitialSqlServerCatalog", "20261213000000_AddChildrenAndCatechists", CatalogApiFactory.AccessMigration, ChildExcelMigrationTests.Migration, CatechistClassroomExcel.MigrationTests.Latest],
                    CatalogSql.ReadStrings(catalog, "SELECT MigrationId FROM __EFMigrationsHistory ORDER BY MigrationId"));
                AssertTypedYear(catalog, expected);
            }

            AssertSameSentinel(sentinelPath, originalBytes, createdAt, writtenAt);

            await using (var production = new CatalogApiFactory(
                environment: "Production",
                database: owner,
                contentRoot: contentRoot))
            {
                using var productionClient = production.CreateAuthorizedClient();
                Assert.Equal(Path.GetFullPath(sentinelPath), Path.GetFullPath(production.DatabasePath));
                AssertSameSentinel(sentinelPath, originalBytes, createdAt, writtenAt);
                var persisted = Assert.Single(await ListYearsAsync(productionClient));
                Assert.Equal(expected, persisted);
                await using var catalog = CatalogApiFactory.OpenCatalogConnection(production);
                AssertTypedYear(catalog, expected);
                AssertSameSentinel(sentinelPath, originalBytes, createdAt, writtenAt);
            }
        }
        finally
        {
            contentRoot.Delete(recursive: true);
        }
    }

    [Theory]
    [InlineData("absent", null)]
    [InlineData("whitespace", " \t\r\n ")]
    [InlineData("malformed", "not-a-connection")]
    [InlineData(
        "incomplete",
        "Server=tcp:203.0.113.11,1433;Integrated Security=True;Encrypt=True;TrustServerCertificate=True;Pooling=False;Connect Timeout=1")]
    [InlineData(
        "system",
        "Server=tcp:203.0.113.10,1433;Initial Catalog=master;Integrated Security=True;Encrypt=True;TrustServerCertificate=True;Pooling=False;Connect Timeout=1")]
    public void Invalid_catalog_connections_fail_before_open(string kind, string? connection)
    {
        using var factory = new CatalogApiFactory(
            bindConnectionFromConfiguration: true,
            probeConnectionOpens: true,
            fixtureFiles: new CatalogFixtureFiles
            {
                BaseJson = """{"CatalogFixture":{"SharedOnlyInBase":"retained"}}""",
                ProductionJson = connection is null
                    ? "{}"
                    : JsonSerializer.Serialize(new { ConnectionStrings = new { Catalog = connection } })
            });

        var exception = Assert.ThrowsAny<Exception>(() => factory.CreateClient());
        CatalogApiFactory.AssertSafeCatalogConnectionFailure(exception);
        Assert.Equal(0, factory.ConnectionOpens);
        Assert.False(CatalogApiFactory.CatalogDatabaseExists(factory.CatalogDatabaseName));
        Assert.NotEqual("EYMManagementCatalog", factory.CatalogDatabaseName);
        _ = kind;
    }

    [Theory]
    [InlineData("missing-name")]
    [InlineData("missing-password")]
    [InlineData("missing-both")]
    [InlineData("invalid-name")]
    public void Missing_or_invalid_bootstrap_settings_leave_the_access_schema_unprovisioned(string scenario)
    {
        var (username, password) = scenario switch
        {
            "missing-name" => (null, CatalogApiFactory.FixturePassword),
            "missing-password" => (CatalogApiFactory.BootstrapUsername, null),
            "missing-both" => ((string?)null, (string?)null),
            _ => ("bad bootstrap username", CatalogApiFactory.FixturePassword)
        };
        using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        using var factory = new CatalogApiFactory(
            database: owner,
            bindConnectionFromConfiguration: true,
            extraConfiguration: new Dictionary<string, string?>
            {
                ["AccessBootstrap:Username"] = username,
                ["AccessBootstrap:Password"] = password
            },
            fixtureFiles: new CatalogFixtureFiles
            {
                ProductionJson = CatalogApiFactory.JsonConnection(owner.DatabaseName)
            });

        var failure = Assert.ThrowsAny<Exception>(() => CatalogApiFactory.OpenClient(factory));
        var diagnostic = failure.ToString();
        Assert.False(new[] { username, password, owner.ConnectionString }
            .Any(value => !string.IsNullOrEmpty(value) && diagnostic.Contains(value, StringComparison.OrdinalIgnoreCase)),
            "Startup failure exposed a private fixture value.");
        using var db = CatalogApiFactory.OpenCatalogConnection(factory);
        Assert.Empty(IdentityAccessTests.AccessSnapshot(db));
    }

    private static string FixtureJson(string connectionString, string? selected = null, string? sharedOnlyInBase = null)
    {
        var fixture = new Dictionary<string, string>();
        if (selected is not null)
            fixture["Selected"] = selected;
        if (sharedOnlyInBase is not null)
            fixture["SharedOnlyInBase"] = sharedOnlyInBase;

        return JsonSerializer.Serialize(new
        {
            CatalogFixture = fixture,
            ConnectionStrings = new { Catalog = connectionString }
        });
    }

    private static void AssertSameSentinel(string path, byte[] originalBytes, DateTime createdAt, DateTime writtenAt)
    {
        var info = new FileInfo(path);
        Assert.True(info.Exists);
        Assert.Equal(createdAt, info.CreationTimeUtc);
        Assert.Equal(writtenAt, info.LastWriteTimeUtc);
        Assert.Equal(originalBytes, File.ReadAllBytes(path));
    }

    private static void AssertTypedYear(SqlConnection catalog, YearSummary expected)
    {
        using var command = catalog.CreateCommand();
        command.CommandText = "SELECT Name, StartDate, EndDate FROM AcademicYears";
        using var reader = command.ExecuteReader();
        Assert.True(reader.Read());
        Assert.Equal(expected.Name, reader.GetString(0));
        Assert.Equal(new DateTime(2031, 9, 1), reader.GetDateTime(1));
        Assert.Equal(new DateTime(2032, 8, 31), reader.GetDateTime(2));
        Assert.False(reader.Read());
    }

    private static async Task<YearSummary> CreateYearAsync(
        HttpClient client, string name, string startDate, string endDate)
    {
        using var response = await client.PostAsJsonAsync(Years, new { name, startDate, endDate });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<YearSummary>();
        Assert.NotNull(body);
        return body;
    }

    private static async Task<YearSummary[]> ListYearsAsync(HttpClient client)
    {
        using var response = await client.GetAsync(Years);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await response.Content.ReadFromJsonAsync<YearSummary[]>() ?? [];
    }

    private sealed record YearSummary(Guid Id, string Name, string StartDate, string EndDate);
}
