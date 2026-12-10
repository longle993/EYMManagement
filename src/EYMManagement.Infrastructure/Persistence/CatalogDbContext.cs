using Microsoft.EntityFrameworkCore;

namespace EYMManagement.Infrastructure.Persistence;

public sealed class CatalogDbContext(DbContextOptions<CatalogDbContext> options) : DbContext(options)
{
    protected override void OnModelCreating(ModelBuilder modelBuilder) => CatalogModel.Configure(modelBuilder);
}
