using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using SQLitePCL;

namespace EYMManagement.Infrastructure.Persistence;

public sealed class CatalogDbContext(DbContextOptions<CatalogDbContext> options) : DbContext(options)
{
    public async Task InitializeAsync()
    {
        var connection = (SqliteConnection)Database.GetDbConnection();
        var settings = new SqliteConnectionStringBuilder(connection.ConnectionString);
        string? databasePath;
        await Database.OpenConnectionAsync();
        try
        {
            // SQLite resolves URI options when it opens the connection, including mode=ro and mode=memory.
            var handle = connection.Handle!;
            databasePath = raw.sqlite3_db_filename(handle, "main").utf8_to_string();
            if (raw.sqlite3_db_readonly(handle, "main") != 0 || string.IsNullOrEmpty(databasePath))
            {
                throw new InvalidOperationException("Configure a writable local SQLite database file for the catalog.");
            }

            // With WAL and private caches, readers cannot block the writer's commit.
            await using var command = connection.CreateCommand();
            command.CommandText = "PRAGMA journal_mode=WAL;";
            if (await command.ExecuteScalarAsync() is not string mode ||
                !string.Equals(mode, "wal", StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException("The catalog database must support SQLite write-ahead logging.");
            }
        }
        finally
        {
            await Database.CloseConnectionAsync();
        }

        // EF opens a read-only connection to check existence before migrating.
        // Use the resolved filename so URI open-mode options do not override that check.
        if (settings.DataSource.StartsWith("file:", StringComparison.Ordinal))
        {
            settings.DataSource = databasePath;
            Database.SetConnectionString(settings.ConnectionString);
        }

        await Database.MigrateAsync();
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder) => CatalogModel.Configure(modelBuilder);
}
