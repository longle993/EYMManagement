using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Persistence;

public sealed class CatalogDbContext(DbContextOptions<CatalogDbContext> options) : DbContext(options)
{
    public async Task InitializeAsync()
    {
        await Database.OpenConnectionAsync();
        try
        {
            // With WAL and private caches, readers cannot block the writer's commit.
            await using var command = Database.GetDbConnection().CreateCommand();
            command.CommandText = "PRAGMA journal_mode=WAL;";
            if (await command.ExecuteScalarAsync() is not string mode ||
                !string.Equals(mode, "wal", StringComparison.OrdinalIgnoreCase))
            {
                throw new InvalidOperationException("The catalog database must support SQLite write-ahead logging.");
            }

            await Database.MigrateAsync();
        }
        finally
        {
            await Database.CloseConnectionAsync();
        }
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder) => CatalogModel.Configure(modelBuilder);
}
