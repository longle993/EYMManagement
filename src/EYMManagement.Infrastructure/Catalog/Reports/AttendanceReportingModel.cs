using EYMManagement.Domain.Catalog;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Catalog.Reports;

internal static class AttendanceReportingModel
{
    public static void Configure(ModelBuilder model)
    {
        var selection = model.Entity<ScheduleRoster>();
        selection.ToTable("ScheduleRosters").HasKey(x => x.ScheduleId);
        selection.Property(x => x.Mode).HasMaxLength(24);
        selection.HasOne<LessonSchedule>().WithOne().HasForeignKey<ScheduleRoster>(x => x.ScheduleId);
        selection.HasOne<AcademicYear>().WithMany().HasForeignKey(x => x.AcademicYearId).OnDelete(DeleteBehavior.Restrict);

        var occurrence = model.Entity<OccurrenceRoster>();
        occurrence.ToTable("OccurrenceRosters").HasKey(x => new { x.ScheduleId, x.LessonDate });
        occurrence.HasIndex(x => new { x.AcademicYearId, x.LessonDate });
        occurrence.HasOne<LessonScheduleLesson>().WithOne()
            .HasForeignKey<OccurrenceRoster>(x => new { x.ScheduleId, x.LessonDate });
        occurrence.HasOne<AcademicYear>().WithMany().HasForeignKey(x => x.AcademicYearId).OnDelete(DeleteBehavior.Restrict);

        var expected = model.Entity<ExpectedCatechist>();
        expected.ToTable("ExpectedCatechists").HasKey(x => new { x.ScheduleId, x.LessonDate, x.CatechistId });
        expected.HasOne<OccurrenceRoster>().WithMany().HasForeignKey(x => new { x.ScheduleId, x.LessonDate });

        var membership = model.Entity<RosterMembership>();
        membership.ToTable("RosterMemberships").HasKey(x => new { x.ScheduleId, x.LessonDate, x.CatechistId, x.ClassroomId });
        membership.HasOne<ExpectedCatechist>().WithMany()
            .HasForeignKey(x => new { x.ScheduleId, x.LessonDate, x.CatechistId });

        var leave = model.Entity<AttendanceLeave>();
        leave.ToTable("AttendanceLeaves").HasKey(x => new { x.ScheduleId, x.LessonDate, x.CatechistId });
        leave.Property(x => x.Reason).HasMaxLength(1000);
        leave.HasOne<OccurrenceRoster>().WithMany().HasForeignKey(x => new { x.ScheduleId, x.LessonDate })
            .OnDelete(DeleteBehavior.Restrict);

        var audit = model.Entity<AttendanceLeaveChange>();
        audit.ToTable("AttendanceLeaveChanges").HasKey(x => new { x.ScheduleId, x.LessonDate, x.CatechistId, x.Version });
        audit.Property(x => x.Reason).HasMaxLength(1000);
        audit.Property(x => x.Action).HasMaxLength(8);
        audit.HasOne<AttendanceLeave>().WithMany().HasForeignKey(x => new { x.ScheduleId, x.LessonDate, x.CatechistId })
            .OnDelete(DeleteBehavior.Restrict);
    }
}
