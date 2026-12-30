namespace EYMManagement.Domain.Catalog;

public sealed class ChildEnrollment : CatalogEntity
{
    private ChildEnrollment() { }

    public ChildEnrollment(Guid childId, Guid classroomId, Guid academicYearId)
    {
        Id = Guid.NewGuid();
        ChildId = childId;
        ClassroomId = classroomId;
        AcademicYearId = academicYearId;
    }

    public Guid Id { get; private set; }
    public Guid ChildId { get; private set; }
    public Guid ClassroomId { get; private set; }
    public Guid AcademicYearId { get; private set; }
}
