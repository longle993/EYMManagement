namespace EYMManagement.Domain.Access;

public sealed class Permission : Catalog.CatalogEntity
{
    private Permission() { }

    public Permission(Guid roleId, Guid actionInFunctionId)
    {
        RoleId = roleId;
        ActionInFunctionId = actionInFunctionId;
    }

    public Guid RoleId { get; private set; }
    public Guid ActionInFunctionId { get; private set; }
}
