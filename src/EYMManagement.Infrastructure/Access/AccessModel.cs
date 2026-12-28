using EYMManagement.Domain.Access;
using EYMManagement.Domain.Catalog;
using EYMManagement.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EYMManagement.Infrastructure.Access;

internal static class AccessIds
{
    internal static readonly Guid Administrator = Guid.Parse("c3d4e5f6-a7b8-4901-8abc-def012345678");
}

internal static class AccessModel
{
    internal static void Configure(ModelBuilder modelBuilder)
    {
        var user = modelBuilder.Entity<AccessUser>();
        user.ToTable("AccessUser");
        user.Property(x => x.Status).HasConversion<string>().HasColumnType("nvarchar(max)");
        ConfigureIdentityAudit(user);

        var role = modelBuilder.Entity<Roles>();
        role.ToTable("Roles");
        role.Property(x => x.Status).HasConversion<string>().HasColumnType("nvarchar(max)");
        ConfigureIdentityAudit(role);

        var membership = modelBuilder.Entity<AccessUserRole>();
        membership.ToTable("AccessUserRole");
        membership.Property(x => x.Status).HasConversion<string>().HasColumnType("nvarchar(max)");
        ConfigureIdentityAudit(membership);

        var function = modelBuilder.Entity<Function>();
        function.ToTable("Function");
        function.Property(x => x.Id).ValueGeneratedNever();
        ConfigureCode(function.Property(x => x.Code));
        function.HasIndex(x => x.Code).IsUnique();
        ConfigureCatalogAudit(function);

        var action = modelBuilder.Entity<SystemAction>();
        action.ToTable("SystemAction");
        action.Property(x => x.Id).ValueGeneratedNever();
        ConfigureCode(action.Property(x => x.Code));
        action.HasIndex(x => x.Code).IsUnique();
        ConfigureCatalogAudit(action);

        var pair = modelBuilder.Entity<ActionInFunction>();
        pair.ToTable("ActionInFunction");
        pair.Property(x => x.Id).ValueGeneratedNever();
        pair.HasIndex(x => new { x.FunctionId, x.SystemActionId }).IsUnique();
        pair.HasOne<Function>().WithMany().HasForeignKey(x => x.FunctionId).OnDelete(DeleteBehavior.Restrict);
        pair.HasOne<SystemAction>().WithMany().HasForeignKey(x => x.SystemActionId).OnDelete(DeleteBehavior.Restrict);
        ConfigureCatalogAudit(pair);

        var grant = modelBuilder.Entity<Permission>();
        grant.ToTable("Permission");
        grant.HasKey(x => new { x.RoleId, x.ActionInFunctionId });
        grant.HasOne<Roles>().WithMany().HasForeignKey(x => x.RoleId).OnDelete(DeleteBehavior.Restrict);
        grant.HasOne<ActionInFunction>().WithMany().HasForeignKey(x => x.ActionInFunctionId).OnDelete(DeleteBehavior.Restrict);
        ConfigureCatalogAudit(grant);

        var family = modelBuilder.Entity<AccessSessionFamily>();
        family.ToTable("AccessSessionFamily");
        family.HasKey(x => x.Id);
        family.Property(x => x.Id).ValueGeneratedNever();
        family.Property(x => x.AccountStamp).HasColumnType("nvarchar(max)").IsRequired();
        family.Property(x => x.ExpiresAt).HasColumnType("datetime2")
            .HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        family.Property(x => x.RevokedAt).HasColumnType("datetime2")
            .HasConversion(
                value => value,
                value => value.HasValue ? DateTime.SpecifyKind(value.Value, DateTimeKind.Utc) : null);
        family.HasIndex(x => new { x.ExpiresAt, x.Id });
        family.HasIndex(x => x.UserId);
        family.HasOne<AccessUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        ConfigureIdentityAudit(family);

        var refresh = modelBuilder.Entity<AccessRefreshCredential>();
        refresh.ToTable("AccessRefreshCredential");
        refresh.HasKey(x => x.Digest);
        refresh.Property(x => x.Digest).HasColumnType("binary(32)").IsFixedLength();
        refresh.Property(x => x.ConsumedAt).HasColumnType("datetime2")
            .HasConversion(
                value => value,
                value => value.HasValue ? DateTime.SpecifyKind(value.Value, DateTimeKind.Utc) : null);
        refresh.HasIndex(x => x.FamilyId, "IX_AccessRefreshCredential_FamilyId");
        refresh.HasIndex(x => x.FamilyId, "IX_AccessRefreshCredential_FamilyId_Active")
            .IsUnique()
            .HasFilter("[ConsumedAt] IS NULL");
        refresh.HasOne<AccessSessionFamily>().WithMany().HasForeignKey(x => x.FamilyId).OnDelete(DeleteBehavior.Cascade);
        ConfigureIdentityAudit(refresh);

        var link = modelBuilder.Entity<AccountCatechistLink>();
        link.ToTable("AccountCatechistLinks");
        link.HasKey(x => x.AccountId).HasName(AccountCatechistLink.PrimaryKey);
        link.Property(x => x.AccountId).ValueGeneratedNever();
        link.HasAlternateKey(x => x.CatechistId).HasName(AccountCatechistLink.CatechistKey);
        link.HasOne<AccessUser>().WithMany().HasForeignKey(x => x.AccountId)
            .OnDelete(DeleteBehavior.ClientNoAction).HasConstraintName(AccountCatechistLink.AccountForeignKey);
        link.HasOne<Catechist>().WithMany().HasForeignKey(x => x.CatechistId)
            .OnDelete(DeleteBehavior.ClientNoAction).HasConstraintName(AccountCatechistLink.CatechistForeignKey);
        ConfigureCatalogAudit(link);

        var unlink = modelBuilder.Entity<AccountCatechistUnlinkAudit>();
        unlink.ToTable("AccountCatechistUnlinkAudit");
        unlink.Property(x => x.Id).ValueGeneratedNever();
        ConfigureCatalogAudit(unlink);

        var session = modelBuilder.Entity<AccessSession>();
        session.ToTable("AccessSession");
        session.HasKey(x => x.Digest);
        session.Property(x => x.Digest).HasColumnType("binary(32)").IsFixedLength();
        session.Property(x => x.AccountStamp).HasColumnType("nvarchar(max)");
        session.Property(x => x.ExpiresAt).HasColumnType("datetime2")
            .HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        session.HasIndex(x => new { x.UserId, x.ExpiresAt });
        session.HasIndex(x => x.FamilyId);
        session.HasOne<AccessUser>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        session.HasOne<AccessSessionFamily>().WithMany().HasForeignKey(x => x.FamilyId).OnDelete(DeleteBehavior.Cascade);
        session.Property(x => x.Status).HasConversion<string>().HasColumnType("nvarchar(max)");
        session.Property(x => x.CreatedAt).HasColumnType("datetime2")
            .HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        session.Property(x => x.UpdatedAt).HasColumnType("datetime2")
            .HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        session.Property(x => x.CreatedBy).HasColumnType("nvarchar(max)");
        session.Property(x => x.UpdatedBy).HasColumnType("nvarchar(max)");

        var attempt = modelBuilder.Entity<AccessLoginAttempt>();
        attempt.ToTable("AccessLoginAttempt", t => t.UseSqlOutputClause(false));
        attempt.HasKey(x => x.Id);
        attempt.Property(x => x.Id).ValueGeneratedNever();
        attempt.Property(x => x.SecretDigest).HasColumnType("binary(32)").IsFixedLength().IsRequired();
        attempt.Property(x => x.Status).HasConversion<string>().HasColumnType("nvarchar(32)").IsRequired();
        attempt.Property(x => x.IssuanceExpiresAt).HasColumnType("datetime2")
            .HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        attempt.Property(x => x.RetentionExpiresAt).HasColumnType("datetime2")
            .HasConversion(
                value => value,
                value => value.HasValue ? DateTime.SpecifyKind(value.Value, DateTimeKind.Utc) : null);
        attempt.HasIndex(x => new { x.Status, x.IssuanceExpiresAt, x.Id });
        attempt.HasIndex(x => new { x.RetentionExpiresAt, x.Id });
        ConfigureIdentityAudit(attempt);
    }

    private static void ConfigureCode(PropertyBuilder<string> property) =>
        property.HasMaxLength(32).UseCollation("Latin1_General_BIN").IsRequired();

    private static void ConfigureIdentityAudit<TEntity>(EntityTypeBuilder<TEntity> builder) where TEntity : class, IAuditedRecord
    {
        builder.Property(x => x.CreatedAt).HasColumnType("datetime2")
            .HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        builder.Property(x => x.UpdatedAt).HasColumnType("datetime2")
            .HasConversion(value => value, value => DateTime.SpecifyKind(value, DateTimeKind.Utc));
        builder.Property(x => x.CreatedBy).HasColumnType("nvarchar(max)");
        builder.Property(x => x.UpdatedBy).HasColumnType("nvarchar(max)");
    }

    private static void ConfigureCatalogAudit<TEntity>(EntityTypeBuilder<TEntity> builder) where TEntity : CatalogEntity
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
