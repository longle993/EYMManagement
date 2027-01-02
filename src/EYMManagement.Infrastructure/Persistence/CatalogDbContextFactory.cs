using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace EYMManagement.Infrastructure.Persistence;

public sealed class CatalogDbContextFactory : IDesignTimeDbContextFactory<CatalogDbContext>
{
    public CatalogDbContext CreateDbContext(string[] args)
    {
        var builder = new DbContextOptionsBuilder<CatalogDbContext>();
        builder.UseCatalogSqlServer(CatalogSqlServer.DesignConnectionString);
        return new CatalogDbContext(builder.Options);
    }
}

internal static class CatalogSqlServer
{
    internal const string DesignConnectionString =
        "Server=(localdb)\\MSSQLLocalDB;Database=EYMManagementCatalogDesign;Integrated Security=True;Encrypt=True;TrustServerCertificate=True";

    private static readonly HashSet<string> SystemDatabases = new(StringComparer.OrdinalIgnoreCase)
    {
        "master",
        "model",
        "msdb",
        "tempdb"
    };

    public static DbContextOptionsBuilder UseCatalogSqlServer(this DbContextOptionsBuilder builder, string? connectionString)
    {
        builder.UseSqlServer(RequireUserDatabase(connectionString), sql => sql.UseCompatibilityLevel(130).CommandTimeout(30));
        builder.AddInterceptors(new CatalogSqlServerConnectionInterceptor());
        return builder;
    }

    public static string RequireUserDatabase(string? connectionString)
    {
        if (string.IsNullOrWhiteSpace(connectionString) || !IsNamedUserDatabase(connectionString))
        {
            throw new InvalidOperationException(
                "Configure ConnectionStrings:Catalog with a SQL Server server and a named user database.");
        }

        return connectionString;
    }

    private static bool IsNamedUserDatabase(string connectionString)
    {
        SqlConnectionStringBuilder parsed;
        try
        {
            parsed = new SqlConnectionStringBuilder(connectionString);
        }
        catch (ArgumentException)
        {
            return false;
        }

        if (string.IsNullOrWhiteSpace(parsed.DataSource) || string.IsNullOrWhiteSpace(parsed.InitialCatalog))
            return false;

        return !SystemDatabases.Contains(parsed.InitialCatalog.Trim());
    }
}
