using System.Linq.Expressions;
using EYMManagement.Application.Abstractions;
using FluentValidation;

namespace EYMManagement.Application.Catalog;

internal static class CatalogBulkDelete
{
    private const int MaximumIds = 100;

    internal static void ValidBulkDeleteIds<TCommand>(this IRuleBuilder<TCommand, Guid[]?> rule) =>
        rule.Must(ids => ids is { Length: > 0 and <= MaximumIds } && !ids.Contains(Guid.Empty))
            .WithMessage($"Provide between 1 and {MaximumIds} nonempty IDs.");

    internal static async Task DeleteAsync<TEntity>(
        Guid[] ids,
        ICatalogRepository<TEntity> repository,
        IUnitOfWork unitOfWork,
        Func<Guid[], Expression<Func<TEntity, bool>>> matchIds,
        Func<Guid[], CancellationToken, Task<bool>>? anyInUse,
        CancellationToken ct, bool rebuildRosters = false) where TEntity : class
    {
        var distinctIds = ids.Distinct().ToArray();
        var commitAttempted = false;
        await using var transaction = rebuildRosters
            ? await unitOfWork.BeginRosterWriteAsync(ct, rebuild: true)
            : await unitOfWork.BeginWriteAsync(ct);
        try
        {
            var selected = await repository.ListForUpdateAsync(matchIds(distinctIds), ct);
            if (selected.Count != distinctIds.Length)
                throw new CatalogException("resource_not_found");

            if (anyInUse is not null && await anyInUse(distinctIds, ct))
                throw new CatalogException("resource_in_use");

            foreach (var entity in selected)
                repository.Remove(entity);

            await unitOfWork.SaveChangesAsync(ct);
            commitAttempted = true;
            await transaction.CommitAsync(ct);
        }
        catch (CatalogException)
        {
            throw;
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested)
        {
            throw;
        }
        catch (Exception exception) when (!commitAttempted)
        {
            try
            {
                await transaction.RollbackAsync(CancellationToken.None);
            }
            catch (Exception)
            {
                throw exception;
            }

            throw CatalogException.BulkDeleteRolledBack(exception);
        }
    }
}
