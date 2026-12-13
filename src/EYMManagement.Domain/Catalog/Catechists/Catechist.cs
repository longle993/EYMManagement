namespace EYMManagement.Domain.Catalog;

public sealed class Catechist : CatalogEntity
{
    private Catechist() { }

    public Catechist(string? saintName, string surnameAndMiddleName, string givenName, DateOnly dateOfBirth)
    {
        Id = Guid.NewGuid();
        Update(saintName, surnameAndMiddleName, givenName, dateOfBirth);
    }

    public Guid Id { get; private set; }
    public string? SaintName { get; private set; }
    public string SurnameAndMiddleName { get; private set; } = null!;
    public string GivenName { get; private set; } = null!;
    public DateOnly DateOfBirth { get; private set; }

    public void Update(string? saintName, string surnameAndMiddleName, string givenName, DateOnly dateOfBirth)
    {
        SaintName = PersonCatalogValues.TrimOptional(saintName);
        SurnameAndMiddleName = CatalogText.TrimRequired(surnameAndMiddleName, nameof(surnameAndMiddleName));
        GivenName = CatalogText.TrimRequired(givenName, nameof(givenName));
        DateOfBirth = dateOfBirth;
    }
}
