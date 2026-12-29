using EYMManagement.Domain.Catalog;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Catalog.CatechistAttendance;

internal static class AttendanceModel
{
    internal static void Configure(ModelBuilder modelBuilder)
    {
        var reference = modelBuilder.Entity<AttendanceReference>();
        reference.ToTable("AttendanceReferences", "dbo");
        reference.HasKey(row => row.Id);
        reference.Property(row => row.Id).ValueGeneratedNever();
        reference.Property(row => row.LessonDate).HasColumnType("date");
        reference.HasAlternateKey(row => new { row.Id, row.CatechistId, row.ScheduleId, row.LessonDate });
        reference.HasIndex(row => row.CatechistId);
        reference.HasIndex(row => new { row.ScheduleId, row.LessonDate });
        reference.HasOne<Catechist>().WithMany().HasForeignKey(row => row.CatechistId)
            .OnDelete(DeleteBehavior.NoAction);
        reference.HasOne<LessonScheduleLesson>().WithMany()
            .HasForeignKey(row => new { row.ScheduleId, row.LessonDate })
            .OnDelete(DeleteBehavior.NoAction);

        var month = modelBuilder.Entity<AttendanceMonthRegistration>();
        month.ToTable("AttendanceMonths", "dbo");
        month.HasKey(row => row.Month);
        month.Property(row => row.Month).HasMaxLength(6);
    }
}

internal sealed class AttendanceReference
{
    public Guid Id { get; init; }
    public Guid CatechistId { get; init; }
    public Guid ScheduleId { get; init; }
    public DateOnly LessonDate { get; init; }
}

internal sealed class AttendanceMonthRegistration
{
    public string Month { get; init; } = null!;
    public int DdlVersion { get; init; }
    public int SchemaId { get; init; }
    public int TableObjectId { get; init; }
}
