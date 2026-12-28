using System.Data.Common;
using System.Net;
using System.Net.Http.Json;
using EYMManagement.Api.Tests.Acceptance;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.Extensions.DependencyInjection;
using static EYMManagement.Api.Tests.AccountCatechistLinks.AccountCatechistLinkTests;

namespace EYMManagement.Api.Tests.AccountCatechistLinks;

public sealed class AccountCatechistLinkPersistenceTests
{
    private const string Migration = "20261227000000_AddAccountCatechistLinks";
    private const string Predecessor = "20261221000000_AddLessonSchedules";
    private const string BeforePredecessor = "20261220000000_AddCatalogExcelImportReceipts";
    private const string InsertLink = """
        INSERT INTO dbo.AccountCatechistLinks (AccountId, CatechistId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
        VALUES (@first, @second, N'Active', SYSUTCDATETIME(), SYSUTCDATETIME(), N'fixture-sql', N'fixture-sql')
        """;

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Startup_applies_additive_schema_and_keeps_preexisting_ids(bool upgrade)
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        var account = Guid.NewGuid();
        var catechist = Guid.NewGuid();
        var role = Guid.NewGuid();
        if (upgrade)
        {
            owner.EnsureReadCommittedSnapshotEnabled();
            await using var prior = Context(owner.ConnectionString);
            await prior.GetService<IMigrator>().MigrateAsync(Predecessor);
            await using var legacy = new SqlConnection(owner.ConnectionString);
            await legacy.OpenAsync();
            Execute(legacy, """
                INSERT INTO dbo.AccessUser (Id, UserName, NormalizedUserName, Status, CreatedAt, UpdatedAt, CreatedBy,
                    UpdatedBy, EmailConfirmed, PhoneNumberConfirmed, TwoFactorEnabled, LockoutEnabled, AccessFailedCount)
                VALUES (@first, N'legacy.link', N'LEGACY.LINK', N'Active', SYSUTCDATETIME(), SYSUTCDATETIME(),
                    N'fixture-sql', N'fixture-sql', 0, 0, 0, 1, 0)
                """, account);
            Execute(legacy, """
                INSERT INTO dbo.Catechists (Id, SurnameAndMiddleName, GivenName, DateOfBirth, Status, CreatedAt,
                    UpdatedAt, CreatedBy, UpdatedBy)
                VALUES (@first, N'Fixture', N'Legacy', '19920301', N'Active', SYSUTCDATETIME(),
                    SYSUTCDATETIME(), N'fixture-sql', N'fixture-sql')
                """, catechist);
            Execute(legacy, """
                INSERT INTO dbo.Roles (Id, Name, NormalizedName, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
                VALUES (@first, N'Legacy member', N'LEGACY MEMBER', N'Active', SYSUTCDATETIME(),
                    SYSUTCDATETIME(), N'fixture-sql', N'fixture-sql')
                """, role);
            Execute(legacy, """
                INSERT INTO dbo.AccessUserRole (UserId, RoleId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
                VALUES (@first, @second, N'Active', SYSUTCDATETIME(), SYSUTCDATETIME(), N'fixture-sql', N'fixture-sql')
                """, account, role);
        }

        using var factory = new CatalogApiFactory(database: owner);
        using var admin = factory.CreateAuthorizedClient();
        using var db = CatalogApiFactory.OpenCatalogConnection(factory);
        var history = CatalogSql.ReadStrings(db, "SELECT MigrationId FROM dbo.__EFMigrationsHistory ORDER BY MigrationId");
        Assert.Equal(new[]
        {
            "20261211000000_InitialSqlServerCatalog",
            "20261213000000_AddChildrenAndCatechists",
            "20261214000000_AddIdentityRolePermissions",
            "20261216000000_AddChildExcelImportReceipts",
            BeforePredecessor,
            Predecessor,
            "20261226000000_AddAccessSessionRenewal",
            "20261227000000_AddAccessLoginAttempts",
            Migration,
            CurrentAcademicYearMigrationTests.Migration
        }, history);
        Assert.Empty(ReadEvidence(db, CurrentLinks));
        Assert.Empty(ReadEvidence(db, UnlinkHistory));
        Assert.Equal(new[]
        {
            "FK_AccountCatechistLinks_AccessUser_AccountId:NO_ACTION",
            "FK_AccountCatechistLinks_Catechists_CatechistId:NO_ACTION"
        }, CatalogSql.ReadStrings(db, """
            SELECT CONCAT(name COLLATE DATABASE_DEFAULT, ':', delete_referential_action_desc COLLATE DATABASE_DEFAULT) FROM sys.foreign_keys
            WHERE parent_object_id = OBJECT_ID(N'dbo.AccountCatechistLinks') ORDER BY name
            """));
        Assert.Equal(new[] { "AK_AccountCatechistLinks_CatechistId", "PK_AccountCatechistLinks" },
            CatalogSql.ReadStrings(db, """
                SELECT name FROM sys.key_constraints
                WHERE parent_object_id = OBJECT_ID(N'dbo.AccountCatechistLinks') ORDER BY name
                """));
        await using var latest = Context(owner.ConnectionString);
        Assert.False(latest.Database.HasPendingModelChanges());

        if (upgrade)
        {
            var page = await Get(admin, $"{CatalogApiFactory.Users}?q=legacy.link");
            var row = Assert.Single(page.GetProperty("items").EnumerateArray());
            Assert.Equal(account, row.GetProperty("id").GetGuid());
            Assert.Equal(role, Assert.Single(row.GetProperty("roles").EnumerateArray()).GetProperty("id").GetGuid());
            Assert.Equal(catechist, (await Get(admin, $"{Catechists}/{catechist}")).GetProperty("id").GetGuid());
        }
        else
        {
            account = await CatalogApiFactory.RegisterAsync(admin, "new.link");
            catechist = await CreateCatechist(admin);
        }

        await NoContent(admin.PutAsync(Link(account, catechist), null));
        var saved = Assert.Single(ReadEvidence(db, CurrentLinks));
        Assert.Equal((account, catechist), (saved.AccountId, saved.CatechistId));
        var deleteAccount = Assert.Throws<SqlException>(() => Execute(db, "DELETE dbo.AccessUser WHERE Id = @first", account));
        Assert.Equal(547, deleteAccount.Number);
        Assert.Contains("FK_AccountCatechistLinks_AccessUser_AccountId", deleteAccount.Message);
        Assert.Equal(saved, Assert.Single(ReadEvidence(db, CurrentLinks)));
    }

    [Fact]
    public async Task Linked_delete_and_unlink_audit_survive_a_rollback_and_later_catechist_deletion()
    {
        using var factory = new CatalogApiFactory();
        using var admin = factory.CreateAuthorizedClient();
        using var remover = factory.CreateAuthorizedClient("unlink.admin");
        var account = await CatalogApiFactory.RegisterAsync(admin, "linked.account");
        var catechist = await CreateCatechist(admin);
        var replacement = await CreateCatechist(admin, "Replacement");
        await NoContent(admin.PutAsync(Link(account, catechist), null));
        using var db = CatalogApiFactory.OpenCatalogConnection(factory);
        var original = Assert.Single(ReadEvidence(db, CurrentLinks));
        using (var linkedDelete = await admin.DeleteAsync($"{Catechists}/{catechist}"))
            await Problem(linkedDelete, HttpStatusCode.Conflict, "resource_in_use");
        Assert.Equal(original, Assert.Single(ReadEvidence(db, CurrentLinks)));

        Execute(db, "ALTER TABLE dbo.AccountCatechistUnlinkAudit ADD CONSTRAINT CK_Fixture_RejectUnlink CHECK (CreatedBy = N'fixture-sql')");
        using (var failed = await remover.DeleteAsync(Link(account, catechist)))
            await Problem(failed, HttpStatusCode.InternalServerError, "server_error");
        Assert.Equal(original, Assert.Single(ReadEvidence(db, CurrentLinks)));
        Assert.Empty(ReadEvidence(db, UnlinkHistory));
        Execute(db, "ALTER TABLE dbo.AccountCatechistUnlinkAudit DROP CONSTRAINT CK_Fixture_RejectUnlink");
        var before = DateTime.UtcNow;
        await NoContent(remover.DeleteAsync(Link(account, catechist)));
        var audit = Assert.Single(ReadEvidence(db, UnlinkHistory));
        Assert.Equal((account, catechist), (audit.AccountId, audit.CatechistId));
        Assert.Equal(factory.AccountId("unlink.admin").ToString(), audit.Actor);
        Assert.InRange(audit.Time, before, DateTime.UtcNow);
        await NoContent(admin.DeleteAsync(Link(account, catechist)));
        Assert.Equal(audit, Assert.Single(ReadEvidence(db, UnlinkHistory)));

        var year = await Create(admin, "/api/catalog/academic-years", new
        {
            name = "Fixture year", startDate = "2027-01-01", endDate = "2027-12-31"
        });
        var division = await Create(admin, "/api/catalog/divisions", new { name = "Fixture division" });
        var classroom = await Create(admin, "/api/catalog/classrooms",
            new { academicYearId = year, classCode = "QA01", name = "Fixture classroom", divisionId = division });
        var assignments = $"/api/catalog/academic-years/{year}/catechist-assignments";
        using (var assigned = await admin.PostAsJsonAsync(assignments, new { classroomId = classroom, catechistId = catechist }))
            Assert.Equal(HttpStatusCode.NoContent, assigned.StatusCode);
        using (var blocked = await admin.DeleteAsync($"{Catechists}/{catechist}"))
            await Problem(blocked, HttpStatusCode.Conflict, "resource_in_use");
        using (var removed = await admin.DeleteAsync($"{assignments}/{classroom}/{catechist}"))
            Assert.Equal(HttpStatusCode.NoContent, removed.StatusCode);
        using (var deleted = await admin.DeleteAsync($"{Catechists}/{catechist}"))
            Assert.Equal(HttpStatusCode.NoContent, deleted.StatusCode);
        await NoContent(admin.DeleteAsync(Link(account, catechist)));
        await NoContent(remover.PutAsync(Link(account, replacement), null));
        Assert.Equal(replacement, Assert.Single(ReadEvidence(db, CurrentLinks)).CatechistId);
        Assert.Equal(audit, Assert.Single(ReadEvidence(db, UnlinkHistory)));
        Assert.Equal(0, Scalar(db, "SELECT COUNT(*) FROM dbo.Catechists WHERE Id = @first", catechist));
    }

    [Theory]
    [InlineData("account")]
    [InlineData("catechist")]
    [InlineData("same pair")]
    [InlineData("catalog delete")]
    public async Task Writer_gate_orders_conflicting_replayed_and_delete_requests(string competitor)
    {
        using var factory = new CatalogApiFactory();
        var pause = new PauseTrackedWrite("INSERT INTO [AccountCatechistLinks]");
        using var host = factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(pause))));
        using var admin = factory.CreateAuthorizedClient(host);
        using var other = factory.CreateAuthorizedClient(host);
        var account = await CatalogApiFactory.RegisterAsync(admin, "race.first");
        var extraAccount = await CatalogApiFactory.RegisterAsync(admin, "race.second");
        var catechist = await CreateCatechist(admin);
        var extraCatechist = await CreateCatechist(admin, "Other");
        using var observer = CatalogApiFactory.OpenCatalogConnection(factory);
        var first = admin.PutAsync(Link(account, catechist), null);
        try
        {
            var session = await WaitForPause(first, pause);
            var second = competitor switch
            {
                "account" => other.PutAsync(Link(account, extraCatechist), null),
                "catechist" => other.PutAsync(Link(extraAccount, catechist), null),
                "same pair" => other.PutAsync(Link(account, catechist), null),
                "catalog delete" => other.DeleteAsync($"{Catechists}/{catechist}"),
                _ => throw new ArgumentOutOfRangeException(nameof(competitor))
            };
            try
            {
                await CatalogSql.WaitUntilBlockedBySessionAsync(observer, session, factory.CatalogDatabaseName,
                    TimeSpan.FromSeconds(4));
            }
            finally
            {
                pause.Release.TrySetResult();
            }
            await NoContent(first);
            if (competitor == "same pair")
                await NoContent(second);
            else
            {
                using var response = await second;
                await Problem(response, HttpStatusCode.Conflict, competitor == "catalog delete" ? "resource_in_use" : LinkConflict);
            }
            var saved = Assert.Single(ReadEvidence(observer, CurrentLinks));
            Assert.Equal((account, catechist), (saved.AccountId, saved.CatechistId));
            Assert.Empty(ReadEvidence(observer, UnlinkHistory));
        }
        finally
        {
            pause.Release.TrySetResult();
        }
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Current_administrator_is_rechecked_after_a_writer_wait(bool assign)
    {
        using var factory = new CatalogApiFactory();
        using var admin = factory.CreateAuthorizedClient();
        using var caller = factory.CreateAuthorizedClient("pending.admin");
        var account = await CatalogApiFactory.RegisterAsync(admin, "pending.target");
        var catechist = await CreateCatechist(admin);
        var path = Link(account, catechist);
        if (!assign)
            await NoContent(admin.PutAsync(path, null));

        using var gate = CatalogApiFactory.OpenCatalogConnection(factory);
        using var db = CatalogApiFactory.OpenCatalogConnection(factory);
        var blockingSession = CatalogSql.GetSessionId(gate);
        using var transaction = gate.BeginTransaction();
        Assert.True(CatalogSql.RequestWriterGate(gate, transaction) >= 0);
        var pending = assign ? caller.PutAsync(path, null) : caller.DeleteAsync(path);
        using var stopObservation = new CancellationTokenSource();
        var blocked = CatalogSql.WaitUntilBlockedBySessionAsync(db, blockingSession, factory.CatalogDatabaseName,
            TimeSpan.FromSeconds(4), stopObservation.Token);
        if (await Task.WhenAny(pending, blocked) == pending)
        {
            await stopObservation.CancelAsync();
            try { await blocked; }
            catch (OperationCanceledException) { }
            using var early = await pending;
            await Problem(early, HttpStatusCode.Forbidden, "forbidden");
            Assert.Fail("The request completed before acquiring the writer gate.");
        }
        await blocked;
        Assert.Equal(1, Execute(db, "DELETE dbo.AccessUserRole WHERE UserId = @first AND RoleId = @second",
            factory.AccountId("pending.admin"), factory.AdministratorId()));
        transaction.Commit();
        using var response = await pending;
        await Problem(response, HttpStatusCode.Forbidden, "forbidden");
        Assert.Equal(assign ? 0 : 1, ReadEvidence(db, CurrentLinks).Length);
        Assert.Empty(ReadEvidence(db, UnlinkHistory));
    }

    [Fact]
    public async Task Writer_gate_timeout_returns_storage_busy_without_writing()
    {
        using var factory = new CatalogApiFactory();
        using var admin = factory.CreateAuthorizedClient();
        var account = await CatalogApiFactory.RegisterAsync(admin, "busy.target");
        var catechist = await CreateCatechist(admin);
        using var gate = CatalogApiFactory.OpenCatalogConnection(factory);
        using (var transaction = gate.BeginTransaction())
        {
            Assert.True(CatalogSql.RequestWriterGate(gate, transaction) >= 0);
            using var response = await admin.PutAsync(Link(account, catechist), null).WaitAsync(TimeSpan.FromSeconds(12));
            await Problem(response, HttpStatusCode.ServiceUnavailable, "storage_busy");
        }
        Assert.Empty(ReadEvidence(gate, CurrentLinks));
    }

    [Theory]
    [InlineData("account key", 2627, "PK_AccountCatechistLinks", 409, LinkConflict)]
    [InlineData("catechist key", 2627, "AK_AccountCatechistLinks_CatechistId", 409, LinkConflict)]
    [InlineData("account parent", 547, "FK_AccountCatechistLinks_AccessUser_AccountId", 404, "resource_not_found")]
    [InlineData("catechist parent", 547, "FK_AccountCatechistLinks_Catechists_CatechistId", 404, "resource_not_found")]
    [InlineData("catalog delete", 547, "FK_AccountCatechistLinks_Catechists_CatechistId", 409, "resource_in_use")]
    [InlineData("unrelated check", 547, "CK_Fixture_Unrelated", 500, "server_error")]
    public async Task Tracked_save_returns_only_the_approved_named_constraint_failure(
        string scenario, int sqlError, string constraint, int responseCode, string code)
    {
        using var factory = new CatalogApiFactory();
        var catalogDelete = scenario == "catalog delete";
        var pause = new PauseTrackedWrite(catalogDelete ? "DELETE FROM [Catechists]" : "INSERT INTO [AccountCatechistLinks]");
        using var host = factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(pause))));
        using var admin = factory.CreateAuthorizedClient(host);
        var account = await CatalogApiFactory.RegisterAsync(admin, "native.first");
        var alternateAccount = await CatalogApiFactory.RegisterAsync(admin, "native.second");
        var catechist = await CreateCatechist(admin);
        var alternateCatechist = await CreateCatechist(admin, "Other");
        if (catalogDelete || scenario == "unrelated check")
        {
            // Establish the feature before the existing Catalog route, so a red run fails for the missing feature.
            await NoContent(admin.DeleteAsync(Link(account, catechist)));
        }

        using var db = CatalogApiFactory.OpenCatalogConnection(factory);
        if (scenario == "unrelated check")
            Execute(db, "ALTER TABLE dbo.AccountCatechistLinks ADD CONSTRAINT CK_Fixture_Unrelated CHECK (CreatedBy = N'fixture-sql')");
        var pending = catalogDelete ? admin.DeleteAsync($"{Catechists}/{catechist}") : admin.PutAsync(Link(account, catechist), null);
        (Guid Account, Guid Catechist)? winner = null;
        try
        {
            await WaitForPause(pending, pause);
            switch (scenario)
            {
                case "account key":
                    winner = (account, alternateCatechist);
                    break;
                case "catechist key":
                    winner = (alternateAccount, catechist);
                    break;
                case "catalog delete":
                    winner = (account, catechist);
                    break;
                case "account parent":
                    Assert.Equal(1, Execute(db, "DELETE dbo.AccessUser WHERE Id = @first", account));
                    break;
                case "catechist parent":
                    Assert.Equal(1, Execute(db, "DELETE dbo.Catechists WHERE Id = @first", catechist));
                    break;
                case "unrelated check":
                    break;
            }
            if (winner is { } pair)
                Assert.Equal(1, Execute(db, InsertLink, pair.Account, pair.Catechist));
        }
        finally
        {
            pause.Release.TrySetResult();
        }

        using var response = await pending;
        await Problem(response, (HttpStatusCode)responseCode, code);
        var nativeFailure = await pause.Failure.Task.WaitAsync(TimeSpan.FromSeconds(4));
        Assert.Equal(sqlError, nativeFailure.Number);
        Assert.Contains(constraint, nativeFailure.Message);
        var links = ReadEvidence(db, CurrentLinks);
        if (winner is { } expected)
        {
            var actual = Assert.Single(links);
            Assert.Equal(expected, (actual.AccountId, actual.CatechistId));
            Assert.Equal("fixture-sql", actual.Actor);
        }
        else
            Assert.Empty(links);
        Assert.Equal(scenario == "account parent" ? 0 : 1, Scalar(db, "SELECT COUNT(*) FROM dbo.AccessUser WHERE Id = @first", account));
        Assert.Equal(scenario == "catechist parent" ? 0 : 1, Scalar(db, "SELECT COUNT(*) FROM dbo.Catechists WHERE Id = @first", catechist));
        Assert.Empty(ReadEvidence(db, UnlinkHistory));
    }

    private static async Task<short> WaitForPause(Task<HttpResponseMessage> pending, PauseTrackedWrite pause)
    {
        if (await Task.WhenAny(pending, pause.Entered.Task).WaitAsync(TimeSpan.FromSeconds(10)) == pending)
        {
            using var early = await pending;
            var body = await early.Content.ReadAsStringAsync();
            Assert.Fail($"Feature request completed with {(int)early.StatusCode} before its tracked write. Response: {body}");
        }
        return await pause.Entered.Task;
    }

    private static CatalogDbContext Context(string connectionString) =>
        new(new DbContextOptionsBuilder<CatalogDbContext>().UseSqlServer(connectionString).Options);

    private sealed class PauseTrackedWrite(string sqlFragment) : DbCommandInterceptor
    {
        public TaskCompletionSource<short> Entered { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public TaskCompletionSource Release { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public TaskCompletionSource<SqlException> Failure { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);
        private int _entered;

        public override async ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(DbCommand command,
            CommandEventData eventData, InterceptionResult<DbDataReader> result, CancellationToken cancellationToken = default)
        {
            await Pause(command, cancellationToken);
            return result;
        }

        public override async ValueTask<InterceptionResult<int>> NonQueryExecutingAsync(DbCommand command,
            CommandEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
        {
            await Pause(command, cancellationToken);
            return result;
        }

        public override Task CommandFailedAsync(DbCommand command, CommandErrorEventData eventData,
            CancellationToken cancellationToken = default)
        {
            if (Matches(command) && eventData.Exception is SqlException sql)
                Failure.TrySetResult(sql);
            return Task.CompletedTask;
        }

        private bool Matches(DbCommand command) => command.CommandText.Contains(sqlFragment, StringComparison.OrdinalIgnoreCase);

        private async Task Pause(DbCommand command, CancellationToken cancellationToken)
        {
            if (!Matches(command) || Interlocked.Exchange(ref _entered, 1) != 0)
                return;

            var connection = (SqlConnection)command.Connection!;
            using var session = connection.CreateCommand();
            session.Transaction = (SqlTransaction)command.Transaction!;
            session.CommandText = "SELECT @@SPID";
            Entered.TrySetResult(Convert.ToInt16(await session.ExecuteScalarAsync(cancellationToken)));
            await Release.Task.WaitAsync(TimeSpan.FromSeconds(15), cancellationToken);
        }
    }
}
