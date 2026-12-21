using System.Data;
using System.Text.Json;
using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Catalog;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Catalog.Classrooms.Import;

internal sealed class ClassroomWorkbookImportStore(CatalogDbContext db) : IClassroomWorkbookImportStore
{
    private const byte Target = 0;
    private const byte Year = 1;
    private const byte Division = 2;
    private const byte Occupied = 3;

    public Task<ClassroomImportFacts> ReadAsync(ClassroomImportLookups request, bool forUpdate, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(() => ReadCoreAsync(request, forUpdate, ct), ct);

    private async Task<ClassroomImportFacts> ReadCoreAsync(ClassroomImportLookups request, bool forUpdate,
        CancellationToken ct)
    {
        if (request.Targets.Count == 0 && request.Years.Count == 0 &&
            request.Divisions.Count == 0 && request.Slots.Count == 0)
            return new ClassroomImportFacts([], [], [], []);

        var slots = request.Slots.Distinct().Select(slot => new
        {
            year = slot.AcademicYearId,
            key = Convert.ToHexString(CatalogKeyEncoding.Encode(slot.CodeKey))
        });
        var parameters = new object[]
        {
            Json("@targets", request.Targets.Distinct()),
            Json("@years", request.Years.Distinct()),
            Json("@divisions", request.Divisions.Distinct()),
            Json("@slots", slots)
        };
        // These fixed fragments distinguish lock-free RCSI preview from transaction-held confirmation reads.
        var targetLock = forUpdate ? "WITH (UPDLOCK, HOLDLOCK)" : "";
        var factLock = forUpdate ? "WITH (HOLDLOCK)" : "";
        var sql = $"""
            SELECT CAST(0 AS tinyint) AS Kind, r.Id, r.AcademicYearId, r.ClassCode, r.Name, r.DivisionId,
                   CAST(NULL AS varbinary(max)) AS ClassCodeKey
            FROM dbo.Classrooms AS r {targetLock}
            INNER JOIN OPENJSON(@targets) WITH (Id uniqueidentifier '$') AS input ON input.Id = r.Id
            UNION ALL
            SELECT CAST(1 AS tinyint), y.Id, NULL, NULL, NULL, NULL, NULL
            FROM dbo.AcademicYears AS y {factLock}
            INNER JOIN OPENJSON(@years) WITH (Id uniqueidentifier '$') AS input ON input.Id = y.Id
            UNION ALL
            SELECT CAST(2 AS tinyint), d.Id, NULL, NULL, NULL, NULL, NULL
            FROM dbo.Divisions AS d {factLock}
            INNER JOIN OPENJSON(@divisions) WITH (Id uniqueidentifier '$') AS input ON input.Id = d.Id
            UNION ALL
            SELECT CAST(3 AS tinyint), r.Id, r.AcademicYearId, NULL, NULL, NULL, r.ClassCodeKey
            FROM OPENJSON(@slots) WITH (YearId uniqueidentifier '$.year', Encoded nvarchar(max) '$.key') AS input
            INNER JOIN dbo.Classrooms AS r {factLock}
                ON r.AcademicYearId = input.YearId AND r.ClassCodeKey = CONVERT(varbinary(max), input.Encoded, 2)
            """;
        var facts = await db.Database.SqlQueryRaw<RowFact>(sql, parameters).ToListAsync(ct);
        var targets = facts.Where(row => row.Kind == Target).ToArray();
        var tracked = new Dictionary<Guid, Classroom>();
        if (forUpdate && targets.Length > 0)
        {
            tracked = await db.Set<Classroom>().FromSqlInterpolated($"""
                SELECT r.*
                FROM dbo.Classrooms AS r
                INNER JOIN OPENJSON({JsonSerializer.Serialize(targets.Select(target => target.Id))})
                    WITH (Id uniqueidentifier '$') AS input ON input.Id = r.Id
                """).AsTracking().ToDictionaryAsync(room => room.Id, ct);
        }

        return new ClassroomImportFacts(
            targets.Select(row => new ClassroomImportTarget(row.Id, row.AcademicYearId!.Value,
                row.ClassCode!, row.Name!, row.DivisionId!.Value, tracked.GetValueOrDefault(row.Id))).ToArray(),
            facts.Where(row => row.Kind == Year).Select(row => row.Id).ToArray(),
            facts.Where(row => row.Kind == Division).Select(row => row.Id).ToArray(),
            facts.Where(row => row.Kind == Occupied).Select(row =>
                new ClassroomCodeSlot(row.AcademicYearId!.Value, CatalogKeyEncoding.Decode(row.ClassCodeKey!))).ToArray());
    }

    private static SqlParameter Json<T>(string parameterName, IEnumerable<T> values) =>
        new(parameterName, SqlDbType.NVarChar, -1) { Value = JsonSerializer.Serialize(values) };

    private sealed class RowFact
    {
        public byte Kind { get; set; }
        public Guid Id { get; set; }
        public Guid? AcademicYearId { get; set; }
        public string? ClassCode { get; set; }
        public string? Name { get; set; }
        public Guid? DivisionId { get; set; }
        public byte[]? ClassCodeKey { get; set; }
    }
}
