using System.Data;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class CurrentAcademicYearMigrationTests
{
    internal const string Migration = "20261227000000_AddCurrentAcademicYear";
    private const string Predecessor = "20261221000000_AddLessonSchedules";
    private const string Years = "/api/catalog/academic-years";
    private const string CurrentYear = "/api/catalog/academic-years/current";

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Startup_applies_current_academic_year_migration_preserves_data_and_enforces_filtered_unique_index(
        bool upgrade)
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        var seededYearOne = Guid.Parse("11111111-1111-4111-8111-111111111111");
        var seededYearTwo = Guid.Parse("22222222-2222-4222-8222-222222222222");
        var seededDivision = Guid.Parse("33333333-3333-4333-8333-333333333333");
        var seededClassroom = Guid.Parse("44444444-4444-4444-8444-444444444444");
        var seededCatechist = Guid.Parse("55555555-5555-4555-8555-555555555555");
        var yearOneCreated = new DateTime(2025, 08, 15, 10, 11, 12, DateTimeKind.Utc);
        var yearOneUpdated = new DateTime(2025, 08, 16, 11, 12, 13, DateTimeKind.Utc);
        var yearTwoCreated = new DateTime(2026, 08, 15, 14, 15, 16, DateTimeKind.Utc);
        var yearTwoUpdated = new DateTime(2026, 08, 16, 15, 16, 17, DateTimeKind.Utc);

        if (upgrade)
        {
            owner.EnsureReadCommittedSnapshotEnabled();
            var options = new DbContextOptionsBuilder<CatalogDbContext>().UseSqlServer(owner.ConnectionString).Options;
            await using (var prior = new CatalogDbContext(options))
                await prior.GetService<IMigrator>().MigrateAsync(Predecessor);

            await using var legacy = new SqlConnection(owner.ConnectionString);
            await legacy.OpenAsync();
            InsertPreUpgradeYear(legacy, seededYearOne, "2025-2026", "2025-09-01", "2026-08-31", yearOneCreated, yearOneUpdated, "legacy-creator-1", "legacy-editor-1");
            InsertPreUpgradeYear(legacy, seededYearTwo, "2026-2027", "2026-09-01", "2027-08-31", yearTwoCreated, yearTwoUpdated, "legacy-creator-2", "legacy-editor-2");
            InsertDivision(legacy, seededDivision, "Legacy Division");
            InsertClassroom(legacy, seededClassroom, seededYearOne, "L101", "Legacy Room", seededDivision);
            InsertCatechist(legacy, seededCatechist, "Legacy", "Catechist", "1990-05-01");
            InsertAssignment(legacy, seededClassroom, seededCatechist);
        }

        using var factory = new CatalogApiFactory(database: owner);
        using var client = factory.CreateAuthorizedClient();

        using var listResponse = await client.GetAsync(Years);
        Assert.Equal(HttpStatusCode.OK, listResponse.StatusCode);
        var listed = (await listResponse.Content.ReadFromJsonAsync<JsonElement>()).EnumerateArray().ToArray();

        using var db = OpenCatalogConnection(factory);
        var history = CatalogSql.ReadStrings(db, "SELECT MigrationId FROM __EFMigrationsHistory ORDER BY MigrationId");
        Assert.Equal(
            [Predecessor, "20261226000000_AddAccessSessionRenewal", "20261227000000_AddAccessLoginAttempts",
                "20261227000000_AddAccountCatechistLinks", Migration],
            history.SkipWhile(id => id != Predecessor).Take(5));

        // Verify IsCurrent column: non-null bit with default 0.
        Assert.Equal(
            ["bit:0:((0))"],
            CatalogSql.ReadStrings(db, """
                SELECT CONCAT(TYPE_NAME(c.user_type_id), ':', c.is_nullable, ':', dc.definition)
                FROM sys.columns AS c
                INNER JOIN sys.tables AS t ON t.object_id = c.object_id
                INNER JOIN sys.default_constraints AS dc ON dc.parent_object_id = c.object_id AND dc.parent_column_id = c.column_id
                WHERE t.name = 'AcademicYears' AND c.name = 'IsCurrent'
                """));

        // Verify unique filtered index UX_AcademicYears_IsCurrent on [IsCurrent] = 1.
        var indexInfo = Assert.Single(CatalogSql.ReadStrings(db, """
            SELECT CONCAT(i.name, ':', i.is_unique, ':', i.has_filter, ':', REPLACE(REPLACE(REPLACE(i.filter_definition, '(', ''), ')', ''), ' ', ''))
            FROM sys.indexes AS i
            INNER JOIN sys.tables AS t ON t.object_id = i.object_id
            WHERE t.name = 'AcademicYears' AND i.name = 'UX_AcademicYears_IsCurrent'
            """));
        Assert.Equal("UX_AcademicYears_IsCurrent:1:1:[IsCurrent]=1", indexInfo);
        Assert.Equal(
            ["IsCurrent"],
            CatalogSql.ReadStrings(db, """
                SELECT c.name
                FROM sys.indexes AS i
                INNER JOIN sys.index_columns AS ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id AND ic.key_ordinal > 0
                INNER JOIN sys.columns AS c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
                WHERE i.object_id = OBJECT_ID('dbo.AcademicYears') AND i.name = 'UX_AcademicYears_IsCurrent'
                ORDER BY ic.key_ordinal
                """));

        // Verify existing constraints, trigger, foreign keys, and RCSI remain intact.
        Assert.Equal(["1"], CatalogSql.ReadStrings(db, """
            SELECT CONVERT(int, is_read_committed_snapshot_on) FROM sys.databases WHERE database_id = DB_ID()
            """));
        Assert.Contains("TR_AcademicYears_NameKey", CatalogSql.ReadStrings(db, """
            SELECT name FROM sys.triggers WHERE parent_id = OBJECT_ID('dbo.AcademicYears')
            """));
        Assert.Contains("CK_AcademicYears_DateRange", CatalogSql.ReadStrings(db, """
            SELECT name FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID('dbo.AcademicYears')
            """));
        Assert.Equal(["FK_Classrooms_AcademicYears_AcademicYearId:NO_ACTION"], CatalogSql.ReadStrings(db, """
            SELECT CONCAT(fk.name COLLATE DATABASE_DEFAULT, ':', fk.delete_referential_action_desc COLLATE DATABASE_DEFAULT)
            FROM sys.foreign_keys AS fk
            WHERE fk.parent_object_id = OBJECT_ID('dbo.Classrooms')
              AND fk.referenced_object_id = OBJECT_ID('dbo.AcademicYears')
            """));

        // Verify current lookup starts unselected with 404 while catalog remains usable.
        using var missingCurrent = await client.GetAsync(CurrentYear);
        await AssertProblemAsync(
            missingCurrent,
            HttpStatusCode.NotFound,
            "current_academic_year_not_selected",
            "Select a current academic year first.");

        if (upgrade)
        {
            Assert.Equal(2, listed.Length);
            Assert.All(listed, item => Assert.False(item.GetProperty("isCurrent").GetBoolean()));
            Assert.Equal(
                [
                    $"{seededYearOne}:2025-2026:0:{yearOneCreated:O}:{yearOneUpdated:O}:legacy-creator-1:legacy-editor-1",
                    $"{seededYearTwo}:2026-2027:0:{yearTwoCreated:O}:{yearTwoUpdated:O}:legacy-creator-2:legacy-editor-2"
                ],
                ReadYearAuditSnapshots(db));
            Assert.Equal(
                [$"{seededClassroom}:{seededYearOne}:L101:{seededDivision}"],
                CatalogSql.ReadStrings(db, "SELECT CONCAT(LOWER(CAST(Id AS NVARCHAR(36))), ':', LOWER(CAST(AcademicYearId AS NVARCHAR(36))), ':', ClassCode, ':', LOWER(CAST(DivisionId AS NVARCHAR(36)))) FROM Classrooms"));
            Assert.Equal(
                [$"{seededClassroom}:{seededCatechist}"],
                CatalogSql.ReadStrings(db, "SELECT CONCAT(LOWER(CAST(ClassroomId AS NVARCHAR(36))), ':', LOWER(CAST(CatechistId AS NVARCHAR(36)))) FROM CatechistAssignments"));
        }
        else
        {
            Assert.Empty(listed);
        }

        // Verify normal app write succeeds with filtered-index session settings.
        using var created = await client.PostAsJsonAsync(
            Years,
            new { name = "2027-2028", startDate = "2027-09-01", endDate = "2028-08-31", isCurrent = true });
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var createdBody = await created.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(createdBody.GetProperty("isCurrent").GetBoolean());

        // Verify SQL Server actually enforces UX_AcademicYears_IsCurrent against a second IsCurrent = 1 row.
        using var secondCurrent = db.CreateCommand();
        secondCurrent.CommandText = """
            INSERT INTO AcademicYears
                (Id, Name, NameKey, StartDate, EndDate, IsCurrent, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES
                (@id, @name, @nameKey, @start, @end, 1, 'Active', SYSUTCDATETIME(), SYSUTCDATETIME(), 'fixture', 'fixture');
            """;
        secondCurrent.Parameters.AddWithValue("@id", Guid.NewGuid());
        secondCurrent.Parameters.AddWithValue("@name", "2028-2029 Duplicate Current");
        secondCurrent.Parameters.Add("@nameKey", SqlDbType.VarBinary, -1).Value =
            CatalogTestKeyEncoding.EncodeLogical("2028-2029 Duplicate Current");
        secondCurrent.Parameters.AddWithValue("@start", "2028-09-01");
        secondCurrent.Parameters.AddWithValue("@end", "2029-08-31");
        var duplicateCurrentError = Assert.Throws<SqlException>(() => secondCurrent.ExecuteNonQuery());
        Assert.Equal(2601, duplicateCurrentError.Number);
        Assert.Contains("UX_AcademicYears_IsCurrent", duplicateCurrentError.Message, StringComparison.Ordinal);

        // Multiple non-current rows (IsCurrent = 0) are still allowed by the filtered index.
        using var nonCurrent = db.CreateCommand();
        nonCurrent.CommandText = """
            INSERT INTO AcademicYears
                (Id, Name, NameKey, StartDate, EndDate, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES
                (@id, @name, @nameKey, @start, @end, 'Active', SYSUTCDATETIME(), SYSUTCDATETIME(), 'fixture', 'fixture');
            """;
        nonCurrent.Parameters.AddWithValue("@id", Guid.NewGuid());
        nonCurrent.Parameters.AddWithValue("@name", "2029-2030 Default NonCurrent");
        nonCurrent.Parameters.Add("@nameKey", SqlDbType.VarBinary, -1).Value =
            CatalogTestKeyEncoding.EncodeLogical("2029-2030 Default NonCurrent");
        nonCurrent.Parameters.AddWithValue("@start", "2029-09-01");
        nonCurrent.Parameters.AddWithValue("@end", "2030-08-31");
        Assert.Equal(1, nonCurrent.ExecuteNonQuery());
        Assert.Equal(["1"], CatalogSql.ReadStrings(db, "SELECT COUNT(*) FROM AcademicYears WHERE IsCurrent = 1"));
    }

    [Fact]
    public async Task Downgrade_to_lesson_schedules_removes_index_and_column_while_preserving_data_and_relationships()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        Guid yearId;
        Guid divisionId;
        Guid classroomId;
        Guid catechistId;

        using (var factory = new CatalogApiFactory(database: owner))
        using (var client = factory.CreateAuthorizedClient())
        {
            using var createYear = await client.PostAsJsonAsync(
                Years,
                new { name = "2026-2027", startDate = "2026-09-01", endDate = "2027-08-31", isCurrent = true });
            Assert.Equal(HttpStatusCode.Created, createYear.StatusCode);
            yearId = (await createYear.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();

            divisionId = await FeatureTestApi.CreateDivisionAsync(client, "Downgrade Division");
            classroomId = await FeatureTestApi.CreateClassroomAsync(client, yearId, "DG1", divisionId);
            catechistId = await FeatureTestApi.CreatePersonIdAsync(client, "catechists", "Downgrade Catechist");
            await FeatureTestApi.AddAssignmentAsync(client, yearId, classroomId, catechistId);
        }

        var options = new DbContextOptionsBuilder<CatalogDbContext>().UseSqlServer(owner.ConnectionString).Options;
        await using (var context = new CatalogDbContext(options))
            await context.GetService<IMigrator>().MigrateAsync(Predecessor);

        await using var db = new SqlConnection(owner.ConnectionString);
        await db.OpenAsync();
        var history = CatalogSql.ReadStrings(db, "SELECT MigrationId FROM __EFMigrationsHistory ORDER BY MigrationId");
        Assert.DoesNotContain(Migration, history);
        Assert.Equal(Predecessor, history.Last());

        Assert.Empty(CatalogSql.ReadStrings(db, """
            SELECT i.name FROM sys.indexes AS i
            WHERE i.object_id = OBJECT_ID('dbo.AcademicYears') AND i.name = 'UX_AcademicYears_IsCurrent'
            """));
        Assert.Empty(CatalogSql.ReadStrings(db, """
            SELECT c.name FROM sys.columns AS c
            WHERE c.object_id = OBJECT_ID('dbo.AcademicYears') AND c.name = 'IsCurrent'
            """));
        Assert.Equal([$"{yearId}:2026-2027"], CatalogSql.ReadStrings(db, "SELECT CONCAT(LOWER(CAST(Id AS NVARCHAR(36))), ':', Name) FROM AcademicYears"));
        Assert.Equal([$"{classroomId}:{yearId}:DG1"], CatalogSql.ReadStrings(db, "SELECT CONCAT(LOWER(CAST(Id AS NVARCHAR(36))), ':', LOWER(CAST(AcademicYearId AS NVARCHAR(36))), ':', ClassCode) FROM Classrooms"));
        Assert.Equal([$"{classroomId}:{catechistId}"], CatalogSql.ReadStrings(db, "SELECT CONCAT(LOWER(CAST(ClassroomId AS NVARCHAR(36))), ':', LOWER(CAST(CatechistId AS NVARCHAR(36)))) FROM CatechistAssignments"));
        Assert.Contains("TR_AcademicYears_NameKey", CatalogSql.ReadStrings(db, """
            SELECT name FROM sys.triggers WHERE parent_id = OBJECT_ID('dbo.AcademicYears')
            """));
        Assert.Contains("CK_AcademicYears_DateRange", CatalogSql.ReadStrings(db, """
            SELECT name FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID('dbo.AcademicYears')
            """));
        Assert.Equal(["FK_Classrooms_AcademicYears_AcademicYearId:NO_ACTION"], CatalogSql.ReadStrings(db, """
            SELECT CONCAT(fk.name COLLATE DATABASE_DEFAULT, ':', fk.delete_referential_action_desc COLLATE DATABASE_DEFAULT)
            FROM sys.foreign_keys AS fk
            WHERE fk.parent_object_id = OBJECT_ID('dbo.Classrooms')
              AND fk.referenced_object_id = OBJECT_ID('dbo.AcademicYears')
            """));
    }

    private static List<string> ReadYearAuditSnapshots(SqlConnection db)
    {
        using var command = db.CreateCommand();
        command.CommandText = """
            SELECT Id, Name, IsCurrent, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy
            FROM AcademicYears
            ORDER BY StartDate
            """;
        using var reader = command.ExecuteReader();
        var rows = new List<string>();
        while (reader.Read())
        {
            var created = DateTime.SpecifyKind(reader.GetDateTime(3), DateTimeKind.Utc);
            var updated = DateTime.SpecifyKind(reader.GetDateTime(4), DateTimeKind.Utc);
            rows.Add($"{reader.GetGuid(0)}:{reader.GetString(1)}:{(reader.GetBoolean(2) ? 1 : 0)}:{created:O}:{updated:O}:{reader.GetString(5)}:{reader.GetString(6)}");
        }
        return rows;
    }

    private static void InsertPreUpgradeYear(
        SqlConnection db, Guid id, string name, string startDate, string endDate,
        DateTime createdAt, DateTime updatedAt, string createdBy, string updatedBy)
    {
        using var command = db.CreateCommand();
        command.CommandText = """
            INSERT INTO AcademicYears
                (Id, Name, NameKey, StartDate, EndDate, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES
                (@id, @name, @nameKey, @start, @end, 'Active', @createdAt, @updatedAt, @createdBy, @updatedBy);
            """;
        command.Parameters.AddWithValue("@id", id);
        command.Parameters.AddWithValue("@name", name);
        command.Parameters.Add("@nameKey", SqlDbType.VarBinary, -1).Value = CatalogTestKeyEncoding.EncodeLogical(name);
        command.Parameters.AddWithValue("@start", startDate);
        command.Parameters.AddWithValue("@end", endDate);
        command.Parameters.AddWithValue("@createdAt", createdAt);
        command.Parameters.AddWithValue("@updatedAt", updatedAt);
        command.Parameters.AddWithValue("@createdBy", createdBy);
        command.Parameters.AddWithValue("@updatedBy", updatedBy);
        command.ExecuteNonQuery();
    }

    private static void InsertDivision(SqlConnection db, Guid id, string name)
    {
        using var command = db.CreateCommand();
        command.CommandText = """
            INSERT INTO Divisions (Id, Name, NameKey, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES (@id, @name, @nameKey, 'Active', SYSUTCDATETIME(), SYSUTCDATETIME(), 'fixture', 'fixture');
            """;
        command.Parameters.AddWithValue("@id", id);
        command.Parameters.AddWithValue("@name", name);
        command.Parameters.Add("@nameKey", SqlDbType.VarBinary, -1).Value = CatalogTestKeyEncoding.EncodeLogical(name);
        command.ExecuteNonQuery();
    }

    private static void InsertClassroom(
        SqlConnection db, Guid id, Guid yearId, string code, string name, Guid divisionId)
    {
        using var command = db.CreateCommand();
        command.CommandText = """
            INSERT INTO Classrooms
                (Id, AcademicYearId, ClassCode, ClassCodeKey, Name, DivisionId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES
                (@id, @yearId, @code, @codeKey, @name, @divisionId, 'Active', SYSUTCDATETIME(), SYSUTCDATETIME(), 'fixture', 'fixture');
            """;
        command.Parameters.AddWithValue("@id", id);
        command.Parameters.AddWithValue("@yearId", yearId);
        command.Parameters.AddWithValue("@code", code);
        command.Parameters.Add("@codeKey", SqlDbType.VarBinary, -1).Value = CatalogTestKeyEncoding.EncodeLogical(code);
        command.Parameters.AddWithValue("@name", name);
        command.Parameters.AddWithValue("@divisionId", divisionId);
        command.ExecuteNonQuery();
    }

    private static void InsertCatechist(SqlConnection db, Guid id, string surname, string given, string dob)
    {
        using var command = db.CreateCommand();
        command.CommandText = """
            INSERT INTO Catechists
                (Id, SurnameAndMiddleName, GivenName, DateOfBirth, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES
                (@id, @surname, @given, @dob, 'Active', SYSUTCDATETIME(), SYSUTCDATETIME(), 'fixture', 'fixture');
            """;
        command.Parameters.AddWithValue("@id", id);
        command.Parameters.AddWithValue("@surname", surname);
        command.Parameters.AddWithValue("@given", given);
        command.Parameters.AddWithValue("@dob", dob);
        command.ExecuteNonQuery();
    }

    private static void InsertAssignment(SqlConnection db, Guid classroomId, Guid catechistId)
    {
        using var command = db.CreateCommand();
        command.CommandText = """
            INSERT INTO CatechistAssignments
                (ClassroomId, CatechistId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES
                (@classroomId, @catechistId, 'Active', SYSUTCDATETIME(), SYSUTCDATETIME(), 'fixture', 'fixture');
            """;
        command.Parameters.AddWithValue("@classroomId", classroomId);
        command.Parameters.AddWithValue("@catechistId", catechistId);
        command.ExecuteNonQuery();
    }

    private static async Task AssertProblemAsync(
        HttpResponseMessage response, HttpStatusCode status, string code, string expectedTitle)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal((int)status, problem.GetProperty("status").GetInt32());
        Assert.Equal(code, problem.GetProperty("code").GetString());
        Assert.Equal($"/problems/{code}", problem.GetProperty("type").GetString());
        Assert.Equal(expectedTitle, problem.GetProperty("title").GetString());
        Assert.False(string.IsNullOrWhiteSpace(problem.GetProperty("traceId").GetString()));
    }
}
