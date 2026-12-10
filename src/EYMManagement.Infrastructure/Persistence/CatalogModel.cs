using EYMManagement.Domain.Catalog;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EYMManagement.Infrastructure.Persistence;

internal static class CatalogModel
{
    internal static void Configure(ModelBuilder modelBuilder)
    {
        var year = modelBuilder.Entity<AcademicYear>();
        year.ToTable("AcademicYears", table => table.HasCheckConstraint(
            "CK_AcademicYears_DateRange", "\"EndDate\" >= \"StartDate\""));
        year.Property(x => x.Id).ValueGeneratedNever();
        year.Property(x => x.NameKey).UseCollation("BINARY");
        year.HasIndex(x => x.NameKey).IsUnique();
        ConfigureAudit(year);

        var division = modelBuilder.Entity<Division>();
        division.ToTable("Divisions");
        division.Property(x => x.Id).ValueGeneratedNever();
        division.Property(x => x.NameKey).UseCollation("BINARY");
        division.HasIndex(x => x.NameKey).IsUnique();
        ConfigureAudit(division);

        var classroom = modelBuilder.Entity<Classroom>();
        classroom.ToTable("Classrooms");
        classroom.Property(x => x.Id).ValueGeneratedNever();
        classroom.Property(x => x.ClassCodeKey).UseCollation("BINARY");
        classroom.HasIndex(x => new { x.AcademicYearId, x.ClassCodeKey }).IsUnique();
        classroom.HasIndex(x => x.DivisionId);
        classroom.HasOne<AcademicYear>().WithMany().HasForeignKey(x => x.AcademicYearId)
            .OnDelete(DeleteBehavior.Restrict);
        classroom.HasOne<Division>().WithMany().HasForeignKey(x => x.DivisionId)
            .OnDelete(DeleteBehavior.Restrict);
        ConfigureAudit(classroom);
    }

    private static void ConfigureAudit<TEntity>(EntityTypeBuilder<TEntity> builder) where TEntity : CatalogEntity
    {
        builder.Property(x => x.Status).HasConversion<string>();
        builder.Property(x => x.CreatedAt).HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        builder.Property(x => x.UpdatedAt).HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
    }
}
