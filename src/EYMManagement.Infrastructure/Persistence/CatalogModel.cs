using System.Reflection;
using EYMManagement.Domain.Catalog;
using EYMManagement.Infrastructure.Catalog.CatechistAttendance;
using EYMManagement.Infrastructure.Catalog.Children.Import;
using EYMManagement.Infrastructure.Catalog.LessonSchedules;
using EYMManagement.Infrastructure.Catalog.Workbook.Import;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Microsoft.EntityFrameworkCore.Query.SqlExpressions;

namespace EYMManagement.Infrastructure.Persistence;

internal static class CatalogModel
{
    internal static void Configure(ModelBuilder modelBuilder)
    {
        LessonScheduleModel.Configure(modelBuilder);
        AttendanceModel.Configure(modelBuilder);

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
        year.Property(x => x.IsCurrent).HasColumnType("bit").HasDefaultValueSql("0");
        year.HasIndex(x => x.IsCurrent)
            .HasDatabaseName("UX_AcademicYears_IsCurrent")
            .IsUnique()
            .HasFilter("[IsCurrent] = 1");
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

        var child = modelBuilder.Entity<Child>();
        child.ToTable("Children");
        child.Property(x => x.Id).ValueGeneratedNever();
        child.Property(x => x.DateOfBirth).HasColumnType("date");
        ConfigurePerson(child.Property(x => x.SaintName), child.Property(x => x.SurnameAndMiddleName),
            child.Property(x => x.GivenName));
        child.Property(x => x.ParentPhone).HasColumnType("nvarchar(max)");
        child.Property<byte[]>("Version").IsRequired().IsRowVersion();
        ConfigureAudit(child);

        var enrollment = modelBuilder.Entity<ChildEnrollment>();
        enrollment.ToTable("ChildEnrollments");
        enrollment.Property(x => x.Id).ValueGeneratedNever();
        enrollment.HasAlternateKey(x => new { x.ChildId, x.AcademicYearId })
            .HasName("AK_ChildEnrollments_ChildId_AcademicYearId");
        enrollment.HasOne<Child>().WithMany().HasForeignKey(x => x.ChildId)
            .OnDelete(DeleteBehavior.Restrict);
        enrollment.HasOne<Classroom>().WithMany()
            .HasForeignKey(x => new { x.ClassroomId, x.AcademicYearId })
            .HasPrincipalKey(x => new { x.Id, x.AcademicYearId })
            .OnDelete(DeleteBehavior.Restrict);
        ConfigureAudit(enrollment);

        var enrollmentHistory = modelBuilder.Entity<ChildEnrollmentHistory>();
        enrollmentHistory.ToTable("ChildEnrollmentHistory");
        enrollmentHistory.Property(x => x.Id).ValueGeneratedNever();
        enrollmentHistory.Property(x => x.EnrolledAt).HasColumnType("datetime2")
            .HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        ConfigureAudit(enrollmentHistory);

        var receipt = modelBuilder.Entity<ChildImportReceipt>();
        receipt.ToTable("ChildImportReceipts");
        receipt.HasKey(x => x.NonceHash);
        receipt.Property(x => x.NonceHash).HasColumnType("binary(32)").IsFixedLength();
        receipt.Property(x => x.ExpiresAtUtc).HasColumnType("datetimeoffset");
        receipt.HasIndex(x => x.ExpiresAtUtc);
        receipt.Property(x => x.Status).HasConversion<string>().HasColumnType("nvarchar(max)");
        receipt.Property(x => x.CreatedAt).HasColumnType("datetime2")
            .HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        receipt.Property(x => x.UpdatedAt).HasColumnType("datetime2")
            .HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        receipt.Property(x => x.CreatedBy).HasColumnType("nvarchar(max)");
        receipt.Property(x => x.UpdatedBy).HasColumnType("nvarchar(max)");

        var catalogReceipt = modelBuilder.Entity<CatalogImportReceipt>();
        catalogReceipt.ToTable("CatalogImportReceipts", table => table.HasCheckConstraint(
            "CK_CatalogImportReceipts_Screen", "[Screen] COLLATE Latin1_General_100_BIN2 IN (N'Catechists', N'Classrooms')"));
        catalogReceipt.HasKey(x => new { x.Screen, x.NonceHash });
        catalogReceipt.Property(x => x.Screen).HasConversion<string>().HasMaxLength(16);
        catalogReceipt.Property(x => x.NonceHash).HasColumnType("binary(32)").IsFixedLength();
        catalogReceipt.Property(x => x.ExpiresAtUtc).HasColumnType("datetimeoffset");
        catalogReceipt.HasIndex(x => x.ExpiresAtUtc);

        var catechist = modelBuilder.Entity<Catechist>();
        // A restrictive delete must fail while the command executes (as it does for Classrooms), so the provider
        // error is observable and mapped consistently; the default OUTPUT clause defers it to result reading.
        catechist.ToTable("Catechists", table => table.UseSqlOutputClause(false));
        catechist.Property(x => x.Id).ValueGeneratedNever();
        catechist.Property(x => x.DateOfBirth).HasColumnType("date");
        ConfigurePerson(catechist.Property(x => x.SaintName), catechist.Property(x => x.SurnameAndMiddleName),
            catechist.Property(x => x.GivenName));
        ConfigureAudit(catechist);

        var assignment = modelBuilder.Entity<CatechistAssignment>();
        assignment.ToTable("CatechistAssignments");
        assignment.HasKey(x => new { x.ClassroomId, x.CatechistId }).HasName("PK_CatechistAssignments");
        assignment.HasIndex(x => x.CatechistId).HasDatabaseName("IX_CatechistAssignments_CatechistId");
        assignment.HasOne(x => x.Classroom).WithMany().HasForeignKey(x => x.ClassroomId)
            .HasConstraintName("FK_CatechistAssignments_Classrooms_ClassroomId")
            .OnDelete(DeleteBehavior.Restrict).IsRequired();
        assignment.HasOne<Catechist>().WithMany().HasForeignKey(x => x.CatechistId)
            .HasConstraintName("FK_CatechistAssignments_Catechists_CatechistId")
            .OnDelete(DeleteBehavior.Restrict).IsRequired();
        ConfigureAudit(assignment);
    }

    private static void ConfigurePerson(
        PropertyBuilder<string?> saintName, PropertyBuilder<string> surname, PropertyBuilder<string> given)
    {
        saintName.HasColumnType("nvarchar(max)");
        surname.HasColumnType("nvarchar(max)");
        given.HasColumnType("nvarchar(max)");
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
