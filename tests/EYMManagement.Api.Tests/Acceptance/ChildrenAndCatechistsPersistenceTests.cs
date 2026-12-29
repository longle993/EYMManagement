using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace EYMManagement.Api.Tests.Acceptance;

internal readonly record struct TrackedChange(string Entity, EntityState State);

/// <summary>One-shot hooks around the save of a host's catalog context, used to run controlled independent SQL writes.</summary>
internal sealed class SaveHookInterceptor : SaveChangesInterceptor
{
    private Func<DbContext, IReadOnlyList<TrackedChange>, Task>? _before;
    private Func<DbContext, Task>? _after;

    public void ArmBefore(Func<DbContext, IReadOnlyList<TrackedChange>, Task> hook) => Volatile.Write(ref _before, hook);

    public void ArmAfter(Func<DbContext, Task> hook) => Volatile.Write(ref _after, hook);

    public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
    {
        if (Interlocked.Exchange(ref _before, null) is { } hook && eventData.Context is { } context)
        {
            var changes = context.ChangeTracker.Entries()
                .Select(entry => new TrackedChange(entry.Metadata.ClrType.Name, entry.State))
                .ToArray();
            await hook(context, changes);
        }

        return result;
    }

    public override async ValueTask<int> SavedChangesAsync(
        SaveChangesCompletedEventData eventData, int result, CancellationToken cancellationToken = default)
    {
        if (Interlocked.Exchange(ref _after, null) is { } hook && eventData.Context is { } context)
            await hook(context);

        return result;
    }
}

/// <summary>Pauses the armed save until released.</summary>
internal sealed class PauseGate
{
    public TaskCompletionSource<short> Reached { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

    public TaskCompletionSource Release { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

    public Func<DbContext, Task> Hook => async context =>
    {
        Reached.TrySetResult(await SessionAsync(context));
        await Release.Task.WaitAsync(TimeSpan.FromSeconds(30));
    };

    private static async Task<short> SessionAsync(DbContext context)
    {
        await using var command = context.Database.GetDbConnection().CreateCommand();
        command.Transaction = context.Database.CurrentTransaction?.GetDbTransaction();
        command.CommandText = "SELECT @@SPID";
        return Convert.ToInt16(await command.ExecuteScalarAsync());
    }
}

/// <summary>Captures the abort token and completion of the next assignment POST handled by a host.</summary>
internal sealed class RequestProbe
{
    private int _armed;

    public TaskCompletionSource<CancellationToken> Aborted { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

    public TaskCompletionSource Completed { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

    public void Arm() => Volatile.Write(ref _armed, 1);

    public bool Track(HttpContext context)
    {
        if (!HttpMethods.IsPost(context.Request.Method) ||
            context.Request.Path.Value?.EndsWith("/catechist-assignments", StringComparison.Ordinal) != true)
        {
            return false;
        }

        if (Interlocked.Exchange(ref _armed, 0) == 0)
            return false;

        Aborted.TrySetResult(context.RequestAborted);
        return true;
    }
}

internal sealed class RequestProbeFilter(RequestProbe probe) : IStartupFilter
{
    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        app.Use(async (context, pipeline) =>
        {
            if (!probe.Track(context))
            {
                await pipeline();
                return;
            }

            try
            {
                await pipeline();
            }
            finally
            {
                probe.Completed.TrySetResult();
            }
        });
        next(app);
    };
}

public sealed class ChildrenAndCatechistsPersistenceTests
{
    private const string InitialMigration = "20261211000000_InitialSqlServerCatalog";

    private sealed record Seed(Guid Year, Guid Division, Guid Room, Guid Room2, Guid Catechist);

    private static async Task<Seed> SeedAsync(HttpClient client)
    {
        var year = await FeatureTestApi.CreateYearAsync(client, 2026);
        var division = await FeatureTestApi.CreateDivisionAsync(client, "Primary");
        return new Seed(
            year, division,
            await FeatureTestApi.CreateClassroomAsync(client, year, "A1", division),
            await FeatureTestApi.CreateClassroomAsync(client, year, "A2", division),
            await FeatureTestApi.CreatePersonIdAsync(client, "catechists"));
    }

    private static WebApplicationFactory<Program> HostWith(
        CatalogApiFactory fixture, SaveHookInterceptor hook, RequestProbe? probe = null) =>
        fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
        {
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(hook));
            if (probe is not null)
                services.AddSingleton<IStartupFilter>(new RequestProbeFilter(probe));
        }));

    private static int PairCount(CatalogApiFactory factory)
    {
        using var db = CatalogApiFactory.OpenCatalogConnection(factory);
        return FeatureSql.Count(db, "SELECT COUNT(*) FROM CatechistAssignments");
    }

    private static int RowCount(CatalogApiFactory factory, string table, Guid id)
    {
        using var db = CatalogApiFactory.OpenCatalogConnection(factory);
        return FeatureSql.Count(db, $"SELECT COUNT(*) FROM [{table}] WHERE Id = @id", ("@id", id));
    }

    // ---- TC-08: fresh schema and migration history ---------------------------------------------------------

    [Fact]
    public async Task Fresh_database_records_current_migrations_in_order_and_creates_the_feature_schema()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        using var started = await client.GetAsync(FeatureTestApi.Years);
        Assert.Equal(HttpStatusCode.OK, started.StatusCode);
        using var db = CatalogApiFactory.OpenCatalogConnection(factory);

        Assert.Equal(PersistenceTests.CatalogMigrations, FeatureSql.Rows(db, "SELECT MigrationId FROM __EFMigrationsHistory ORDER BY MigrationId"));

        var columns = FeatureSql.Rows(db, """
            SELECT t.name + '.' + c.name + ':' + ty.name + ':' + CASE WHEN c.is_nullable = 1 THEN 'null' ELSE 'not null' END
                   + ':' + CAST(c.max_length AS varchar(10))
            FROM sys.columns AS c
            INNER JOIN sys.tables AS t ON t.object_id = c.object_id
            INNER JOIN sys.types AS ty ON ty.user_type_id = c.user_type_id
            WHERE t.name IN ('Children', 'Catechists', 'CatechistAssignments')
            ORDER BY t.name, c.name
            """);
        foreach (var expected in new[]
        {
            "Children.Id:uniqueidentifier:not null:16",
            "Children.SaintName:nvarchar:null:-1",
            "Children.SurnameAndMiddleName:nvarchar:not null:-1",
            "Children.GivenName:nvarchar:not null:-1",
            "Children.DateOfBirth:date:not null:3",
            "Children.ParentPhone:nvarchar:null:-1",
            "Catechists.Id:uniqueidentifier:not null:16",
            "Catechists.SaintName:nvarchar:null:-1",
            "Catechists.SurnameAndMiddleName:nvarchar:not null:-1",
            "Catechists.GivenName:nvarchar:not null:-1",
            "Catechists.DateOfBirth:date:not null:3",
            "CatechistAssignments.ClassroomId:uniqueidentifier:not null:16",
            "CatechistAssignments.CatechistId:uniqueidentifier:not null:16"
        })
        {
            Assert.Contains(expected, columns);
        }

        foreach (var table in new[] { "Children", "Catechists", "CatechistAssignments" })
        {
            foreach (var audit in new[] { "Status:nvarchar:", "CreatedAt:datetime2:", "UpdatedAt:datetime2:", "CreatedBy:nvarchar:", "UpdatedBy:nvarchar:" })
                Assert.Contains(columns, column => column.StartsWith($"{table}.{audit}", StringComparison.Ordinal));
        }

        Assert.DoesNotContain(columns, column => column.StartsWith("Catechists.ParentPhone", StringComparison.Ordinal));
        Assert.DoesNotContain(columns, column => column.StartsWith("CatechistAssignments.AcademicYearId", StringComparison.Ordinal));

        Assert.Equal(["ClassroomId", "CatechistId"], FeatureSql.Rows(db, """
            SELECT c.name
            FROM sys.indexes AS i
            INNER JOIN sys.index_columns AS ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id
            INNER JOIN sys.columns AS c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
            WHERE i.name = 'PK_CatechistAssignments' AND i.is_primary_key = 1
            ORDER BY ic.key_ordinal
            """));
        Assert.Equal(["IX_CatechistAssignments_CatechistId:0:CatechistId"], FeatureSql.Rows(db, """
            SELECT i.name + ':' + CAST(i.is_unique AS varchar(1)) + ':' + c.name
            FROM sys.indexes AS i
            INNER JOIN sys.tables AS t ON t.object_id = i.object_id
            INNER JOIN sys.index_columns AS ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id
            INNER JOIN sys.columns AS c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
            WHERE t.name = 'CatechistAssignments' AND i.name = 'IX_CatechistAssignments_CatechistId'
            """));
        Assert.Equal(
            [
                "FK_CatechistAssignments_Catechists_CatechistId:Catechists:CatechistId:NO_ACTION",
                "FK_CatechistAssignments_Classrooms_ClassroomId:Classrooms:ClassroomId:NO_ACTION"
            ],
            FeatureSql.Rows(db, """
                SELECT fk.name COLLATE DATABASE_DEFAULT + ':' + OBJECT_NAME(fk.referenced_object_id) COLLATE DATABASE_DEFAULT + ':' + pc.name COLLATE DATABASE_DEFAULT + ':' + fk.delete_referential_action_desc COLLATE DATABASE_DEFAULT
                FROM sys.foreign_keys AS fk
                INNER JOIN sys.foreign_key_columns AS fkc ON fkc.constraint_object_id = fk.object_id
                INNER JOIN sys.columns AS pc ON pc.object_id = fkc.parent_object_id AND pc.column_id = fkc.parent_column_id
                WHERE OBJECT_NAME(fk.parent_object_id) = 'CatechistAssignments'
                ORDER BY fk.name
                """));
        Assert.Equal(0, FeatureSql.Count(db, """
            SELECT COUNT(*)
            FROM sys.indexes AS i
            INNER JOIN sys.tables AS t ON t.object_id = i.object_id
            WHERE t.name IN ('Children', 'Catechists') AND i.is_unique = 1 AND i.is_primary_key = 0
            """));

        // The initial catalog schema, triggers and snapshot mode survive the additive migration.
        Assert.Equal(
            ["Classrooms:AcademicYears:NO_ACTION", "Classrooms:Divisions:NO_ACTION"],
            FeatureSql.Rows(db, """
                SELECT OBJECT_NAME(fk.parent_object_id) COLLATE DATABASE_DEFAULT + ':' + OBJECT_NAME(fk.referenced_object_id) COLLATE DATABASE_DEFAULT + ':' + fk.delete_referential_action_desc COLLATE DATABASE_DEFAULT
                FROM sys.foreign_keys AS fk
                WHERE OBJECT_NAME(fk.parent_object_id) = 'Classrooms'
                ORDER BY fk.name
                """));
        Assert.Equal(
            ["TR_AcademicYears_NameKey", "TR_Classrooms_ClassCodeKey", "TR_Divisions_NameKey"],
            FeatureSql.Rows(db, "SELECT name FROM sys.triggers WHERE name LIKE 'TR[_]%' ORDER BY name"));
        Assert.Equal(1, FeatureSql.Count(db,
            "SELECT CAST(is_read_committed_snapshot_on AS int) FROM sys.databases WHERE name = DB_NAME()"));
    }

    // ---- TC-08: upgrade from the predecessor schema -------------------------------------------------------

    // Stage T2 check: runs through the existing years route, so it needs no feature controllers.
    [Fact]
    public async Task Predecessor_database_upgrade_adds_the_feature_schema_and_preserves_rows_audit_and_configuration()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        var (yearId, _, _, legacy) = await SeedPredecessorAsync(owner);

        using var host = new CatalogApiFactory(database: owner);
        using var client = host.CreateAuthorizedClient("upgrade-admin");
        var years = await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Years);
        Assert.Equal(yearId, Assert.Single(years).GetProperty("id").GetGuid());
        using var db = new SqlConnection(owner.ConnectionString);
        db.Open();
        Assert.Equal(PersistenceTests.CatalogMigrations, FeatureSql.Rows(db, "SELECT MigrationId FROM __EFMigrationsHistory ORDER BY MigrationId"));
        Assert.Equal(
            ["CatechistAssignments", "Catechists", "Children"],
            FeatureSql.Rows(db, "SELECT name FROM sys.tables WHERE name IN ('Children', 'Catechists', 'CatechistAssignments') ORDER BY name"));
        Assert.Equal(legacy, ReadLegacy(db));
        Assert.Equal(
            ["TR_AcademicYears_NameKey", "TR_Classrooms_ClassCodeKey", "TR_Divisions_NameKey"],
            FeatureSql.Rows(db, "SELECT name FROM sys.triggers WHERE name LIKE 'TR[_]%' ORDER BY name"));
        Assert.Equal(1, FeatureSql.Count(db, "SELECT CAST(is_read_committed_snapshot_on AS int) FROM sys.databases WHERE name = DB_NAME()"));
    }

    // Later HTTP-dependent scenario: feature writes on the upgraded predecessor database, restart readback and regression.
    [Fact]
    public async Task Upgraded_predecessor_database_accepts_feature_writes_across_hosts_and_keeps_catalog_behavior()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        var (yearId, divisionId, roomId, legacy) = await SeedPredecessorAsync(owner);

        using var first = new CatalogApiFactory(database: owner);
        using var client = first.CreateAuthorizedClient("upgrade-admin");
        var child = await FeatureTestApi.CreatePersonAsync(client, "children", FeatureTestApi.PersonBody("children"));
        var catechist = await FeatureTestApi.CreatePersonAsync(client, "catechists", FeatureTestApi.PersonBody("catechists"));
        var catechistId = catechist.GetProperty("id").GetGuid();
        await FeatureTestApi.AddAssignmentAsync(client, yearId, roomId, catechistId);

        using var second = new CatalogApiFactory(database: owner);
        using var otherClient = second.CreateAuthorizedClient("second-host");
        var childRows = await FeatureTestApi.ListRowsAsync(otherClient, FeatureTestApi.Children);
        Assert.True(JsonElement.DeepEquals(child, Assert.Single(childRows)));
        var catechistRows = await FeatureTestApi.ListRowsAsync(otherClient, FeatureTestApi.Catechists);
        Assert.True(JsonElement.DeepEquals(catechist, Assert.Single(catechistRows)));
        var pair = (await FeatureTestApi.ListRowsAsync(otherClient, FeatureTestApi.Assignments(yearId))).Single();
        Assert.Equal(roomId, pair.GetProperty("classroomId").GetGuid());
        Assert.Equal(catechistId, pair.GetProperty("catechistId").GetGuid());
        Assert.Equal(yearId, pair.GetProperty("academicYearId").GetGuid());

        // Preserved catalog behavior: triggers, restrictive foreign keys and the new restrictive pair guard.
        using var duplicateCode = await otherClient.PostAsJsonAsync(FeatureTestApi.Classrooms,
            new { academicYearId = yearId, classCode = "a1", name = "Again", divisionId });
        await FeatureTestApi.AssertProblemAsync(duplicateCode, HttpStatusCode.Conflict, "duplicate_class_code");
        using var yearDelete = await otherClient.DeleteAsync($"{FeatureTestApi.Years}/{yearId}");
        await FeatureTestApi.AssertProblemAsync(yearDelete, HttpStatusCode.Conflict, "resource_in_use");
        using var roomDelete = await otherClient.DeleteAsync($"{FeatureTestApi.Classrooms}/{roomId}");
        await FeatureTestApi.AssertProblemAsync(roomDelete, HttpStatusCode.Conflict, "resource_in_use");
        using var db = new SqlConnection(owner.ConnectionString);
        db.Open();
        Assert.Equal(legacy, ReadLegacy(db));
    }

    private static async Task<(Guid Year, Guid Division, Guid Room, string[] Legacy)> SeedPredecessorAsync(CatalogDatabaseOwner owner)
    {
        owner.EnsureProvisioned();
        var yearId = Guid.Parse("11111111-1111-1111-1111-111111111111");
        var divisionId = Guid.Parse("22222222-2222-2222-2222-222222222222");
        var roomId = Guid.Parse("33333333-3333-3333-3333-333333333333");
        await using (var context = new CatalogDbContext(
            new DbContextOptionsBuilder<CatalogDbContext>().UseSqlServer(owner.ConnectionString).Options))
        {
            await context.GetService<IMigrator>().MigrateAsync(InitialMigration);
        }

        using var db = new SqlConnection(owner.ConnectionString);
        db.Open();
        Assert.Equal([InitialMigration], FeatureSql.Rows(db, "SELECT MigrationId FROM __EFMigrationsHistory ORDER BY MigrationId"));
        Assert.Empty(FeatureSql.Rows(db, "SELECT name FROM sys.tables WHERE name IN ('Children', 'Catechists', 'CatechistAssignments')"));
        const string audit = "'Active', '2026-01-02T03:04:05', '2026-01-03T04:05:06', 'legacy-creator', 'legacy-editor'";
        FeatureSql.Execute(db, $"""
            INSERT INTO AcademicYears (Id, Name, NameKey, StartDate, EndDate, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES (@id, 'Legacy year', @key, '2026-01-01', '2026-12-31', {audit});
            """, ("@id", yearId), ("@key", CatalogTestKeyEncoding.EncodeLogical("Legacy year")));
        FeatureSql.Execute(db, $"""
            INSERT INTO Divisions (Id, Name, NameKey, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES (@id, 'Legacy division', @key, {audit});
            """, ("@id", divisionId), ("@key", CatalogTestKeyEncoding.EncodeLogical("Legacy division")));
        FeatureSql.Execute(db, $"""
            INSERT INTO Classrooms (Id, AcademicYearId, ClassCode, ClassCodeKey, Name, DivisionId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES (@id, @year, 'A1', @key, 'Legacy room', @division, {audit});
            """, ("@id", roomId), ("@year", yearId), ("@key", CatalogTestKeyEncoding.EncodeLogical("A1")), ("@division", divisionId));
        var legacy = ReadLegacy(db);
        Assert.Equal(3, legacy.Length);
        return (yearId, divisionId, roomId, legacy);
    }
    private static string[] ReadLegacy(SqlConnection db) => [.. FeatureSql.Rows(db, """
        SELECT 'Y|' + CONVERT(varchar(36), Id) + '|' + Name + '|' + CONVERT(varchar(10), StartDate, 23) + '|' + CONVERT(varchar(10), EndDate, 23)
               + '|' + Status + '|' + CONVERT(varchar(33), CreatedAt, 126) + '|' + CONVERT(varchar(33), UpdatedAt, 126) + '|' + CreatedBy + '|' + UpdatedBy
        FROM AcademicYears
        UNION ALL
        SELECT 'D|' + CONVERT(varchar(36), Id) + '|' + Name + '|' + Status + '|' + CONVERT(varchar(33), CreatedAt, 126)
               + '|' + CONVERT(varchar(33), UpdatedAt, 126) + '|' + CreatedBy + '|' + UpdatedBy
        FROM Divisions
        UNION ALL
        SELECT 'C|' + CONVERT(varchar(36), Id) + '|' + CONVERT(varchar(36), AcademicYearId) + '|' + ClassCode + '|' + Name + '|'
               + CONVERT(varchar(36), DivisionId) + '|' + Status + '|' + CONVERT(varchar(33), CreatedAt, 126)
               + '|' + CONVERT(varchar(33), UpdatedAt, 126) + '|' + CreatedBy + '|' + UpdatedBy
        FROM Classrooms
        ORDER BY 1
        """)];

    // ---- TC-08: audit and restart readback -----------------------------------------------------------------

    [Fact]
    public async Task Feature_rows_carry_creation_and_update_audit_for_the_authenticated_actor()
    {
        using var factory = new CatalogApiFactory();
        using var creator = factory.CreateAuthorizedClient("catalog-creator");
        using var editor = factory.CreateAuthorizedClient("catalog-editor");
        var creatorId = factory.AccountId("catalog-creator").ToString();
        var editorId = factory.AccountId("catalog-editor").ToString();
        Assert.NotEqual(creatorId, editorId);
        var beforeCreate = DateTimeOffset.UtcNow;
        var seed = await SeedAsync(creator);
        var childId = await FeatureTestApi.CreatePersonIdAsync(creator, "children");
        await FeatureTestApi.AddAssignmentAsync(creator, seed.Year, seed.Room, seed.Catechist);
        var afterCreate = DateTimeOffset.UtcNow;
        using var db = CatalogApiFactory.OpenCatalogConnection(factory);

        var childInsert = AssertInsertAudit(db, "Children", beforeCreate, afterCreate, creatorId);
        var catechistInsert = AssertInsertAudit(db, "Catechists", beforeCreate, afterCreate, creatorId);
        AssertInsertAudit(db, "CatechistAssignments", beforeCreate, afterCreate, creatorId);
        Assert.Equal("2016-05-12", Assert.Single(FeatureSql.Rows(db, "SELECT CONVERT(varchar(10), DateOfBirth, 23) FROM Children")));

        var beforeUpdate = DateTimeOffset.UtcNow;
        using (var response = await editor.PutAsJsonAsync($"{FeatureTestApi.Children}/{childId}",
            FeatureTestApi.PersonBody("children", given: "Edited")))
        {
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        }

        using (var response = await editor.PutAsJsonAsync($"{FeatureTestApi.Catechists}/{seed.Catechist}",
            FeatureTestApi.PersonBody("catechists", given: "Edited")))
        {
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        }

        var afterUpdate = DateTimeOffset.UtcNow;
        AssertUpdateAudit(db, "Children", childInsert, beforeUpdate, afterUpdate, editorId);
        AssertUpdateAudit(db, "Catechists", catechistInsert, beforeUpdate, afterUpdate, editorId);
        Assert.Equal(creatorId, ReadAudit(db, "CatechistAssignments").UpdatedBy);
    }

    [Fact]
    public async Task Committed_feature_records_are_read_back_unchanged_by_a_second_host()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        using var first = new CatalogApiFactory(database: owner);
        using var writer = first.CreateAuthorizedClient("writer");
        var seed = await SeedAsync(writer);
        var child = await FeatureTestApi.CreatePersonAsync(writer, "children", FeatureTestApi.PersonBody("children"));
        await FeatureTestApi.AddAssignmentAsync(writer, seed.Year, seed.Room, seed.Catechist);
        var expectedPairs = await FeatureTestApi.SnapshotAsync(writer, FeatureTestApi.Assignments(seed.Year));

        using var second = new CatalogApiFactory(database: owner);
        using var reader = second.CreateAuthorizedClient("reader");

        Assert.Equal(expectedPairs, await FeatureTestApi.SnapshotAsync(reader, FeatureTestApi.Assignments(seed.Year)));
        var rows = await FeatureTestApi.ListRowsAsync(reader, FeatureTestApi.Children);
        Assert.True(JsonElement.DeepEquals(child, Assert.Single(rows)));
        using var catechist = await reader.GetAsync($"{FeatureTestApi.Catechists}/{seed.Catechist}");
        Assert.Equal(HttpStatusCode.OK, catechist.StatusCode);
    }

    // ---- TC-07: raw SQL restrictions ------------------------------------------------------------------------

    [Fact]
    public async Task Raw_sql_cannot_duplicate_or_orphan_pairs_or_delete_referenced_parents()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var seed = await SeedAsync(client);
        await FeatureTestApi.AddAssignmentAsync(client, seed.Year, seed.Room, seed.Catechist);
        using var db = CatalogApiFactory.OpenCatalogConnection(factory);

        var duplicate = Assert.Throws<SqlException>(() => FeatureSql.InsertAssignment(db, seed.Room, seed.Catechist));
        Assert.Equal(2627, duplicate.Number);
        Assert.Contains("PK_CatechistAssignments", duplicate.Message, StringComparison.Ordinal);

        var unknownCatechist = Assert.Throws<SqlException>(() => FeatureSql.InsertAssignment(db, seed.Room2, FeatureTestApi.UnknownId));
        Assert.Equal(547, unknownCatechist.Number);
        Assert.Contains("FK_CatechistAssignments_Catechists_CatechistId", unknownCatechist.Message, StringComparison.Ordinal);
        var unknownClassroom = Assert.Throws<SqlException>(() => FeatureSql.InsertAssignment(db, FeatureTestApi.UnknownId, seed.Catechist));
        Assert.Equal(547, unknownClassroom.Number);
        Assert.Contains("FK_CatechistAssignments_Classrooms_ClassroomId", unknownClassroom.Message, StringComparison.Ordinal);

        var classroomDelete = Assert.Throws<SqlException>(() =>
            FeatureSql.Execute(db, "DELETE FROM Classrooms WHERE Id = @id", ("@id", seed.Room)));
        Assert.Equal(547, classroomDelete.Number);
        Assert.Contains("FK_CatechistAssignments_Classrooms_ClassroomId", classroomDelete.Message, StringComparison.Ordinal);
        var catechistDelete = Assert.Throws<SqlException>(() =>
            FeatureSql.Execute(db, "DELETE FROM Catechists WHERE Id = @id", ("@id", seed.Catechist)));
        Assert.Equal(547, catechistDelete.Number);
        Assert.Contains("FK_CatechistAssignments_Catechists_CatechistId", catechistDelete.Message, StringComparison.Ordinal);

        Assert.Equal(1, FeatureSql.Count(db, "SELECT COUNT(*) FROM CatechistAssignments"));
        Assert.Equal(1, FeatureSql.Count(db, "SELECT COUNT(*) FROM Catechists"));
        Assert.Equal(2, FeatureSql.Count(db, "SELECT COUNT(*) FROM Classrooms"));

        // Person details have no uniqueness restriction.
        FeatureSql.InsertPerson(db, "Children", Guid.NewGuid(), "An", "Nguyễn", "2016-05-12", phone: "0901234567");
        FeatureSql.InsertPerson(db, "Children", Guid.NewGuid(), "An", "Nguyễn", "2016-05-12", phone: "0901234567");
        Assert.Equal(2, FeatureSql.Count(db, "SELECT COUNT(*) FROM Children"));
    }

    // ---- TC-05, TC-07: provider mappings through controlled independent writes ------------------------------

    [Fact]
    public async Task Pair_written_by_another_session_after_the_check_maps_to_duplicate_assignment()
    {
        using var fixture = new CatalogApiFactory(recordSqlExceptions: true);
        var hook = new SaveHookInterceptor();
        using var host = HostWith(fixture, hook);
        using var client = fixture.CreateAuthorizedClient(host);
        var seed = await SeedAsync(client);
        IReadOnlyList<TrackedChange> observed = [];
        hook.ArmBefore((_, changes) =>
        {
            observed = changes;
            return FeatureSql.ExecuteIndependentAsync(fixture.CatalogConnectionString, """
                INSERT INTO CatechistAssignments (ClassroomId, CatechistId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
                VALUES (@room, @catechist, 'Active', SYSUTCDATETIME(), SYSUTCDATETIME(), 'fixture', 'fixture')
                """, ("@room", seed.Room), ("@catechist", seed.Catechist));
        });

        using var response = await client.PostAsJsonAsync(FeatureTestApi.Assignments(seed.Year),
            new { classroomId = seed.Room, catechistId = seed.Catechist });

        await FeatureTestApi.AssertProblemAsync(response, HttpStatusCode.Conflict, "duplicate_assignment", null,
            seed.Room.ToString(), seed.Catechist.ToString(), "PK_CatechistAssignments");
        Assert.Contains(observed, change => change is { Entity: "CatechistAssignment", State: EntityState.Added });
        Assert.Contains(fixture.WriteSignals, signal => signal.SqlErrorNumber == 2627);
        Assert.Equal(1, PairCount(fixture));
    }

    [Theory]
    [InlineData("classroom", "classroomId")]
    [InlineData("catechist", "catechistId")]
    public async Task Referenced_parent_removed_after_the_check_maps_an_assignment_insert_to_a_field_error(
        string parent, string field)
    {
        using var fixture = new CatalogApiFactory(recordSqlExceptions: true);
        var hook = new SaveHookInterceptor();
        using var host = HostWith(fixture, hook);
        using var client = fixture.CreateAuthorizedClient(host);
        var seed = await SeedAsync(client);
        var (table, id) = parent == "classroom" ? ("Classrooms", seed.Room) : ("Catechists", seed.Catechist);
        hook.ArmBefore((_, _) => FeatureSql.ExecuteIndependentAsync(
            fixture.CatalogConnectionString, $"DELETE FROM [{table}] WHERE Id = @id", ("@id", id)));

        using var response = await client.PostAsJsonAsync(FeatureTestApi.Assignments(seed.Year),
            new { classroomId = seed.Room, catechistId = seed.Catechist });

        await FeatureTestApi.AssertProblemAsync(response, HttpStatusCode.BadRequest, "validation_failed", field);
        Assert.Contains(fixture.WriteSignals, signal => signal.SqlErrorNumber == 547);
        Assert.Equal(0, PairCount(fixture));
        Assert.Equal(0, RowCount(fixture, table, id));
    }

    [Theory]
    [InlineData("classroom")]
    [InlineData("catechist")]
    public async Task Pair_added_by_another_session_after_the_check_maps_a_parent_delete_to_resource_in_use(string parent)
    {
        using var fixture = new CatalogApiFactory(recordSqlExceptions: true);
        var hook = new SaveHookInterceptor();
        using var host = HostWith(fixture, hook);
        using var client = fixture.CreateAuthorizedClient(host);
        var seed = await SeedAsync(client);
        var (table, id, path) = parent == "classroom"
            ? ("Classroom", seed.Room, $"{FeatureTestApi.Classrooms}/{seed.Room}")
            : ("Catechist", seed.Catechist, $"{FeatureTestApi.Catechists}/{seed.Catechist}");
        IReadOnlyList<TrackedChange> observed = [];
        hook.ArmBefore((_, changes) =>
        {
            observed = changes;
            return FeatureSql.ExecuteIndependentAsync(fixture.CatalogConnectionString, """
                INSERT INTO CatechistAssignments (ClassroomId, CatechistId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
                VALUES (@room, @catechist, 'Active', SYSUTCDATETIME(), SYSUTCDATETIME(), 'fixture', 'fixture')
                """, ("@room", seed.Room), ("@catechist", seed.Catechist));
        });

        using var response = await client.DeleteAsync(path);

        await FeatureTestApi.AssertProblemAsync(response, HttpStatusCode.Conflict, "resource_in_use", null,
            "FK_CatechistAssignments", seed.Room.ToString(), seed.Catechist.ToString());
        Assert.Contains(observed, change => change.Entity == table && change.State == EntityState.Deleted);
        Assert.Contains(fixture.WriteSignals, signal => signal.SqlErrorNumber == 547);
        Assert.Equal(1, PairCount(fixture));
        Assert.Equal(1, RowCount(fixture, parent == "classroom" ? "Classrooms" : "Catechists", id));
    }

    [Theory]
    [InlineData("child-update")]
    [InlineData("child-delete")]
    [InlineData("catechist-update")]
    [InlineData("assignment-delete")]
    [InlineData("classroom-delete")]
    public async Task Row_removed_by_another_session_after_the_check_is_reported_as_not_found(string target)
    {
        using var fixture = new CatalogApiFactory();
        var hook = new SaveHookInterceptor();
        using var host = HostWith(fixture, hook);
        using var client = fixture.CreateAuthorizedClient(host);
        var seed = await SeedAsync(client);
        var childId = await FeatureTestApi.CreatePersonIdAsync(client, "children");
        var spareCatechist = await FeatureTestApi.CreatePersonIdAsync(client, "catechists", "Spare");
        await FeatureTestApi.AddAssignmentAsync(client, seed.Year, seed.Room, seed.Catechist);
        var (sql, id, request) = target switch
        {
            "child-update" => ("DELETE FROM Children WHERE Id = @id", childId, new HttpRequestMessage(HttpMethod.Put,
                $"{FeatureTestApi.Children}/{childId}") { Content = JsonContent.Create(FeatureTestApi.PersonBody("children")) }),
            "child-delete" => ("DELETE FROM Children WHERE Id = @id", childId, new HttpRequestMessage(HttpMethod.Delete,
                $"{FeatureTestApi.Children}/{childId}")),
            "catechist-update" => ("DELETE FROM Catechists WHERE Id = @id", spareCatechist, new HttpRequestMessage(HttpMethod.Put,
                $"{FeatureTestApi.Catechists}/{spareCatechist}") { Content = JsonContent.Create(FeatureTestApi.PersonBody("catechists")) }),
            "assignment-delete" => ("DELETE FROM CatechistAssignments WHERE CatechistId = @id", seed.Catechist, new HttpRequestMessage(HttpMethod.Delete,
                FeatureTestApi.AssignmentPair(seed.Year, seed.Room, seed.Catechist))),
            "classroom-delete" => ("DELETE FROM Classrooms WHERE Id = @id", seed.Room2, new HttpRequestMessage(HttpMethod.Delete,
                $"{FeatureTestApi.Classrooms}/{seed.Room2}")),
            _ => throw new ArgumentOutOfRangeException(nameof(target))
        };
        hook.ArmBefore((_, _) => FeatureSql.ExecuteIndependentAsync(fixture.CatalogConnectionString, sql, ("@id", id)));

        using (request)
        using (var response = await client.SendAsync(request))
        {
            await FeatureTestApi.AssertProblemAsync(response, HttpStatusCode.NotFound, "resource_not_found");
        }

        using var db = CatalogApiFactory.OpenCatalogConnection(fixture);
        Assert.Equal(target == "assignment-delete" ? 0 : 1, FeatureSql.Count(db, "SELECT COUNT(*) FROM CatechistAssignments"));
    }

    [Fact]
    public async Task Catechist_delete_waits_for_an_external_delete_then_reports_not_found()
    {
        using var fixture = new CatalogApiFactory();
        using var client = fixture.CreateAuthorizedClient();
        var seed = await SeedAsync(client);
        var catechist = await FeatureTestApi.CreatePersonIdAsync(client, "catechists", "Spare");
        await FeatureTestApi.AddAssignmentAsync(client, seed.Year, seed.Room, seed.Catechist);
        using var db = CatalogApiFactory.OpenCatalogConnection(fixture);
        var externalSession = CatalogSql.GetSessionId(db);
        await using var transaction = (SqlTransaction)await db.BeginTransactionAsync();
        await using var delete = db.CreateCommand();
        delete.Transaction = transaction;
        delete.CommandText = "DELETE FROM Catechists WHERE Id = @id";
        delete.Parameters.AddWithValue("@id", catechist);
        Assert.Equal(1, await delete.ExecuteNonQueryAsync());

        var request = client.DeleteAsync($"{FeatureTestApi.Catechists}/{catechist}");
        using var observer = CatalogApiFactory.OpenMasterConnection();
        await CatalogSql.WaitUntilBlockedBySessionAsync(observer, externalSession,
            fixture.CatalogDatabaseName, TimeSpan.FromSeconds(10));
        await transaction.CommitAsync();

        using var response = await request.WaitAsync(TimeSpan.FromSeconds(30));
        await FeatureTestApi.AssertProblemAsync(response, HttpStatusCode.NotFound, "resource_not_found");
        Assert.Equal(0, RowCount(fixture, "Catechists", catechist));
        Assert.Equal(1, PairCount(fixture));
    }

    [Fact]
    public async Task Catechist_delete_blocks_an_external_delete_before_saving()
    {
        using var fixture = new CatalogApiFactory();
        var hook = new SaveHookInterceptor();
        using var host = HostWith(fixture, hook);
        using var client = fixture.CreateAuthorizedClient(host);
        var seed = await SeedAsync(client);
        var catechist = await FeatureTestApi.CreatePersonIdAsync(client, "catechists", "Spare");
        await FeatureTestApi.AddAssignmentAsync(client, seed.Year, seed.Room, seed.Catechist);
        using var db = CatalogApiFactory.OpenCatalogConnection(fixture);
        using var observer = CatalogApiFactory.OpenMasterConnection();
        await using var delete = db.CreateCommand();
        delete.CommandText = "DELETE FROM Catechists WHERE Id = @id";
        delete.Parameters.AddWithValue("@id", catechist);

        var gate = new PauseGate();
        hook.ArmBefore((context, _) => gate.Hook(context));
        var request = client.DeleteAsync($"{FeatureTestApi.Catechists}/{catechist}");
        Task<int> externalDelete;
        try
        {
            var apiSession = await gate.Reached.Task.WaitAsync(TimeSpan.FromSeconds(30));
            externalDelete = delete.ExecuteNonQueryAsync();
            await CatalogSql.WaitUntilBlockedBySessionAsync(observer, apiSession, fixture.CatalogDatabaseName,
                TimeSpan.FromSeconds(10));
        }
        finally
        {
            gate.Release.TrySetResult();
        }

        using var response = await request.WaitAsync(TimeSpan.FromSeconds(30));
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal(0, await externalDelete.WaitAsync(TimeSpan.FromSeconds(30)));
        Assert.Equal(0, RowCount(fixture, "Catechists", catechist));
        Assert.Equal(1, PairCount(fixture));
    }

    // ---- CL-02 -----------------------------------------------------------------------------------------------

    [Fact]
    public async Task Unrelated_unique_constraint_with_the_pair_key_error_number_returns_a_safe_server_error()
    {
        using var fixture = new CatalogApiFactory(recordSqlExceptions: true);
        using var client = fixture.CreateAuthorizedClient();
        var seed = await SeedAsync(client);
        await FeatureTestApi.AddAssignmentAsync(client, seed.Year, seed.Room, seed.Catechist);
        using (var db = CatalogApiFactory.OpenCatalogConnection(fixture))
        {
            FeatureSql.Execute(db,
                "ALTER TABLE CatechistAssignments ADD CONSTRAINT PK_CatechistAssignments_FixtureOnly UNIQUE (CatechistId)");
        }

        var before = await FeatureTestApi.SnapshotAsync(client, FeatureTestApi.Assignments(seed.Year));
        using var response = await client.PostAsJsonAsync(FeatureTestApi.Assignments(seed.Year),
            new { classroomId = seed.Room2, catechistId = seed.Catechist });

        await FeatureTestApi.AssertProblemAsync(response, HttpStatusCode.InternalServerError, "server_error", null,
            "FixtureOnly", "Violation", "duplicate key", "CatechistAssignments", seed.Room2.ToString(), seed.Catechist.ToString());
        Assert.Contains(fixture.WriteSignals, signal => signal.SqlErrorNumber == 2627);
        Assert.Equal(before, await FeatureTestApi.SnapshotAsync(client, FeatureTestApi.Assignments(seed.Year)));
        using var verify = CatalogApiFactory.OpenCatalogConnection(fixture);
        Assert.Equal([$"{seed.Room}|{seed.Catechist}".ToUpperInvariant()], FeatureSql.Rows(verify,
            "SELECT UPPER(CONVERT(varchar(36), ClassroomId) + '|' + CONVERT(varchar(36), CatechistId)) FROM CatechistAssignments"));
    }

    [Fact]
    public async Task Unrelated_foreign_key_near_match_with_the_classroom_key_error_number_returns_a_safe_server_error()
    {
        using var fixture = new CatalogApiFactory(recordSqlExceptions: true);
        using var client = fixture.CreateAuthorizedClient();
        var seed = await SeedAsync(client);
        using (var db = CatalogApiFactory.OpenCatalogConnection(fixture))
        {
            FeatureSql.Execute(db, "CREATE TABLE FixtureOnlyParents (Id uniqueidentifier NOT NULL PRIMARY KEY)");
            FeatureSql.Execute(db, """
                ALTER TABLE CatechistAssignments WITH NOCHECK
                ADD CONSTRAINT FK_CatechistAssignments_Classrooms_ClassroomId_FixtureOnly
                FOREIGN KEY (ClassroomId) REFERENCES FixtureOnlyParents (Id)
                """);
        }

        var before = await FeatureTestApi.SnapshotAsync(client, FeatureTestApi.Assignments(seed.Year));
        using var response = await client.PostAsJsonAsync(FeatureTestApi.Assignments(seed.Year),
            new { classroomId = seed.Room, catechistId = seed.Catechist });

        await FeatureTestApi.AssertProblemAsync(response, HttpStatusCode.InternalServerError, "server_error", null,
            "FixtureOnly", "conflicted", "FOREIGN KEY", "CatechistAssignments", seed.Room.ToString(), seed.Catechist.ToString());
        Assert.Contains(fixture.WriteSignals, signal => signal.SqlErrorNumber == 547);
        Assert.Equal(before, await FeatureTestApi.SnapshotAsync(client, FeatureTestApi.Assignments(seed.Year)));
        using var verify = CatalogApiFactory.OpenCatalogConnection(fixture);
        Assert.Equal(0, FeatureSql.Count(verify, "SELECT COUNT(*) FROM CatechistAssignments"));
        Assert.Equal(1, RowCount(fixture, "Classrooms", seed.Room));
        Assert.Equal(1, RowCount(fixture, "Catechists", seed.Catechist));
    }

    // ---- CAC-R1-001: constraint identity with embedded quote and punctuation framing ---------------------------

    [Fact]
    public async Task Unique_constraint_whose_name_embeds_the_pair_key_and_quote_framing_returns_a_safe_server_error()
    {
        using var fixture = new CatalogApiFactory(recordSqlExceptions: true);
        using var client = fixture.CreateAuthorizedClient();
        var seed = await SeedAsync(client);
        await FeatureTestApi.AddAssignmentAsync(client, seed.Year, seed.Room, seed.Catechist);
        using (var db = CatalogApiFactory.OpenCatalogConnection(fixture))
        {
            FeatureSql.Execute(db,
                "ALTER TABLE CatechistAssignments ADD CONSTRAINT [PK_CatechistAssignments'. FixtureOnly] UNIQUE (CatechistId)");
        }

        var before = await FeatureTestApi.SnapshotAsync(client, FeatureTestApi.Assignments(seed.Year));
        using var response = await client.PostAsJsonAsync(FeatureTestApi.Assignments(seed.Year),
            new { classroomId = seed.Room2, catechistId = seed.Catechist });

        await FeatureTestApi.AssertProblemAsync(response, HttpStatusCode.InternalServerError, "server_error", null,
            "FixtureOnly", "Violation", "duplicate key", "CatechistAssignments", seed.Room2.ToString(), seed.Catechist.ToString());
        Assert.Contains(fixture.WriteSignals, signal => signal.SqlErrorNumber == 2627);
        Assert.Equal(before, await FeatureTestApi.SnapshotAsync(client, FeatureTestApi.Assignments(seed.Year)));
        using var verify = CatalogApiFactory.OpenCatalogConnection(fixture);
        Assert.Equal([$"{seed.Room}|{seed.Catechist}".ToUpperInvariant()], FeatureSql.Rows(verify,
            "SELECT UPPER(CONVERT(varchar(36), ClassroomId) + '|' + CONVERT(varchar(36), CatechistId)) FROM CatechistAssignments"));
    }

    [Fact]
    public async Task Foreign_key_whose_name_embeds_the_classroom_key_and_quote_framing_returns_a_safe_server_error()
    {
        using var fixture = new CatalogApiFactory(recordSqlExceptions: true);
        using var client = fixture.CreateAuthorizedClient();
        var seed = await SeedAsync(client);
        using (var db = CatalogApiFactory.OpenCatalogConnection(fixture))
        {
            FeatureSql.Execute(db, "CREATE TABLE FixtureOnlyParents (Id uniqueidentifier NOT NULL PRIMARY KEY)");
            FeatureSql.Execute(db, """
                ALTER TABLE CatechistAssignments WITH NOCHECK
                ADD CONSTRAINT [FK_CatechistAssignments_Classrooms_ClassroomId". FixtureOnly]
                FOREIGN KEY (ClassroomId) REFERENCES FixtureOnlyParents (Id)
                """);
        }

        var before = await FeatureTestApi.SnapshotAsync(client, FeatureTestApi.Assignments(seed.Year));
        using var response = await client.PostAsJsonAsync(FeatureTestApi.Assignments(seed.Year),
            new { classroomId = seed.Room, catechistId = seed.Catechist });

        await FeatureTestApi.AssertProblemAsync(response, HttpStatusCode.InternalServerError, "server_error", null,
            "FixtureOnly", "conflicted", "FOREIGN KEY", "CatechistAssignments", seed.Room.ToString(), seed.Catechist.ToString());
        Assert.Contains(fixture.WriteSignals, signal => signal.SqlErrorNumber == 547);
        Assert.Equal(before, await FeatureTestApi.SnapshotAsync(client, FeatureTestApi.Assignments(seed.Year)));
        using var verify = CatalogApiFactory.OpenCatalogConnection(fixture);
        Assert.Equal(0, FeatureSql.Count(verify, "SELECT COUNT(*) FROM CatechistAssignments"));
        Assert.Equal(1, RowCount(fixture, "Classrooms", seed.Room));
        Assert.Equal(1, RowCount(fixture, "Catechists", seed.Catechist));
    }

    // ---- CAC-R2-001: known mappings under a configured non-English SQL session -------------------------------

    [Theory]
    [InlineData("duplicate-pair")]
    [InlineData("insert-classroom")]
    [InlineData("insert-catechist")]
    [InlineData("delete-classroom")]
    [InlineData("delete-catechist")]
    [InlineData("delete-year")]
    [InlineData("delete-division")]
    public async Task Known_conflicts_keep_their_catalog_outcome_in_a_french_configured_sql_session(string scenario)
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        using var fixture = new CatalogApiFactory(
            database: owner,
            recordSqlExceptions: true,
            extraConfiguration: new Dictionary<string, string?>
            {
                ["ConnectionStrings:Catalog"] = owner.ConnectionString + ";Current Language=French"
            });
        var hook = new SaveHookInterceptor();
        using var host = HostWith(fixture, hook);
        using var client = fixture.CreateAuthorizedClient(host);
        var seed = await SeedAsync(client);
        var spareYear = await FeatureTestApi.CreateYearAsync(client, 2027);
        var spareDivision = await FeatureTestApi.CreateDivisionAsync(client, "Secondary");

        const string insertPair = """
            INSERT INTO CatechistAssignments (ClassroomId, CatechistId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES (@room, @catechist, 'Active', SYSUTCDATETIME(), SYSUTCDATETIME(), 'fixture', 'fixture')
            """;
        const string insertClassroom = """
            INSERT INTO Classrooms (Id, AcademicYearId, ClassCode, ClassCodeKey, Name, DivisionId, Status,
                CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES (NEWID(), @year, 'Z1', 0x5A31, 'Z', @division, 'Active',
                SYSUTCDATETIME(), SYSUTCDATETIME(), 'fixture', 'fixture')
            """;
        (string Method, string Path, object? Body, string Sql, (string Name, object? Value)[] Args,
            HttpStatusCode Status, string Code, string? Field, int Pairs, string? Table, Guid Id, int Remaining) plan = scenario switch
        {
            "duplicate-pair" => ("POST", FeatureTestApi.Assignments(seed.Year),
                new { classroomId = seed.Room, catechistId = seed.Catechist }, insertPair,
                [("@room", seed.Room), ("@catechist", seed.Catechist)],
                HttpStatusCode.Conflict, "duplicate_assignment", null, 1, null, Guid.Empty, 0),
            "insert-classroom" => ("POST", FeatureTestApi.Assignments(seed.Year),
                new { classroomId = seed.Room, catechistId = seed.Catechist },
                "DELETE FROM Classrooms WHERE Id = @id", [("@id", seed.Room)],
                HttpStatusCode.BadRequest, "validation_failed", "classroomId", 0, "Classrooms", seed.Room, 0),
            "insert-catechist" => ("POST", FeatureTestApi.Assignments(seed.Year),
                new { classroomId = seed.Room, catechistId = seed.Catechist },
                "DELETE FROM Catechists WHERE Id = @id", [("@id", seed.Catechist)],
                HttpStatusCode.BadRequest, "validation_failed", "catechistId", 0, "Catechists", seed.Catechist, 0),
            "delete-classroom" => ("DELETE", $"{FeatureTestApi.Classrooms}/{seed.Room}", null, insertPair,
                [("@room", seed.Room), ("@catechist", seed.Catechist)],
                HttpStatusCode.Conflict, "resource_in_use", null, 1, "Classrooms", seed.Room, 1),
            "delete-catechist" => ("DELETE", $"{FeatureTestApi.Catechists}/{seed.Catechist}", null, insertPair,
                [("@room", seed.Room), ("@catechist", seed.Catechist)],
                HttpStatusCode.Conflict, "resource_in_use", null, 1, "Catechists", seed.Catechist, 1),
            "delete-year" => ("DELETE", $"{FeatureTestApi.Years}/{spareYear}", null, insertClassroom,
                [("@year", spareYear), ("@division", seed.Division)],
                HttpStatusCode.Conflict, "resource_in_use", null, 0, "AcademicYears", spareYear, 1),
            "delete-division" => ("DELETE", $"{FeatureTestApi.Divisions}/{spareDivision}", null, insertClassroom,
                [("@year", seed.Year), ("@division", spareDivision)],
                HttpStatusCode.Conflict, "resource_in_use", null, 0, "Divisions", spareDivision, 1),
            _ => throw new ArgumentOutOfRangeException(nameof(scenario))
        };

        // Establish French as a real initial connection language with the same configured string (fixture-only).
        using (var probe = new SqlConnection(owner.ConnectionString + ";Current Language=French"))
        {
            probe.Open();
            using var command = probe.CreateCommand();
            command.CommandText = "SELECT @@LANGUAGE";
            Assert.StartsWith("Fran", Convert.ToString(command.ExecuteScalar()) ?? "", StringComparison.OrdinalIgnoreCase);
        }

        hook.ArmBefore(async (context, _) =>
        {
            await FeatureSql.ExecuteIndependentAsync(fixture.CatalogConnectionString, plan.Sql, plan.Args);
        });

        using var request = new HttpRequestMessage(new HttpMethod(plan.Method), plan.Path);
        if (plan.Body is not null)
            request.Content = JsonContent.Create(plan.Body);
        using var response = await client.SendAsync(request);

        // The provider raised the signal and the catalog outcome is preserved.
        await FeatureTestApi.AssertProblemAsync(response, plan.Status, plan.Code, plan.Field);
        Assert.Contains(fixture.WriteSignals,
            signal => signal.SqlErrorNumber == (scenario == "duplicate-pair" ? 2627 : 547));
        Assert.Equal(plan.Pairs, PairCount(fixture));
        if (plan.Table is not null)
            Assert.Equal(plan.Remaining, RowCount(fixture, plan.Table, plan.Id));
    }

    // ---- CL-01 -----------------------------------------------------------------------------------------------

    [Fact]
    public async Task Cancelled_assignment_write_after_save_before_commit_rolls_back_and_releases_the_writer_gate()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        using var fixtureA = new CatalogApiFactory(database: owner);
        using var fixtureB = new CatalogApiFactory(database: owner);
        var hook = new SaveHookInterceptor();
        var probe = new RequestProbe();
        using var hostA = HostWith(fixtureA, hook, probe);
        using var clientA = fixtureA.CreateAuthorizedClient(hostA, "cancelled-writer");
        using var clientB = fixtureB.CreateAuthorizedClient("retry-writer");
        var seed = await SeedAsync(clientA);
        var gate = new PauseGate();
        hook.ArmAfter(gate.Hook);
        probe.Arm();
        using var cts = new CancellationTokenSource();
        using var request = new HttpRequestMessage(HttpMethod.Post, FeatureTestApi.Assignments(seed.Year))
        {
            Content = JsonContent.Create(new { classroomId = seed.Room, catechistId = seed.Catechist })
        };
        var sending = clientA.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cts.Token);
        try
        {
            await gate.Reached.Task.WaitAsync(TimeSpan.FromSeconds(30));
            var aborted = await probe.Aborted.Task.WaitAsync(TimeSpan.FromSeconds(10));
            cts.Cancel();
            await Assert.ThrowsAnyAsync<OperationCanceledException>(() => sending);
            await WaitUntilAsync(() => aborted.IsCancellationRequested, TimeSpan.FromSeconds(10));
        }
        finally
        {
            gate.Release.TrySetResult();
        }

        await probe.Completed.Task.WaitAsync(TimeSpan.FromSeconds(30));
        using (var independent = new SqlConnection(owner.ConnectionString))
        {
            independent.Open();
            Assert.Equal(0, FeatureSql.Count(independent, "SELECT COUNT(*) FROM CatechistAssignments"));
        }

        using var retry = await clientB.PostAsJsonAsync(FeatureTestApi.Assignments(seed.Year),
            new { classroomId = seed.Room, catechistId = seed.Catechist });

        Assert.Equal(HttpStatusCode.NoContent, retry.StatusCode);
        using var verify = new SqlConnection(owner.ConnectionString);
        verify.Open();
        Assert.Equal(1, FeatureSql.Count(verify, "SELECT COUNT(*) FROM CatechistAssignments"));
    }

    // ---- TC-07: unexpected failure rolls back -------------------------------------------------------------------

    [Theory]
    [InlineData("assignment")]
    [InlineData("child")]
    [InlineData("catechist")]
    public async Task Unexpected_failure_after_save_before_commit_rolls_back_hides_details_and_releases_the_gate(string target)
    {
        using var fixture = new CatalogApiFactory();
        var hook = new SaveHookInterceptor();
        using var host = HostWith(fixture, hook);
        using var client = fixture.CreateAuthorizedClient(host);
        var seed = await SeedAsync(client);
        Func<Task<HttpResponseMessage>> send = target switch
        {
            "assignment" => () => client.PostAsJsonAsync(FeatureTestApi.Assignments(seed.Year),
                new { classroomId = seed.Room, catechistId = seed.Catechist }),
            "child" => () => client.PostAsJsonAsync(FeatureTestApi.Children, FeatureTestApi.PersonBody("children", given: "Rolled back")),
            _ => () => client.PostAsJsonAsync(FeatureTestApi.Catechists, FeatureTestApi.PersonBody("catechists", given: "Rolled back"))
        };
        var baselineCatechists = 1;
        hook.ArmAfter(_ => Task.FromException(new InvalidOperationException("Private hook failure SELECT secret")));

        using (var failed = await send())
        {
            await FeatureTestApi.AssertProblemAsync(failed, HttpStatusCode.InternalServerError, "server_error", null,
                "Private hook failure", "SELECT", "secret", "Rolled back");
        }

        using (var db = CatalogApiFactory.OpenCatalogConnection(fixture))
        {
            Assert.Equal(0, FeatureSql.Count(db, "SELECT COUNT(*) FROM CatechistAssignments"));
            Assert.Equal(0, FeatureSql.Count(db, "SELECT COUNT(*) FROM Children"));
            Assert.Equal(baselineCatechists, FeatureSql.Count(db, "SELECT COUNT(*) FROM Catechists"));
        }

        using var retry = await send();
        Assert.Equal(target == "assignment" ? HttpStatusCode.NoContent : HttpStatusCode.Created, retry.StatusCode);
    }

    // ---- TC-05, TC-07: cross-host concurrency --------------------------------------------------------------------

    [Fact]
    public async Task Simultaneous_duplicate_adds_from_two_hosts_commit_exactly_one_pair()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        using var firstHost = new CatalogApiFactory(database: owner);
        using var secondHost = new CatalogApiFactory(database: owner);
        using var first = firstHost.CreateAuthorizedClient("first-writer");
        using var second = secondHost.CreateAuthorizedClient("second-writer");
        var seed = await SeedAsync(first);
        var body = new { classroomId = seed.Room, catechistId = seed.Catechist };

        var (firstResponse, secondResponse) = await FeatureTestApi.RaceAsync(
            () => first.PostAsJsonAsync(FeatureTestApi.Assignments(seed.Year), body),
            () => second.PostAsJsonAsync(FeatureTestApi.Assignments(seed.Year), body));
        using var firstResult = firstResponse;
        using var secondResult = secondResponse;

        var statuses = new[] { firstResult.StatusCode, secondResult.StatusCode }.OrderBy(status => (int)status).ToArray();
        Assert.Equal([HttpStatusCode.NoContent, HttpStatusCode.Conflict], statuses);
        var loser = firstResult.StatusCode == HttpStatusCode.Conflict ? firstResult : secondResult;
        await FeatureTestApi.AssertProblemAsync(loser, HttpStatusCode.Conflict, "duplicate_assignment");
        using var db = new SqlConnection(owner.ConnectionString);
        db.Open();
        Assert.Equal(1, FeatureSql.Count(db, "SELECT COUNT(*) FROM CatechistAssignments"));
    }

    [Theory]
    [InlineData("classroom", "assignment-first")]
    [InlineData("classroom", "delete-first")]
    [InlineData("catechist", "assignment-first")]
    [InlineData("catechist", "delete-first")]
    public async Task Parent_delete_and_assignment_add_serialize_through_the_writer_gate_in_both_orders(
        string parent, string order)
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        using var fixtureA = new CatalogApiFactory(database: owner);
        using var fixtureB = new CatalogApiFactory(database: owner);
        var hook = new SaveHookInterceptor();
        using var hostA = HostWith(fixtureA, hook);
        using var clientA = fixtureA.CreateAuthorizedClient(hostA, "paused-writer");
        using var clientB = fixtureB.CreateAuthorizedClient("waiting-writer");
        var seed = await SeedAsync(clientA);
        var parentPath = parent == "classroom"
            ? $"{FeatureTestApi.Classrooms}/{seed.Room}"
            : $"{FeatureTestApi.Catechists}/{seed.Catechist}";
        var body = new { classroomId = seed.Room, catechistId = seed.Catechist };
        Task<HttpResponseMessage> AddPair(HttpClient client) => client.PostAsJsonAsync(FeatureTestApi.Assignments(seed.Year), body);
        Task<HttpResponseMessage> DeleteParent(HttpClient client) => client.DeleteAsync(parentPath);
        var assignmentFirst = order == "assignment-first";
        var gate = new PauseGate();
        hook.ArmAfter(gate.Hook);

        var pausedTask = assignmentFirst ? AddPair(clientA) : DeleteParent(clientA);
        Task<HttpResponseMessage> waitingTask;
        try
        {
            var session = await gate.Reached.Task.WaitAsync(TimeSpan.FromSeconds(30));
            waitingTask = Task.Run(() => assignmentFirst ? DeleteParent(clientB) : AddPair(clientB));
            using var observer = CatalogApiFactory.OpenMasterConnection();
            await CatalogSql.WaitUntilBlockedBySessionAsync(observer, session, owner.DatabaseName, TimeSpan.FromSeconds(4));
        }
        finally
        {
            gate.Release.TrySetResult();
        }

        using var paused = await pausedTask.WaitAsync(TimeSpan.FromSeconds(30));
        using var waiting = await waitingTask.WaitAsync(TimeSpan.FromSeconds(30));

        using var db = new SqlConnection(owner.ConnectionString);
        db.Open();
        var parentTable = parent == "classroom" ? "Classrooms" : "Catechists";
        var parentId = parent == "classroom" ? seed.Room : seed.Catechist;
        if (assignmentFirst)
        {
            Assert.Equal(HttpStatusCode.NoContent, paused.StatusCode);
            await FeatureTestApi.AssertProblemAsync(waiting, HttpStatusCode.Conflict, "resource_in_use");
            Assert.Equal(1, FeatureSql.Count(db, "SELECT COUNT(*) FROM CatechistAssignments"));
            Assert.Equal(1, FeatureSql.Count(db, $"SELECT COUNT(*) FROM [{parentTable}] WHERE Id = @id", ("@id", parentId)));
        }
        else
        {
            Assert.Equal(HttpStatusCode.NoContent, paused.StatusCode);
            await FeatureTestApi.AssertProblemAsync(waiting, HttpStatusCode.BadRequest, "validation_failed",
                parent == "classroom" ? "classroomId" : "catechistId");
            Assert.Equal(0, FeatureSql.Count(db, "SELECT COUNT(*) FROM CatechistAssignments"));
            Assert.Equal(0, FeatureSql.Count(db, $"SELECT COUNT(*) FROM [{parentTable}] WHERE Id = @id", ("@id", parentId)));
        }
    }

    // ---- helpers -----------------------------------------------------------------------------------------------

    private static async Task WaitUntilAsync(Func<bool> condition, TimeSpan timeout)
    {
        var deadline = DateTime.UtcNow + timeout;
        while (!condition())
        {
            if (DateTime.UtcNow > deadline)
                throw new TimeoutException("The expected server state was not reached.");
            await Task.Delay(25);
        }
    }

    private sealed record Audit(string Status, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt, string CreatedBy, string UpdatedBy);

    private static Audit AssertInsertAudit(SqlConnection db, string table, DateTimeOffset before, DateTimeOffset after, string expectedActor)
    {
        var audit = ReadAudit(db, table);
        Assert.Equal("Active", audit.Status);
        Assert.Equal(expectedActor, audit.CreatedBy);
        Assert.Equal(audit.CreatedBy, audit.UpdatedBy);
        Assert.Equal(audit.CreatedAt, audit.UpdatedAt);
        Assert.Equal(TimeSpan.Zero, audit.CreatedAt.Offset);
        Assert.InRange(audit.CreatedAt, before, after);
        return audit;
    }

    private static void AssertUpdateAudit(SqlConnection db, string table, Audit insert, DateTimeOffset before, DateTimeOffset after, string expectedActor)
    {
        var audit = ReadAudit(db, table);
        Assert.Equal("Active", audit.Status);
        Assert.Equal(insert.CreatedAt, audit.CreatedAt);
        Assert.Equal(insert.CreatedBy, audit.CreatedBy);
        Assert.Equal(expectedActor, audit.UpdatedBy);
        Assert.InRange(audit.UpdatedAt, before, after);
        Assert.True(audit.UpdatedAt > insert.UpdatedAt);
    }

    private static Audit ReadAudit(SqlConnection db, string table)
    {
        using var command = db.CreateCommand();
        command.CommandText = $"SELECT Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy FROM [{table}]";
        using var reader = command.ExecuteReader();
        Assert.True(reader.Read());
        var audit = new Audit(
            reader.GetString(0),
            new DateTimeOffset(DateTime.SpecifyKind(reader.GetDateTime(1), DateTimeKind.Utc)),
            new DateTimeOffset(DateTime.SpecifyKind(reader.GetDateTime(2), DateTimeKind.Utc)),
            reader.GetString(3),
            reader.GetString(4));
        Assert.False(reader.Read());
        return audit;
    }
}
