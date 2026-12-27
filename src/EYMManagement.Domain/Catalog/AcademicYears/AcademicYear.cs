namespace EYMManagement.Domain.Catalog;

public sealed class AcademicYear : CatalogEntity
{
    private AcademicYear() { }

    public AcademicYear(string name, DateOnly startDate, DateOnly endDate)
    {
        Id = Guid.NewGuid();
        Update(name, startDate, endDate);
    }

    public Guid Id { get; private set; }
    public string Name { get; private set; } = null!;
    public string NameKey { get; private set; } = null!;
    public DateOnly StartDate { get; private set; }
    public DateOnly EndDate { get; private set; }
    public bool IsCurrent { get; private set; }

    public void Update(string name, DateOnly startDate, DateOnly endDate)
    {
        if (endDate < startDate)
            throw new ArgumentOutOfRangeException(nameof(endDate), "The end date must be on or after the start date.");

        Name = CatalogText.TrimRequired(name, nameof(name));
        NameKey = CatalogText.Key(Name);
        StartDate = startDate;
        EndDate = endDate;
    }

    public void MarkCurrent() => IsCurrent = true;

    public void ClearCurrent() => IsCurrent = false;
}
