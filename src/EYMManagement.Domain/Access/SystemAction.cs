namespace EYMManagement.Domain.Access;

public sealed class SystemAction : Catalog.CatalogEntity
{
    private SystemAction() { }

    public SystemAction(Guid id, string code)
    {
        Id = id;
        Code = code;
    }

    public Guid Id { get; private set; }
    public string Code { get; private set; } = null!;
}
