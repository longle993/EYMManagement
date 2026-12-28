using System.Data.Common;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class CurrentAcademicYearConcurrencyTests
{
    private const string Years = "/api/catalog/academic-years";
    private const string CurrentYear = "/api/catalog/academic-years/current";
    private const string RequiresReplacementCode = "current_academic_year_requires_replacement";
    private const string RequiresReplacementTitle = "Select a replacement current academic year first.";

    [Fact]
    public async Task Switch_commits_both_flags_atomically_hides_intermediate_state_and_audits_both_rows()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        owner.EnsureReadCommittedSnapshotEnabled();

        var pause = new PauseAfterFirstYearWriteInterceptor();
        using var fixture = new CatalogApiFactory(database: owner);
        using var interceptedHost = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(pause))));

        using var creator = fixture.CreateAuthorizedClient("year-creator");
        using var switcher = fixture.CreateAuthorizedClient(interceptedHost, "year-switcher");
        using var reader = fixture.CreateAuthorizedClient("year-reader");

        var creatorId = fixture.AccountId("year-creator").ToString();
        var switcherId = fixture.AccountId("year-switcher").ToString();

        var yearA = await CreateYearAsync(creator, "2026-2027", "2026-09-01", "2027-08-31", isCurrent: true);
        var yearB = await CreateYearAsync(creator, "2027-2028", "2027-09-01", "2028-08-31", isCurrent: false);
        var idA = yearA.GetProperty("id").GetGuid();
        var idB = yearB.GetProperty("id").GetGuid();

        Dictionary<Guid, YearRow> before;
        using (var db = OpenCatalogConnection(fixture))
            before = ReadYearRows(db);

        var beforeSwitch = DateTimeOffset.UtcNow;
        pause.Armed = true;
        var switchTask = switcher.PutAsJsonAsync(
            $"{Years}/{idB}",
            new { name = "2027-2028 Active", startDate = "2027-09-01", endDate = "2028-08-31", isCurrent = true });

        try
        {
            await pause.FirstWriteCompleted.Task.WaitAsync(TimeSpan.FromSeconds(10));

            // While the first flush (clearing A) has executed but the transaction has not committed,
            // an independent RCSI reader must still observe A as the sole current year.
            using var currentDuringSwitch = await reader.GetAsync(CurrentYear);
            Assert.Equal(HttpStatusCode.OK, currentDuringSwitch.StatusCode);
            var currentBody = await currentDuringSwitch.Content.ReadFromJsonAsync<JsonElement>();
            Assert.Equal(idA, currentBody.GetProperty("id").GetGuid());
            Assert.True(currentBody.GetProperty("isCurrent").GetBoolean());

            using var listDuringSwitch = await reader.GetAsync(Years);
            Assert.Equal(HttpStatusCode.OK, listDuringSwitch.StatusCode);
            var items = (await listDuringSwitch.Content.ReadFromJsonAsync<JsonElement>()).EnumerateArray().ToArray();
            Assert.Single(items, item => item.GetProperty("id").GetGuid() == idA && item.GetProperty("isCurrent").GetBoolean());
            Assert.Single(items, item => item.GetProperty("id").GetGuid() == idB && !item.GetProperty("isCurrent").GetBoolean());
        }
        finally
        {
            pause.Release.TrySetResult();
        }

        using var switchResponse = await switchTask.WaitAsync(TimeSpan.FromSeconds(10));
        var afterSwitch = DateTimeOffset.UtcNow;
        Assert.Equal(HttpStatusCode.OK, switchResponse.StatusCode);
        var switchedBody = await switchResponse.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(idB, switchedBody.GetProperty("id").GetGuid());
        Assert.True(switchedBody.GetProperty("isCurrent").GetBoolean());

        // Verify persisted state through a restarted host.
        using var restarted = new CatalogApiFactory(database: owner);
        using var restartedClient = restarted.CreateAuthorizedClient();
        using var currentAfterRestart = await restartedClient.GetAsync(CurrentYear);
        Assert.Equal(HttpStatusCode.OK, currentAfterRestart.StatusCode);
        Assert.Equal(idB, (await currentAfterRestart.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid());

        // Verify audit columns on both modified rows.
        using var verifyDb = OpenCatalogConnection(restarted);
        var after = ReadYearRows(verifyDb);
        Assert.False(after[idA].IsCurrent);
        Assert.True(after[idB].IsCurrent);

        foreach (var id in new[] { idA, idB })
        {
            Assert.Equal(creatorId, after[id].CreatedBy);
            Assert.Equal(before[id].CreatedAt, after[id].CreatedAt);
            Assert.Equal(switcherId, after[id].UpdatedBy);
            Assert.InRange(after[id].UpdatedAt, beforeSwitch, afterSwitch);
            Assert.True(after[id].UpdatedAt > before[id].UpdatedAt);
        }
    }

    [Theory]
    [InlineData("create-fail-second-flush")]
    [InlineData("update-fail-second-flush")]
    [InlineData("update-fail-commit")]
    public async Task Switch_failure_before_commit_rolls_back_both_flushes_details_and_audit(string failureMode)
    {
        using var fixture = new CatalogApiFactory();
        var secondFlushProbe = new FailSecondYearWriteInterceptor();
        var commitProbe = new FailCommitInterceptor();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.ConfigureDbContext<CatalogDbContext>((_, options) =>
                options.AddInterceptors(secondFlushProbe, commitProbe))));

        using var client = fixture.CreateAuthorizedClient(host, "rollback-actor");
        var yearA = await CreateYearAsync(client, "2026-2027", "2026-09-01", "2027-08-31", isCurrent: true);
        var yearB = await CreateYearAsync(client, "2027-2028", "2027-09-01", "2028-08-31", isCurrent: false);
        var idA = yearA.GetProperty("id").GetGuid();
        var idB = yearB.GetProperty("id").GetGuid();

        Dictionary<Guid, YearRow> before;
        using (var db = OpenCatalogConnection(fixture))
            before = ReadYearRows(db);

        if (failureMode == "update-fail-commit")
            commitProbe.Armed = true;
        else
            secondFlushProbe.Armed = true;

        using var response = failureMode == "create-fail-second-flush"
            ? await client.PostAsJsonAsync(
                Years, new { name = "2028-2029 Rolled Back", startDate = "2028-09-01", endDate = "2029-08-31", isCurrent = true })
            : await client.PutAsJsonAsync(
                $"{Years}/{idB}", new { name = "2027-2028 Rolled Back", startDate = "2027-09-02", endDate = "2028-08-30", isCurrent = true });

        await AssertProblemAsync(response, HttpStatusCode.InternalServerError, "server_error");
        Assert.True(failureMode == "update-fail-commit" ? commitProbe.Intercepted : secondFlushProbe.Intercepted);

        using (var db = OpenCatalogConnection(fixture))
        {
            var after = ReadYearRows(db);
            Assert.Equal(before.Count, after.Count);
            Assert.Equal(before[idA], after[idA]);
            Assert.Equal(before[idB], after[idB]);
        }

        using var current = await client.GetAsync(CurrentYear);
        Assert.Equal(HttpStatusCode.OK, current.StatusCode);
        Assert.Equal(idA, (await current.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Competing_current_year_selections_serialize_and_commit_a_single_current_year(bool secondIsCreate)
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        owner.EnsureReadCommittedSnapshotEnabled();

        var pause = new PauseAfterWriterGateInterceptor();
        using var firstFactory = new CatalogApiFactory(database: owner);
        using var pausedHost = firstFactory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(pause))));
        using var secondFactory = new CatalogApiFactory(database: owner);

        using var firstClient = firstFactory.CreateAuthorizedClient(pausedHost, "first-selector");
        using var secondClient = secondFactory.CreateAuthorizedClient("second-selector");

        var yearA = await CreateYearAsync(firstClient, "2026-2027", "2026-09-01", "2027-08-31", isCurrent: true);
        var yearB = await CreateYearAsync(firstClient, "2027-2028", "2027-09-01", "2028-08-31", isCurrent: false);
        var yearC = await CreateYearAsync(firstClient, "2028-2029", "2028-09-01", "2029-08-31", isCurrent: false);
        var idB = yearB.GetProperty("id").GetGuid();
        var idC = yearC.GetProperty("id").GetGuid();

        pause.Armed = true;
        var firstRequest = firstClient.PutAsJsonAsync(
            $"{Years}/{idB}", new { name = "2027-2028", startDate = "2027-09-01", endDate = "2028-08-31", isCurrent = true });

        Task<HttpResponseMessage> secondRequest;
        try
        {
            await pause.GateAcquired.Task.WaitAsync(TimeSpan.FromSeconds(10));
            secondRequest = secondIsCreate
                ? secondClient.PostAsJsonAsync(
                    Years, new { name = "2029-2030", startDate = "2029-09-01", endDate = "2030-08-31", isCurrent = true })
                : secondClient.PutAsJsonAsync(
                    $"{Years}/{idC}", new { name = "2028-2029", startDate = "2028-09-01", endDate = "2029-08-31", isCurrent = true });

            await WaitForCatalogLockWaiterAsync(firstFactory.CatalogDatabaseName, TimeSpan.FromSeconds(4));
        }
        finally
        {
            pause.Release.TrySetResult();
        }

        using var firstResponse = await firstRequest.WaitAsync(TimeSpan.FromSeconds(10));
        using var secondResponse = await secondRequest.WaitAsync(TimeSpan.FromSeconds(10));

        Assert.Equal(HttpStatusCode.OK, firstResponse.StatusCode);
        Assert.Equal(secondIsCreate ? HttpStatusCode.Created : HttpStatusCode.OK, secondResponse.StatusCode);
        var expectedWinnerId = (await secondResponse.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();

        using var db = OpenCatalogConnection(firstFactory);
        var currentRows = CatalogSql.ReadStrings(db, "SELECT LOWER(CAST(Id AS NVARCHAR(36))) FROM AcademicYears WHERE IsCurrent = 1");
        Assert.Equal([expectedWinnerId.ToString()], currentRows);

        using var currentResponse = await secondClient.GetAsync(CurrentYear);
        Assert.Equal(HttpStatusCode.OK, currentResponse.StatusCode);
        Assert.Equal(expectedWinnerId, (await currentResponse.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid());
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Select_and_delete_of_same_ordinary_year_honor_committed_order(bool selectFirst)
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        owner.EnsureReadCommittedSnapshotEnabled();

        var pause = new PauseAfterWriterGateInterceptor();
        using var fixture = new CatalogApiFactory(database: owner);
        using var pausedHost = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(pause))));

        using var firstClient = fixture.CreateAuthorizedClient(pausedHost, "first-actor");
        using var secondClient = fixture.CreateAuthorizedClient("second-actor");

        var yearA = await CreateYearAsync(firstClient, "2026-2027", "2026-09-01", "2027-08-31", isCurrent: true);
        var yearB = await CreateYearAsync(firstClient, "2027-2028", "2027-09-01", "2028-08-31", isCurrent: false);
        var idA = yearA.GetProperty("id").GetGuid();
        var idB = yearB.GetProperty("id").GetGuid();

        pause.Armed = true;
        var firstRequest = selectFirst
            ? firstClient.PutAsJsonAsync(
                $"{Years}/{idB}", new { name = "2027-2028", startDate = "2027-09-01", endDate = "2028-08-31", isCurrent = true })
            : firstClient.DeleteAsync($"{Years}/{idB}");

        Task<HttpResponseMessage> secondRequest;
        try
        {
            await pause.GateAcquired.Task.WaitAsync(TimeSpan.FromSeconds(10));
            secondRequest = selectFirst
                ? secondClient.DeleteAsync($"{Years}/{idB}")
                : secondClient.PutAsJsonAsync(
                    $"{Years}/{idB}", new { name = "2027-2028", startDate = "2027-09-01", endDate = "2028-08-31", isCurrent = true });

            await WaitForCatalogLockWaiterAsync(fixture.CatalogDatabaseName, TimeSpan.FromSeconds(4));
        }
        finally
        {
            pause.Release.TrySetResult();
        }

        using var firstResponse = await firstRequest.WaitAsync(TimeSpan.FromSeconds(10));
        using var secondResponse = await secondRequest.WaitAsync(TimeSpan.FromSeconds(10));

        using var db = OpenCatalogConnection(fixture);
        if (selectFirst)
        {
            Assert.Equal(HttpStatusCode.OK, firstResponse.StatusCode);
            await AssertProblemAsync(secondResponse, HttpStatusCode.Conflict, RequiresReplacementCode, RequiresReplacementTitle);
            Assert.Equal([idB.ToString()], CatalogSql.ReadStrings(db, "SELECT LOWER(CAST(Id AS NVARCHAR(36))) FROM AcademicYears WHERE IsCurrent = 1"));
        }
        else
        {
            Assert.Equal(HttpStatusCode.NoContent, firstResponse.StatusCode);
            await AssertProblemAsync(secondResponse, HttpStatusCode.NotFound, "resource_not_found");
            Assert.Equal([idA.ToString()], CatalogSql.ReadStrings(db, "SELECT LOWER(CAST(Id AS NVARCHAR(36))) FROM AcademicYears WHERE IsCurrent = 1"));
            Assert.DoesNotContain(idB.ToString(), CatalogSql.ReadStrings(db, "SELECT LOWER(CAST(Id AS NVARCHAR(36))) FROM AcademicYears"));
        }
    }

    [Theory]
    [InlineData("post-create")]
    [InlineData("post-update")]
    [InlineData("put-update")]
    public async Task Revoked_grant_after_route_authorization_blocks_designation_under_writer_gate(string scenario)
    {
        using var fixture = new CatalogApiFactory();
        var pause = new PauseBeforeWriterGateInterceptor();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(pause))));

        using var admin = fixture.CreateAuthorizedClient();
        var userId = await RegisterAsync(admin, "revoked-year-writer");
        var roleId = await CreateRoleAsync(admin, "Revoked Year Writer Role");
        await AssignAsync(admin, userId, roleId);
        await SetGrantAsync(admin, roleId, "ACADEMIC_YEAR", "VIEW");
        await SetGrantAsync(admin, roleId, "ACADEMIC_YEAR", "CREATE");
        await SetGrantAsync(admin, roleId, "ACADEMIC_YEAR", "UPDATE");

        using var writer = OpenClient(host);
        await AuthenticateAsync(writer, "revoked-year-writer");

        var yearA = await CreateYearAsync(admin, "2026-2027", "2026-09-01", "2027-08-31", isCurrent: true);
        var yearB = await CreateYearAsync(admin, "2027-2028", "2027-09-01", "2028-08-31", isCurrent: false);
        var idA = yearA.GetProperty("id").GetGuid();
        var idB = yearB.GetProperty("id").GetGuid();

        Dictionary<Guid, YearRow> before;
        using (var db = OpenCatalogConnection(fixture))
            before = ReadYearRows(db);

        pause.Armed = true;
        var pending = scenario == "put-update"
            ? writer.PutAsJsonAsync(
                $"{Years}/{idB}", new { name = "2027-2028 Revoked", startDate = "2027-09-01", endDate = "2028-08-31", isCurrent = true })
            : writer.PostAsJsonAsync(
                Years, new { name = "2028-2029 Revoked", startDate = "2028-09-01", endDate = "2029-08-31", isCurrent = true });

        try
        {
            await pause.Entered.Task.WaitAsync(TimeSpan.FromSeconds(10));
            var revokedAction = scenario == "post-create" ? "CREATE" : "UPDATE";
            await SetGrantAsync(admin, roleId, "ACADEMIC_YEAR", revokedAction, enabled: false);
        }
        finally
        {
            pause.Release.TrySetResult();
        }

        using var response = await pending.WaitAsync(TimeSpan.FromSeconds(10));
        await AssertProblemAsync(response, HttpStatusCode.Forbidden, "forbidden");

        using (var db = OpenCatalogConnection(fixture))
        {
            var after = ReadYearRows(db);
            Assert.Equal(before.Count, after.Count);
            Assert.Equal(before[idA], after[idA]);
            Assert.Equal(before[idB], after[idB]);
        }

        using var current = await admin.GetAsync(CurrentYear);
        Assert.Equal(HttpStatusCode.OK, current.StatusCode);
        Assert.Equal(idA, (await current.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid());
    }

    private static async Task<JsonElement> CreateYearAsync(
        HttpClient client, string name, string startDate, string endDate, bool isCurrent)
    {
        using var response = await client.PostAsJsonAsync(Years, new { name, startDate, endDate, isCurrent });
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static Dictionary<Guid, YearRow> ReadYearRows(SqlConnection db)
    {
        using var command = db.CreateCommand();
        command.CommandText = """
            SELECT Id, Name, CONVERT(varchar(10), StartDate, 23), CONVERT(varchar(10), EndDate, 23),
                   IsCurrent, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy
            FROM AcademicYears
            """;
        using var reader = command.ExecuteReader();
        var rows = new Dictionary<Guid, YearRow>();
        while (reader.Read())
        {
            var id = reader.GetGuid(0);
            rows[id] = new YearRow(
                id,
                reader.GetString(1),
                reader.GetString(2),
                reader.GetString(3),
                reader.GetBoolean(4),
                new DateTimeOffset(DateTime.SpecifyKind(reader.GetDateTime(5), DateTimeKind.Utc)),
                new DateTimeOffset(DateTime.SpecifyKind(reader.GetDateTime(6), DateTimeKind.Utc)),
                reader.GetString(7),
                reader.GetString(8));
        }
        return rows;
    }

    private static async Task WaitForCatalogLockWaiterAsync(string databaseName, TimeSpan timeout)
    {
        using var observer = OpenMasterConnection();
        var deadline = DateTime.UtcNow + timeout;
        while (DateTime.UtcNow < deadline)
        {
            using var cmd = observer.CreateCommand();
            cmd.CommandText = """
                SELECT TOP (1) 1
                FROM sys.dm_exec_requests
                WHERE database_id = DB_ID(@catalog)
                  AND wait_type LIKE 'LCK_M_%'
                """;
            cmd.Parameters.AddWithValue("@catalog", databaseName);
            if (cmd.ExecuteScalar() is not null and not DBNull)
                return;

            await Task.Delay(50);
        }

        throw new TimeoutException($"No request in {databaseName} entered a lock wait before {timeout}.");
    }

    private static async Task AssertProblemAsync(
        HttpResponseMessage response, HttpStatusCode status, string code, string? expectedTitle = null)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal((int)status, problem.GetProperty("status").GetInt32());
        Assert.Equal(code, problem.GetProperty("code").GetString());
        Assert.Equal($"/problems/{code}", problem.GetProperty("type").GetString());
        Assert.False(string.IsNullOrWhiteSpace(problem.GetProperty("traceId").GetString()));
        if (expectedTitle is not null)
            Assert.Equal(expectedTitle, problem.GetProperty("title").GetString());
    }

    private sealed record YearRow(
        Guid Id, string Name, string StartDate, string EndDate, bool IsCurrent,
        DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt, string CreatedBy, string UpdatedBy);

    private sealed class PauseAfterFirstYearWriteInterceptor : DbCommandInterceptor
    {
        public bool Armed { get; set; }
        public TaskCompletionSource FirstWriteCompleted { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public TaskCompletionSource Release { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public override async ValueTask<DbDataReader> ReaderExecutedAsync(
            DbCommand command, CommandExecutedEventData eventData, DbDataReader result, CancellationToken cancellationToken = default)
        {
            await MaybePauseAsync(command, cancellationToken);
            return result;
        }

        public override async ValueTask<int> NonQueryExecutedAsync(
            DbCommand command, CommandExecutedEventData eventData, int result, CancellationToken cancellationToken = default)
        {
            await MaybePauseAsync(command, cancellationToken);
            return result;
        }

        private async Task MaybePauseAsync(DbCommand command, CancellationToken cancellationToken)
        {
            if (Armed && command.CommandText.Contains("UPDATE [AcademicYears]", StringComparison.OrdinalIgnoreCase))
            {
                Armed = false;
                FirstWriteCompleted.TrySetResult();
                await Release.Task.WaitAsync(TimeSpan.FromSeconds(10), cancellationToken);
            }
        }
    }

    private sealed class FailSecondYearWriteInterceptor : DbCommandInterceptor
    {
        private int _yearWriteCount;
        public bool Armed { get; set; }
        public bool Intercepted { get; private set; }

        public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(
            DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result, CancellationToken cancellationToken = default)
        {
            MaybeFail(command);
            return ValueTask.FromResult(result);
        }

        public override ValueTask<InterceptionResult<int>> NonQueryExecutingAsync(
            DbCommand command, CommandEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
        {
            MaybeFail(command);
            return ValueTask.FromResult(result);
        }

        private void MaybeFail(DbCommand command)
        {
            if (!Armed)
                return;

            var text = command.CommandText;
            if (!text.Contains("UPDATE [AcademicYears]", StringComparison.OrdinalIgnoreCase) &&
                !text.Contains("INSERT INTO [AcademicYears]", StringComparison.OrdinalIgnoreCase))
            {
                return;
            }

            if (Interlocked.Increment(ref _yearWriteCount) == 2)
            {
                Armed = false;
                Intercepted = true;
                throw new InvalidOperationException("fixture second flush error");
            }
        }
    }

    private sealed class FailCommitInterceptor : DbTransactionInterceptor
    {
        public bool Armed { get; set; }
        public bool Intercepted { get; private set; }

        public override ValueTask<InterceptionResult> TransactionCommittingAsync(
            DbTransaction transaction, TransactionEventData eventData, InterceptionResult result, CancellationToken cancellationToken = default)
        {
            if (!Armed)
                return ValueTask.FromResult(result);

            Armed = false;
            Intercepted = true;
            throw new InvalidOperationException("fixture commit error");
        }
    }

    private sealed class PauseBeforeWriterGateInterceptor : DbTransactionInterceptor
    {
        public bool Armed { get; set; }
        public TaskCompletionSource Entered { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public TaskCompletionSource Release { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public override async ValueTask<DbTransaction> TransactionStartedAsync(
            DbConnection connection, TransactionEndEventData eventData, DbTransaction result, CancellationToken cancellationToken = default)
        {
            if (Armed)
            {
                Armed = false;
                Entered.TrySetResult();
                await Release.Task.WaitAsync(TimeSpan.FromSeconds(10), cancellationToken);
            }
            return result;
        }
    }

    private sealed class PauseAfterWriterGateInterceptor : DbCommandInterceptor
    {
        public bool Armed { get; set; }
        public TaskCompletionSource GateAcquired { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public TaskCompletionSource Release { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public override async ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(
            DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result, CancellationToken cancellationToken = default)
        {
            if (Armed && command.CommandText.Contains("[AcademicYears]", StringComparison.OrdinalIgnoreCase))
            {
                Armed = false;
                GateAcquired.TrySetResult();
                await Release.Task.WaitAsync(TimeSpan.FromSeconds(10), cancellationToken);
            }
            return result;
        }
    }
}
