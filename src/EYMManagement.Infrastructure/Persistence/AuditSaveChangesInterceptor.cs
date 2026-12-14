using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using EYMManagement.Infrastructure.Access;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace EYMManagement.Infrastructure.Persistence;

internal sealed class AuditSaveChangesInterceptor(
    ICurrentActor actor, AccessAuditContext audit, TimeProvider clock) : SaveChangesInterceptor
{
    public override InterceptionResult<int> SavingChanges(
        DbContextEventData eventData, InterceptionResult<int> result)
    {
        StampAudit(eventData.Context);
        return result;
    }

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default)
    {
        cancellationToken.ThrowIfCancellationRequested();
        StampAudit(eventData.Context);
        return ValueTask.FromResult(result);
    }

    private void StampAudit(DbContext? db)
    {
        if (db is null)
            return;

        var entries = db.ChangeTracker.Entries<IAuditedRecord>()
            .Where(entry => entry.State is EntityState.Added or EntityState.Modified)
            .ToArray();
        if (entries.Length == 0)
            return;

        var utcNow = clock.GetUtcNow().UtcDateTime;
        var actorId = audit.Actor ?? actor.Id;
        foreach (var entry in entries)
        {
            var createdAt = entry.Property(record => record.CreatedAt);
            var createdBy = entry.Property(record => record.CreatedBy);
            if (entry.State == EntityState.Added)
            {
                createdAt.CurrentValue = utcNow;
                createdBy.CurrentValue = actorId;
            }
            else
            {
                createdAt.IsModified = false;
                createdBy.IsModified = false;
            }

            entry.Property(record => record.UpdatedAt).CurrentValue = utcNow;
            entry.Property(record => record.UpdatedBy).CurrentValue = actorId;
        }
    }
}
