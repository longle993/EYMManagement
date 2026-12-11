using System.Data.Common;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace EYMManagement.Infrastructure.Persistence;

internal sealed class CatalogSqlServerConnectionInterceptor : DbConnectionInterceptor
{
    internal const string LockTimeoutCommand = "SET LOCK_TIMEOUT 5000";

    public override void ConnectionOpened(DbConnection connection, ConnectionEndEventData eventData)
    {
        using var command = connection.CreateCommand();
        command.CommandText = LockTimeoutCommand;
        command.ExecuteNonQuery();
    }

    public override async Task ConnectionOpenedAsync(
        DbConnection connection,
        ConnectionEndEventData eventData,
        CancellationToken cancellationToken = default)
    {
        await using var command = connection.CreateCommand();
        command.CommandText = LockTimeoutCommand;
        await command.ExecuteNonQueryAsync(cancellationToken);
    }
}
