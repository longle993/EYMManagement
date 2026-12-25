using EYMManagement.Infrastructure.Persistence;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;
using static EYMManagement.Api.Tests.Acceptance.CatalogApiFactory;
using static EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel.WorkbookFixture;

namespace EYMManagement.Api.Tests.Acceptance.CatechistClassroomExcel;

public sealed class MigrationTests
{
    internal const string ReceiptMigration = "20261220000000_AddCatalogExcelImportReceipts";

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Startup_adds_new_receipt_schema_after_child_migration_and_preserves_existing_rows(bool upgrade)
    {
        await using var catalog = CatalogDatabaseOwner.CreateUnprovisioned();
        using var db = new SqlConnection(catalog.ConnectionString);
        if (upgrade)
        {
            catalog.EnsureReadCommittedSnapshotEnabled();
            var options = new DbContextOptionsBuilder<CatalogDbContext>().UseSqlServer(catalog.ConnectionString).Options;
            await using (var prior = new CatalogDbContext(options))
                await prior.GetService<IMigrator>().MigrateAsync(ChildExcelMigrationTests.Migration);
            await db.OpenAsync();
            FeatureSql.Execute(db, """
                INSERT INTO Catechists (Id, SurnameAndMiddleName, GivenName, DateOfBirth,
                    Status, CreatedAt, UpdatedAt, CreatedBy, UpdatedBy)
                VALUES (@id, 'Fixture', 'Legacy', '1980-01-01', 'Active',
                    SYSUTCDATETIME(), SYSUTCDATETIME(), 'fixture', 'fixture')
                """, ("@id", FeatureTestApi.UnknownId));
            db.Close();
        }

        using var host = new CatalogApiFactory(database: catalog);
        using var client = host.CreateAuthorizedClient();
        await db.OpenAsync();
        var history = CatalogSql.ReadStrings(db, "SELECT MigrationId FROM __EFMigrationsHistory ORDER BY MigrationId");
        Assert.Equal(
            new[] { ChildExcelMigrationTests.Migration, ReceiptMigration },
            history.SkipWhile(id => id != ChildExcelMigrationTests.Migration).Take(2));
        Assert.Equal(upgrade ? 1 : 0, (await FeatureTestApi.ListRowsAsync(client, FeatureTestApi.Collection(Catechists))).Length);
        Assert.Equal(1, FeatureSql.Count(db, "SELECT COUNT(*) FROM sys.tables WHERE name = 'ChildImportReceipts'"));
        var columns = CatalogSql.ReadStrings(db, """
            SELECT c.name FROM sys.tables t JOIN sys.columns c ON t.object_id = c.object_id
            WHERE t.name = 'CatalogImportReceipts'
            """);
        foreach (var name in new[] { "Screen", "NonceHash", "ExpiresAtUtc", "CreatedCount", "UpdatedCount", "SkippedCount" })
            Assert.Contains(name, columns);
        Assert.DoesNotContain(columns, name => name is "Workbook" or "TargetId" or "ActorId" or "Token");
        var indexed = CatalogSql.ReadStrings(db, """
            SELECT CONCAT(c.name, ':', i.is_primary_key, ':', ty.name, ':', c.max_length)
            FROM sys.tables t JOIN sys.indexes i ON i.object_id = t.object_id
            JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id AND ic.key_ordinal > 0
            JOIN sys.columns c ON c.object_id = ic.object_id AND c.column_id = ic.column_id
            JOIN sys.types ty ON ty.user_type_id = c.user_type_id
            WHERE t.name = 'CatalogImportReceipts'
            """);
        Assert.Contains(indexed, item => item.StartsWith("Screen:1:", StringComparison.Ordinal));
        Assert.Contains("NonceHash:1:binary:32", indexed);
        Assert.Contains(indexed, item => item.StartsWith("ExpiresAtUtc:0:", StringComparison.Ordinal));
    }
}
