namespace EYMManagement.Domain.Catalog;

public sealed class ChildEnrollmentHistory : CatalogEntity
{
    private ChildEnrollmentHistory() { }

    public ChildEnrollmentHistory(ChildEnrollment enrollment)
    {
        Id = enrollment.Id;
        ChildId = enrollment.ChildId;
        ClassroomId = enrollment.ClassroomId;
        AcademicYearId = enrollment.AcademicYearId;
        EnrolledAt = enrollment.CreatedAt;
        EnrolledBy = enrollment.CreatedBy;
    }

    public Guid Id { get; private set; }
    public Guid ChildId { get; private set; }
    public Guid ClassroomId { get; private set; }
    public Guid AcademicYearId { get; private set; }
    public DateTime EnrolledAt { get; private set; }
    public string EnrolledBy { get; private set; } = null!;
}
