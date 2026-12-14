namespace EYMManagement.Domain.Access;

public sealed class ActionInFunction : Catalog.CatalogEntity
{
    private ActionInFunction() { }

    public ActionInFunction(Guid id, Guid functionId, Guid systemActionId)
    {
        Id = id;
        FunctionId = functionId;
        SystemActionId = systemActionId;
    }

    public Guid Id { get; private set; }
    public Guid FunctionId { get; private set; }
    public Guid SystemActionId { get; private set; }
}
