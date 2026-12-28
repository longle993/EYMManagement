using System.Collections.Concurrent;
using System.Data.Common;
using System.Net;
using System.Net.Http.Json;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.Data.SqlClient;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.ChildImportWorkbookFixture;

namespace EYMManagement.Api.Tests.Acceptance;

public sealed class ChildExcelMigrationTests
{
    internal const string Migration = "20261216000000_AddChildExcelImportReceipts";

    [Fact]
    public async Task Upgrade_preserves_legacy_child_and_audit_with_real_generated_version_and_receipt_indexes()
    {
        await using var owner = CatalogDatabaseOwner.CreateUnprovisioned();
        owner.EnsureReadCommittedSnapshotEnabled();
        var options = new DbContextOptionsBuilder<CatalogDbContext>().UseSqlServer(owner.ConnectionString).Options;
        await using (var prior = new CatalogDbContext(options))
            await prior.GetService<IMigrator>().MigrateAsync(AccessMigration);

        using var db = new SqlConnection(owner.ConnectionString);
        await db.OpenAsync();
        var id = FeatureTestApi.UnknownId;
        FeatureSql.Execute(db, """
            INSERT INTO dbo.Children (Id, SaintName, SurnameAndMiddleName, GivenName, DateOfBirth, ParentPhone,
                Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            VALUES (@id, 'Sample Saint', 'Legacy', 'Child', '2014-02-03', '0901234567',
                'Active', '2026-01-01T01:01:01', '2026-01-01T02:02:02', 'Legacy create', 'Legacy update');
            """, ("@id", id));
        var before = Snapshot(db);
        db.Close();
        using var fixture = new CatalogApiFactory(database: owner);
        using var client = fixture.CreateAuthorizedClient();
        await db.OpenAsync();
        Assert.Equal(before, Snapshot(db));
        var history = CatalogSql.ReadStrings(db, "SELECT MigrationId FROM __EFMigrationsHistory ORDER BY MigrationId");
        Assert.True(history.IndexOf(AccessMigration) >= 0 && history.IndexOf(Migration) > history.IndexOf(AccessMigration));
        var versionColumn = Assert.Single(CatalogSql.ReadStrings(db, """
            SELECT CONCAT(name, '|', max_length, '|', is_nullable) FROM sys.columns
            WHERE object_id = OBJECT_ID('dbo.Children') AND system_type_id = 189
            """)).Split('|');
        Assert.Equal("8", versionColumn[1]);
        Assert.Equal("0", versionColumn[2]);
        // The approved contract requires a shadow rowversion, without prescribing a SQL identifier.
        var version = $"[{versionColumn[0].Replace("]", "]]", StringComparison.Ordinal)}]";
        var oldVersion = Assert.Single(CatalogSql.ReadStrings(db, $"SELECT CONVERT(varchar(16), CONVERT(binary(8), {version}), 2) FROM Children"));
        Assert.Matches("^[0-9A-F]{16}$", oldVersion);
        using (var scope = fixture.Services.CreateScope())
        {
            var context = scope.ServiceProvider.GetRequiredService<CatalogDbContext>();
            Assert.False(context.Database.HasPendingModelChanges());
            var property = context.Model.GetEntityTypes().Single(entity => entity.GetTableName() == "Children")
                .GetProperties().Single(p => p.IsConcurrencyToken);
            Assert.True(property.IsShadowProperty());
            Assert.Equal(typeof(byte[]), property.ClrType);
            Assert.False(property.IsNullable);
            Assert.Equal(Microsoft.EntityFrameworkCore.Metadata.ValueGenerated.OnAddOrUpdate, property.ValueGenerated);
        }

        var cols = CatalogSql.ReadStrings(db, """
            SELECT name FROM sys.columns WHERE object_id = OBJECT_ID('dbo.ChildImportReceipts')
            ORDER BY column_id
            """);
        Assert.Equal(10, cols.Count);
        Assert.Contains("CreatedBy", cols);
        Assert.Contains("UpdatedBy", cols);
        Assert.Contains("ExpiresAtUtc", cols);
        Assert.DoesNotContain(cols, name => name.Contains("Workbook", StringComparison.OrdinalIgnoreCase)
            || name.Contains("ChildId", StringComparison.OrdinalIgnoreCase));
        var indexes = CatalogSql.ReadStrings(db, """
            SELECT CONCAT(c.name, '|', i.is_unique, '|', ty.name, '|', c.max_length)
            FROM sys.indexes i JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id
                JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
                JOIN sys.types ty ON ty.user_type_id = c.user_type_id
            WHERE i.object_id = OBJECT_ID('dbo.ChildImportReceipts') AND ic.key_ordinal = 1
            """);
        Assert.Contains(indexes, row => row.StartsWith("ExpiresAtUtc|", StringComparison.OrdinalIgnoreCase));
        Assert.Contains(indexes, row => row.Contains("Nonce", StringComparison.OrdinalIgnoreCase) && row.Contains("|1|", StringComparison.Ordinal));
        Assert.Equal(0, Receipts(db));

        FeatureSql.Execute(db, "UPDATE Children SET GivenName = 'External update' WHERE Id = @id", ("@id", id));
        var externalVersion = Assert.Single(CatalogSql.ReadStrings(db, $"SELECT CONVERT(varchar(16), CONVERT(binary(8), {version}), 2) FROM Children"));
        Assert.NotEqual(oldVersion, externalVersion);
        using var update = await client.PutAsJsonAsync($"{Children}/{id}",
            FeatureTestApi.PersonBody("children", given: "JSON update"));
        await FeatureTestApi.RequireAsync(update, HttpStatusCode.OK, "Existing JSON update after external edit");
        Assert.NotEqual(externalVersion, Assert.Single(CatalogSql.ReadStrings(db, $"SELECT CONVERT(varchar(16), CONVERT(binary(8), {version}), 2) FROM Children")));
        var newer = await Seed(client, given: "JSON create");
        Assert.Matches("^[0-9A-F]{16}$", Assert.Single(CatalogSql.ReadStrings(db,
            $"SELECT CONVERT(varchar(16), CONVERT(binary(8), {version}), 2) FROM Children WHERE Id = @id", cmd => cmd.Parameters.AddWithValue("@id", newer))));
        using var delete = await client.DeleteAsync($"{Children}/{id}");
        await FeatureTestApi.RequireAsync(delete, HttpStatusCode.NoContent, "Existing JSON delete with rowversion");
        Assert.Single(Snapshot(db));
    }

    [Fact]
    public async Task Limit_of_2000_keys_uses_one_real_snapshot_statement_and_one_locked_confirmation_read()
    {
        using var fixture = new CatalogApiFactory();
        var reads = new ChildReadProbe();
        using var host = fixture.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.ConfigureDbContext<CatalogDbContext>((_, options) => options.AddInterceptors(reads))));
        using var client = await AuthorizedAsync(fixture, host: host);
        using var db = OpenCatalogConnection(fixture);
        FeatureSql.Execute(db, """
            ;WITH Existing AS (
                SELECT 1 AS n UNION ALL SELECT n + 1 FROM Existing WHERE n < 2000
            )
            INSERT INTO Children (Id, SurnameAndMiddleName, GivenName, DateOfBirth, Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
            SELECT CONVERT(uniqueidentifier, CONCAT('11111111-2222-3333-4444-', RIGHT(CONCAT('000000000000', n), 12))),
                'Synthetic', 'Indexed', '2014-02-03', 'Active', '2026-01-01', '2026-01-01', 'Synthetic seed', 'Synthetic seed'
            FROM Existing OPTION (MAXRECURSION 0);
            """);
        var bytes = Basic(Enumerable.Range(1, 2000)
            .Select(n => Text($"A{n + 3}", $"11111111-2222-3333-4444-{n:D12}")).ToArray());
        reads.Commands.Clear();
        using var preview = await Preview(client, bytes);
        var report = await Json(preview, HttpStatusCode.OK, "Preview 2,000 existing keys against real LocalDB");
        Summary(report, 0, 0, 2000, 0);
        var snapshotRead = Assert.Single(reads.Commands);
        Assert.Equal(2000, snapshotRead.Parameters);
        Assert.DoesNotContain("UPDLOCK", snapshotRead.Sql, StringComparison.OrdinalIgnoreCase);
        reads.Commands.Clear();
        using var response = await Confirm(client, bytes, Token(report));
        Counts(await Json(response, HttpStatusCode.OK, "Confirm 2,000 skipped keys against real LocalDB"), 0, 0, 2000);
        var lockedRead = Assert.Single(reads.Commands);
        Assert.Equal(2000, lockedRead.Parameters);
        Assert.Contains("UPDLOCK", lockedRead.Sql, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("HOLDLOCK", lockedRead.Sql, StringComparison.OrdinalIgnoreCase);
        Assert.True(lockedRead.InTransaction);
        Assert.Equal(2000, IdentityAccessTests.Count(db, "SELECT COUNT(*) FROM Children"));
        Assert.Equal(1, Receipts(db));
    }

    private sealed class ChildReadProbe : DbCommandInterceptor
    {
        internal ConcurrentQueue<(string Sql, int Parameters, bool InTransaction)> Commands { get; } = new();

        public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(
            DbCommand command, CommandEventData eventData, InterceptionResult<DbDataReader> result,
            CancellationToken cancellationToken = default)
        {
            if (command.CommandText.Contains("SELECT", StringComparison.OrdinalIgnoreCase)
                && command.CommandText.Contains("Children", StringComparison.OrdinalIgnoreCase))
                Commands.Enqueue((command.CommandText, command.Parameters.Count, command.Transaction is not null));
            return ValueTask.FromResult(result);
        }
    }
}
