using EYMManagement.Domain.Catalog;
using EYMManagement.Domain.Dashboards;
using EYMManagement.Infrastructure.Access;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EYMManagement.Infrastructure.Dashboards;

internal static class DashboardModel
{
    public static void Configure(ModelBuilder model)
    {
        var layouts = model.Entity<DashboardLayout>();
        layouts.ToTable("DashboardLayouts");
        layouts.Property(x => x.Id).ValueGeneratedNever();
        layouts.Property(x => x.Name).HasMaxLength(160);
        layouts.Property(x => x.Version).IsConcurrencyToken();
        Audit(layouts);

        var arrangement = model.Entity<DashboardArrangement>();
        arrangement.ToTable("DashboardArrangements", table =>
            table.HasCheckConstraint("CK_DashboardArrangements_Singleton", "[Id] = 1"));
        arrangement.Property(x => x.Id).ValueGeneratedNever();
        arrangement.Property(x => x.Version).IsConcurrencyToken();
        arrangement.HasOne<DashboardLayout>().WithMany().HasForeignKey(x => x.DefaultLayoutId)
            .OnDelete(DeleteBehavior.NoAction);
        Audit(arrangement);
        arrangement.HasData(new
        {
            Id = 1, Version = 0L, OrderedLayoutIds = Array.Empty<Guid>(), Status = CatalogStatus.Active,
            CreatedAt = DateTime.UnixEpoch, UpdatedAt = DateTime.UnixEpoch, CreatedBy = "system", UpdatedBy = "system"
        });

        var preferences = model.Entity<DashboardPreference>();
        preferences.ToTable("DashboardPreferences");
        preferences.HasKey(x => x.AccountId);
        preferences.HasOne<AccessUser>().WithMany().HasForeignKey(x => x.AccountId).OnDelete(DeleteBehavior.Cascade);
        preferences.HasOne<DashboardLayout>().WithMany().HasForeignKey(x => x.LayoutId).OnDelete(DeleteBehavior.NoAction);
        Audit(preferences);
    }

    private static void Audit<T>(EntityTypeBuilder<T> entity) where T : CatalogEntity =>
        entity.Property(x => x.Status).HasConversion<string>();
}
