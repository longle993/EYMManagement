using System.Linq.Expressions;
using EYMManagement.Domain.Catalog;

namespace EYMManagement.Application.Catalog;

public sealed record ChildEnrollmentDto(Guid Id, Guid ChildId, Guid ClassroomId, Guid AcademicYearId)
{
    internal static readonly Expression<Func<ChildEnrollment, ChildEnrollmentDto>> Projection =
        enrollment => new(enrollment.Id, enrollment.ChildId, enrollment.ClassroomId, enrollment.AcademicYearId);

    internal static ChildEnrollmentDto From(ChildEnrollment enrollment) =>
        new(enrollment.Id, enrollment.ChildId, enrollment.ClassroomId, enrollment.AcademicYearId);
}
