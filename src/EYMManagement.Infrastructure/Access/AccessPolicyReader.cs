using EYMManagement.Application.Access;
using EYMManagement.Domain.Access;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Access;

internal sealed class AccessPolicyReader(CatalogDbContext db) : IAccessPolicyReader
{
    public Task<bool> IsAdministratorAsync(Guid accountId, CancellationToken ct) =>
        db.Set<AccessUserRole>().AsNoTracking().AnyAsync(membership =>
            membership.UserId == accountId &&
            membership.RoleId == AccessIds.Administrator &&
            membership.Status == AccessStatus.Active &&
            db.Set<AccessUser>().Any(user => user.Id == accountId && user.Status == AccessStatus.Active) &&
            db.Set<Roles>().Any(role => role.Id == AccessIds.Administrator && role.Status == AccessStatus.Active),
            ct);

    public Task<bool> HasGrantAsync(Guid accountId, string function, string action, CancellationToken ct) =>
        EffectiveGrantPairs(db, accountId, function, action).AnyAsync(ct);

    public Task<bool> HasAnyGrantAsync(
        Guid accountId, string function, IReadOnlyCollection<string> actions, CancellationToken ct)
    {
        if (actions.Count == 0)
            return Task.FromResult(false);

        return SqlServerUnitOfWork.MapAsync(
            () => EffectiveGrantQuery(db, accountId, function, action: null, actions: actions).AnyAsync(ct),
            ct);
    }

    internal static IQueryable<PermissionKey> EffectiveGrantPairs(
        CatalogDbContext db, Guid accountId, string? function = null, string? action = null) =>
        EffectiveGrantQuery(db, accountId, function, action, actions: null);

    private static IQueryable<PermissionKey> EffectiveGrantQuery(
        CatalogDbContext db,
        Guid accountId,
        string? function,
        string? action,
        IReadOnlyCollection<string>? actions)
    {
        var query =
            from grant in db.Set<Permission>().AsNoTracking()
            join pair in db.Set<ActionInFunction>().AsNoTracking() on grant.ActionInFunctionId equals pair.Id
            join functionRow in db.Set<Function>().AsNoTracking() on pair.FunctionId equals functionRow.Id
            join actionRow in db.Set<SystemAction>().AsNoTracking() on pair.SystemActionId equals actionRow.Id
            join membership in db.Set<AccessUserRole>().AsNoTracking() on grant.RoleId equals membership.RoleId
            join role in db.Set<Roles>().AsNoTracking() on membership.RoleId equals role.Id
            join user in db.Set<AccessUser>().AsNoTracking() on membership.UserId equals user.Id
            where user.Id == accountId &&
                (function == null || functionRow.Code == function) &&
                (action == null || actionRow.Code == action) &&
                user.Status == AccessStatus.Active &&
                membership.Status == AccessStatus.Active &&
                role.Status == AccessStatus.Active &&
                grant.Status == Domain.Catalog.CatalogStatus.Active &&
                pair.Status == Domain.Catalog.CatalogStatus.Active &&
                functionRow.Status == Domain.Catalog.CatalogStatus.Active &&
                actionRow.Status == Domain.Catalog.CatalogStatus.Active
            select new { Function = functionRow.Code, Action = actionRow.Code };

        if (actions is not null)
            query = query.Where(row => actions.Contains(row.Action));

        return query.Select(row => new PermissionKey(row.Function, row.Action));
    }
}
