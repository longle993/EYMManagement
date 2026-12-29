using FluentValidation;
using MediatR;

namespace EYMManagement.Application.Catalog;

public sealed record ListCatechistQrRosterQuery(string? Q, string? Status, int? Page, int? PageSize)
    : IRequest<PageFiltered<CatechistQrRosterItem>>;

public sealed class ListCatechistQrRosterValidator : AbstractValidator<ListCatechistQrRosterQuery>
{
    public ListCatechistQrRosterValidator()
    {
        RuleFor(x => x.Q)
            .Must(q => q is null || q.Trim().Length <= CatechistQrValidation.MaxQueryLength)
            .WithMessage("Search query must be at most 100 characters.");
        RuleFor(x => x.Status)
            .Must(CatechistQrValidation.IsValidRosterStatus)
            .WithMessage("Status must be 'issued' or 'unissued'.");
        this.CatalogPage(x => x.Page, x => x.PageSize);
    }
}

public sealed class ListCatechistQrRosterHandler(ICatechistQrStore store)
    : IRequestHandler<ListCatechistQrRosterQuery, PageFiltered<CatechistQrRosterItem>>
{
    public Task<PageFiltered<CatechistQrRosterItem>> Handle(ListCatechistQrRosterQuery request, CancellationToken ct)
    {
        var query = string.IsNullOrWhiteSpace(request.Q) ? null : request.Q.Trim();
        var status = string.IsNullOrWhiteSpace(request.Status) ? null : request.Status;
        var page = CatalogPageValidation.Resolve(request.Page, request.PageSize);
        return store.ListRosterAsync(query, status, page, ct);
    }
}

public sealed record IssueCatechistQrCommand(IReadOnlyList<Guid> CatechistIds)
    : IRequest<CatechistQrIssueResponse>;

public sealed class IssueCatechistQrValidator : AbstractValidator<IssueCatechistQrCommand>
{
    public IssueCatechistQrValidator()
    {
        RuleFor(x => x.CatechistIds)
            .Must(CatechistQrValidation.HasValidSelection)
            .WithMessage("Provide between 1 and 100 distinct non-empty catechist IDs.");
    }
}

public sealed class IssueCatechistQrHandler(ICatechistQrStore store)
    : IRequestHandler<IssueCatechistQrCommand, CatechistQrIssueResponse>
{
    public Task<CatechistQrIssueResponse> Handle(IssueCatechistQrCommand request, CancellationToken ct) =>
        store.IssueMissingAsync(request.CatechistIds, ct);
}

public sealed record ReissueCatechistQrCommand(Guid CatechistId) : IRequest;

public sealed class ReissueCatechistQrValidator : AbstractValidator<ReissueCatechistQrCommand>
{
    public ReissueCatechistQrValidator()
    {
        RuleFor(x => x.CatechistId).NotEmpty().WithMessage("Catechist ID is required.");
    }
}

public sealed class ReissueCatechistQrHandler(ICatechistQrStore store)
    : IRequestHandler<ReissueCatechistQrCommand>
{
    public Task Handle(ReissueCatechistQrCommand request, CancellationToken ct) =>
        store.ReissueAsync(request.CatechistId, ct);
}

public sealed record GetCatechistQrImageQuery(Guid CatechistId) : IRequest<byte[]>;

public sealed class GetCatechistQrImageValidator : AbstractValidator<GetCatechistQrImageQuery>
{
    public GetCatechistQrImageValidator()
    {
        RuleFor(x => x.CatechistId).NotEmpty().WithMessage("Catechist ID is required.");
    }
}

public sealed class GetCatechistQrImageHandler(ICatechistQrStore store)
    : IRequestHandler<GetCatechistQrImageQuery, byte[]>
{
    public Task<byte[]> Handle(GetCatechistQrImageQuery request, CancellationToken ct) =>
        store.RenderCatechistPngAsync(request.CatechistId, ct);
}

public sealed record ExportCatechistQrGroupQuery(IReadOnlyList<Guid> CatechistIds)
    : IRequest<CatechistQrExportPdfResult>;

public sealed class ExportCatechistQrGroupValidator : AbstractValidator<ExportCatechistQrGroupQuery>
{
    public ExportCatechistQrGroupValidator()
    {
        RuleFor(x => x.CatechistIds)
            .Must(CatechistQrValidation.HasValidSelection)
            .WithMessage("Provide between 1 and 100 distinct non-empty catechist IDs.");
    }
}

public sealed class ExportCatechistQrGroupHandler(ICatechistQrStore store)
    : IRequestHandler<ExportCatechistQrGroupQuery, CatechistQrExportPdfResult>
{
    public Task<CatechistQrExportPdfResult> Handle(ExportCatechistQrGroupQuery request, CancellationToken ct) =>
        store.ExportGroupAsync(request.CatechistIds, ct);
}

public sealed record GetSelfCatechistQrQuery(Guid AccountId) : IRequest<CatechistSelfQrResponse>;

public sealed class GetSelfCatechistQrHandler(ICatechistQrStore store)
    : IRequestHandler<GetSelfCatechistQrQuery, CatechistSelfQrResponse>
{
    public Task<CatechistSelfQrResponse> Handle(GetSelfCatechistQrQuery request, CancellationToken ct) =>
        store.ReadMineAsync(request.AccountId, ct);
}

public sealed record GetSelfCatechistQrImageQuery(Guid AccountId) : IRequest<byte[]>;

public sealed class GetSelfCatechistQrImageHandler(ICatechistQrStore store)
    : IRequestHandler<GetSelfCatechistQrImageQuery, byte[]>
{
    public Task<byte[]> Handle(GetSelfCatechistQrImageQuery request, CancellationToken ct) =>
        store.RenderMinePngAsync(request.AccountId, ct);
}
