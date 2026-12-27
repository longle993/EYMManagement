using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Access;
using EYMManagement.Domain.Catalog;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Access;

internal sealed class AccessReadStore(CatalogDbContext db, IAccessPolicyReader policy) : IAccessReadStore
{
    public async Task<AccessMeResponse?> GetMeAsync(Guid accountId, CancellationToken ct)
    {
        var account = await db.Set<AccessUser>()
            .AsNoTracking()
            .Where(user => user.Id == accountId && user.Status == AccessStatus.Active)
            .Select(user => new { user.Id, user.UserName })
            .SingleOrDefaultAsync(ct);
        if (account is null || string.IsNullOrWhiteSpace(account.UserName))
            return null;

        var isAdministrator = await policy.IsAdministratorAsync(accountId, ct);
        var rawPairs = await AccessPolicyReader.EffectiveGrantPairs(db, accountId)
            .Distinct()
            .ToListAsync(ct);

        var permissions = rawPairs
            .Where(pair => CatalogPermissionKeys.Contains(pair.Function, pair.Action))
            .Distinct()
            .OrderBy(pair => pair.Function, StringComparer.Ordinal)
            .ThenBy(pair => pair.Action, StringComparer.Ordinal)
            .Select(pair => new AccessPermissionDto(pair.Function, pair.Action))
            .ToArray();

        return new AccessMeResponse(account.UserName, isAdministrator, permissions);
    }

    public async Task<PageFiltered<AccessUserSummaryDto>> ListUsersAsync(
        string? query, int page, int pageSize, CancellationToken ct)
    {
        var usersQuery = db.Set<AccessUser>()
            .AsNoTracking()
            .Where(user => user.Status == AccessStatus.Active && user.UserName != null);

        if (!string.IsNullOrEmpty(query))
        {
            var normalized = query.ToUpperInvariant();
            usersQuery = usersQuery.Where(user =>
                user.NormalizedUserName != null && user.NormalizedUserName.Contains(normalized));
        }

        var totalCount = await usersQuery.CountAsync(ct);
        var pageUsers = await usersQuery
            .OrderBy(user => user.NormalizedUserName)
            .ThenBy(user => user.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(user => new
            {
                user.Id,
                Username = user.UserName!,
                CatechistId = db.Set<AccountCatechistLink>()
                    .Where(link => link.AccountId == user.Id)
                    .Select(link => (Guid?)link.CatechistId)
                    .FirstOrDefault()
            })
            .ToListAsync(ct);

        if (pageUsers.Count == 0)
            return new PageFiltered<AccessUserSummaryDto>([], page, pageSize, totalCount);

        var userIds = pageUsers.Select(user => user.Id).ToArray();
        var memberships = await (
            from membership in db.Set<AccessUserRole>().AsNoTracking()
            join role in db.Set<Roles>().AsNoTracking() on membership.RoleId equals role.Id
            where userIds.Contains(membership.UserId) &&
                membership.Status == AccessStatus.Active &&
                role.Status == AccessStatus.Active &&
                role.Name != null
            orderby role.NormalizedName, role.Id
            select new { membership.UserId, role.Id, Name = role.Name! })
            .ToListAsync(ct);

        var rolesByUser = memberships
            .GroupBy(item => item.UserId)
            .ToDictionary(
                group => group.Key,
                group => (IReadOnlyList<AccessRoleSummaryDto>)group
                    .Select(item => new AccessRoleSummaryDto(item.Id, item.Name))
                    .ToArray());

        var items = pageUsers
            .Select(user => new AccessUserSummaryDto(
                user.Id,
                user.Username,
                rolesByUser.TryGetValue(user.Id, out var roles) ? roles : [],
                user.CatechistId))
            .ToArray();

        return new PageFiltered<AccessUserSummaryDto>(items, page, pageSize, totalCount);
    }

    public async Task<PageFiltered<AccessRoleSummaryDto>> ListRolesAsync(
        string? query, int page, int pageSize, CancellationToken ct)
    {
        var rolesQuery = db.Set<Roles>()
            .AsNoTracking()
            .Where(role => role.Status == AccessStatus.Active && role.Name != null);

        if (!string.IsNullOrEmpty(query))
        {
            var normalized = query.ToUpperInvariant();
            rolesQuery = rolesQuery.Where(role =>
                role.NormalizedName != null && role.NormalizedName.Contains(normalized));
        }

        var totalCount = await rolesQuery.CountAsync(ct);
        var items = await rolesQuery
            .OrderBy(role => role.NormalizedName)
            .ThenBy(role => role.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(role => new AccessRoleSummaryDto(role.Id, role.Name!))
            .ToListAsync(ct);

        return new PageFiltered<AccessRoleSummaryDto>(items, page, pageSize, totalCount);
    }

    public async Task<AccessRoleDetailDto?> GetRoleDetailAsync(Guid roleId, CancellationToken ct)
    {
        var role = await db.Set<Roles>()
            .AsNoTracking()
            .Where(item => item.Id == roleId && item.Status == AccessStatus.Active && item.Name != null)
            .Select(item => new { item.Id, Name = item.Name! })
            .SingleOrDefaultAsync(ct);
        if (role is null)
            return null;

        var rawGranted = await (
            from grant in db.Set<Permission>().AsNoTracking()
            join pair in db.Set<ActionInFunction>().AsNoTracking() on grant.ActionInFunctionId equals pair.Id
            join functionRow in db.Set<Function>().AsNoTracking() on pair.FunctionId equals functionRow.Id
            join actionRow in db.Set<SystemAction>().AsNoTracking() on pair.SystemActionId equals actionRow.Id
            where grant.RoleId == roleId &&
                grant.Status == CatalogStatus.Active &&
                pair.Status == CatalogStatus.Active &&
                functionRow.Status == CatalogStatus.Active &&
                actionRow.Status == CatalogStatus.Active
            select new PermissionKey(functionRow.Code, actionRow.Code))
            .Distinct()
            .ToListAsync(ct);

        var supported = CatalogPermissionKeys.Pairs
            .OrderBy(pair => pair.Function, StringComparer.Ordinal)
            .ThenBy(pair => pair.Action, StringComparer.Ordinal)
            .Select(pair => new AccessPermissionDto(pair.Function, pair.Action))
            .ToArray();

        var granted = rawGranted
            .Where(pair => CatalogPermissionKeys.Contains(pair.Function, pair.Action))
            .Distinct()
            .OrderBy(pair => pair.Function, StringComparer.Ordinal)
            .ThenBy(pair => pair.Action, StringComparer.Ordinal)
            .Select(pair => new AccessPermissionDto(pair.Function, pair.Action))
            .ToArray();

        return new AccessRoleDetailDto(role.Id, role.Name, supported, granted);
    }
}
