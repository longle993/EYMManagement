using System.Data;
using System.Text.Json;
using EYMManagement.Application.Catalog;
using EYMManagement.Application.Dashboards;
using EYMManagement.Domain.Access;
using EYMManagement.Domain.Dashboards;
using EYMManagement.Infrastructure.Access;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Dashboards;

internal sealed class SqlDashboardStore(CatalogDbContext db) : IDashboardStore
{
    private static readonly JsonSerializerOptions WidgetJson = new(JsonSerializerDefaults.Web);

    public async Task<DashboardLayoutDto[]> ListAsync(CancellationToken ct) =>
        (await db.Set<DashboardLayout>().AsNoTracking().OrderBy(x => x.Name).ThenBy(x => x.Id).ToArrayAsync(ct))
        .Select(ToDto).ToArray();

    public async Task<DashboardLayoutDto> GetAsync(Guid id, CancellationToken ct) =>
        ToDto(await db.Set<DashboardLayout>().AsNoTracking().SingleOrDefaultAsync(x => x.Id == id, ct)
            ?? throw new CatalogException("resource_not_found"));

    public Task<DashboardLayoutDto> SaveLayoutAsync(Guid? id, DashboardLayoutBody body, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            var layout = id is null
                ? new DashboardLayout(Guid.NewGuid())
                : await db.Set<DashboardLayout>().FindAsync([id.Value], ct) ?? throw new CatalogException("resource_not_found");
            if (id is not null && layout.Version != body.ExpectedVersion)
                throw new CatalogException("dashboard_version_conflict");
            await using var transaction = await db.Database.BeginTransactionAsync(IsolationLevel.RepeatableRead, ct);
            var activeRoleIds = await db.Set<Roles>()
                .CountAsync(x => x.Status == AccessStatus.Active && body.RoleIds.Contains(x.Id), ct);
            if (activeRoleIds != body.RoleIds.Length)
                throw CatalogException.Validation("roleIds", "Choose existing active roles.");

            layout.Revise(body.Name.Trim(), body.Enabled, body.RoleIds, JsonSerializer.Serialize(body.Widgets, WidgetJson));
            if (id is null)
                db.Add(layout);
            await SaveRevisionAsync(ct);
            await transaction.CommitAsync(ct);
            return ToDto(layout);
        }, ct);

    public async Task<DashboardArrangementDto> ReadArrangementAsync(CancellationToken ct) =>
        ToDto(await db.Set<DashboardArrangement>().AsNoTracking().SingleAsync(ct));

    public Task<DashboardArrangementDto> ArrangeAsync(DashboardArrangementBody body, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            var arrangement = await db.Set<DashboardArrangement>().SingleAsync(ct);
            if (arrangement.Version != body.ExpectedVersion)
                throw new CatalogException("dashboard_version_conflict");
            var count = await db.Set<DashboardLayout>().CountAsync(x => body.OrderedLayoutIds.Contains(x.Id), ct);
            if (count != body.OrderedLayoutIds.Length)
                throw CatalogException.Validation("orderedLayoutIds", "Choose existing layouts.");

            arrangement.Revise(body.OrderedLayoutIds, body.DefaultLayoutId);
            await SaveRevisionAsync(ct);
            return ToDto(arrangement);
        }, ct);

    public async Task<DashboardEligibleDto> ReadEligibleAsync(Guid accountId, CancellationToken ct)
    {
        var eligible = await EligibleAsync(accountId, ct);
        var first = eligible.FirstOrDefault();
        var saved = await db.Set<DashboardPreference>().Where(x => x.AccountId == accountId)
            .Select(x => (Guid?)x.LayoutId).SingleOrDefaultAsync(ct);
        var active = EligibleId(saved) ?? EligibleId(first?.DefaultLayoutId) ?? first?.Layout.Id;
        return new(eligible.Select(x => new DashboardLayoutChoice(x.Layout.Id, x.Layout.Name)).ToArray(), active);

        Guid? EligibleId(Guid? id) => eligible.Any(x => x.Layout.Id == id) ? id : null;
    }

    public async Task<DashboardLayoutDto> ReadEligibleLayoutAsync(Guid accountId, Guid layoutId, CancellationToken ct)
    {
        var selected = (await EligibleAsync(accountId, ct, layoutId)).SingleOrDefault();
        if (selected is null)
            throw new CatalogException("resource_not_found");
        return ToDto(selected.Layout);
    }

    public Task<bool> SelectAsync(Guid accountId, Guid layoutId, CancellationToken ct) =>
        SqlServerUnitOfWork.MapAsync(async () =>
        {
            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            var preference = await db.Set<DashboardPreference>()
                .FromSqlInterpolated($"""
                    SELECT * FROM dbo.DashboardPreferences WITH (UPDLOCK, HOLDLOCK)
                    WHERE AccountId = {accountId}
                    """).SingleOrDefaultAsync(ct);
            if ((await EligibleAsync(accountId, ct, layoutId)).Length == 0)
                return false;
            if (preference is null)
                db.Add(new DashboardPreference(accountId, layoutId));
            else
                preference.Select(layoutId);
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            return true;
        }, ct);

    private async Task<EligibleLayout[]> EligibleAsync(Guid accountId, CancellationToken ct, Guid? layoutId = null)
    {
        var roleIds = AccessPolicyReader.ActiveRoleIds(db, accountId);
        var eligible = await (
            from arrangement in db.Set<DashboardArrangement>()
            from layout in db.Set<DashboardLayout>()
            where (layoutId == null || layout.Id == layoutId) && layout.Enabled &&
                arrangement.OrderedLayoutIds.Contains(layout.Id) &&
                roleIds.Any(role => layout.RoleIds.Contains(role))
            select new EligibleLayout(layout, arrangement.DefaultLayoutId, arrangement.OrderedLayoutIds))
            .AsNoTracking().ToArrayAsync(ct);
        if (eligible.Length == 0)
            return eligible;
        var byId = eligible.ToDictionary(x => x.Layout.Id);
        return eligible[0].Order.Where(byId.ContainsKey).Select(id => byId[id]).ToArray();
    }

    private async Task SaveRevisionAsync(CancellationToken ct)
    {
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateConcurrencyException error)
        {
            throw new CatalogException("dashboard_version_conflict", error);
        }
    }

    private static DashboardLayoutDto ToDto(DashboardLayout layout) =>
        new(layout.Id, layout.Name, layout.Enabled, layout.Version, layout.RoleIds,
            JsonSerializer.Deserialize<DashboardWidgetBody[]>(layout.WidgetsJson, WidgetJson)!);

    private static DashboardArrangementDto ToDto(DashboardArrangement arrangement) =>
        new(arrangement.Version, arrangement.OrderedLayoutIds, arrangement.DefaultLayoutId);

    private sealed record EligibleLayout(DashboardLayout Layout, Guid? DefaultLayoutId, Guid[] Order);
}
