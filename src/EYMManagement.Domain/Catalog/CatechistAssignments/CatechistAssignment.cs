namespace EYMManagement.Domain.Catalog;

/// <summary>An immutable classroom/catechist pairing. The academic year is the classroom's year.</summary>
public sealed class CatechistAssignment : CatalogEntity
{
    private CatechistAssignment() { }

    public CatechistAssignment(Guid classroomId, Guid catechistId)
    {
        if (classroomId == Guid.Empty)
            throw new ArgumentException("A classroom is required.", nameof(classroomId));

        if (catechistId == Guid.Empty)
            throw new ArgumentException("A catechist is required.", nameof(catechistId));

        ClassroomId = classroomId;
        CatechistId = catechistId;
    }

    public Guid ClassroomId { get; private set; }
    public Guid CatechistId { get; private set; }
    public Classroom Classroom { get; private set; } = null!;
}
