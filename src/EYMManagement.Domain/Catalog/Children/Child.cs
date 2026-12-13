namespace EYMManagement.Domain.Catalog;

public sealed class Child : CatalogEntity
{
    private Child() { }

    public Child(
        string? saintName, string surnameAndMiddleName, string givenName, DateOnly dateOfBirth, string? parentPhone)
    {
        Id = Guid.NewGuid();
        Update(saintName, surnameAndMiddleName, givenName, dateOfBirth, parentPhone);
    }

    public Guid Id { get; private set; }
    public string? SaintName { get; private set; }
    public string SurnameAndMiddleName { get; private set; } = null!;
    public string GivenName { get; private set; } = null!;
    public DateOnly DateOfBirth { get; private set; }
    public string? ParentPhone { get; private set; }

    public void Update(
        string? saintName, string surnameAndMiddleName, string givenName, DateOnly dateOfBirth, string? parentPhone)
    {
        var phone = PersonCatalogValues.TrimOptional(parentPhone);
        if (phone is not null && !PersonCatalogValues.IsValidPhone(phone))
            throw new ArgumentException("The phone notation is not valid.", nameof(parentPhone));

        SaintName = PersonCatalogValues.TrimOptional(saintName);
        SurnameAndMiddleName = CatalogText.TrimRequired(surnameAndMiddleName, nameof(surnameAndMiddleName));
        GivenName = CatalogText.TrimRequired(givenName, nameof(givenName));
        DateOfBirth = dateOfBirth;
        ParentPhone = phone;
    }
}
