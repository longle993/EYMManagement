using System.Data;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.Data.SqlClient;
using Xunit;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class PersistenceTests
{
    private const string Years = "/api/catalog/academic-years";
    private const string Classrooms = "/api/catalog/classrooms";
    private const string Divisions = "/api/catalog/divisions";

    internal static IReadOnlyList<string> CatalogMigrations { get; } =
    [
        "20261211000000_InitialSqlServerCatalog",
        "20261213000000_AddChildrenAndCatechists",
        CatalogApiFactory.AccessMigration,
        ChildExcelMigrationTests.Migration,
        CatechistClassroomExcel.MigrationTests.ReceiptMigration,
        "20261221000000_AddLessonSchedules",
        "20261226000000_AddAccessSessionRenewal",
        "20261227000000_AddAccessLoginAttempts",
        "20261227000000_AddAccountCatechistLinks",
        CurrentAcademicYearMigrationTests.Migration,
        "20261228000000_AddCatechistAttendance",
        "20261229000000_AddCatechistQrCodes",
        "20261230000000_AddChildEnrollments",
        "20270101000000_AddAttendanceReporting",
        "20270101000100_AddDashboardLayouts"
    ];

    [Fact]
    public async Task StartupAppliesTheInitialMigrationWithRestrictiveForeignKeysAndUniqueKeys()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        await ListAsync<Year>(client, Years);
        using var db = OpenDatabase(factory);

        Assert.Equal(
            CatalogMigrations,
            CatalogSql.ReadStrings(db, "SELECT MigrationId FROM __EFMigrationsHistory ORDER BY MigrationId"));
        Assert.Equal(
            new[] { "Classrooms:AcademicYears:NO_ACTION", "Classrooms:Divisions:NO_ACTION" },
            CatalogSql.ReadStrings(db, """
                SELECT OBJECT_NAME(fk.parent_object_id) + ':' + OBJECT_NAME(fk.referenced_object_id) + ':' + fk.delete_referential_action_desc
                FROM sys.foreign_keys AS fk
                INNER JOIN sys.tables AS t ON t.object_id = fk.parent_object_id
                WHERE t.name = 'Classrooms'
                ORDER BY fk.name
                """));
        Assert.Equal(
            ["AcademicYearId", "DivisionId"],
            CatalogSql.ReadStrings(db, """
                SELECT c.name
                FROM sys.columns AS c
                INNER JOIN sys.tables AS t ON t.object_id = c.object_id
                WHERE t.name = 'Classrooms' AND c.name IN ('AcademicYearId', 'DivisionId') AND c.is_nullable = 0
                ORDER BY c.name
                """));
        Assert.DoesNotContain(
            "IX_AcademicYears_NameKey",
            CatalogSql.ReadStrings(db, """
                SELECT i.name
                FROM sys.indexes AS i
                INNER JOIN sys.tables AS t ON t.object_id = i.object_id
                WHERE t.name IN ('AcademicYears', 'Divisions', 'Classrooms') AND i.is_unique = 1
                """));
        Assert.Contains(
            "IX_Classrooms_DivisionId",
            CatalogSql.ReadStrings(db, """
                SELECT i.name
                FROM sys.indexes AS i
                INNER JOIN sys.tables AS t ON t.object_id = i.object_id
                WHERE t.name = 'Classrooms' AND i.is_unique = 0
                """));
    }

    [Fact]
    public async Task DatesAndNormalizedKeysAreStoredAndSqlServerRejectsAReversedRange()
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
            "Current Year:2026-09-01:2027-08-31",
            Assert.Single(CatalogSql.ReadStrings(db, """
                SELECT Name + ':' + CONVERT(varchar(10), StartDate, 23) + ':' + CONVERT(varchar(10), EndDate, 23)
                FROM AcademicYears
                """)));
        Assert.Equal("Primary Division", Assert.Single(CatalogSql.ReadStrings(db, "SELECT Name FROM Divisions")));
        Assert.Equal("10a1", Assert.Single(CatalogSql.ReadStrings(db, "SELECT ClassCode FROM Classrooms")));
        Assert.Equal(
            ["date", "date"],
            CatalogSql.ReadStrings(db, """
                SELECT t.name
                FROM sys.columns AS c
                INNER JOIN sys.tables AS tbl ON tbl.object_id = c.object_id
                INNER JOIN sys.types AS t ON t.user_type_id = c.user_type_id
                WHERE tbl.name = 'AcademicYears' AND c.name IN ('StartDate', 'EndDate')
                ORDER BY c.name
                """));

        using var invalid = db.CreateCommand();
        invalid.CommandText = "UPDATE AcademicYears SET EndDate = '2026-08-31'";
        var error = Assert.Throws<SqlException>(() => invalid.ExecuteNonQuery());
        Assert.Contains("CK_AcademicYears_DateRange", error.Message, StringComparison.Ordinal);
        Assert.Equal("2027-08-31", Assert.Single(CatalogSql.ReadStrings(
            db, "SELECT CONVERT(varchar(10), EndDate, 23) FROM AcademicYears")));
    }

    [Fact]
    public async Task DuplicateEncodedKeysRejectSecondCommittedRow()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var duplicate = CatalogTestKeyEncoding.EncodeLogical("Shared Name");
        using var db = OpenDatabase(factory);
        InsertAcademicYear(db, Guid.NewGuid(), "First", duplicate, "2026-09-01", "2027-08-31");

        using var command = db.CreateCommand();
        command.CommandText = """
            INSERT INTO AcademicYears
                (Id, Name, NameKey, StartDate, EndDate, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES
                (@id, @name, @nameKey, @start, @end, 'Active', SYSUTCDATETIME(), SYSUTCDATETIME(), 'fixture', 'fixture');
            """;
        command.Parameters.AddWithValue("@id", Guid.NewGuid());
        command.Parameters.AddWithValue("@name", "Second");
        command.Parameters.Add("@nameKey", SqlDbType.VarBinary, -1).Value = duplicate;
        command.Parameters.AddWithValue("@start", "2028-09-01");
        command.Parameters.AddWithValue("@end", "2029-08-31");
        var error = Assert.Throws<SqlException>(() => command.ExecuteNonQuery());
        Assert.True(error.Number is 2601 or 2627 or 51001, error.Message);
        Assert.Single(CatalogSql.ReadStrings(db, "SELECT Name FROM AcademicYears"));
    }

    [Fact]
    public async Task RacingDuplicateEncodedKeysCommitExactlyOneRow()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        using var started = await client.GetAsync(Years);
        Assert.Equal(HttpStatusCode.OK, started.StatusCode);
        var duplicate = CatalogTestKeyEncoding.EncodeLogical("Race Name");
        using var first = CatalogApiFactory.OpenCatalogConnection(factory);
        using var second = CatalogApiFactory.OpenCatalogConnection(factory);
        using var start = new Barrier(2);
        var outcomes = await Task.WhenAll(
            Compete(first, "First", "2030-01-01", "2030-12-31"),
            Compete(second, "Second", "2031-01-01", "2031-12-31"));

        var winner = Assert.Single(outcomes.OfType<string>());
        using var verify = OpenDatabase(factory);
        Assert.Equal(winner, Assert.Single(CatalogSql.ReadStrings(verify, "SELECT Name FROM AcademicYears")));

        Task<string?> Compete(SqlConnection connection, string name, string from, string through) => Task.Run<string?>(() =>
        {
            using var transaction = connection.BeginTransaction(IsolationLevel.ReadCommitted);
            Assert.True(start.SignalAndWait(TimeSpan.FromSeconds(10)), "Both fixture transactions must reach the race.");
            try
            {
                InsertAcademicYear(connection, Guid.NewGuid(), name, duplicate, from, through, transaction);
                transaction.Commit();
                return name;
            }
            catch (SqlException exception) when (exception.Number is 1205 or 51001)
            {
                return null;
            }
        });
    }

    [Fact]
    public void FixtureKeyEncodingPreservesDistinctBinaryOrderBeyondEightThousandBytes()
    {
        var prefix = new string('N', 8000);
        var withNul = CatalogTestKeyEncoding.EncodeNormalizedUtf8(prefix + "\0tail");
        var withTerminator = CatalogTestKeyEncoding.EncodeNormalizedUtf8(prefix + "tail");
        var distinctByLength = CatalogTestKeyEncoding.EncodeNormalizedUtf8(prefix);
        var distinctBySuffix = CatalogTestKeyEncoding.EncodeNormalizedUtf8(prefix + "Z");

        Assert.NotEqual(withNul, withTerminator);
        Assert.NotEqual(distinctByLength, distinctBySuffix);
        Assert.True(withNul.Length > distinctByLength.Length);
    }

    [Fact]
    public async Task SaveStampsStatusAndActorAndPreservesCreationAuditOnEveryEntity()
    {
        using var factory = new CatalogApiFactory();
        using var creator = factory.CreateAuthorizedClient("catalog-creator");
        using var editor = factory.CreateAuthorizedClient("catalog-editor");
        var creatorId = factory.AccountId("catalog-creator").ToString();
        var editorId = factory.AccountId("catalog-editor").ToString();
        Assert.NotEqual(creatorId, editorId);
        var beforeCreate = DateTimeOffset.UtcNow;
        var year = await CreateAsync<Year>(creator, Years, new YearInput("Current", "2026-09-01", "2027-08-31"));
        var division = await CreateAsync<Division>(creator, Divisions, new { name = "Primary" });
        var classroom = await CreateAsync<Classroom>(
            creator, Classrooms, new { academicYearId = year.Id, classCode = "10A1", name = "Room", divisionId = division.Id });
        var afterCreate = DateTimeOffset.UtcNow;
        using var db = OpenDatabase(factory);
        var yearInsert = AssertInsertAudit(db, "AcademicYears", beforeCreate, afterCreate, creatorId);
        var divisionInsert = AssertInsertAudit(db, "Divisions", beforeCreate, afterCreate, creatorId);
        var classroomInsert = AssertInsertAudit(db, "Classrooms", beforeCreate, afterCreate, creatorId);

        var beforeUpdate = DateTimeOffset.UtcNow;
        await UpdateAsync(editor, $"{Years}/{year.Id}", new YearInput("Renamed year", "2026-09-01", "2027-08-31"));
        await UpdateAsync(editor, $"{Divisions}/{division.Id}", new { name = "Renamed division" });
        await UpdateAsync(editor, $"{Classrooms}/{classroom.Id}", new { name = "Renamed room", divisionId = division.Id });
        var afterUpdate = DateTimeOffset.UtcNow;

        AssertUpdateAudit(db, "AcademicYears", yearInsert, beforeUpdate, afterUpdate, editorId);
        AssertUpdateAudit(db, "Divisions", divisionInsert, beforeUpdate, afterUpdate, editorId);
        AssertUpdateAudit(db, "Classrooms", classroomInsert, beforeUpdate, afterUpdate, editorId);
    }

    [Fact]
    public async Task CompetingCreatesWithASharedDatabaseAcrossHostsSaveOnlyTheWinner()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        using var firstHost = new CatalogApiFactory(database: owner);
        using var secondHost = new CatalogApiFactory(database: owner);
        using var firstClient = firstHost.CreateAuthorizedClient("first-writer");
        using var secondClient = secondHost.CreateAuthorizedClient("second-writer");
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
        using var db = OpenDatabase(firstHost);
        Assert.Equal(saved.Name, Assert.Single(CatalogSql.ReadStrings(db, "SELECT Name FROM AcademicYears")));
    }

    [Fact]
    public async Task CompetingUpdateAndCreateWithASharedDatabaseSaveOnlyTheWinner()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        using var factory = new CatalogApiFactory(database: owner);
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
        var persistedNames = CatalogSql.ReadStrings(db, "SELECT Name FROM AcademicYears ORDER BY Name");
        if (update.StatusCode == HttpStatusCode.OK)
        {
            await AssertProblemAsync(create, HttpStatusCode.Conflict, "overlapping_academic_year");
            var expected = new Year(original.Id, updateInput.Name, updateInput.StartDate, updateInput.EndDate);
            Assert.Equal(expected, await ReadAsync<Year>(update));
            Assert.Equal(expected, Assert.Single(saved));
            Assert.Equal([expected.Name], persistedNames);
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
            Assert.Equal([expected, original], saved);
            Assert.Equal([expected.Name, original.Name], persistedNames);
        }
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task ClassroomCreateRacingParentDeleteNeverPersistsAnOrphan(bool deleteAcademicYear)
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        using var factory = new CatalogApiFactory(database: owner);
        using var creator = factory.CreateAuthorizedClient("classroom-creator");
        using var deleter = factory.CreateAuthorizedClient("parent-deleter");
        var year = await CreateAsync<Year>(creator, Years, new YearInput("Current", "2026-09-01", "2027-08-31"));
        var division = await CreateAsync<Division>(creator, Divisions, new { name = "Primary" });
        var yearPath = $"{Years}/{year.Id}";
        var divisionPath = $"{Divisions}/{division.Id}";
        var parentPath = deleteAcademicYear ? yearPath : divisionPath;
        var input = new { academicYearId = year.Id, classCode = "10a1", name = "Room", divisionId = division.Id };

        var (createResponse, deleteResponse) = await RaceAsync(
            () => creator.PostAsJsonAsync(Classrooms, input),
            () => deleter.DeleteAsync(parentPath));
        using var create = createResponse;
        using var delete = deleteResponse;

        var classrooms = await ListAsync<Classroom>(creator, Classrooms);
        using var yearDetail = await creator.GetAsync(yearPath);
        using var divisionDetail = await creator.GetAsync(divisionPath);
        using var db = OpenDatabase(factory);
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
            Assert.Equal("10a1", Assert.Single(CatalogSql.ReadStrings(db, "SELECT ClassCode FROM Classrooms")));
        }
        else
        {
            var field = deleteAcademicYear ? "academicYearId" : "divisionId";
            await AssertProblemAsync(create, HttpStatusCode.BadRequest, "validation_failed", field);
            Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
            Assert.Empty(await delete.Content.ReadAsByteArrayAsync());
            Assert.Empty(classrooms);
            Assert.Empty(CatalogSql.ReadStrings(db, "SELECT ClassCode FROM Classrooms"));
            if (deleteAcademicYear)
            {
                await AssertProblemAsync(yearDetail, HttpStatusCode.NotFound, "resource_not_found");
                Assert.Equal(HttpStatusCode.OK, divisionDetail.StatusCode);
                Assert.Equal(division, await ReadAsync<Division>(divisionDetail));
                Assert.Empty(CatalogSql.ReadStrings(db, "SELECT CAST(Id AS NVARCHAR(36)) FROM AcademicYears"));
            }
            else
            {
                await AssertProblemAsync(divisionDetail, HttpStatusCode.NotFound, "resource_not_found");
                Assert.Equal(HttpStatusCode.OK, yearDetail.StatusCode);
                Assert.Equal(year, await ReadAsync<Year>(yearDetail));
                Assert.Empty(CatalogSql.ReadStrings(db, "SELECT CAST(Id AS NVARCHAR(36)) FROM Divisions"));
            }
        }
    }

    [Fact]
    public async Task DistinctLongAndUnicodeKeysRemainUniqueWhileSameCodeIsAllowedAcrossYears()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var sharedPrefix = new string('Å', 8000);
        var longName = sharedPrefix + "\0tail";
        var otherLongName = sharedPrefix + "Z";
        var classCode = new string('γ', 8001);
        var first = await CreateAsync<Year>(client, Years, new YearInput(longName, "2030-01-01", "2030-12-31"));
        var otherYear = await CreateAsync<Year>(client, Years, new YearInput(otherLongName, "2031-01-01", "2031-12-31"));
        var division = await CreateAsync<Division>(client, Divisions, new { name = "Division " + new string('β', 4000) });
        await CreateAsync<Classroom>(
            client, Classrooms,
            new { academicYearId = first.Id, classCode, name = "First room", divisionId = division.Id });
        await CreateAsync<Classroom>(
            client, Classrooms,
            new { academicYearId = otherYear.Id, classCode, name = "Second room", divisionId = division.Id });

        using var duplicate = await client.PostAsJsonAsync(
            Years, new YearInput(longName.ToUpperInvariant(), "2032-01-01", "2032-12-31"));
        await AssertProblemAsync(duplicate, HttpStatusCode.Conflict, "duplicate_name");
    }

    [Fact]
    public async Task CanonicalGuidOrderIsUsedForClassroomsAcrossAcademicYears()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        var nativeLow = Guid.Parse("00000000-0000-0000-0000-000000000001");
        var nativeHigh = Guid.Parse("10000000-0000-0000-0000-000000000000");
        var division = await CreateAsync<Division>(client, Divisions, new { name = "Primary" });
        using (var db = OpenDatabase(factory))
        {
            InsertYear(db, nativeLow, "Year A", "2034-01-01", "2034-12-31");
            InsertYear(db, nativeHigh, "Year B", "2035-01-01", "2035-12-31");
            var divisionId = Guid.Parse(Assert.Single(CatalogSql.ReadStrings(db, "SELECT CAST(Id AS NVARCHAR(36)) FROM Divisions")));
            InsertClassroom(db, Guid.NewGuid(), nativeHigh, "ROOM-A", "Later native", divisionId);
            InsertClassroom(db, Guid.NewGuid(), nativeLow, "ROOM-A", "Earlier native", divisionId);
        }

        var ordered = await ListAsync<Classroom>(client, Classrooms);
        Assert.Equal(["Earlier native", "Later native"], ordered.Select(room => room.Name).ToArray());
    }

    [Fact]
    public async Task WriterGateContentionReturnsStorageBusyWithoutPersistingWrites()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        using var blocker = CatalogApiFactory.OpenCatalogConnection(factory);
        using var transaction = blocker.BeginTransaction(IsolationLevel.ReadCommitted);
        var gate = CatalogSql.RequestWriterGate(blocker, transaction);
        Assert.True(gate >= 0, $"Expected writer gate grant, received {gate}.");

        using var response = await client.PostAsJsonAsync(
            Years, new YearInput("Blocked", "2040-01-01", "2040-12-31"));

        await AssertProblemAsync(response, HttpStatusCode.ServiceUnavailable, "storage_busy");
        using (var db = OpenDatabase(factory))
            Assert.Empty(CatalogSql.ReadStrings(db, "SELECT Name FROM AcademicYears"));

        transaction.Rollback();
        using var recovered = await client.PostAsJsonAsync(
            Years, new YearInput("Recovered", "2041-01-01", "2041-12-31"));
        Assert.Equal(HttpStatusCode.Created, recovered.StatusCode);
    }

    [Fact]
    public async Task WaitingWriterRequestCanBeCancelledWithoutPersistence()
    {
        using var factory = new CatalogApiFactory();
        using var client = factory.CreateAuthorizedClient();
        using var blocker = CatalogApiFactory.OpenCatalogConnection(factory);
        using var observer = CatalogApiFactory.OpenMasterConnection();
        var blockerSession = CatalogSql.GetSessionId(blocker);
        using var transaction = blocker.BeginTransaction(IsolationLevel.ReadCommitted);
        Assert.True(CatalogSql.RequestWriterGate(blocker, transaction) >= 0);

        using var cts = new CancellationTokenSource();
        var request = new HttpRequestMessage(HttpMethod.Post, Years)
        {
            Content = JsonContent.Create(new YearInput("Cancelled", "2045-01-01", "2045-12-31"))
        };
        var writeTask = client.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, cts.Token);
        await CatalogSql.WaitUntilBlockedBySessionAsync(
            observer, blockerSession, factory.CatalogDatabaseName, TimeSpan.FromSeconds(15));
        cts.Cancel();
        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => writeTask);

        using (var db = OpenDatabase(factory))
            Assert.Empty(CatalogSql.ReadStrings(db, "SELECT Name FROM AcademicYears"));

        transaction.Rollback();
        using var created = await client.PostAsJsonAsync(Years, new YearInput("After cancel", "2046-01-01", "2046-12-31"));
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
    }

    [Fact]
    public async Task ReadLockTimeoutReturnsStorageBusyWithoutChangingCommittedRows()
    {
        using var factory = new CatalogApiFactory(recordSqlExceptions: true);
        using var client = factory.CreateAuthorizedClient();
        var year = await CreateAsync<Year>(client, Years, new YearInput("Read timeout seed", "2047-01-01", "2047-12-31"));
        using var raw = CatalogApiFactory.OpenCatalogConnection(factory);
        using var transaction = raw.BeginTransaction(IsolationLevel.ReadCommitted);
        using (var schema = raw.CreateCommand())
        {
            schema.Transaction = transaction;
            schema.CommandText = "ALTER TABLE dbo.AcademicYears ADD [FixtureReadBlock] int NULL;";
            schema.ExecuteNonQuery();
        }

        using var response = await client.GetAsync($"{Years}/{year.Id}");
        await AssertProblemAsync(response, HttpStatusCode.ServiceUnavailable, "storage_busy");
        Assert.Contains(factory.WriteSignals, signal => signal.SqlErrorNumber == 1222);
        transaction.Rollback();

        using var detail = await client.GetAsync($"{Years}/{year.Id}");
        Assert.Equal(HttpStatusCode.OK, detail.StatusCode);
        Assert.Equal("Read timeout seed", (await ReadAsync<Year>(detail)).Name);
        using var db = OpenDatabase(factory);
        Assert.Equal("Read timeout seed", Assert.Single(CatalogSql.ReadStrings(db, "SELECT Name FROM AcademicYears")));
        Assert.Empty(CatalogSql.ReadStrings(db, """
            SELECT c.name
            FROM sys.columns AS c
            INNER JOIN sys.tables AS t ON t.object_id = c.object_id
            WHERE t.name = 'AcademicYears' AND c.name = 'FixtureReadBlock'
            """));
    }

    [Fact]
    public async Task DeadlockVictimReturnsStorageBusyRollsBackAndAllowsRecovery()
    {
        using var factory = new CatalogApiFactory(recordSqlExceptions: true, relaxLockTimeoutForDeadlock: true);
        using var client = factory.CreateAuthorizedClient();
        var year = await CreateAsync<Year>(client, Years, new YearInput("Deadlock seed", "2042-01-01", "2042-12-31"));
        using var raw = CatalogApiFactory.OpenCatalogConnection(factory);
        using var observer = CatalogApiFactory.OpenMasterConnection();
        var rawSession = CatalogSql.GetSessionId(raw);
        using var rawTransaction = raw.BeginTransaction(IsolationLevel.ReadCommitted);
        using (var lockRow = raw.CreateCommand())
        {
            lockRow.Transaction = rawTransaction;
            lockRow.CommandText = """
                SET DEADLOCK_PRIORITY HIGH;
                UPDATE AcademicYears SET Name = Name WHERE Id = @id;
                """;
            lockRow.Parameters.AddWithValue("@id", year.Id);
            Assert.Equal(1, lockRow.ExecuteNonQuery());
        }

        using var apiClient = factory.CreateAuthorizedClient();
        var apiTask = apiClient.PutAsJsonAsync(
            $"{Years}/{year.Id}", new YearInput("Deadlock write", "2042-01-01", "2042-12-31"));
        await CatalogSql.WaitUntilBlockedBySessionAsync(
            observer, rawSession, factory.CatalogDatabaseName, TimeSpan.FromSeconds(15));
        var lockResult = CatalogSql.RequestWriterGate(raw, rawTransaction, timeoutMs: 15000);
        Assert.True(lockResult >= 0, $"Expected writer gate grant, received {lockResult}.");

        using var apiResponse = await apiTask;
        await AssertProblemAsync(apiResponse, HttpStatusCode.ServiceUnavailable, "storage_busy");
        Assert.Contains(factory.WriteSignals, signal => signal.SqlErrorNumber == 1205);

        rawTransaction.Rollback();
        using var db = OpenDatabase(factory);
        Assert.Equal("Deadlock seed", Assert.Single(CatalogSql.ReadStrings(db, "SELECT Name FROM AcademicYears")));
        using var recovery = await apiClient.PutAsJsonAsync(
            $"{Years}/{year.Id}", new YearInput("Recovered after deadlock", "2042-01-01", "2042-12-31"));
        Assert.Equal(HttpStatusCode.OK, recovery.StatusCode);
    }

    [Fact]
    public async Task ListAndDetailReadCommittedRowsWhileAnotherConnectionHoldsAnUncommittedUpdate()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        owner.EnsureReadCommittedSnapshotEnabled();
        using var factory = new CatalogApiFactory(database: owner);
        using var client = factory.CreateAuthorizedClient();
        var year = await CreateAsync<Year>(client, Years, new YearInput("Visible", "2043-01-01", "2043-12-31"));
        using var writer = CatalogApiFactory.OpenCatalogConnection(factory);
        using var transaction = writer.BeginTransaction(IsolationLevel.ReadCommitted);
        using (var update = writer.CreateCommand())
        {
            update.Transaction = transaction;
            update.CommandText = "UPDATE AcademicYears SET Name = @name WHERE Id = @id";
            update.Parameters.AddWithValue("@name", "Uncommitted");
            update.Parameters.AddWithValue("@id", year.Id);
            Assert.Equal(1, update.ExecuteNonQuery());
        }

        var listBefore = await ListAsync<Year>(client, Years);
        using var detailBefore = await client.GetAsync($"{Years}/{year.Id}");
        Assert.Equal("Visible", Assert.Single(listBefore).Name);
        Assert.Equal("Visible", (await ReadAsync<Year>(detailBefore)).Name);

        transaction.Commit();
        var listAfter = await ListAsync<Year>(client, Years);
        using var detailAfter = await client.GetAsync($"{Years}/{year.Id}");
        Assert.Equal("Uncommitted", Assert.Single(listAfter).Name);
        Assert.Equal("Uncommitted", (await ReadAsync<Year>(detailAfter)).Name);
    }

    private static void InsertAcademicYear(
        SqlConnection db, Guid id, string name, byte[] nameKey, string startDate, string endDate, SqlTransaction? transaction = null)
    {
        using var command = db.CreateCommand();
        command.Transaction = transaction;
        command.CommandText = """
            INSERT INTO AcademicYears
                (Id, Name, NameKey, StartDate, EndDate, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES
                (@id, @name, @nameKey, @start, @end, 'Active', SYSUTCDATETIME(), SYSUTCDATETIME(), 'fixture', 'fixture');
            """;
        command.Parameters.AddWithValue("@id", id);
        command.Parameters.AddWithValue("@name", name);
        command.Parameters.Add("@nameKey", SqlDbType.VarBinary, -1).Value = nameKey;
        command.Parameters.AddWithValue("@start", startDate);
        command.Parameters.AddWithValue("@end", endDate);
        command.ExecuteNonQuery();
    }

    private static void InsertYear(SqlConnection db, Guid id, string name, string startDate, string endDate)
    {
        var encoded = CatalogTestKeyEncoding.EncodeLogical(name);
        InsertAcademicYear(db, id, name, encoded, startDate, endDate);
    }

    private static void InsertClassroom(
        SqlConnection db, Guid id, Guid academicYearId, string classCode, string name, Guid divisionId)
    {
        using var command = db.CreateCommand();
        command.CommandText = """
            INSERT INTO Classrooms
                (Id, AcademicYearId, ClassCode, ClassCodeKey, Name, DivisionId, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES
                (@id, @academicYearId, @classCode, @classCodeKey, @name, @divisionId, 'Active', SYSUTCDATETIME(), SYSUTCDATETIME(), 'fixture', 'fixture');
            """;
        command.Parameters.AddWithValue("@id", id);
        command.Parameters.AddWithValue("@academicYearId", academicYearId);
        command.Parameters.AddWithValue("@classCode", classCode);
        command.Parameters.Add("@classCodeKey", SqlDbType.VarBinary, -1).Value = CatalogTestKeyEncoding.EncodeLogical(classCode);
        command.Parameters.AddWithValue("@name", name);
        command.Parameters.AddWithValue("@divisionId", divisionId);
        command.ExecuteNonQuery();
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

    private static SqlConnection OpenDatabase(CatalogApiFactory factory) =>
        CatalogApiFactory.OpenCatalogConnection(factory);

    private static Audit AssertInsertAudit(
        SqlConnection db, string table, DateTimeOffset before, DateTimeOffset after, string expectedActor)
    {
        var audit = ReadAudit(db, table);
        Assert.Equal("Active", audit.Status);
        Assert.Equal(expectedActor, audit.CreatedBy);
        Assert.Equal(audit.CreatedBy, audit.UpdatedBy);
        Assert.Equal(audit.CreatedAt, audit.UpdatedAt);
        AssertUtcInRange(audit.CreatedAt, before, after);
        return audit;
    }

    private static void AssertUpdateAudit(
        SqlConnection db, string table, Audit insert, DateTimeOffset before, DateTimeOffset after, string expectedActor)
    {
        var audit = ReadAudit(db, table);
        Assert.Equal("Active", audit.Status);
        Assert.Equal(insert.CreatedAt, audit.CreatedAt);
        Assert.Equal(insert.CreatedBy, audit.CreatedBy);
        Assert.Equal(expectedActor, audit.UpdatedBy);
        AssertUtcInRange(audit.UpdatedAt, before, after);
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
            AsUtc(reader.GetDateTime(1)),
            AsUtc(reader.GetDateTime(2)),
            reader.GetString(3),
            reader.GetString(4));
        Assert.False(reader.Read());
        return audit;
    }

    private static DateTimeOffset AsUtc(DateTime timestamp) =>
        new(DateTime.SpecifyKind(timestamp, DateTimeKind.Utc));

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
