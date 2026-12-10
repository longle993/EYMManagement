using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Data.Sqlite;
using Xunit;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class PersistenceTests
{
    private const string Years = "/api/catalog/academic-years";
    private const string Classrooms = "/api/catalog/classrooms";
    private const string Divisions = "/api/catalog/divisions";

    [Fact]
    public async Task StartupAppliesTheInitialMigrationWithRestrictiveForeignKeysAndUniqueKeys()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        await ListAsync<Year>(client, Years);
        using var db = OpenDatabase(factory);

        var migration = Assert.Single(ReadStrings(db, """SELECT "MigrationId" FROM "__EFMigrationsHistory" """));
        Assert.EndsWith("_InitialCatalog", migration);
        Assert.Equal(
            new[] { "AcademicYearId:AcademicYears:Id:RESTRICT", "DivisionId:Divisions:Id:RESTRICT" },
            ReadStrings(db, """
                SELECT "from" || ':' || "table" || ':' || "to" || ':' || "on_delete"
                FROM pragma_foreign_key_list('Classrooms')
                ORDER BY "from"
                """));
        Assert.Equal(
            new[] { "AcademicYearId", "DivisionId" },
            ReadStrings(db, """
                SELECT name FROM pragma_table_info('Classrooms')
                WHERE name IN ('AcademicYearId', 'DivisionId') AND "notnull" = 1
                ORDER BY name
                """));
        AssertUniqueBinaryIndex(db, "AcademicYears", "NameKey:BINARY");
        AssertUniqueBinaryIndex(db, "Divisions", "NameKey:BINARY");
        AssertUniqueBinaryIndex(db, "Classrooms", "AcademicYearId:BINARY,ClassCodeKey:BINARY");
        Assert.Contains(("DivisionId:BINARY", false), Indexes(db, "Classrooms"));
    }

    [Fact]
    public async Task DatesAndNormalizedKeysAreStoredAndSqliteRejectsAReversedRange()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var year = await CreateAsync<Year>(
            client, Years, new YearInput("  Current Year  ", "2026-09-01", "2027-08-31"));
        var division = await CreateAsync<Division>(client, Divisions, new { name = "  Primary Division  " });
        await CreateAsync<Classroom>(
            client, Classrooms, new { academicYearId = year.Id, classCode = "  10a1  ", name = "Room", divisionId = division.Id });
        using var db = OpenDatabase(factory);

        Assert.Equal(
            "Current Year:CURRENT YEAR:2026-09-01:2027-08-31:text:text",
            Assert.Single(ReadStrings(db, """
                SELECT Name || ':' || NameKey || ':' || StartDate || ':' || EndDate ||
                       ':' || typeof(StartDate) || ':' || typeof(EndDate)
                FROM AcademicYears
                """)));
        Assert.Equal(
            "Primary Division:PRIMARY DIVISION",
            Assert.Single(ReadStrings(db, "SELECT Name || ':' || NameKey FROM Divisions")));
        Assert.Equal("10a1:10A1", Assert.Single(ReadStrings(db, "SELECT ClassCode || ':' || ClassCodeKey FROM Classrooms")));

        using var invalid = db.CreateCommand();
        invalid.CommandText = "UPDATE AcademicYears SET EndDate = '2026-08-31'";
        var error = Assert.Throws<SqliteException>(() => invalid.ExecuteNonQuery());
        Assert.Equal(275, error.SqliteExtendedErrorCode); // SQLITE_CONSTRAINT_CHECK
        Assert.Equal("2027-08-31", Assert.Single(ReadStrings(db, "SELECT EndDate FROM AcademicYears")));
    }

    [Fact]
    public async Task SaveStampsStatusAndActorAndPreservesCreationAuditOnEveryEntity()
    {
        using var factory = new CatalogApiFactory();
        using var creator = factory.CreateAuthorizedClient("catalog-creator");
        using var editor = factory.CreateAuthorizedClient("catalog-editor");
        var beforeCreate = DateTimeOffset.UtcNow;
        var year = await CreateAsync<Year>(creator, Years, new YearInput("Current", "2026-09-01", "2027-08-31"));
        var division = await CreateAsync<Division>(creator, Divisions, new { name = "Primary" });
        var classroom = await CreateAsync<Classroom>(
            creator, Classrooms, new { academicYearId = year.Id, classCode = "10A1", name = "Room", divisionId = division.Id });
        var afterCreate = DateTimeOffset.UtcNow;
        using var db = OpenDatabase(factory);
        var yearInsert = AssertInsertAudit(db, "AcademicYears", beforeCreate, afterCreate);
        var divisionInsert = AssertInsertAudit(db, "Divisions", beforeCreate, afterCreate);
        var classroomInsert = AssertInsertAudit(db, "Classrooms", beforeCreate, afterCreate);

        var beforeUpdate = DateTimeOffset.UtcNow;
        await UpdateAsync(editor, $"{Years}/{year.Id}", new YearInput("Renamed year", "2026-09-01", "2027-08-31"));
        await UpdateAsync(editor, $"{Divisions}/{division.Id}", new { name = "Renamed division" });
        await UpdateAsync(editor, $"{Classrooms}/{classroom.Id}", new { name = "Renamed room", divisionId = division.Id });
        var afterUpdate = DateTimeOffset.UtcNow;

        AssertUpdateAudit(db, "AcademicYears", yearInsert, beforeUpdate, afterUpdate);
        AssertUpdateAudit(db, "Divisions", divisionInsert, beforeUpdate, afterUpdate);
        AssertUpdateAudit(db, "Classrooms", classroomInsert, beforeUpdate, afterUpdate);
    }

    [Fact]
    public async Task CompetingCreatesWithASharedEndpointSaveOnlyTheWinner()
    {
        using var factory = new CatalogApiFactory();
        using var firstClient = factory.CreateAuthorizedClient("first-writer");
        using var secondClient = factory.CreateAuthorizedClient("second-writer");
        var firstInput = new YearInput("First", "2026-09-01", "2027-08-31");
        var secondInput = new YearInput("Second", "2027-08-31", "2028-08-31");

        var (firstResponse, secondResponse) = await RaceAsync(
            () => firstClient.PostAsJsonAsync(Years, firstInput),
            () => secondClient.PostAsJsonAsync(Years, secondInput));
        using var first = firstResponse;
        using var second = secondResponse;

        var firstWon = first.StatusCode == HttpStatusCode.Created;
        var winner = firstWon ? first : second;
        var loser = firstWon ? second : first;
        var input = firstWon ? firstInput : secondInput;
        Assert.Equal(HttpStatusCode.Created, winner.StatusCode);
        await AssertProblemAsync(loser, HttpStatusCode.Conflict, "overlapping_academic_year");
        var saved = await ReadAsync<Year>(winner);
        Assert.NotEqual(Guid.Empty, saved.Id);
        Assert.Equal(new Year(saved.Id, input.Name, input.StartDate, input.EndDate), saved);
        Assert.Equal(saved, Assert.Single(await ListAsync<Year>(firstClient, Years)));
        using var db = OpenDatabase(factory);
        Assert.Equal(saved.Name, Assert.Single(ReadStrings(db, "SELECT Name FROM AcademicYears")));
    }

    [Fact]
    public async Task CompetingUpdateAndCreateWithASharedEndpointSaveOnlyTheWinner()
    {
        using var factory = new CatalogApiFactory();
        using var updater = factory.CreateAuthorizedClient("updater");
        using var creator = factory.CreateAuthorizedClient("creator");
        var original = await CreateAsync<Year>(
            updater, Years, new YearInput("Original", "2026-09-01", "2027-08-31"));
        var updateInput = new YearInput("Updated", "2028-09-01", "2029-08-31");
        var createInput = new YearInput("Created", "2029-08-31", "2030-08-31");

        var (updateResponse, createResponse) = await RaceAsync(
            () => updater.PutAsJsonAsync($"{Years}/{original.Id}", updateInput),
            () => creator.PostAsJsonAsync(Years, createInput));
        using var update = updateResponse;
        using var create = createResponse;

        var saved = await ListAsync<Year>(updater, Years);
        using var db = OpenDatabase(factory);
        var persistedNames = ReadStrings(db, "SELECT Name FROM AcademicYears ORDER BY Name");
        if (update.StatusCode == HttpStatusCode.OK)
        {
            await AssertProblemAsync(create, HttpStatusCode.Conflict, "overlapping_academic_year");
            var expected = new Year(original.Id, updateInput.Name, updateInput.StartDate, updateInput.EndDate);
            Assert.Equal(expected, await ReadAsync<Year>(update));
            Assert.Equal(expected, Assert.Single(saved));
            Assert.Equal(new[] { expected.Name }, persistedNames);
        }
        else
        {
            await AssertProblemAsync(update, HttpStatusCode.Conflict, "overlapping_academic_year");
            Assert.Equal(HttpStatusCode.Created, create.StatusCode);
            var created = await ReadAsync<Year>(create);
            var expected = new Year(created.Id, createInput.Name, createInput.StartDate, createInput.EndDate);
            Assert.NotEqual(Guid.Empty, created.Id);
            Assert.NotEqual(original.Id, created.Id);
            Assert.Equal(expected, created);
            Assert.Equal(new[] { expected, original }, saved);
            Assert.Equal(new[] { expected.Name, original.Name }, persistedNames);
        }
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task ClassroomCreateRacingParentDeleteNeverPersistsAnOrphan(bool deleteAcademicYear)
    {
        using var factory = new CatalogApiFactory();
        using var creator = factory.CreateAuthorizedClient("classroom-creator");
        using var deleter = factory.CreateAuthorizedClient("parent-deleter");
        var year = await CreateAsync<Year>(creator, Years, new YearInput("Current", "2026-09-01", "2027-08-31"));
        var division = await CreateAsync<Division>(creator, Divisions, new { name = "Primary" });
        var yearPath = $"{Years}/{year.Id}";
        var divisionPath = $"{Divisions}/{division.Id}";
        var parentPath = deleteAcademicYear ? yearPath : divisionPath;
        var input = new { academicYearId = year.Id, classCode = "10A1", name = "Room", divisionId = division.Id };

        var (createResponse, deleteResponse) = await RaceAsync(
            () => creator.PostAsJsonAsync(Classrooms, input),
            () => deleter.DeleteAsync(parentPath));
        using var create = createResponse;
        using var delete = deleteResponse;

        var classrooms = await ListAsync<Classroom>(creator, Classrooms);
        using var yearDetail = await creator.GetAsync(yearPath);
        using var divisionDetail = await creator.GetAsync(divisionPath);
        using var db = OpenDatabase(factory);
        Assert.Empty(ReadStrings(db, """SELECT "table" FROM pragma_foreign_key_check"""));
        if (create.StatusCode == HttpStatusCode.Created)
        {
            await AssertProblemAsync(delete, HttpStatusCode.Conflict, "resource_in_use");
            Assert.Equal(HttpStatusCode.OK, yearDetail.StatusCode);
            Assert.Equal(HttpStatusCode.OK, divisionDetail.StatusCode);
            Assert.Equal(year, await ReadAsync<Year>(yearDetail));
            Assert.Equal(division, await ReadAsync<Division>(divisionDetail));
            var created = await ReadAsync<Classroom>(create);
            Assert.NotEqual(Guid.Empty, created.Id);
            Assert.Equal(new Classroom(created.Id, year.Id, input.classCode, input.name, division.Id), created);
            Assert.Equal(created, Assert.Single(classrooms));
            Assert.Equal("10A1", Assert.Single(ReadStrings(db, "SELECT ClassCode FROM Classrooms")));
        }
        else
        {
            var field = deleteAcademicYear ? "academicYearId" : "divisionId";
            await AssertProblemAsync(create, HttpStatusCode.BadRequest, "validation_failed", field);
            Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
            Assert.Empty(await delete.Content.ReadAsByteArrayAsync());
            Assert.Empty(classrooms);
            Assert.Empty(ReadStrings(db, "SELECT ClassCode FROM Classrooms"));
            if (deleteAcademicYear)
            {
                await AssertProblemAsync(yearDetail, HttpStatusCode.NotFound, "resource_not_found");
                Assert.Equal(HttpStatusCode.OK, divisionDetail.StatusCode);
                Assert.Equal(division, await ReadAsync<Division>(divisionDetail));
                Assert.Empty(ReadStrings(db, "SELECT Id FROM AcademicYears"));
            }
            else
            {
                await AssertProblemAsync(divisionDetail, HttpStatusCode.NotFound, "resource_not_found");
                Assert.Equal(HttpStatusCode.OK, yearDetail.StatusCode);
                Assert.Equal(year, await ReadAsync<Year>(yearDetail));
                Assert.Empty(ReadStrings(db, "SELECT Id FROM Divisions"));
            }
        }
    }

    private static async Task<(HttpResponseMessage First, HttpResponseMessage Second)> RaceAsync(
        Func<Task<HttpResponseMessage>> sendFirst, Func<Task<HttpResponseMessage>> sendSecond)
    {
        var start = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var first = SendWhenReady(sendFirst);
        var second = SendWhenReady(sendSecond);
        start.SetResult();
        var responses = await Task.WhenAll(first, second);
        return (responses[0], responses[1]);

        async Task<HttpResponseMessage> SendWhenReady(Func<Task<HttpResponseMessage>> send)
        {
            await start.Task;
            return await send();
        }
    }

    private static SqliteConnection OpenDatabase(CatalogApiFactory factory)
    {
        var builder = new SqliteConnectionStringBuilder
        {
            DataSource = factory.DatabasePath,
            Mode = SqliteOpenMode.ReadWrite,
            ForeignKeys = true,
            Pooling = false
        };
        var connection = new SqliteConnection(builder.ConnectionString);
        connection.Open();
        return connection;
    }

    private static List<string> ReadStrings(SqliteConnection db, string sql)
    {
        using var command = db.CreateCommand();
        command.CommandText = sql;
        using var reader = command.ExecuteReader();
        var values = new List<string>();
        while (reader.Read())
            values.Add(reader.GetString(0));
        return values;
    }

    private static void AssertUniqueBinaryIndex(SqliteConnection db, string table, string keyColumns) =>
        Assert.Contains((keyColumns, true), Indexes(db, table));

    private static List<(string Columns, bool Unique)> Indexes(SqliteConnection db, string table)
    {
        using var command = db.CreateCommand();
        command.CommandText = """
            SELECT "unique", (
                SELECT group_concat(column_key, ',') FROM (
                    SELECT column_info.name || ':' || column_info.coll AS column_key
                    FROM pragma_index_xinfo(index_info.name) AS column_info
                    WHERE column_info.key = 1 AND column_info.cid >= 0
                    ORDER BY column_info.seqno
                )
            )
            FROM pragma_index_list($table) AS index_info
            WHERE index_info.partial = 0
            """;
        command.Parameters.AddWithValue("$table", table);
        using var reader = command.ExecuteReader();
        var indexes = new List<(string Columns, bool Unique)>();
        while (reader.Read())
            indexes.Add((reader.GetString(1), reader.GetBoolean(0)));
        return indexes;
    }

    private static Audit AssertInsertAudit(
        SqliteConnection db, string table, DateTimeOffset before, DateTimeOffset after)
    {
        var audit = ReadAudit(db, table);
        Assert.Equal("Active", audit.Status);
        Assert.Equal("catalog-creator", audit.CreatedBy);
        Assert.Equal(audit.CreatedBy, audit.UpdatedBy);
        Assert.Equal(audit.CreatedAt, audit.UpdatedAt);
        AssertUtcInRange(audit.CreatedAt, before, after);
        return audit;
    }

    private static void AssertUpdateAudit(
        SqliteConnection db, string table, Audit insert, DateTimeOffset before, DateTimeOffset after)
    {
        var audit = ReadAudit(db, table);
        Assert.Equal("Active", audit.Status);
        Assert.Equal(insert.CreatedAt, audit.CreatedAt);
        Assert.Equal(insert.CreatedBy, audit.CreatedBy);
        Assert.Equal("catalog-editor", audit.UpdatedBy);
        AssertUtcInRange(audit.UpdatedAt, before, after);
        Assert.True(audit.UpdatedAt > insert.UpdatedAt);
    }

    private static Audit ReadAudit(SqliteConnection db, string table)
    {
        using var command = db.CreateCommand();
        command.CommandText = $"""SELECT Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy FROM "{table}" """;
        using var reader = command.ExecuteReader();
        Assert.True(reader.Read());
        var audit = new Audit(
            reader.GetString(0), ParseTimestamp(reader.GetString(1)), ParseTimestamp(reader.GetString(2)),
            reader.GetString(3), reader.GetString(4));
        Assert.False(reader.Read());
        return audit;
    }

    private static DateTimeOffset ParseTimestamp(string timestamp) =>
        DateTimeOffset.Parse(timestamp, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal);

    private static void AssertUtcInRange(DateTimeOffset actual, DateTimeOffset before, DateTimeOffset after)
    {
        Assert.Equal(TimeSpan.Zero, actual.Offset);
        Assert.InRange(actual, before, after);
    }

    private static async Task<T> CreateAsync<T>(HttpClient client, string route, object input)
    {
        using var response = await client.PostAsJsonAsync(route, input);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return await ReadAsync<T>(response);
    }

    private static async Task UpdateAsync(HttpClient client, string route, object input)
    {
        using var response = await client.PutAsJsonAsync(route, input);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    private static async Task<T[]> ListAsync<T>(HttpClient client, string route)
    {
        using var response = await client.GetAsync(route);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return await ReadAsync<T[]>(response);
    }

    private static async Task<T> ReadAsync<T>(HttpResponseMessage response)
    {
        var body = await response.Content.ReadFromJsonAsync<T>();
        Assert.NotNull(body);
        return body;
    }

    private static async Task AssertProblemAsync(
        HttpResponseMessage response, HttpStatusCode status, string code, string? field = null)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await ReadAsync<JsonElement>(response);
        Assert.Equal((int)status, problem.GetProperty("status").GetInt32());
        Assert.Equal(code, problem.GetProperty("code").GetString());
        if (field is not null)
            Assert.True(problem.GetProperty("errors").GetProperty(field).GetArrayLength() > 0);
    }

    private sealed record YearInput(string Name, string StartDate, string EndDate);
    private sealed record Year(Guid Id, string Name, string StartDate, string EndDate);
    private sealed record Division(Guid Id, string Name);
    private sealed record Classroom(Guid Id, Guid AcademicYearId, string ClassCode, string Name, Guid DivisionId);
    private sealed record Audit(string Status, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt, string CreatedBy, string UpdatedBy);
}
