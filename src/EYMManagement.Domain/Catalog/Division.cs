namespace EYMManagement.Domain.Catalog;

public sealed class Division : CatalogEntity
{
    private Division() { }

    public Division(string name)
    {
        Id = Guid.NewGuid();
        Rename(name);
    }

    public Guid Id { get; private set; }
    public string Name { get; private set; } = null!;
    public string NameKey { get; private set; } = null!;

    public void Rename(string name)
    {
        Name = CatalogText.TrimRequired(name, nameof(name));
        NameKey = CatalogText.Key(Name);
    }
}
