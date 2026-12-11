using System.Reflection;
using EYMManagement.Domain.Catalog;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Query.SqlExpressions;

namespace EYMManagement.Infrastructure.Persistence;

internal static class CatalogModel
{
    internal static void Configure(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDbFunction(CanonicalGuidMethod()).HasTranslation(arguments =>
            new CollateExpression(
                new SqlFunctionExpression(
                    "CONVERT",
                    [new SqlFragmentExpression("varchar(36)"), arguments[0]],
                    nullable: true,
                    argumentsPropagateNullability: [false, true],
                    typeof(string),
                    typeMapping: null),
                "Latin1_General_BIN"));

        var year = modelBuilder.Entity<AcademicYear>();
        year.ToTable("AcademicYears", table =>
        {
            table.HasCheckConstraint("CK_AcademicYears_DateRange", "[EndDate] >= [StartDate]");
            table.HasTrigger("TR_AcademicYears_NameKey");
        });
        year.Property(x => x.Id).ValueGeneratedNever();
        year.Property(x => x.StartDate).HasColumnType("date");
        year.Property(x => x.EndDate).HasColumnType("date");
        ConfigureKey(year.Property(x => x.NameKey));
        ConfigureAudit(year);

        var division = modelBuilder.Entity<Division>();
        division.ToTable("Divisions", table => table.HasTrigger("TR_Divisions_NameKey"));
        division.Property(x => x.Id).ValueGeneratedNever();
        ConfigureKey(division.Property(x => x.NameKey));
        ConfigureAudit(division);

        var classroom = modelBuilder.Entity<Classroom>();
        classroom.ToTable("Classrooms", table => table.HasTrigger("TR_Classrooms_ClassCodeKey"));
        classroom.Property(x => x.Id).ValueGeneratedNever();
        ConfigureKey(classroom.Property(x => x.ClassCodeKey));
        classroom.HasIndex(x => x.AcademicYearId);
        classroom.HasIndex(x => x.DivisionId);
        classroom.HasOne<AcademicYear>().WithMany().HasForeignKey(x => x.AcademicYearId)
            .OnDelete(DeleteBehavior.Restrict);
        classroom.HasOne<Division>().WithMany().HasForeignKey(x => x.DivisionId)
            .OnDelete(DeleteBehavior.Restrict);
        ConfigureAudit(classroom);
    }

    internal static MethodInfo CanonicalGuidMethod() =>
        typeof(CatalogGuidSort).GetMethod(nameof(CatalogGuidSort.Canonical), BindingFlags.Public | BindingFlags.Static)!;

    private static void ConfigureKey(PropertyBuilder<string> property) =>
        property.HasConversion(CatalogKeyEncoding.Converter).HasColumnType("varbinary(max)");

    private static void ConfigureAudit<TEntity>(EntityTypeBuilder<TEntity> builder) where TEntity : CatalogEntity
    {
        builder.Property(x => x.Status).HasConversion<string>().HasColumnType("nvarchar(max)");
        builder.Property(x => x.CreatedAt).HasColumnType("datetime2")
            .HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        builder.Property(x => x.UpdatedAt).HasColumnType("datetime2")
            .HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        builder.Property(x => x.CreatedBy).HasColumnType("nvarchar(max)");
        builder.Property(x => x.UpdatedBy).HasColumnType("nvarchar(max)");
    }
}

internal static class CatalogGuidSort
{
    public static string Canonical(Guid value) => value.ToString("D");
}
