using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Access;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace EYMManagement.Infrastructure.Access;

internal sealed class AccessBootstrap(
    CatalogDbContext db,
    IUnitOfWork unitOfWork,
    UserManager<AccessUser> users,
    RoleManager<Roles> roles,
    AccessAuditContext audit,
    IConfiguration configuration) : IAccessBootstrap
{
    public async Task EnsureAsync(CancellationToken ct)
    {
        using (audit.Push(AccessAuditContext.Bootstrap))
        {
            await using var tx = await unitOfWork.BeginWriteAsync(ct);
            var administratorExists = await db.Set<Roles>().AnyAsync(role => role.Id == AccessIds.Administrator, ct);
            if (!administratorExists)
                await ProvisionAdministratorAsync(ct);

            await EnsureVocabularyAsync(grantBootstrap: !administratorExists, ct);
            if (db.ChangeTracker.HasChanges())
                await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        }
    }

    private async Task ProvisionAdministratorAsync(CancellationToken ct)
    {
            var username = configuration["AccessBootstrap:Username"];
            var password = configuration["AccessBootstrap:Password"];
            if (string.IsNullOrEmpty(username) || string.IsNullOrEmpty(password) || !CanProvision(username, password))
                throw new InvalidOperationException("Access bootstrap could not start.");
            if (await users.FindByNameAsync(username) is not null)
                throw new InvalidOperationException("Access bootstrap could not start.");

            var role = new Roles
            {
                Id = AccessIds.Administrator,
                Name = "Administrator",
                Status = AccessStatus.Active
            };
            if (!(await roles.CreateAsync(role)).Succeeded)
                throw new InvalidOperationException("Access bootstrap could not start.");

            var user = new AccessUser
            {
                Id = Guid.NewGuid(),
                UserName = username,
                Status = AccessStatus.Active,
                LockoutEnabled = true
            };
            if (!(await users.CreateAsync(user, password)).Succeeded)
                throw new InvalidOperationException("Access bootstrap could not start.");

            db.Set<AccessUserRole>().Add(new AccessUserRole
            {
                UserId = user.Id,
                RoleId = role.Id,
                Status = AccessStatus.Active
            });
    }

    private async Task EnsureVocabularyAsync(bool grantBootstrap, CancellationToken ct)
    {
        var functionIds = await db.Set<Function>().AsNoTracking()
            .Select(row => new { row.Id, row.Code })
            .ToDictionaryAsync(row => row.Code, row => row.Id, StringComparer.Ordinal, ct);
        foreach (var code in CatalogPermissionKeys.Functions)
        {
            if (functionIds.ContainsKey(code))
                continue;
            var id = Guid.NewGuid();
            functionIds[code] = id;
            db.Set<Function>().Add(new Function(id, code));
        }

        var actionIds = await db.Set<SystemAction>().AsNoTracking()
            .Select(row => new { row.Id, row.Code })
            .ToDictionaryAsync(row => row.Code, row => row.Id, StringComparer.Ordinal, ct);
        foreach (var code in CatalogPermissionKeys.Actions)
        {
            if (actionIds.ContainsKey(code))
                continue;
            var id = Guid.NewGuid();
            actionIds[code] = id;
            db.Set<SystemAction>().Add(new SystemAction(id, code));
        }

        var existingPairs = await db.Set<ActionInFunction>().AsNoTracking()
            .Select(row => new { row.Id, row.FunctionId, row.SystemActionId })
            .ToListAsync(ct);
        var pairIds = existingPairs.ToDictionary(row => (row.FunctionId, row.SystemActionId), row => row.Id);
        foreach (var pair in CatalogPermissionKeys.Pairs)
        {
            var key = (functionIds[pair.Function], actionIds[pair.Action]);
            if (pairIds.ContainsKey(key))
                continue;
            var id = Guid.NewGuid();
            pairIds[key] = id;
            db.Set<ActionInFunction>().Add(new ActionInFunction(id, key.Item1, key.Item2));
        }

        if (!grantBootstrap)
            return;

        foreach (var pair in CatalogPermissionKeys.BootstrapGrants)
        {
            var pairId = pairIds[(functionIds[pair.Function], actionIds[pair.Action])];
            db.Set<Permission>().Add(new Permission(AccessIds.Administrator, pairId));
        }
    }

    private static bool CanProvision(string username, string password)
    {
        try
        {
            AccessRules.RequireUsername(username);
            AccessRules.RequirePassword(password);
            return true;
        }
        catch (CatalogException)
        {
            return false;
        }
    }
}
