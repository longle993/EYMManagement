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
            if (await db.Set<Roles>().AnyAsync(role => role.Id == AccessIds.Administrator, ct))
            {
                await tx.CommitAsync(ct);
                return;
            }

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

            var functionIds = new Dictionary<string, Guid>(StringComparer.Ordinal);
            foreach (var code in CatalogPermissionKeys.Functions)
            {
                var id = Guid.NewGuid();
                functionIds[code] = id;
                db.Set<Function>().Add(new Function(id, code));
            }

            var actionIds = new Dictionary<string, Guid>(StringComparer.Ordinal);
            foreach (var code in CatalogPermissionKeys.Actions)
            {
                var id = Guid.NewGuid();
                actionIds[code] = id;
                db.Set<SystemAction>().Add(new SystemAction(id, code));
            }

            foreach (var pair in CatalogPermissionKeys.Pairs)
            {
                var pairId = Guid.NewGuid();
                db.Set<ActionInFunction>().Add(new ActionInFunction(
                    pairId, functionIds[pair.Function], actionIds[pair.Action]));
                db.Set<Permission>().Add(new Permission(role.Id, pairId));
            }

            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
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
