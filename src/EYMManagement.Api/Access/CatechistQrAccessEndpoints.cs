using System.Security.Claims;
using EYMManagement.Api.Catalog;
using EYMManagement.Api.Security;
using EYMManagement.Application.Catalog;
using MediatR;
using Microsoft.AspNetCore.Http.HttpResults;
using Microsoft.AspNetCore.Mvc;

namespace EYMManagement.Api.Access;

internal sealed class CatechistQrRosterRequest
{
    [FromQuery(Name = "q")]
    public string? Q { get; init; }

    [FromQuery(Name = "status")]
    public string? Status { get; init; }

    [FromQuery(Name = "page")]
    public int? Page { get; init; }

    [FromQuery(Name = "pageSize")]
    public int? PageSize { get; init; }
}

internal sealed class CatechistQrAccessEndpoints(ISender sender, IHttpContextAccessor http)
{
    public static void Map(RouteGroupBuilder access)
    {
        access.MapGet("/catechist-qr/roster",
                ([AsParameters] CatechistQrRosterRequest request, CatechistQrAccessEndpoints handler, CancellationToken ct) =>
                    handler.Roster(request, ct))
            .RequireAuthorization(AccessAuthorization.CatechistQrRosterPolicy)
            .CatalogProblems(400, 503);

        access.MapGet("/me/catechist-qr",
                (CatechistQrAccessEndpoints handler, CancellationToken ct) => handler.Me(ct))
            .RequireAuthorization(AccessAuthorization.AuthenticatedPolicy)
            .CatalogProblems(503);

        access.MapGet("/me/catechist-qr/image",
                (CatechistQrAccessEndpoints handler, CancellationToken ct) => handler.MeImage(ct))
            .RequireAuthorization(AccessAuthorization.AuthenticatedPolicy)
            .ProducesQrPng()
            .CatalogProblems(404, 503);
    }

    public async Task<Ok<PageFiltered<CatechistQrRosterItem>>> Roster(
        CatechistQrRosterRequest request, CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(
            new ListCatechistQrRosterQuery(request.Q, request.Status, request.Page, request.PageSize), ct));

    public async Task<Ok<CatechistSelfQrResponse>> Me(CancellationToken ct) =>
        TypedResults.Ok(await sender.Send(new GetSelfCatechistQrQuery(AccountId()), ct));

    public async Task<FileContentHttpResult> MeImage(CancellationToken ct)
    {
        var png = await sender.Send(new GetSelfCatechistQrImageQuery(AccountId()), ct);
        return TypedResults.File(png, CatechistQrEndpoints.PngMediaType);
    }

    private Guid AccountId()
    {
        var raw = http.HttpContext?.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!Guid.TryParse(raw, out var accountId))
            throw new CatalogException("unauthenticated");
        return accountId;
    }
}
