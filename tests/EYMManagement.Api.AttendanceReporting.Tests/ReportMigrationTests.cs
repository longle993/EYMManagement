using System.Net;
using System.Net.Http.Json;
using EYMManagement.Api.Tests.Acceptance;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using static EYMManagement.Api.AttendanceReporting.Tests.ReportingFixture;

namespace EYMManagement.Api.AttendanceReporting.Tests;

public sealed class ReportMigrationTests
{
    private const string Prior = "20261230000000_AddChildEnrollments";
    private static readonly string[] Migrations =
    [
        "20261211000000_InitialSqlServerCatalog", "20261213000000_AddChildrenAndCatechists",
        "20261214000000_AddIdentityRolePermissions", "20261216000000_AddChildExcelImportReceipts",
        "20261220000000_AddCatalogExcelImportReceipts", "20261221000000_AddLessonSchedules",
        "20261226000000_AddAccessSessionRenewal", "20261227000000_AddAccessLoginAttempts",
        "20261227000000_AddAccountCatechistLinks", "20261227000000_AddCurrentAcademicYear",
        "20261228000000_AddCatechistAttendance", "20261229000000_AddCatechistQrCodes", Prior,
        "20270101000000_AddAttendanceReporting", "20270101000100_AddDashboardLayouts"
    ];
    private static readonly string[] FeaturePairs =
    [
        "CATECHIST_ATTENDANCE_LEAVE:CREATE", "CATECHIST_ATTENDANCE_LEAVE:DELETE",
        "CATECHIST_ATTENDANCE_LEAVE:UPDATE", "CATECHIST_ATTENDANCE_LEAVE:VIEW",
        "DASHBOARD:VIEW", "REPORT:EXPORT", "REPORT:VIEW"
    ];
    private const string PairsSql = """
        FROM dbo.ActionInFunction p
        JOIN dbo.[Function] f ON f.Id = p.FunctionId
        JOIN dbo.SystemAction a ON a.Id = p.SystemActionId
        WHERE f.Code IN ('CATECHIST_ATTENDANCE_LEAVE', 'DASHBOARD', 'REPORT')
        """;

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Startup_adds_exact_migrations_and_assignable_actions_without_inferred_rosters_or_grants(bool populated)
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        if (populated)
        {
            owner.EnsureReadCommittedSnapshotEnabled();
            var options = new DbContextOptionsBuilder<CatalogDbContext>().UseSqlServer(owner.ConnectionString).Options;
            await using var prior = new CatalogDbContext(options);
            await prior.GetService<IMigrator>().MigrateAsync(Prior);
            using var seed = new SqlConnection(owner.ConnectionString);
            await seed.OpenAsync();
            Assert.Equal(Migrations[..^2], CatalogSql.ReadStrings(seed, HistorySql));
            await SeedPriorAsync(seed);
        }

        await using (var fixture = new ReportingFixture(owner))
        {
            await fixture.StartAsync();
            using var database = fixture.OpenSql();
            Assert.Equal(Migrations, CatalogSql.ReadStrings(database, HistorySql));
            AssertVocabulary(database);

            Guid year;
            if (populated)
            {
                year = Guid.Parse(Assert.Single(CatalogSql.ReadStrings(database, "SELECT Id FROM dbo.AcademicYears")));
                await fixture.GrantAdminAsync(("REPORT", "VIEW"));
                await fixture.AtAsync("2026-12-07T12:00:00");
                var old = await JsonAsync(fixture.Admin.GetAsync($"{Report}?tab=details"));
                var actual = Assert.Single(Items(old));
                Assert.Equal("late", Status(actual));
                Assert.Equal(3, Count(actual, "minutesLate"));
                Assert.Equal(0, Count(old.GetProperty("summary"), "rateDenominator"));
                Assert.Equal(["1"], CatalogSql.ReadStrings(database, "SELECT COUNT(*) FROM dbo.CatechistAssignments"));
                Assert.Equal(["1"], CatalogSql.ReadStrings(database, "SELECT COUNT(*) FROM dbo.AttendanceReferences"));
            }
            else
            {
                year = await fixture.YearAsync();
            }
            var person = await fixture.CatechistAsync("AfterMigration");
            var lesson = await fixture.SaveAsync(Rule("Roster after migration", "2026-12-13",
                roster: Roster(year, "catechists", [person])));
            await fixture.GrantAdminAsync(("CATECHIST_ATTENDANCE_LEAVE", "CREATE"));
            await JsonAsync(fixture.Admin.PutAsJsonAsync(Leave(lesson, person, "2026-12-13"),
                new { expectedVersion = 0, reason = "Disposable fixture leave" }), HttpStatusCode.Created);
        }

        await using var restarted = new ReportingFixture(owner);
        await restarted.StartAsync();
        using var retained = restarted.OpenSql();
        Assert.Equal(Migrations, CatalogSql.ReadStrings(retained, HistorySql));
        Assert.Equal(FeaturePairs, CatalogSql.ReadStrings(retained, "SELECT CONCAT(f.Code, ':', a.Code) " +
            PairsSql + " ORDER BY f.Code, a.Code"));
        var explicitGrantCount = populated ? "2" : "1";
        Assert.Equal([explicitGrantCount], CatalogSql.ReadStrings(retained,
            "SELECT COUNT(*) FROM dbo.Permission WHERE ActionInFunctionId IN (SELECT p.Id " + PairsSql + ")"));
    }

    private const string HistorySql = "SELECT MigrationId FROM dbo.__EFMigrationsHistory ORDER BY MigrationId";

    private static void AssertVocabulary(SqlConnection database)
    {
        Assert.Equal(FeaturePairs, CatalogSql.ReadStrings(database,
            "SELECT CONCAT(f.Code, ':', a.Code) " + PairsSql + " ORDER BY f.Code, a.Code"));
        Assert.Equal(["14"], CatalogSql.ReadStrings(database, "SELECT COUNT(*) FROM dbo.[Function]"));
        Assert.Equal(["10"], CatalogSql.ReadStrings(database, "SELECT COUNT(*) FROM dbo.SystemAction"));
        Assert.Equal(["53"], CatalogSql.ReadStrings(database, "SELECT COUNT(*) FROM dbo.ActionInFunction"));
        Assert.Equal(["0"], CatalogSql.ReadStrings(database,
            "SELECT COUNT(*) FROM dbo.Permission WHERE ActionInFunctionId IN (SELECT p.Id " + PairsSql + ")"));
    }

    private static Task SeedPriorAsync(SqlConnection database) => RunSqlAsync(database, """
        DECLARE @at datetime2 = '20261201', @year uniqueidentifier = NEWID(), @division uniqueidentifier = NEWID(),
            @class uniqueidentifier = NEWID(), @person uniqueidentifier = NEWID(), @schedule uniqueidentifier = NEWID(),
            @checkin uniqueidentifier = NEWID();
        INSERT dbo.AcademicYears (Id, Name, NameKey, StartDate, EndDate, IsCurrent, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
        VALUES (@year, 'Legacy academic year', 0x, '20260901', '20270531', 1, 'Active', @at, @at, 'fixture', 'fixture');
        INSERT dbo.Divisions (Id, Name, NameKey, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
        VALUES (@division, 'Legacy division', 0x, 'Active', @at, @at, 'fixture', 'fixture');
        INSERT dbo.Classrooms (Id, AcademicYearId, DivisionId, ClassCode, ClassCodeKey, Name, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
        VALUES (@class, @year, @division, 'LEGACY', 0x, 'Legacy classroom', 'Active', @at, @at, 'fixture', 'fixture');
        INSERT dbo.Catechists (Id, SurnameAndMiddleName, GivenName, DateOfBirth, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
        VALUES (@person, 'Legacy', 'Person', '19950101', 'Active', @at, @at, 'fixture', 'fixture');
        INSERT dbo.CatechistAssignments (ClassroomId, CatechistId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
        VALUES (@class, @person, 'Active', @at, @at, 'fixture', 'fixture');
        INSERT dbo.LessonSchedules (Id, Name, StartDate, EndDate, WeekdayMask, StartTime, EndTime,
            EarlyAttendanceMinutes, LateAttendanceMinutes, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
        VALUES (@schedule, 'Legacy lesson', '20261206', '20261206', 64, '08:00', '11:00', 15, 15, 0,
            @at, @at, 'fixture', 'fixture');
        INSERT dbo.LessonScheduleLessons (ScheduleId, LessonDate, StartTime, EndTime)
        VALUES (@schedule, '20261206', '08:00', '11:00');
        INSERT dbo.AttendanceReferences (Id, CatechistId, ScheduleId, LessonDate)
        VALUES (@checkin, @person, @schedule, '20261206');
        EXEC(N'CREATE SCHEMA [202612] AUTHORIZATION [dbo]');
        CREATE TABLE [202612].CatechistAttendance (
            Id uniqueidentifier NOT NULL,
            CatechistId uniqueidentifier NOT NULL,
            ScheduleId uniqueidentifier NOT NULL,
            LessonDate date NOT NULL,
            CheckedInAt datetime2(7) NOT NULL,
            CreatedAt datetime2(7) NOT NULL,
            UpdatedAt datetime2(7) NOT NULL,
            CreatedBy nvarchar(max) NOT NULL,
            UpdatedBy nvarchar(max) NOT NULL,
            CheckInSecond AS (DATEDIFF_BIG(SECOND, CONVERT(datetime2(7), '0001-01-01T00:00:00', 126), [CheckedInAt])) PERSISTED,
            CONSTRAINT PK_CatechistAttendance PRIMARY KEY (Id),
            CONSTRAINT UQ_CatechistAttendance_CheckInSecond UNIQUE (CatechistId, ScheduleId, LessonDate, CheckInSecond),
            CONSTRAINT FK_CatechistAttendance_AttendanceReferences FOREIGN KEY (Id, CatechistId, ScheduleId, LessonDate)
                REFERENCES dbo.AttendanceReferences (Id, CatechistId, ScheduleId, LessonDate) ON DELETE NO ACTION ON UPDATE NO ACTION,
            CONSTRAINT CK_CatechistAttendance_LessonMonth CHECK (DATEPART(year, LessonDate) = 2026 AND DATEPART(month, LessonDate) = 12),
            CONSTRAINT CK_CatechistAttendance_CheckInDate CHECK (CONVERT(date, CheckedInAt) = LessonDate)
        );
        CREATE INDEX IX_CatechistAttendance_Page ON [202612].CatechistAttendance (LessonDate DESC, CheckedInAt DESC, Id DESC);
        INSERT dbo.AttendanceMonths (Month, DdlVersion, SchemaId, TableObjectId)
        VALUES ('202612', 1, SCHEMA_ID('202612'), OBJECT_ID('[202612].[CatechistAttendance]', N'U'));
        INSERT [202612].CatechistAttendance (Id, CatechistId, ScheduleId, LessonDate, CheckedInAt, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
        VALUES (@checkin, @person, @schedule, '20261206', '2026-12-06T08:03:00', @at, @at, 'fixture', 'fixture');
        """);
}
