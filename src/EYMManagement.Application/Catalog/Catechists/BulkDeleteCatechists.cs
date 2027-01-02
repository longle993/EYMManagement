using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record BulkDeleteCatechistsCommand(Guid[]? Ids) : IRequest;

internal sealed class BulkDeleteCatechistsValidator : AbstractValidator<BulkDeleteCatechistsCommand>
{
    public BulkDeleteCatechistsValidator() =>
        RuleFor(command => command.Ids).ValidBulkDeleteIds();
}

internal sealed class BulkDeleteCatechistsHandler(
    ICatalogRepository<Catechist> catechists,
    ICatalogRepository<CatechistAssignment> assignments,
    IUnitOfWork unitOfWork) : IRequestHandler<BulkDeleteCatechistsCommand>
{
    public Task Handle(BulkDeleteCatechistsCommand command, CancellationToken ct) =>
        CatalogBulkDelete.DeleteAsync(command.Ids!, catechists, unitOfWork,
            ids => row => Enumerable.Contains(ids, row.Id),
            (ids, token) => assignments.AnyAsync(assignment => Enumerable.Contains(ids, assignment.CatechistId), token), ct, rebuildRosters: true);
}
