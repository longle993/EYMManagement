using EYMManagement.Domain.Catalog;

namespace EYMManagement.Infrastructure.Access;

internal sealed class AccountCatechistLink(Guid accountId, Guid catechistId) : CatalogEntity
{
    internal const string PrimaryKey = "PK_AccountCatechistLinks";
    internal const string CatechistKey = "AK_AccountCatechistLinks_CatechistId";
    internal const string AccountForeignKey = "FK_AccountCatechistLinks_AccessUser_AccountId";
    internal const string CatechistForeignKey = "FK_AccountCatechistLinks_Catechists_CatechistId";

    public Guid AccountId { get; private set; } = accountId;
    public Guid CatechistId { get; private set; } = catechistId;
}

internal sealed class AccountCatechistUnlinkAudit(Guid accountId, Guid catechistId) : CatalogEntity
{
    public Guid Id { get; private set; } = Guid.NewGuid();
    public Guid AccountId { get; private set; } = accountId;
    public Guid CatechistId { get; private set; } = catechistId;
}
