using System.Collections.Concurrent;
using System.Data;
using System.Data.Common;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Configuration.EnvironmentVariables;
using Microsoft.Extensions.Configuration.Json;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.FileProviders;
using EYMManagement.Infrastructure.Persistence;

namespace EYMManagement.Api.Tests.Acceptance;

internal static class CatalogTestKeyEncoding
{
    public static string Normalize(string? value) =>
        string.IsNullOrWhiteSpace(value)
            ? throw new ArgumentException("A value is required.", nameof(value))
            : value.Trim().ToUpperInvariant();

    public static byte[] EncodeNormalizedUtf8(string normalizedKey)
    {
        var bytes = Encoding.UTF8.GetBytes(normalizedKey);
        using var encoded = new MemoryStream(bytes.Length + 8);
        foreach (var value in bytes)
        {
            encoded.WriteByte(value);
            if (value == 0)
                encoded.WriteByte(0x01);
        }

        return encoded.ToArray();
    }

    public static byte[] EncodeLogical(string value) => EncodeNormalizedUtf8(Normalize(value));
}

internal sealed class CatalogDatabaseOwner : IAsyncDisposable, IDisposable
{
    internal const string NamePrefix = "EYMCatalogTest_";

    private int _disposed;

    public string DatabaseName { get; }

    public string ConnectionString { get; }

    private CatalogDatabaseOwner(string databaseName)
    {
        if (!IsOwnedFixtureName(databaseName))
            throw new ArgumentException(
                $"The catalog test database must be {NamePrefix} followed by a 32-digit GUID.",
                nameof(databaseName));

        DatabaseName = databaseName;
        ConnectionString = CatalogSql.BuildConnectionString(databaseName);
    }

    public static CatalogDatabaseOwner CreateUnprovisioned() =>
        new($"{NamePrefix}{Guid.NewGuid():N}");

    public static bool IsOwnedFixtureName(string databaseName)
    {
        if (databaseName.Length != NamePrefix.Length + 32 ||
            !databaseName.StartsWith(NamePrefix, StringComparison.Ordinal))
        {
            return false;
        }

        return Guid.TryParseExact(databaseName.AsSpan(NamePrefix.Length), "N", out _);
    }

    public void EnsureProvisioned() => CatalogSql.EnsureDatabase(DatabaseName);

    public void EnsureReadCommittedSnapshotEnabled()
    {
        EnsureProvisioned();
        CatalogSql.EnsureReadCommittedSnapshot(DatabaseName);
    }

    public ValueTask DisposeAsync()
    {
        Dispose();
        return ValueTask.CompletedTask;
    }

    public void Dispose()
    {
        if (Interlocked.Exchange(ref _disposed, 1) == 0)
            CatalogSql.DropOwnedFixtureDatabase(DatabaseName);
    }
}

internal sealed class FixtureEnvironmentVariablesConfigurationProvider : ConfigurationProvider
{
    private readonly IReadOnlyDictionary<string, string?> _values;

    public FixtureEnvironmentVariablesConfigurationProvider(IReadOnlyDictionary<string, string?> values) =>
        _values = values;

    public override void Load()
    {
        Data = new Dictionary<string, string?>(StringComparer.OrdinalIgnoreCase);
        foreach (var pair in _values)
            Data[pair.Key.Replace("__", ConfigurationPath.KeyDelimiter, StringComparison.Ordinal)] = pair.Value ?? string.Empty;
    }
}

internal sealed class FixtureEnvironmentVariablesConfigurationSource : IConfigurationSource
{
    public required IReadOnlyDictionary<string, string?> Values { get; init; }

    public IConfigurationProvider Build(IConfigurationBuilder builder) =>
        new FixtureEnvironmentVariablesConfigurationProvider(Values);
}

internal sealed class CatalogFixtureFiles
{
    public string? BaseJson { get; init; }
    public string? DevelopmentJson { get; init; }
    public string? ProductionJson { get; init; }

    public void WriteTo(DirectoryInfo contentRoot)
    {
        WriteIfPresent(contentRoot, "appsettings.json", BaseJson);
        WriteIfPresent(contentRoot, "appsettings.Development.json", DevelopmentJson);
        WriteIfPresent(contentRoot, "appsettings.Production.json", ProductionJson);
    }

    private static void WriteIfPresent(DirectoryInfo contentRoot, string name, string? json)
    {
        if (json is null)
            return;

        File.WriteAllText(Path.Combine(contentRoot.FullName, name), json);
    }
}

internal sealed class SqlErrorRecordingInterceptor : DbCommandInterceptor
{
    private readonly CatalogApiFactory _factory;

    public SqlErrorRecordingInterceptor(CatalogApiFactory factory) => _factory = factory;

    public override void CommandFailed(DbCommand command, CommandErrorEventData eventData) =>
        Record(eventData.Exception);

    public override Task CommandFailedAsync(
        DbCommand command, CommandErrorEventData eventData, CancellationToken cancellationToken = default)
    {
        Record(eventData.Exception);
        return Task.CompletedTask;
    }

    private void Record(Exception exception)
    {
        foreach (var current in CatalogApiFactory.EnumerateExceptions(exception))
        {
            if (current is SqlException sql)
            {
                _factory.RecordWriteSignal(new CatalogWriteSignal(sql.Number));
                return;
            }
        }
    }
}

internal sealed class FixtureDeadlockLockTimeoutInterceptor : DbCommandInterceptor
{
    private const string RelaxedTimeout = "SET LOCK_TIMEOUT 30000";

    public override InterceptionResult<DbDataReader> ReaderExecuting(
        DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result)
    {
        Relax(command);
        return result;
    }

    public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(
        DbCommand command,
        CommandEventData eventData,
        InterceptionResult<DbDataReader> result,
        CancellationToken cancellationToken = default)
    {
        Relax(command);
        return ValueTask.FromResult(result);
    }

    public override InterceptionResult<object> ScalarExecuting(
        DbCommand command, CommandEventData eventData, InterceptionResult<object> result)
    {
        Relax(command);
        return result;
    }

    public override ValueTask<InterceptionResult<object>> ScalarExecutingAsync(
        DbCommand command,
        CommandEventData eventData,
        InterceptionResult<object> result,
        CancellationToken cancellationToken = default)
    {
        Relax(command);
        return ValueTask.FromResult(result);
    }

    public override InterceptionResult<int> NonQueryExecuting(
        DbCommand command, CommandEventData eventData, InterceptionResult<int> result)
    {
        Relax(command);
        return result;
    }

    public override ValueTask<InterceptionResult<int>> NonQueryExecutingAsync(
        DbCommand command,
        CommandEventData eventData,
        InterceptionResult<int> result,
        CancellationToken cancellationToken = default)
    {
        Relax(command);
        return ValueTask.FromResult(result);
    }

    private static void Relax(DbCommand command)
    {
        if (command.Connection is { State: ConnectionState.Open } connection)
        {
            using var relax = connection.CreateCommand();
            relax.Transaction = command.Transaction;
            relax.CommandText = RelaxedTimeout;
            relax.ExecuteNonQuery();
        }

        if (command.CommandText is { } text &&
            text.TrimStart().StartsWith("SET LOCK_TIMEOUT", StringComparison.OrdinalIgnoreCase))
        {
            var separator = text.IndexOf(';');
            if (separator >= 0)
                command.CommandText = text[(separator + 1)..];
        }
    }
}

internal sealed class CatalogConnectionOpenInterceptor : DbConnectionInterceptor
{
    private int _opens;

    public int Opens => Volatile.Read(ref _opens);

    public override InterceptionResult ConnectionOpening(
        DbConnection connection, ConnectionEventData eventData, InterceptionResult result)
    {
        Interlocked.Increment(ref _opens);
        return result;
    }

    public override ValueTask<InterceptionResult> ConnectionOpeningAsync(
        DbConnection connection,
        ConnectionEventData eventData,
        InterceptionResult result,
        CancellationToken cancellationToken = default)
    {
        Interlocked.Increment(ref _opens);
        return ValueTask.FromResult(result);
    }
}

internal readonly record struct CatalogWriteSignal(int SqlErrorNumber);

internal sealed class CatalogApiFactory : WebApplicationFactory<Program>
{
    internal const string BootstrapUsername = "fixture-admin";
    internal const string FixturePassword = "Catalog fixture password 2026";
    internal const string JwtIssuer = "https://access.eymmanagement.test/fixture";
    internal const string JwtAudience = "https://api.eymmanagement.test/fixture";
    internal static string JwtSigningKey { get; } =
        Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32));
    internal const string AccessMigration = "20261214000000_AddIdentityRolePermissions";
    internal const string Users = "/api/access/users";
    internal const string Login = "/api/access/session/login";
    internal const string LoginOrigin = "https://localhost";
    internal const string RenewalEpoch = "c85acbe2-61fb-4231-8607-652c64dbb7a4";
    internal const string Roles = "/api/access/roles";
    private readonly DirectoryInfo _directory;
    private readonly bool _ownsContentRoot;
    private readonly CatalogDatabaseOwner _database;
    private readonly bool _ownsDatabase;
    private readonly bool _bindConnectionFromConfiguration;
    private readonly bool _recordSqlExceptions;
    private readonly bool _relaxLockTimeoutForDeadlock;
    private readonly bool _probeConnectionOpens;
    private readonly ConcurrentQueue<CatalogWriteSignal> _writeSignals = new();
    private readonly List<PhysicalFileProvider> _fileProviders = [];
    private readonly CatalogConnectionOpenInterceptor _openProbe = new();
    private int _disposed;

    public CatalogApiFactory(
        string environment = "Production",
        CatalogDatabaseOwner? database = null,
        DirectoryInfo? contentRoot = null,
        CatalogFixtureFiles? fixtureFiles = null,
        IReadOnlyDictionary<string, string?>? fixtureEnvironmentVariables = null,
        IReadOnlyDictionary<string, string?>? extraConfiguration = null,
        bool bindConnectionFromConfiguration = false,
        bool recordSqlExceptions = false,
        bool relaxLockTimeoutForDeadlock = false,
        bool probeConnectionOpens = false)
    {
        FixtureFiles = fixtureFiles;
        FixtureEnvironmentVariables = fixtureEnvironmentVariables;
        EnvironmentName = environment;
        ExtraConfiguration = extraConfiguration;
        _bindConnectionFromConfiguration = bindConnectionFromConfiguration;
        _recordSqlExceptions = recordSqlExceptions;
        _relaxLockTimeoutForDeadlock = relaxLockTimeoutForDeadlock;
        _probeConnectionOpens = probeConnectionOpens;

        if (contentRoot is null)
        {
            _directory = Directory.CreateTempSubdirectory("eym-catalog-");
            _ownsContentRoot = true;
        }
        else
        {
            _directory = contentRoot;
            _ownsContentRoot = false;
        }

        if (database is null)
        {
            _database = CatalogDatabaseOwner.CreateUnprovisioned();
            _ownsDatabase = true;
        }
        else
        {
            _database = database;
            _ownsDatabase = false;
        }
    }

    internal CatalogFixtureFiles? FixtureFiles { get; }
    internal IReadOnlyDictionary<string, string?>? FixtureEnvironmentVariables { get; }
    internal string EnvironmentName { get; }
    internal IReadOnlyDictionary<string, string?>? ExtraConfiguration { get; }

    public string ContentRootPath => _directory.FullName;

    public string DatabasePath => Path.Combine(_directory.FullName, "catalog.db");

    public string CatalogDatabaseName => _database.DatabaseName;

    public string CatalogConnectionString => _database.ConnectionString;

    public int ConnectionOpens => _openProbe.Opens;

    public IReadOnlyCollection<CatalogWriteSignal> WriteSignals => _writeSignals.ToArray();

    public void RecordWriteSignal(CatalogWriteSignal signal) => _writeSignals.Enqueue(signal);

    public HttpClient CreateAuthorizedClient(string username = BootstrapUsername) =>
        CreateAuthorizedClient(this, username);

    internal HttpClient CreateAuthorizedClient(
        WebApplicationFactory<Program> host, string username = BootstrapUsername) =>
        Task.Run(() => CreateAuthorizedClientAsync(host, username)).GetAwaiter().GetResult();

    internal static HttpClient OpenClient(WebApplicationFactory<Program> host) =>
        host.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri(LoginOrigin),
            AllowAutoRedirect = false,
            HandleCookies = false
        });

    private async Task<HttpClient> CreateAuthorizedClientAsync(
        WebApplicationFactory<Program> host, string username)
    {
        var client = OpenClient(host);
        try
        {
            if (username != BootstrapUsername)
            {
                using var setup = OpenClient(host);
                await AuthenticateAsync(setup, BootstrapUsername);
                var userId = LookupId("SELECT Id FROM [AccessUser] WHERE NormalizedUserName = @name", username);
                if (userId is null)
                    userId = await RegisterAsync(setup, username);
                var administrator = AdministratorId();
                using var assigned = await setup.PutAsync(Membership(userId.Value, administrator), null);
                Assert.Equal(HttpStatusCode.NoContent, assigned.StatusCode);
            }

            await AuthenticateAsync(client, username);
            return client;
        }
        catch
        {
            client.Dispose();
            throw;
        }
    }

    internal Guid AccountId(string username) =>
        LookupId("SELECT Id FROM [AccessUser] WHERE NormalizedUserName = @name", username)
        ?? throw new InvalidOperationException("Expected a committed fixture account.");

    internal Guid AdministratorId() =>
        LookupId("SELECT Id FROM [Roles] WHERE NormalizedName = @name", "Administrator")
        ?? throw new InvalidOperationException("Expected the committed Administrator role.");

    private Guid? LookupId(string sql, string name)
    {
        using var db = OpenCatalogConnection(this);
        using var query = db.CreateCommand();
        query.CommandText = sql;
        query.Parameters.AddWithValue("@name", name.ToUpperInvariant());
        return query.ExecuteScalar() as Guid?;
    }

    internal static string Membership(Guid user, Guid role) => $"{Users}/{user}/roles/{role}";
    internal static string Grant(Guid role, string function, string action) =>
        $"{Roles}/{role}/permissions/{function}/{action}";

    internal static async Task<Guid> RegisterAsync(HttpClient administrator, string username)
    {
        using var response = await administrator.PostAsJsonAsync(Users, new { username, password = FixturePassword });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    internal static async Task AuthenticateAsync(
        HttpClient client, string username, string password = FixturePassword)
    {
        using var response = await SignInAsync(client, username, password);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var token = (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("accessToken").GetString();
        Assert.True(!string.IsNullOrWhiteSpace(token), "Login must return a bearer credential.");
        UseBearer(client, token);
    }

    internal static async Task<HttpResponseMessage> SignInAsync(
        HttpClient client, string username, string password = FixturePassword)
    {
        using var request = new HttpRequestMessage(HttpMethod.Post, Login)
        {
            Content = JsonContent.Create(new { username, password })
        };
        request.Headers.Add("Origin", LoginOrigin);
        return await client.SendAsync(request);
    }

    internal static async Task AuthorizeKestrelClientAsync(
        CatalogApiFactory fixture, WebApplicationFactory<Program> target, HttpClient client)
    {
        var clock = target.Services.GetRequiredService<TimeProvider>();
        using var issuer = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.Replace(ServiceDescriptor.Singleton(clock))));
        using var signInClient = OpenClient(issuer);
        await AuthenticateAsync(signInClient, BootstrapUsername);
        UseBearer(client, signInClient.DefaultRequestHeaders.Authorization!.Parameter!);
    }

    internal static void UseBearer(HttpClient client, string token) =>
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        FixtureFiles?.WriteTo(_directory);
        builder.UseEnvironment(EnvironmentName);
        builder.UseContentRoot(_directory.FullName);
        builder.ConfigureAppConfiguration((context, config) =>
        {
            RetargetActiveJsonSources(context, config);
            if (IsolatesHostConfiguration)
            {
                RemoveUserSecrets(config);
                ReplaceEnvironmentSources(config);
            }

            var memory = new Dictionary<string, string?>();
            if (!_bindConnectionFromConfiguration)
                memory["ConnectionStrings:Catalog"] = _database.ConnectionString;

            memory["AccessBootstrap:Username"] = BootstrapUsername;
            memory["AccessBootstrap:Password"] = FixturePassword;
            memory["AccessJwt:Issuer"] = JwtIssuer;
            memory["AccessJwt:Audience"] = JwtAudience;
            memory["AccessJwt:SigningKey"] = JwtSigningKey;
            memory["AccessRenewal:PublicOrigin"] = LoginOrigin;
            memory["AccessRenewal:Epoch"] = RenewalEpoch;

            // The pre-feature binary requires its retired configuration to start for Stage 6 red.
            if (typeof(Program).Assembly.GetType("EYMManagement.Api.Security.CatalogAuthOptions") is not null)
            {
                memory["CatalogAuth:Authority"] = "https://localhost:1/";
                memory["CatalogAuth:Audience"] = "https://api.eymmanagement.test";
            }

            if (ExtraConfiguration is not null)
            {
                foreach (var entry in ExtraConfiguration)
                    memory[entry.Key] = entry.Value;
            }

            if (memory.Count > 0)
                config.AddInMemoryCollection(memory);
        });
        builder.ConfigureTestServices(services =>
        {
            if (_recordSqlExceptions)
                services.AddSingleton(new SqlErrorRecordingInterceptor(this));
            if (_relaxLockTimeoutForDeadlock)
                services.AddSingleton<FixtureDeadlockLockTimeoutInterceptor>();
            if (_probeConnectionOpens)
                services.AddSingleton<CatalogConnectionOpenInterceptor>(_openProbe);

            if (_recordSqlExceptions || _relaxLockTimeoutForDeadlock || _probeConnectionOpens)
            {
                services.ConfigureDbContext<CatalogDbContext>((provider, options) =>
                {
                    if (_recordSqlExceptions)
                        options.AddInterceptors(provider.GetRequiredService<SqlErrorRecordingInterceptor>());
                    if (_relaxLockTimeoutForDeadlock)
                        options.AddInterceptors(provider.GetRequiredService<FixtureDeadlockLockTimeoutInterceptor>());
                    if (_probeConnectionOpens)
                        options.AddInterceptors(provider.GetRequiredService<CatalogConnectionOpenInterceptor>());
                });
            }
        });
    }

    private bool IsolatesHostConfiguration =>
        FixtureFiles is not null || FixtureEnvironmentVariables is not null || _bindConnectionFromConfiguration;

    private void RetargetActiveJsonSources(WebHostBuilderContext context, IConfigurationBuilder config)
    {
        var activeFile = $"appsettings.{context.HostingEnvironment.EnvironmentName}.json";
        var provider = new PhysicalFileProvider(_directory.FullName);
        _fileProviders.Add(provider);
        foreach (var source in config.Sources.OfType<JsonConfigurationSource>())
        {
            if (string.IsNullOrEmpty(source.Path))
                continue;

            var name = Path.GetFileName(source.Path);
            if (name.Equals("secrets.json", StringComparison.OrdinalIgnoreCase))
                continue;

            if (!name.Equals("appsettings.json", StringComparison.OrdinalIgnoreCase) &&
                !name.Equals(activeFile, StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            source.FileProvider = provider;
            source.Path = name;
            source.ReloadOnChange = false;
            source.Optional = !File.Exists(Path.Combine(_directory.FullName, name));
        }
    }

    private static void RemoveUserSecrets(IConfigurationBuilder config)
    {
        foreach (var source in config.Sources.OfType<JsonConfigurationSource>().ToArray())
        {
            if (string.Equals(Path.GetFileName(source.Path), "secrets.json", StringComparison.OrdinalIgnoreCase))
                config.Sources.Remove(source);
        }
    }

    private void ReplaceEnvironmentSources(IConfigurationBuilder config)
    {
        IReadOnlyDictionary<string, string?> values = FixtureEnvironmentVariables ?? new Dictionary<string, string?>();
        var replaced = false;
        for (var index = 0; index < config.Sources.Count; index++)
        {
            if (config.Sources[index] is not EnvironmentVariablesConfigurationSource)
                continue;

            config.Sources[index] = new FixtureEnvironmentVariablesConfigurationSource { Values = values };
            replaced = true;
        }

        if (!replaced)
            config.Add(new FixtureEnvironmentVariablesConfigurationSource { Values = values });
    }

    public static SqlConnection OpenCatalogConnection(CatalogApiFactory factory)
    {
        var connection = new SqlConnection(factory.CatalogConnectionString);
        connection.Open();
        return connection;
    }

    public static bool CatalogDatabaseExists(string databaseName) => CatalogSql.DatabaseExists(databaseName);

    public static SqlConnection OpenMasterConnection() => CatalogSql.OpenMaster();

    public override async ValueTask DisposeAsync()
    {
        await base.DisposeAsync();
        ReleaseFixture();
    }

    private void ReleaseFixture()
    {
        if (Interlocked.Exchange(ref _disposed, 1) != 0)
            return;

        foreach (var provider in _fileProviders)
            provider.Dispose();

        if (_ownsDatabase)
            _database.Dispose();

        if (_ownsContentRoot)
            _directory.Delete(recursive: true);
    }

    internal static string JsonConnection(string databaseName) =>
        JsonSerializer.Serialize(new { ConnectionStrings = new { Catalog = CatalogSql.BuildConnectionString(databaseName) } });

    internal static void AssertSafeCatalogConnectionFailure(Exception exception)
    {
        var diagnostic = EnumerateExceptions(exception).OfType<InvalidOperationException>()
            .FirstOrDefault(candidate => candidate.Message.Contains("ConnectionStrings:Catalog", StringComparison.Ordinal));
        Assert.True(diagnostic is not null, exception.ToString());
        var report = exception.ToString();
        Assert.DoesNotContain("SQLite", report, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("password", report, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("integrated security", report, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("network-related or instance-specific", report, StringComparison.OrdinalIgnoreCase);
    }

    internal static IEnumerable<Exception> EnumerateExceptions(Exception exception)
    {
        var seen = new HashSet<Exception>();
        var pending = new Stack<Exception>();
        pending.Push(exception);
        while (pending.Count > 0)
        {
            var current = pending.Pop();
            if (!seen.Add(current))
                continue;

            yield return current;
            if (current is AggregateException aggregate)
            {
                for (var index = aggregate.InnerExceptions.Count - 1; index >= 0; index--)
                    pending.Push(aggregate.InnerExceptions[index]);
            }
            else if (current.InnerException is not null)
            {
                pending.Push(current.InnerException);
            }
        }
    }
}

internal static class CatalogSqliteSentinel
{
    public static byte[] Bytes { get; } = [0x53, 0x51, 0x4C, 0x69, 0x74, 0x65, 0x20, 0x66, 0x6F, 0x72, 0x6D, 0x61, 0x74, 0x20, 0x33, 0x00];
}

internal static class CatalogSql
{
    internal const string LocalDb = "(localdb)\\MSSQLLocalDB";
    private const string AppLockResource = "EYMManagement.Catalog.Write";

    internal static string BuildConnectionString(string databaseName) =>
        $"Server={LocalDb};Database={databaseName};Integrated Security=True;Encrypt=True;TrustServerCertificate=True;Pooling=False;Connection Timeout=30";

    internal static string MasterConnectionString =>
        $"Server={LocalDb};Database=master;Integrated Security=True;Encrypt=True;TrustServerCertificate=True;Pooling=False;Connection Timeout=30";

    internal static SqlConnection OpenMaster()
    {
        var connection = new SqlConnection(MasterConnectionString);
        connection.Open();
        return connection;
    }

    internal static void EnsureDatabase(string databaseName)
    {
        if (!CatalogDatabaseOwner.IsOwnedFixtureName(databaseName))
            throw new ArgumentException(
                $"Refusing to create a database outside {CatalogDatabaseOwner.NamePrefix} plus a GUID.",
                nameof(databaseName));

        using var master = OpenMaster();
        using var command = master.CreateCommand();
        command.CommandText = $"""
            IF DB_ID(@name) IS NULL
            BEGIN
                EXEC('CREATE DATABASE [{SanitizeName(databaseName)}]');
            END
            """;
        command.Parameters.AddWithValue("@name", databaseName);
        command.ExecuteNonQuery();
    }

    internal static void EnsureReadCommittedSnapshot(string databaseName)
    {
        using var connection = new SqlConnection(BuildConnectionString(databaseName));
        connection.Open();
        using var command = connection.CreateCommand();
        command.CommandText = """
            IF (SELECT is_read_committed_snapshot_on FROM sys.databases WHERE name = DB_NAME()) = 0
            BEGIN
                ALTER DATABASE CURRENT SET READ_COMMITTED_SNAPSHOT ON WITH NO_WAIT;
            END
            """;
        command.ExecuteNonQuery();
    }

    internal static bool DatabaseExists(string databaseName)
    {
        using var master = OpenMaster();
        using var command = master.CreateCommand();
        command.CommandText = "SELECT DB_ID(@name)";
        command.Parameters.AddWithValue("@name", databaseName);
        return command.ExecuteScalar() is not DBNull and not null;
    }

    internal static void DropOwnedFixtureDatabase(string databaseName)
    {
        if (!CatalogDatabaseOwner.IsOwnedFixtureName(databaseName) || !DatabaseExists(databaseName))
            return;

        using var master = OpenMaster();
        using var command = master.CreateCommand();
        command.CommandText = $"""
            ALTER DATABASE [{SanitizeName(databaseName)}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
            DROP DATABASE [{SanitizeName(databaseName)}];
            """;
        try
        {
            command.ExecuteNonQuery();
        }
        catch (SqlException) when (DatabaseExists(databaseName))
        {
            command.ExecuteNonQuery();
        }
    }

    internal static List<string> ReadStrings(SqlConnection connection, string sql, Action<SqlCommand>? configure = null)
    {
        using var command = connection.CreateCommand();
        command.CommandText = sql;
        configure?.Invoke(command);
        using var reader = command.ExecuteReader();
        var values = new List<string>();
        while (reader.Read())
            values.Add(reader.IsDBNull(0) ? string.Empty : reader.GetValue(0).ToString() ?? string.Empty);
        return values;
    }

    internal static int RequestWriterGate(SqlConnection connection, SqlTransaction? transaction, int timeoutMs = 5000)
    {
        using var command = connection.CreateCommand();
        command.Transaction = transaction;
        command.CommandText = """
            DECLARE @result INT;
            EXEC @result = sys.sp_getapplock
                @Resource = @resource,
                @LockMode = 'Exclusive',
                @LockOwner = 'Transaction',
                @LockTimeout = @timeoutMs,
                @DbPrincipal = 'public';
            SELECT @result;
            """;
        command.Parameters.AddWithValue("@resource", AppLockResource);
        command.Parameters.AddWithValue("@timeoutMs", timeoutMs);
        return Convert.ToInt32(command.ExecuteScalar());
    }

    internal static async Task WaitUntilBlockedBySessionAsync(
        SqlConnection observer,
        short blockingSessionId,
        string catalogName,
        TimeSpan timeout,
        CancellationToken cancellationToken = default)
    {
        var deadline = DateTime.UtcNow + timeout;
        while (DateTime.UtcNow < deadline)
        {
            cancellationToken.ThrowIfCancellationRequested();
            if (IsRequestBlockedBySession(observer, blockingSessionId, catalogName))
                return;

            await Task.Delay(50, cancellationToken);
        }

        throw new TimeoutException(
            $"No request in {catalogName} was blocked by session {blockingSessionId} with wait_type LCK_M_% before {timeout}.");
    }

    internal static short GetSessionId(SqlConnection connection) =>
        Convert.ToInt16(Assert.Single(ReadStrings(connection, "SELECT @@SPID")));

    private static bool IsRequestBlockedBySession(SqlConnection observer, short blockingSessionId, string catalogName)
    {
        using var command = observer.CreateCommand();
        command.CommandText = """
            SELECT TOP (1) 1
            FROM sys.dm_exec_requests
            WHERE blocking_session_id = @rawSpid
              AND database_id = DB_ID(@catalog)
              AND wait_type LIKE 'LCK_M_%'
            """;
        command.Parameters.AddWithValue("@rawSpid", blockingSessionId);
        command.Parameters.AddWithValue("@catalog", catalogName);
        return command.ExecuteScalar() is not null and not DBNull;
    }

    private static string SanitizeName(string databaseName) => databaseName.Replace("]", "]]", StringComparison.Ordinal);
}
