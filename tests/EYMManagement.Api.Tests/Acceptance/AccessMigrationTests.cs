using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using EYMManagement.Infrastructure.Persistence;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.IdentityAccessTests;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class AccessMigrationTests
{
    private const string FirstMigration = "20261211000000_InitialSqlServerCatalog";
    private const string CatalogMigration = "20261213000000_AddChildrenAndCatechists";
    private const string History = "SELECT MigrationId FROM __EFMigrationsHistory ORDER BY MigrationId";
    private const string LegacyState = """
        SELECT CONCAT(Id, '|', Name, '|', CONVERT(varchar(64), NameKey, 2), '|', StartDate, '|', EndDate, '|',
            Status, '|', CONVERT(varchar(33), CreatedAt, 126), '|', CONVERT(varchar(33), UpdatedAt, 126),
            '|', CreatedBy, '|', UpdatedBy)
        FROM [AcademicYears] ORDER BY Id
        """;

    [Fact]
    public async Task First_startup_provisions_all_exact_grants_and_an_account_that_can_administer_access()
    {
        using var fixture = new CatalogApiFactory();
        using var anonymous = OpenClient(fixture);
        using var db = OpenCatalogConnection(fixture);
        Assert.Equal([FirstMigration, CatalogMigration, AccessMigration, ChildExcelMigrationTests.Migration, CatechistClassroomExcel.MigrationTests.Latest], CatalogSql.ReadStrings(db, History));
        AssertInitialAccess(db, fixture);
        await AuthenticateAsync(anonymous, BootstrapUsername);
        using var catalog = await anonymous.GetAsync(FeatureTestApi.Years);
        Assert.Equal(HttpStatusCode.OK, catalog.StatusCode);
        await CreateRoleAsync(anonymous, "After initial provisioning");
    }

    [Fact]
    public async Task Additive_upgrade_keeps_existing_catalog_row_and_audit_before_attributing_new_updates()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        await MigrateAsync(owner, CatalogMigration);
        var yearId = Guid.NewGuid();
        using var db = OpenDatabase(owner);
        Assert.Equal([FirstMigration, CatalogMigration], CatalogSql.ReadStrings(db, History));
        FeatureSql.Execute(db, """
            INSERT INTO [AcademicYears] (Id, Name, NameKey, StartDate, EndDate, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES (@id, N'Previous year', @key, '2030-01-01', '2030-12-31', 'Active',
                '2026-01-01T00:00:00', '2026-01-02T00:00:00', N'old external creator', N'old external editor')
            """, ("@id", yearId), ("@key", CatalogTestKeyEncoding.EncodeLogical("Previous year")));
        var before = CatalogSql.ReadStrings(db, LegacyState);
        Assert.Single(before);
        db.Close();

        using var fixture = new CatalogApiFactory(database: owner);
        using var client = OpenClient(fixture);
        db.Open();
        Assert.Equal([FirstMigration, CatalogMigration, AccessMigration, ChildExcelMigrationTests.Migration, CatechistClassroomExcel.MigrationTests.Latest], CatalogSql.ReadStrings(db, History));
        Assert.Equal(before, CatalogSql.ReadStrings(db, LegacyState));
        await AuthenticateAsync(client, BootstrapUsername);
        using var updated = await client.PutAsJsonAsync($"{FeatureTestApi.Years}/{yearId}",
            new { name = "Updated year", startDate = "2030-01-01", endDate = "2030-12-31" });
        Assert.Equal(HttpStatusCode.OK, updated.StatusCode);
        Assert.Equal("old external creator", Assert.Single(CatalogSql.ReadStrings(db, "SELECT CreatedBy FROM [AcademicYears]")));
        Assert.Equal(fixture.AccountId(BootstrapUsername).ToString(),
            Assert.Single(CatalogSql.ReadStrings(db, "SELECT UpdatedBy FROM [AcademicYears]")));
    }

    [Fact]
    public async Task Completed_bootstrap_preserves_changed_credentials_memberships_and_grants_on_restart()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        const string changedPassword = "a changed fixture password";
        string[] before;
        Guid adminId;
        using (var first = new CatalogApiFactory(database: owner))
        {
            using var admin = first.CreateAuthorizedClient();
            var additionalRole = await CreateRoleAsync(admin, "Extra role");
            adminId = first.AccountId(BootstrapUsername);
            await AssignAsync(admin, adminId, additionalRole);
            await SetGrantAsync(admin, first.AdministratorId(), "ACADEMIC_YEAR", "VIEW", enabled: false);
            using var db = OpenCatalogConnection(first);
            FeatureSql.Execute(db, """
                UPDATE [AccessUser] SET PasswordHash = @hash, SecurityStamp = CONVERT(nvarchar(36), NEWID()) WHERE Id = @id
                """, ("@hash", new PasswordHasher<object>().HashPassword(new object(), changedPassword)), ("@id", adminId));
            before = AccessSnapshot(db);
        }

        using var restarted = new CatalogApiFactory(database: owner, extraConfiguration: new Dictionary<string, string?>
        {
            ["AccessBootstrap:Username"] = "different-fixture-admin",
            ["AccessBootstrap:Password"] = null
        });
        using var client = OpenClient(restarted);
        using var verify = OpenCatalogConnection(restarted);
        Assert.Equal(before, AccessSnapshot(verify));
        Assert.Equal(adminId, restarted.AccountId(BootstrapUsername));
        using var badLogin = await client.PostAsJsonAsync(Login, new { username = BootstrapUsername, password = FixturePassword });
        await AssertProblemAsync(badLogin, HttpStatusCode.Unauthorized, "invalid_credentials", FixturePassword);
        await AuthenticateAsync(client, BootstrapUsername, changedPassword);
        using var denied = await client.GetAsync(FeatureTestApi.Years);
        await AssertProblemAsync(denied, HttpStatusCode.Forbidden, "forbidden");
        await CreateRoleAsync(client, "Still Administrator");
    }

    [Fact]
    public async Task Concurrent_first_starts_of_existing_rcsi_database_commit_bootstrap_once()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        owner.EnsureReadCommittedSnapshotEnabled();
        await MigrateAsync(owner, CatalogMigration);
        using var first = new CatalogApiFactory(database: owner);
        using var second = new CatalogApiFactory(database: owner);
        var (one, two) = await FeatureTestApi.RaceAsync(
            () => Task.Run(() => LoginOnAsync(first)),
            () => Task.Run(() => LoginOnAsync(second)));
        using (one)
        using (two)
        {
            Assert.Equal(HttpStatusCode.OK, one.StatusCode);
            Assert.Equal(HttpStatusCode.OK, two.StatusCode);
        }
        using var db = OpenDatabase(owner);
        AssertInitialAccess(db, first);

        static async Task<HttpResponseMessage> LoginOnAsync(CatalogApiFactory host)
        {
            using var client = OpenClient(host);
            return await client.PostAsJsonAsync(Login, new { username = BootstrapUsername, password = FixturePassword });
        }
    }

    [Fact]
    public async Task A_grant_write_failure_rolls_back_prior_bootstrap_writes_and_allows_retry()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        await MigrateAsync(owner, AccessMigration);
        using var db = OpenDatabase(owner);
        Execute(db, "ALTER TABLE [Permission] ADD CONSTRAINT [FixtureBootstrapGrantRejected] CHECK (1 = 0)");
        using (var failing = new CatalogApiFactory(database: owner))
            Assert.ThrowsAny<Exception>(() => OpenClient(failing));
        Assert.Empty(AccessSnapshot(db));
        Assert.Equal(0, Count(db, "SELECT COUNT(*) FROM [Function]"));
        Assert.Equal(0, Count(db, "SELECT COUNT(*) FROM [SystemAction]"));
        Assert.Equal(0, Count(db, "SELECT COUNT(*) FROM [ActionInFunction]"));
        Execute(db, "ALTER TABLE [Permission] DROP CONSTRAINT [FixtureBootstrapGrantRejected]");
        using var retried = new CatalogApiFactory(database: owner);
        using var client = OpenClient(retried);
        AssertInitialAccess(db, retried);
    }

    [Fact]
    public async Task Bootstrap_collision_preserves_existing_account_credential_and_ordinary_membership()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        await MigrateAsync(owner, AccessMigration);
        var user = Guid.NewGuid();
        var role = Guid.NewGuid();
        var originalHash = new PasswordHasher<object>().HashPassword(new object(), "an existing fixture password");
        using var db = OpenDatabase(owner);
        FeatureSql.Execute(db, """
            INSERT INTO [AccessUser] (Id, UserName, NormalizedUserName, EmailConfirmed, PasswordHash, SecurityStamp,
                ConcurrencyStamp, PhoneNumberConfirmed, TwoFactorEnabled, LockoutEnabled, AccessFailedCount,
                Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES (@user, @name, UPPER(@name), 0, @hash, CONVERT(nvarchar(36), NEWID()),
                CONVERT(nvarchar(36), NEWID()), 0, 0, 1, 0,
                'Active', SYSUTCDATETIME(), SYSUTCDATETIME(), 'fixture', 'fixture');
            INSERT INTO [Roles] (Id, Name, NormalizedName, ConcurrencyStamp, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES (@role, 'Ordinary', 'ORDINARY', CONVERT(nvarchar(36), NEWID()),
                'Active', SYSUTCDATETIME(), SYSUTCDATETIME(), 'fixture', 'fixture');
            INSERT INTO [AccessUserRole] (UserId, RoleId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES (@user, @role, 'Active', SYSUTCDATETIME(), SYSUTCDATETIME(), 'fixture', 'fixture');
            """, ("@user", user), ("@role", role), ("@name", BootstrapUsername), ("@hash", originalHash));
        var before = AccessSnapshot(db);
        var credentialBefore = ReadCredentialState(db, user);
        using var fixture = new CatalogApiFactory(database: owner, extraConfiguration: new Dictionary<string, string?>
        {
            ["AccessBootstrap:Username"] = BootstrapUsername.ToUpperInvariant()
        });
        Assert.ThrowsAny<Exception>(() => OpenClient(fixture));
        Assert.Equal(before, AccessSnapshot(db));
        Assert.Equal(0, Count(db, "SELECT COUNT(*) FROM [Roles] WHERE NormalizedName = 'ADMINISTRATOR'"));
        Assert.Equal(0, Count(db, "SELECT COUNT(*) FROM [Permission]"));
        Assert.True(credentialBefore.AsSpan().SequenceEqual(ReadCredentialState(db, user)),
            "Bootstrap collision must preserve the committed password hash, stamps, and lockout state.");
    }

    [Fact]
    public async Task Access_schema_enforces_normalized_and_composite_uniqueness_and_foreign_keys()
    {
        using var fixture = new CatalogApiFactory();
        using var client = OpenClient(fixture);
        using var db = OpenCatalogConnection(fixture);
        Assert.Equal([FirstMigration, CatalogMigration, AccessMigration, ChildExcelMigrationTests.Migration, CatechistClassroomExcel.MigrationTests.Latest], CatalogSql.ReadStrings(db, History));
        var before = AccessSnapshot(db);
        var uniqueKeys = CatalogSql.ReadStrings(db, """
            SELECT CONCAT(t.name, '.', c.name)
            FROM sys.indexes i
            JOIN sys.tables t ON t.object_id = i.object_id
            JOIN sys.index_columns ic ON ic.index_id = i.index_id AND ic.object_id = i.object_id
            JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
            WHERE i.is_unique = 1 AND ic.key_ordinal = 1
                AND NOT EXISTS (SELECT 1 FROM sys.index_columns c2
                    WHERE c2.index_id = i.index_id AND c2.object_id = i.object_id AND c2.key_ordinal > 1)
            """);
        Assert.Contains("AccessUser.NormalizedUserName", uniqueKeys);
        Assert.Contains("Roles.NormalizedName", uniqueKeys);
        Assert.Contains("Function.Code", uniqueKeys);
        Assert.Contains("SystemAction.Code", uniqueKeys);
        AssertSqlConstraint(db, [2601, 2627], """
            INSERT INTO [AccessUserRole] (UserId, RoleId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            SELECT TOP (1) UserId, RoleId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy FROM [AccessUserRole]
            """);
        AssertSqlConstraint(db, [2601, 2627], """
            INSERT INTO [Permission] (RoleId, ActionInFunctionId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            SELECT TOP (1) RoleId, ActionInFunctionId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy FROM [Permission]
            """);
        AssertSqlConstraint(db, [2601, 2627], """
            INSERT INTO [ActionInFunction] (Id, FunctionId, SystemActionId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            SELECT TOP (1) NEWID(), FunctionId, SystemActionId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy FROM [ActionInFunction]
            """);
        AssertSqlConstraint(db, [547], """
            INSERT INTO [Permission] (RoleId, ActionInFunctionId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            SELECT TOP (1) RoleId, NEWID(), Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy FROM [Permission]
            """);
        AssertSqlConstraint(db, [547], """
            INSERT INTO [AccessUserRole] (UserId, RoleId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            SELECT TOP (1) NEWID(), RoleId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy FROM [AccessUserRole]
            """);
        Assert.Equal(before, AccessSnapshot(db));
    }

    private static void AssertInitialAccess(SqlConnection db, CatalogApiFactory fixture)
    {
        var administrator = fixture.AdministratorId();
        var user = fixture.AccountId(BootstrapUsername);
        Assert.Equal(1, Count(db, "SELECT COUNT(*) FROM [AccessUser]"));
        Assert.Equal(1, Count(db, "SELECT COUNT(*) FROM [Roles]"));
        Assert.Equal(1, Count(db, "SELECT COUNT(*) FROM [AccessUserRole]"));
        Assert.Equal(1, Count(db, "SELECT COUNT(*) FROM [AccessUserRole] WHERE UserId = @target", user));
        Assert.Equal(1, Count(db, "SELECT COUNT(*) FROM [AccessUserRole] WHERE RoleId = @target", administrator));
        Assert.Equal(6, Count(db, "SELECT COUNT(*) FROM [Function]"));
        Assert.Equal(6, Count(db, "SELECT COUNT(*) FROM [SystemAction]"));
        Assert.Equal(29, Count(db, "SELECT COUNT(*) FROM [ActionInFunction]"));
        Assert.Equal(23, Count(db, "SELECT COUNT(*) FROM [Permission] WHERE RoleId = @target", administrator));
        var pairs = CatalogSql.ReadStrings(db, """
            SELECT CONCAT(f.Code, ':', a.Code)
            FROM [Permission] p
            JOIN [ActionInFunction] pair ON pair.Id = p.ActionInFunctionId
            JOIN [Function] f ON f.Id = pair.FunctionId
            JOIN [SystemAction] a ON a.Id = pair.SystemActionId
            """);
        var expected = new[] { "ACADEMIC_YEAR", "CLASS", "DIVISION", "CHILD", "CATECHIST" }
            .SelectMany(function => new[] { "VIEW", "CREATE", "UPDATE", "DELETE" }.Select(action => $"{function}:{action}"))
            .Concat(["CATECHIST_ASSIGNMENT:VIEW", "CATECHIST_ASSIGNMENT:CREATE", "CATECHIST_ASSIGNMENT:DELETE"]);
        Assert.Equal(expected.Order(StringComparer.Ordinal), pairs.Order(StringComparer.Ordinal));
    }

    private static async Task MigrateAsync(CatalogDatabaseOwner owner, string migration)
    {
        owner.EnsureProvisioned();
        await using var context = new CatalogDbContext(
            new DbContextOptionsBuilder<CatalogDbContext>().UseSqlServer(owner.ConnectionString).Options);
        var migrator = context.GetService<IMigrator>();
        // The existing migrator reports a missing target generically. Assert the planned ID first.
        Assert.Contains(migration, context.Database.GetMigrations());
        await migrator.MigrateAsync(migration);
    }

    private static SqlConnection OpenDatabase(CatalogDatabaseOwner owner)
    {
        var connection = new SqlConnection(owner.ConnectionString);
        connection.Open();
        return connection;
    }

    private static byte[] ReadCredentialState(SqlConnection db, Guid account)
    {
        using var command = db.CreateCommand();
        command.CommandText = """
            SELECT HASHBYTES('SHA2_256', CONCAT(PasswordHash, '|', SecurityStamp, '|', ConcurrencyStamp, '|',
                LockoutEnabled, '|', LockoutEnd, '|', AccessFailedCount))
            FROM [AccessUser] WHERE Id = @account
            """;
        command.Parameters.AddWithValue("@account", account);
        return (byte[])command.ExecuteScalar()!;
    }

    private static void AssertSqlConstraint(SqlConnection db, int[] numbers, string sql)
    {
        var failure = Assert.Throws<SqlException>(() => Execute(db, sql));
        Assert.Contains(failure.Number, numbers);
    }
}
