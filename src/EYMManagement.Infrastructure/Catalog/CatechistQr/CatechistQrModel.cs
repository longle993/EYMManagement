using EYMManagement.Domain.Catalog;
using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Catalog.CatechistQr;

internal static class CatechistQrModel
{
    internal const string TableName = "CatechistQrCodes";
    internal const string DigestIndexName = "UX_CatechistQrCodes_TokenDigest";
    internal const string CatechistForeignKeyName = "FK_CatechistQrCodes_Catechists_CatechistId";

    internal static void Configure(ModelBuilder modelBuilder)
    {
        var qr = modelBuilder.Entity<CatechistQrCode>();
        qr.ToTable(TableName, "dbo", table => table.UseSqlOutputClause(false));
        qr.HasKey(row => row.CatechistId);
        qr.Property(row => row.CatechistId).ValueGeneratedNever();
        qr.Property(row => row.TokenDigest).HasColumnType("binary(32)").IsFixedLength().IsRequired();
        qr.Property(row => row.ProtectedPayload).HasColumnType("varbinary(512)").HasMaxLength(512).IsRequired();
        qr.Property(row => row.CreatedAt).HasColumnType("datetime2")
            .HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        qr.Property(row => row.UpdatedAt).HasColumnType("datetime2")
            .HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        qr.Property(row => row.CreatedBy).HasColumnType("nvarchar(max)").IsRequired();
        qr.Property(row => row.UpdatedBy).HasColumnType("nvarchar(max)").IsRequired();
        qr.HasIndex(row => row.TokenDigest).HasDatabaseName(DigestIndexName).IsUnique();
        qr.HasOne<Catechist>().WithMany()
            .HasForeignKey(row => row.CatechistId)
            .HasConstraintName(CatechistForeignKeyName)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
