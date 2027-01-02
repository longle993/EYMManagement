using EYMManagement.Api.Tests.Acceptance;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.LessonScheduling.Tests.LessonSchedulingFixture;

namespace EYMManagement.Api.LessonScheduling.Tests;

public sealed class LessonSchedulePersistenceTests
{
    private const string Prior = "20261220000000_AddCatalogExcelImportReceipts";
    private const string Scheduling = "20261221000000_AddLessonSchedules";

    [Fact]
    public async Task SQL_constraints_reject_invalid_parent_and_orphan_lesson_writes()
    {
        await using var fixture = new LessonSchedulingFixture();
        await fixture.VerifyRoutesAsync();
        await fixture.LoginAdminAsync();
        var caller = await fixture.UserAsync("constraint-writer", Actions);
        var id = Id(await CreateDetailAsync(caller, Rule()));
        using var db = fixture.OpenSql();
        using var query = db.CreateCommand();
        query.Parameters.AddWithValue("@id", id);
        foreach (var assignment in new[]
        {
            "EndDate = DATEADD(day, -1, StartDate)", "EndTime = StartTime",
            "EarlyAttendanceMinutes = -1", "LateAttendanceMinutes = -1", "WeekdayMask = 0",
            "Status = 2"
        })
        {
            query.CommandText = $"UPDATE dbo.LessonSchedules SET {assignment} WHERE Id = @id";
            var invalid = await Assert.ThrowsAsync<SqlException>(() => query.ExecuteNonQueryAsync());
            Assert.Equal(547, invalid.Number);
        }
        query.CommandText = """
            INSERT dbo.LessonScheduleLessons (ScheduleId, LessonDate, StartTime, EndTime)
            VALUES (NEWID(), '2026-12-07', '08:00:00', '11:00:00')
            """;
        Assert.Equal(547, (await Assert.ThrowsAsync<SqlException>(() => query.ExecuteNonQueryAsync())).Number);
        Assert.Equal(1, fixture.Count(db, "schedules"));
        Assert.Equal(1, fixture.Count(db, "lessons"));
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Startup_applies_additive_schema_and_reconciles_four_pairs_without_granting_them(bool upgrade)
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        if (upgrade)
        {
            owner.EnsureReadCommittedSnapshotEnabled();
            var options = new DbContextOptionsBuilder<CatalogDbContext>().UseSqlServer(owner.ConnectionString).Options;
            await using var prior = new CatalogDbContext(options);
            await prior.GetService<IMigrator>().MigrateAsync(Prior);
            await using var legacy = new SqlConnection(owner.ConnectionString);
            await legacy.OpenAsync();
            await SeedLegacyAsync(legacy);
        }

        await using (var host = new CatalogApiFactory(database: owner))
        {
            using var caller = OpenClient(host);
            await AuthenticateAsync(caller, BootstrapUsername);
            using var db = OpenCatalogConnection(host);
            var history = CatalogSql.ReadStrings(db, "SELECT MigrationId FROM __EFMigrationsHistory ORDER BY MigrationId");
            Assert.Equal(
                new[]
                {
                    Prior,
                    Scheduling,
                    "20261226000000_AddAccessSessionRenewal",
                    "20261227000000_AddAccessLoginAttempts",
                    "20261227000000_AddAccountCatechistLinks",
                    "20261227000000_AddCurrentAcademicYear",
                    "20261228000000_AddCatechistAttendance",
                    "20261229000000_AddCatechistQrCodes",
                    "20261230000000_AddChildEnrollments",
                },
                history.SkipWhile(migration => migration != Prior).Take(9));
            Assert.Equal(new[] { "LessonScheduleLessons", "LessonSchedules" }, CatalogSql.ReadStrings(db, """
                SELECT name FROM sys.tables WHERE name IN ('LessonSchedules', 'LessonScheduleLessons') ORDER BY name
                """));
            Assert.Equal(new[] { "1" }, CatalogSql.ReadStrings(db, """
                SELECT CONVERT(int, is_read_committed_snapshot_on) FROM sys.databases WHERE database_id = DB_ID()
                """));
            AssertSchema(db);
            AssertVocabularyAndLegacy(db, upgrade);
        }

        await using var restarted = new CatalogApiFactory(database: owner);
        using var restartClient = OpenClient(restarted);
        await AuthenticateAsync(restartClient, BootstrapUsername);
        using var after = OpenCatalogConnection(restarted);
        AssertVocabularyAndLegacy(after, upgrade);
    }

    private static void AssertVocabularyAndLegacy(SqlConnection db, bool upgrade)
    {
        Assert.Equal(new[] { "CANCEL", "CREATE", "UPDATE", "VIEW" }, CatalogSql.ReadStrings(db, """
            SELECT a.Code FROM [ActionInFunction] af JOIN [Function] f ON f.Id = af.FunctionId
            JOIN [SystemAction] a ON a.Id = af.SystemActionId
            WHERE f.Code = 'LESSON_SCHEDULE' ORDER BY a.Code
            """));
        Assert.Equal(new[] { "0" }, CatalogSql.ReadStrings(db, """
            SELECT COUNT(*) FROM [Permission] p JOIN [ActionInFunction] af ON af.Id = p.ActionInFunctionId
            JOIN [Function] f ON f.Id = af.FunctionId WHERE f.Code = 'LESSON_SCHEDULE'
            """));
        Assert.Equal(upgrade ? ["Fixture:Legacy"] : Array.Empty<string>(), CatalogSql.ReadStrings(db, """
            SELECT CONCAT(SurnameAndMiddleName, ':', GivenName) FROM dbo.Catechists WHERE GivenName = 'Legacy'
            """));
        Assert.Equal(upgrade ? ["Legacy fixture:CATECHIST:VIEW"] : Array.Empty<string>(), CatalogSql.ReadStrings(db, """
            SELECT CONCAT(r.Name, ':', f.Code COLLATE DATABASE_DEFAULT, ':', a.Code COLLATE DATABASE_DEFAULT)
            FROM [Permission] p JOIN [Roles] r ON r.Id = p.RoleId
            JOIN [ActionInFunction] af ON af.Id = p.ActionInFunctionId JOIN [Function] f ON f.Id = af.FunctionId
            JOIN [SystemAction] a ON a.Id = af.SystemActionId WHERE r.Name = 'Legacy fixture'
            """));
    }

    private static void AssertSchema(SqlConnection db)
    {
        var columns = CatalogSql.ReadStrings(db, """
            SELECT CONCAT(t.name, '.', c.name, ':', TYPE_NAME(c.user_type_id), ':', c.scale)
            FROM sys.tables t JOIN sys.columns c ON c.object_id = t.object_id
            WHERE t.name IN ('LessonSchedules', 'LessonScheduleLessons')
            """);
        foreach (var column in new[]
        {
            "LessonSchedules.Id:uniqueidentifier:0", "LessonSchedules.StartDate:date:0",
            "LessonSchedules.EndDate:date:0", "LessonSchedules.StartTime:time:7", "LessonSchedules.EndTime:time:7",
            "LessonSchedules.EarlyAttendanceMinutes:bigint:0", "LessonSchedules.LateAttendanceMinutes:bigint:0",
            "LessonScheduleLessons.LessonDate:date:0", "LessonScheduleLessons.StartTime:time:7",
            "LessonScheduleLessons.EndTime:time:7"
        })
            Assert.Contains(column, columns);
        Assert.Equal(new[] { "ScheduleId", "LessonDate" }, CatalogSql.ReadStrings(db, """
            SELECT c.name FROM sys.indexes i JOIN sys.index_columns ic
                ON i.object_id = ic.object_id AND i.index_id = ic.index_id
            JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
            WHERE i.object_id = OBJECT_ID('dbo.LessonScheduleLessons') AND i.is_primary_key = 1
            AND ic.key_ordinal > 0 ORDER BY ic.key_ordinal
            """));
        Assert.Equal(new[] { "NO_ACTION" }, CatalogSql.ReadStrings(db, """
            SELECT delete_referential_action_desc FROM sys.foreign_keys
            WHERE parent_object_id = OBJECT_ID('dbo.LessonScheduleLessons')
            AND referenced_object_id = OBJECT_ID('dbo.LessonSchedules')
            """));
        Assert.NotEmpty(CatalogSql.ReadStrings(db, """
            SELECT i.name FROM sys.indexes i JOIN sys.index_columns ic
                ON i.object_id = ic.object_id AND i.index_id = ic.index_id
            JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
            WHERE i.object_id = OBJECT_ID('dbo.LessonScheduleLessons') AND ic.key_ordinal = 1 AND c.name = 'LessonDate'
            """));
        Assert.True(CatalogSql.ReadStrings(db, """
            SELECT name FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID('dbo.LessonSchedules')
            """).Count >= 5, "Parent checks cover weekday mask, date order, time order, allowances and status.");
    }

    private static async Task SeedLegacyAsync(SqlConnection db)
    {
        using var command = db.CreateCommand();
        command.CommandText = """
            DECLARE @role uniqueidentifier = NEWID(), @function uniqueidentifier = NEWID(),
                @action uniqueidentifier = NEWID(), @pair uniqueidentifier = NEWID(), @now datetime2 = SYSUTCDATETIME();
            INSERT INTO dbo.Catechists (Id, SurnameAndMiddleName, GivenName, DateOfBirth,
                Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES (NEWID(), 'Fixture', 'Legacy', '1980-01-01', 'Active', @now, @now, 'fixture', 'fixture');
            INSERT INTO [Roles] (Id, Name, NormalizedName, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES (@role, 'Legacy fixture', 'LEGACY FIXTURE', 'Active', @now, @now, 'fixture', 'fixture');
            INSERT INTO [Function] (Id, Code, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES (@function, 'CATECHIST', 'Active', @now, @now, 'fixture', 'fixture');
            INSERT INTO [SystemAction] (Id, Code, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES (@action, 'VIEW', 'Active', @now, @now, 'fixture', 'fixture');
            INSERT INTO [ActionInFunction] (Id, FunctionId, SystemActionId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES (@pair, @function, @action, 'Active', @now, @now, 'fixture', 'fixture');
            INSERT INTO [Permission] (RoleId, ActionInFunctionId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES (@role, @pair, 'Active', @now, @now, 'fixture', 'fixture');
            """;
        await command.ExecuteNonQueryAsync();
    }
}
