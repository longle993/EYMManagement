using EYMManagement.Application.Abstractions;
using EYMManagement.Domain.Catalog;
using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record BulkDeleteChildrenCommand(Guid[]? Ids) : IRequest;

internal sealed class BulkDeleteChildrenValidator : AbstractValidator<BulkDeleteChildrenCommand>
{
    public BulkDeleteChildrenValidator() =>
        RuleFor(command => command.Ids).ValidBulkDeleteIds();
}

internal sealed class BulkDeleteChildrenHandler(
    ICatalogRepository<Child> children,
    ICatalogRepository<ChildEnrollment> enrollments,
    IUnitOfWork unitOfWork) : IRequestHandler<BulkDeleteChildrenCommand>
{
    public Task Handle(BulkDeleteChildrenCommand command, CancellationToken ct) =>
        CatalogBulkDelete.DeleteAsync(command.Ids!, children, unitOfWork,
            ids => row => Enumerable.Contains(ids, row.Id),
            (ids, token) => enrollments.AnyAsync(enrollment => Enumerable.Contains(ids, enrollment.ChildId), token), ct);
}
