using EYMManagement.Domain.Catalog;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Catalog.LessonSchedules;

internal static class LessonScheduleModel
{
    internal static void Configure(ModelBuilder modelBuilder)
    {
        var schedule = modelBuilder.Entity<LessonSchedule>();
        schedule.ToTable("LessonSchedules", table =>
        {
            table.HasCheckConstraint("CK_LessonSchedules_WeekdayMask", "[WeekdayMask] BETWEEN 1 AND 127");
            table.HasCheckConstraint("CK_LessonSchedules_DateRange", "[EndDate] >= [StartDate]");
            table.HasCheckConstraint("CK_LessonSchedules_TimeRange", "[EndTime] > [StartTime]");
            table.HasCheckConstraint("CK_LessonSchedules_AttendanceMinutes",
                "[EarlyAttendanceMinutes] >= 0 AND [LateAttendanceMinutes] >= 0");
            table.HasCheckConstraint("CK_LessonSchedules_Status", "[Status] IN (0, 1)");
        });
        schedule.Property(x => x.Id).ValueGeneratedNever();
        schedule.Property(x => x.Name).HasColumnType("nvarchar(max)");
        schedule.Property(x => x.Note).HasColumnType("nvarchar(max)");
        schedule.Property(x => x.StartDate).HasColumnType("date");
        schedule.Property(x => x.EndDate).HasColumnType("date");
        schedule.Property(x => x.StartTime).HasColumnType("time(7)");
        schedule.Property(x => x.EndTime).HasColumnType("time(7)");
        schedule.Property(x => x.EarlyAttendanceMinutes).HasColumnType("bigint");
        schedule.Property(x => x.LateAttendanceMinutes).HasColumnType("bigint");
        schedule.Property(x => x.Status).HasConversion<int>();
        schedule.Property(x => x.CreatedAt).HasColumnType("datetime2")
            .HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        schedule.Property(x => x.UpdatedAt).HasColumnType("datetime2")
            .HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        schedule.Property(x => x.CreatedBy).HasColumnType("nvarchar(max)");
        schedule.Property(x => x.UpdatedBy).HasColumnType("nvarchar(max)");
        schedule.HasIndex(x => new { x.StartDate, x.StartTime, x.Id });

        var lesson = modelBuilder.Entity<LessonScheduleLesson>();
        lesson.ToTable("LessonScheduleLessons", table =>
            table.HasCheckConstraint("CK_LessonScheduleLessons_TimeRange", "[EndTime] > [StartTime]"));
        lesson.HasKey(x => new { x.ScheduleId, x.LessonDate });
        lesson.Property(x => x.LessonDate).HasColumnType("date");
        lesson.Property(x => x.StartTime).HasColumnType("time(7)");
        lesson.Property(x => x.EndTime).HasColumnType("time(7)");
        lesson.HasOne<LessonSchedule>().WithMany().HasForeignKey(x => x.ScheduleId).OnDelete(DeleteBehavior.NoAction);
        lesson.HasIndex(x => new { x.LessonDate, x.StartTime, x.EndTime, x.ScheduleId });
    }
}
