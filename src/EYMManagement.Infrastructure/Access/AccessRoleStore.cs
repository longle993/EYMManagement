using EYMManagement.Application.Abstractions;
using EYMManagement.Application.Access;
using EYMManagement.Application.Catalog;
using EYMManagement.Domain.Access;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Access;

internal sealed class AccessRoleStore(
    CatalogDbContext db,
    IUnitOfWork unitOfWork,
    RoleManager<Roles> roles,
    AccessPolicyReader policy,
    ICurrentActor actor) : IAccessRoleStore
{
    public async Task<CreatedRole> CreateAsync(string name, CancellationToken ct)
    {
        await using var tx = await unitOfWork.BeginWriteAsync(ct);
        if (await roles.FindByNameAsync(name) is not null)
            throw new CatalogException("duplicate_role_name");

        var role = new Roles
        {
            Id = Guid.NewGuid(),
            Name = name,
            Status = AccessStatus.Active
        };
        var result = await roles.CreateAsync(role);
        if (!result.Succeeded)
        {
            throw new CatalogException(result.Errors.Any(error => error.Code is "DuplicateRoleName")
                ? "duplicate_role_name"
                : "validation_failed");
        }

        await tx.CommitAsync(ct);
        return new CreatedRole(role.Id, role.Name ?? name);
    }

    public async Task SetMembershipAsync(Guid userId, Guid roleId, bool enabled, CancellationToken ct)
    {
        await using var tx = await unitOfWork.BeginWriteAsync(ct);
        await policy.RequireAdministratorAsync(actor, ct);
        if (!await db.Set<AccessUser>().AnyAsync(user => user.Id == userId && user.Status == AccessStatus.Active, ct) ||
            !await db.Set<Roles>().AnyAsync(role => role.Id == roleId && role.Status == AccessStatus.Active, ct))
            throw new CatalogException("resource_not_found");

        var membership = await db.Set<AccessUserRole>()
            .SingleOrDefaultAsync(row => row.UserId == userId && row.RoleId == roleId, ct);
        if (membership is null && enabled)
        {
            db.Set<AccessUserRole>().Add(new AccessUserRole
            {
                UserId = userId,
                RoleId = roleId,
                Status = AccessStatus.Active
            });
            await SaveIdempotentAsync(ct);
        }
        else if (membership is not null)
        {
            var status = enabled ? AccessStatus.Active : AccessStatus.Inactive;
            if (membership.Status != status)
            {
                if (!enabled && roleId == AccessIds.Administrator)
                    await policy.RequireAnotherAdministratorAsync(userId, ct);
                membership.Status = status;
                await unitOfWork.SaveChangesAsync(ct);
            }
        }

        await tx.CommitAsync(ct);
    }

    public async Task RetireAsync(Guid roleId, CancellationToken ct)
    {
        await using var tx = await unitOfWork.BeginWriteAsync(ct);
        await policy.RequireAdministratorAsync(actor, ct);
        if (roleId == AccessIds.Administrator)
            throw new CatalogException("administrator_role_protected");

        var role = await db.Set<Roles>().SingleOrDefaultAsync(row => row.Id == roleId, ct)
            ?? throw new CatalogException("resource_not_found");
        if (role.Status == AccessStatus.Inactive)
            return;

        role.Status = AccessStatus.Inactive;
        await unitOfWork.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
    }

    public async Task SetGrantAsync(Guid roleId, string function, string action, bool enabled, CancellationToken ct)
    {
        await using var tx = await unitOfWork.BeginWriteAsync(ct);
        await policy.RequireAdministratorAsync(actor, ct);
        if (!CatalogPermissionKeys.Contains(function, action) ||
            !await db.Set<Roles>().AnyAsync(role => role.Id == roleId && role.Status == AccessStatus.Active, ct))
            throw new CatalogException("resource_not_found");

        var pairId = await (
            from pair in db.Set<ActionInFunction>()
            join functionRow in db.Set<Function>() on pair.FunctionId equals functionRow.Id
            join actionRow in db.Set<SystemAction>() on pair.SystemActionId equals actionRow.Id
            where functionRow.Code == function && actionRow.Code == action
            select pair.Id).SingleOrDefaultAsync(ct);
        if (pairId == Guid.Empty)
            throw new CatalogException("resource_not_found");

        var grant = await db.Set<Permission>().FirstOrDefaultAsync(
            row => row.RoleId == roleId && row.ActionInFunctionId == pairId, ct);
        if (enabled && grant is null)
        {
            db.Set<Permission>().Add(new Permission(roleId, pairId));
            await SaveIdempotentAsync(ct);
        }
        else if (!enabled && grant is not null)
        {
            db.Set<Permission>().Remove(grant);
            await db.SaveChangesAsync(ct);
        }

        await tx.CommitAsync(ct);
    }

    private async Task SaveIdempotentAsync(CancellationToken ct)
    {
        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException exception) when (IsUniqueConflict(exception))
        {
            db.ChangeTracker.Clear();
        }
    }

    private static bool IsUniqueConflict(Exception exception)
    {
        for (var current = exception; current is not null; current = current.InnerException)
        {
            if (current is SqlException sql && sql.Errors.Cast<SqlError>().Any(error => error.Number is 2601 or 2627))
                return true;
        }

        return false;
    }
}
