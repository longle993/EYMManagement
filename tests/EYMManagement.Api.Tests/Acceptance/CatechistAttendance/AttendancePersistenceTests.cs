using System.Collections.Concurrent;
using System.Data.Common;
using System.Net;
using System.Net.Http.Json;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.EntityFrameworkCore.Migrations;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.CatechistAttendance.AttendanceFixture;

namespace EYMManagement.Api.Tests.Acceptance.CatechistAttendance;

public sealed class AttendancePersistenceTests
{
    private const string Scheduling = "20261221000000_AddLessonSchedules";
    private const string Migration = "20261228000000_AddCatechistAttendance";

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Startup_adds_registry_and_restrictive_references_without_implicit_grants_and_empty_down_is_safe(bool upgrade)
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        owner.EnsureReadCommittedSnapshotEnabled();
        await using var context = Context(owner);
        if (upgrade)
        {
            await context.GetService<IMigrator>().MigrateAsync(Scheduling);
            using var legacy = new SqlConnection(owner.ConnectionString);
            await legacy.OpenAsync();
            Assert.Equal(["1"], CatalogSql.ReadStrings(legacy,
                "SELECT COUNT(*) FROM __EFMigrationsHistory WHERE MigrationId = '20261221000000_AddLessonSchedules'"));
            await ExecuteAsync(legacy, """
                DECLARE @schedule uniqueidentifier = NEWID();
                INSERT dbo.LessonSchedules
                    (Id, Name, StartDate, EndDate, WeekdayMask, StartTime, EndTime,
                     EarlyAttendanceMinutes, LateAttendanceMinutes, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
                VALUES (@schedule, N'Existing lesson schedule', '20261206', '20261206', 64,
                        '08:00', '11:00', 15, 10, 0, '20261201', '20261201', N'fixture', N'fixture');
                INSERT dbo.LessonScheduleLessons (ScheduleId, LessonDate, StartTime, EndTime)
                VALUES (@schedule, '20261206', '08:00', '11:00');
                """);
        }

        await using (var host = new CatalogApiFactory(database: owner))
        {
            using var admin = host.CreateAuthorizedClient();
            using var db = OpenCatalogConnection(host);
            Assert.Equal(PersistenceTests.CatalogMigrations, CatalogSql.ReadStrings(db,
                "SELECT MigrationId FROM __EFMigrationsHistory ORDER BY MigrationId"));
            Assert.Equal(["0"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.AttendanceMonths"));
            Assert.Equal(["0"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.AttendanceReferences"));
            if (upgrade)
                Assert.Equal(["Existing lesson schedule:2026-12-06"], CatalogSql.ReadStrings(db, """
                    SELECT CONCAT(s.Name, ':', CONVERT(char(10), l.LessonDate, 23))
                    FROM dbo.LessonSchedules s JOIN dbo.LessonScheduleLessons l ON l.ScheduleId = s.Id
                    """));
            Assert.Equal(["Catechists:NO_ACTION", "LessonScheduleLessons:NO_ACTION"], CatalogSql.ReadStrings(db, """
                SELECT CONCAT(OBJECT_NAME(referenced_object_id), ':', delete_referential_action_desc)
                FROM sys.foreign_keys WHERE parent_object_id = OBJECT_ID(N'dbo.AttendanceReferences') ORDER BY 1
                """));
            AssertVocabulary(db);
        }

        await using (var restarted = new CatalogApiFactory(database: owner))
        {
            using var admin = restarted.CreateAuthorizedClient();
            using var db = OpenCatalogConnection(restarted);
            AssertVocabulary(db);
        }

        await context.GetService<IMigrator>().MigrateAsync(Scheduling);
        using var after = new SqlConnection(owner.ConnectionString);
        await after.OpenAsync();
        Assert.Equal(["0"], CatalogSql.ReadStrings(after,
            "SELECT COUNT(*) FROM sys.tables WHERE name IN ('AttendanceMonths', 'AttendanceReferences')"));
        Assert.Equal(["0"], CatalogSql.ReadStrings(after,
            $"SELECT COUNT(*) FROM __EFMigrationsHistory WHERE MigrationId = '{Migration}'"));
    }

    [Fact]
    public async Task First_create_persists_monthly_shape_and_utc_audit_then_correction_keeps_creation_values()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        owner.EnsureReadCommittedSnapshotEnabled();
        await using var fixture = new AttendanceFixture(owner);
        await fixture.StartAsync();
        var catechist = await fixture.CatechistAsync();
        var schedule = await fixture.ScheduleAsync();
        await fixture.AtAsync("2027-01-01T00:15:00");
        using var creator = await fixture.StaffAsync("checkin-creator", Function, "CREATE");
        using var create = await creator.PostAsJsonAsync(Attendance, CheckInBody(catechist, schedule, "2026-12-06T08:20:00"));
        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        var location = create.Headers.Location!.OriginalString;
        var id = Id(await create.Content.ReadFromJsonAsync<System.Text.Json.JsonElement>());
        var createdBy = fixture.Factory.AccountId("checkin-creator");
        using var db = fixture.OpenSql();
        Assert.Equal(["1"], CatalogSql.ReadStrings(db, """
            SELECT COUNT(*) FROM [202612].CatechistAttendance
            WHERE CreatedAt = UpdatedAt AND CreatedBy = UpdatedBy
            """));

        await fixture.AtAsync("2027-01-01T00:17:00");
        using var corrector = await fixture.StaffAsync("checkin-corrector", Function, "UPDATE");
        await ExpectAsync(corrector.PutAsJsonAsync(location, TimeBody("2026-12-06T08:20:01.0000001")), HttpStatusCode.OK);
        var updatedBy = fixture.Factory.AccountId("checkin-corrector");

        Assert.Equal(["202612"], CatalogSql.ReadStrings(db, """
            SELECT s.name FROM sys.schemas s JOIN sys.tables t ON t.schema_id = s.schema_id
            WHERE t.name = N'CatechistAttendance'
            """));
        Assert.Equal(["1"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.AttendanceMonths"));
        Assert.Equal(["1"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.AttendanceReferences"));
        using var audit = db.CreateCommand();
        audit.CommandText = """
            SELECT a.Id, r.CatechistId, r.ScheduleId, r.LessonDate, a.CheckedInAt,
                a.CreatedAt, a.UpdatedAt, CONVERT(uniqueidentifier, a.CreatedBy), CONVERT(uniqueidentifier, a.UpdatedBy)
            FROM [202612].CatechistAttendance a JOIN dbo.AttendanceReferences r ON r.Id = a.Id
            """;
        await using (var row = await audit.ExecuteReaderAsync())
        {
            Assert.True(await row.ReadAsync());
            Assert.Equal(id, row.GetGuid(0));
            Assert.Equal(catechist, row.GetGuid(1));
            Assert.Equal(schedule, row.GetGuid(2));
            Assert.Equal(new DateTime(2026, 12, 6), row.GetDateTime(3));
            Assert.Equal(new DateTime(2026, 12, 6, 8, 20, 1).AddTicks(1), row.GetDateTime(4));
            Assert.Equal(new DateTime(2026, 12, 31, 17, 15, 0), row.GetDateTime(5));
            Assert.Equal(new DateTime(2026, 12, 31, 17, 17, 0), row.GetDateTime(6));
            Assert.Equal(createdBy, row.GetGuid(7));
            Assert.Equal(updatedBy, row.GetGuid(8));
            Assert.False(await row.ReadAsync());
        }

        await RejectSqlAsync(db, "DELETE dbo.Catechists WHERE Id = @catechist", 547,
            "FK_AttendanceReferences_Catechists_CatechistId", catechist, schedule);
        await RejectSqlAsync(db, "DELETE dbo.LessonScheduleLessons WHERE ScheduleId = @schedule", 547,
            "FK_AttendanceReferences_LessonScheduleLessons_ScheduleId_LessonDate", catechist, schedule);
        await RejectSqlAsync(db, "UPDATE [202612].CatechistAttendance SET CheckedInAt = '2027-01-01T08:20:00'", 547,
            "CatechistAttendance", catechist, schedule);

        await using var context = Context(owner);
        Assert.Equal(51003, (await Assert.ThrowsAsync<SqlException>(() => context.GetService<IMigrator>().MigrateAsync(Scheduling))).Number);
        Assert.Equal(["1"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM [202612].CatechistAttendance"));

        await ExpectAsync(fixture.Admin.DeleteAsync(location), HttpStatusCode.NoContent);
        Assert.Equal(51003, (await Assert.ThrowsAsync<SqlException>(() => context.GetService<IMigrator>().MigrateAsync(Scheduling))).Number);
        Assert.Equal(["1"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.AttendanceMonths"));
        Assert.Equal(["0"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.AttendanceReferences"));
    }

    [Fact]
    public async Task Unmanaged_month_is_rejected_and_failures_between_pair_writes_are_atomic()
    {
        var sink = new AttendanceLogSink();
        await using var fixture = new AttendanceFixture(logSink: sink);
        await fixture.StartAsync();
        var catechist = await fixture.CatechistAsync();
        var schedule = await fixture.ScheduleAsync();
        await fixture.AtAsync("2026-12-06T07:45:00");
        using var db = fixture.OpenSql();

        await ExecuteAsync(db, "CREATE SCHEMA [202612]");
        await SafeServerErrorAsync(fixture.Admin.GetAsync($"{Attendance}/202612"), "[202612]");
        await SafeServerErrorAsync(fixture.Admin.PostAsJsonAsync(Attendance,
            CheckInBody(catechist, schedule, "2026-12-06T07:40:00")), "202612");
        Assert.Equal(["0"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.AttendanceMonths"));
        Assert.Equal(["0"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.AttendanceReferences"));
        await ExecuteAsync(db, "DROP SCHEMA [202612]");

        var (_, location, _) = await fixture.CheckInAsync(catechist, schedule, "2026-12-06T07:40:00");
        await ExecuteAsync(db, "UPDATE dbo.AttendanceMonths SET DdlVersion = 999");
        await SafeServerErrorAsync(fixture.Admin.GetAsync(location), "DdlVersion");
        await ExecuteAsync(db, "UPDATE dbo.AttendanceMonths SET DdlVersion = 1");
        await ExecuteAsync(db, "CREATE TABLE [202612].FixtureUnexpected (Id int NOT NULL)");
        await SafeServerErrorAsync(fixture.Admin.GetAsync(location), "FixtureUnexpected");
        await ExecuteAsync(db, "DROP TABLE [202612].FixtureUnexpected");
        await ExecuteAsync(db, """
            CREATE TRIGGER [202612].FixtureUnexpectedTrigger ON [202612].CatechistAttendance AFTER INSERT AS
                RETURN;
            """);
        await SafeServerErrorAsync(fixture.Admin.PostAsJsonAsync(Attendance,
            CheckInBody(catechist, schedule, "2026-12-06T07:41:00")), "FixtureUnexpectedTrigger");
        await ExecuteAsync(db, "DROP TRIGGER [202612].FixtureUnexpectedTrigger");

        await ProblemAsync(fixture.Admin.PostAsJsonAsync(Attendance,
            CheckInBody(catechist, schedule, "2026-12-06T07:40:00.5")), HttpStatusCode.Conflict, "duplicate_attendance");
        Assert.Equal(["1"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.AttendanceReferences"));

        await ExecuteAsync(db, """
            CREATE TRIGGER dbo.FixtureFailInsert ON dbo.AttendanceReferences AFTER INSERT AS
                THROW 51981, 'attendance fixture insert marker', 1;
            """);
        sink.Events.Clear();
        var problem = await SafeServerErrorAsync(fixture.Admin.PostAsJsonAsync(Attendance,
            CheckInBody(catechist, schedule, "2026-12-06T07:41:00")), "attendance fixture insert marker");
        var traceId = problem.GetProperty("traceId").GetString();
        var events = sink.Events.ToArray();
        Assert.Contains(events, entry => entry.Level == Serilog.Events.LogEventLevel.Error &&
            entry.RenderMessage().Contains(traceId!, StringComparison.Ordinal));
        var logs = string.Join(Environment.NewLine, events.Select(entry =>
            string.Join(Environment.NewLine, entry.RenderMessage(), entry.Exception?.ToString(),
                string.Join(Environment.NewLine, entry.Properties))));
        foreach (var marker in new[]
        {
            "attendance fixture insert marker", "FixtureFailInsert", fixture.Factory.CatalogDatabaseName,
            catechist.ToString(), schedule.ToString(), "2026-12-06T07:41:00"
        })
            Assert.DoesNotContain(marker, logs, StringComparison.OrdinalIgnoreCase);
        Assert.Equal(["1"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.AttendanceReferences"));
        Assert.Equal(["1"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM [202612].CatechistAttendance"));
        await ExecuteAsync(db, "DROP TRIGGER dbo.FixtureFailInsert");

        await ExecuteAsync(db, """
            ALTER TABLE dbo.AttendanceReferences
            ADD CONSTRAINT UQ_FixtureCatechist UNIQUE (CatechistId);
            """);
        await SafeServerErrorAsync(fixture.Admin.PostAsJsonAsync(Attendance,
            CheckInBody(catechist, schedule, "2026-12-06T07:41:00")), "UQ_FixtureCatechist");
        Assert.Equal(["1"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.AttendanceReferences"));
        await ExecuteAsync(db, "ALTER TABLE dbo.AttendanceReferences DROP CONSTRAINT UQ_FixtureCatechist");

        await ExecuteAsync(db, """
            CREATE TRIGGER dbo.FixtureFailDelete ON dbo.AttendanceReferences AFTER DELETE AS
                THROW 51982, 'attendance fixture delete marker', 1;
            """);
        await SafeServerErrorAsync(fixture.Admin.DeleteAsync(location), "attendance fixture delete marker");
        Assert.Equal(["1"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.AttendanceReferences"));
        Assert.Equal(["1"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM [202612].CatechistAttendance"));
        await ExecuteAsync(db, "DROP TRIGGER dbo.FixtureFailDelete");
        await ExpectAsync(fixture.Admin.DeleteAsync(location), HttpStatusCode.NoContent);
    }

    [Fact]
    public async Task Runtime_without_schema_creation_permission_rejects_the_first_write_without_side_effects()
    {
        await using var fixture = new AttendanceFixture();
        await fixture.StartAsync();
        var catechist = await fixture.CatechistAsync();
        var schedule = await fixture.ScheduleAsync();
        await fixture.AtAsync("2026-12-06T07:45:00");

        using var db = fixture.OpenSql();
        await ExecuteAsync(db, """
            CREATE USER [AttendanceFixtureNoDdl] WITHOUT LOGIN;
            GRANT VIEW DEFINITION TO [AttendanceFixtureNoDdl];
            GRANT SELECT, INSERT, UPDATE, DELETE ON SCHEMA::dbo TO [AttendanceFixtureNoDdl];
            DENY CREATE SCHEMA TO [AttendanceFixtureNoDdl];
            """);
        var interceptor = new AttendanceReadWritePrincipal();
        await using var restrictedHost = fixture.NewHost(interceptor);
        using var staff = OpenClient(restrictedHost);
        await AuthenticateAsync(staff, BootstrapUsername);
        interceptor.Enable();
        await SafeServerErrorAsync(staff.PostAsJsonAsync(Attendance,
            CheckInBody(catechist, schedule, "2026-12-06T07:40:00")), "AttendanceFixtureNoDdl");
        Assert.Equal(["0"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.AttendanceMonths"));
        Assert.Equal(["0"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.AttendanceReferences"));
        Assert.Equal(["0"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM sys.schemas WHERE name = '202612'"));

        await fixture.CheckInAsync(catechist, schedule, "2026-12-06T07:40:00");
        Assert.Equal(["1"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.AttendanceReferences"));
    }

    private sealed class AttendanceLogSink : Serilog.Core.ILogEventSink
    {
        public ConcurrentQueue<Serilog.Events.LogEvent> Events { get; } = new();

        public void Emit(Serilog.Events.LogEvent logEvent) => Events.Enqueue(logEvent);
    }

    private sealed class AttendanceReadWritePrincipal : DbConnectionInterceptor
    {
        private volatile bool enabled;
        public void Enable() => enabled = true;

        public override void ConnectionOpened(DbConnection connection, ConnectionEndEventData eventData)
        {
            if (!enabled)
                return;

            using var command = connection.CreateCommand();
            command.CommandText = "EXECUTE AS USER = N'AttendanceFixtureNoDdl'";
            command.ExecuteNonQuery();
        }

        public override async Task ConnectionOpenedAsync(DbConnection connection, ConnectionEndEventData eventData,
            CancellationToken cancellationToken = default)
        {
            if (!enabled)
                return;

            await using var command = connection.CreateCommand();
            command.CommandText = "EXECUTE AS USER = N'AttendanceFixtureNoDdl'";
            await command.ExecuteNonQueryAsync(cancellationToken);
        }
    }

    private static async Task<System.Text.Json.JsonElement> SafeServerErrorAsync(Task<HttpResponseMessage> pending, string marker)
    {
        var problem = await ProblemAsync(pending, HttpStatusCode.InternalServerError, "server_error");
        Assert.DoesNotContain(marker, problem.GetRawText(), StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("SqlException", problem.GetRawText(), StringComparison.OrdinalIgnoreCase);
        return problem;
    }

    private static async Task RejectSqlAsync(SqlConnection db, string sql, int number, string constraint, Guid catechist, Guid schedule)
    {
        using var command = db.CreateCommand();
        command.CommandText = sql;
        command.Parameters.AddWithValue("@catechist", catechist);
        command.Parameters.AddWithValue("@schedule", schedule);
        var exception = await Assert.ThrowsAsync<SqlException>(() => command.ExecuteNonQueryAsync());
        Assert.Equal(number, exception.Number);
        Assert.Contains(constraint, exception.Message, StringComparison.Ordinal);
    }

    internal static async Task ExecuteAsync(SqlConnection db, string sql)
    {
        using var command = db.CreateCommand();
        command.CommandText = sql;
        await command.ExecuteNonQueryAsync();
    }

    private static CatalogDbContext Context(CatalogDatabaseOwner owner) =>
        new(new DbContextOptionsBuilder<CatalogDbContext>().UseSqlServer(owner.ConnectionString).Options);

    private static void AssertVocabulary(SqlConnection db)
    {
        Assert.Equal(["10"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.[Function]"));
        Assert.Equal(["10"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.SystemAction"));
        Assert.Equal(["42"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.ActionInFunction"));
        Assert.Equal(["23"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM dbo.Permission"));
        Assert.Equal(["CREATE", "DELETE", "UPDATE", "VIEW"], CatalogSql.ReadStrings(db, """
            SELECT a.Code FROM dbo.ActionInFunction pair
            JOIN dbo.[Function] f ON f.Id = pair.FunctionId
            JOIN dbo.SystemAction a ON a.Id = pair.SystemActionId
            WHERE f.Code = 'CATECHIST_ATTENDANCE' ORDER BY a.Code
            """));
        Assert.Equal(["0"], CatalogSql.ReadStrings(db, """
            SELECT COUNT(*) FROM dbo.Permission p JOIN dbo.ActionInFunction pair ON pair.Id = p.ActionInFunctionId
            JOIN dbo.[Function] f ON f.Id = pair.FunctionId WHERE f.Code = 'CATECHIST_ATTENDANCE'
            """));
    }
}
