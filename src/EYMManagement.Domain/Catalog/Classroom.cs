namespace EYMManagement.Domain.Catalog;

public sealed class Classroom : CatalogEntity
{
    private Classroom() { }

    public Classroom(Guid academicYearId, string classCode, string name, Guid divisionId)
    {
        if (academicYearId == Guid.Empty)
            throw new ArgumentException("An academic year is required.", nameof(academicYearId));

        Id = Guid.NewGuid();
        AcademicYearId = academicYearId;
        ClassCode = CatalogText.TrimRequired(classCode, nameof(classCode));
        ClassCodeKey = CatalogText.Key(ClassCode);
        Update(name, divisionId);
    }

    public Guid Id { get; private set; }
    public Guid AcademicYearId { get; private set; }
    public string ClassCode { get; private set; } = null!;
    public string ClassCodeKey { get; private set; } = null!;
    public string Name { get; private set; } = null!;
    public Guid DivisionId { get; private set; }

    public void Update(string name, Guid divisionId)
    {
        if (divisionId == Guid.Empty)
            throw new ArgumentException("A division is required.", nameof(divisionId));

        Name = CatalogText.TrimRequired(name, nameof(name));
        DivisionId = divisionId;
    }
}
