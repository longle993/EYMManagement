using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Persistence;

public sealed class CatalogDbContext(DbContextOptions<CatalogDbContext> options) : DbContext(options)
{
    public async Task InitializeAsync()
    {
        await Database.MigrateAsync();
        var connection = Database.GetDbConnection();
        await Database.OpenConnectionAsync();
        try
        {
            await using var command = connection.CreateCommand();
            command.CommandText = """
                SELECT is_read_committed_snapshot_on
                FROM sys.databases
                WHERE database_id = DB_ID()
                """;
            var enabled = await command.ExecuteScalarAsync();
            if (!IsEnabled(enabled))
            {
                throw new InvalidOperationException(
                    "The catalog database must enable read committed snapshot before serving.");
            }
        }
        finally
        {
            await Database.CloseConnectionAsync();
        }
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder) => CatalogModel.Configure(modelBuilder);

    private static bool IsEnabled(object? value) => value switch
    {
        bool enabled => enabled,
        byte flag => flag != 0,
        short flag => flag != 0,
        int flag => flag != 0,
        long flag => flag != 0,
        _ => false
    };
}
