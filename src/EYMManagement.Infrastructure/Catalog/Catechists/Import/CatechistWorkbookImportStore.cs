using System.Data;
using System.Text.Json;
using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Catalog;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Catalog.Catechists.Import;

internal sealed class CatechistWorkbookImportStore(CatalogDbContext db) : ICatechistWorkbookImportStore
{
    public Task<IReadOnlyList<Catechist>> ReadAsync(IReadOnlyList<Guid> ids, bool forUpdate, CancellationToken ct)
    {
        if (ids.Count == 0)
            return Task.FromResult<IReadOnlyList<Catechist>>([]);

        var input = new SqlParameter("@ids", SqlDbType.NVarChar, -1) { Value = JsonSerializer.Serialize(ids.Distinct()) };
        var source = forUpdate
            ? db.Set<Catechist>().FromSqlRaw("""
                SELECT p.*
                FROM dbo.Catechists AS p WITH (UPDLOCK, HOLDLOCK)
                INNER JOIN OPENJSON(@ids) WITH (Id uniqueidentifier '$') AS requested ON requested.Id = p.Id
                """, input).AsTracking()
            : db.Set<Catechist>().FromSqlRaw("""
                SELECT p.*
                FROM dbo.Catechists AS p
                INNER JOIN OPENJSON(@ids) WITH (Id uniqueidentifier '$') AS requested ON requested.Id = p.Id
                """, input).AsNoTracking();

        return SqlServerUnitOfWork.MapAsync(async () => (IReadOnlyList<Catechist>)await source.ToListAsync(ct), ct);
    }
}
