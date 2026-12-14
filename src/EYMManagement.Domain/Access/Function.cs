namespace EYMManagement.Domain.Access;

public enum AccessStatus { Active, Inactive }

public sealed class Function : Catalog.CatalogEntity
{
    private Function() { }

    public Function(Guid id, string code)
    {
        Id = id;
        Code = code;
    }

    public Guid Id { get; private set; }
    public string Code { get; private set; } = null!;
}
