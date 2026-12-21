using Microsoft.EntityFrameworkCore.Migrations;

namespace EYMManagement.Infrastructure.Persistence.Migrations;

public partial class AddCatalogExcelImportReceipts : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "CatalogImportReceipts",
            columns: table => new
            {
                Screen = table.Column<string>(type: "nvarchar(16)", maxLength: 16, nullable: false),
                NonceHash = table.Column<byte[]>(type: "binary(32)", fixedLength: true, nullable: false),
                ExpiresAtUtc = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                CreatedCount = table.Column<int>(type: "int", nullable: false),
                UpdatedCount = table.Column<int>(type: "int", nullable: false),
                SkippedCount = table.Column<int>(type: "int", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_CatalogImportReceipts", x => new { x.Screen, x.NonceHash });
                table.CheckConstraint("CK_CatalogImportReceipts_Screen",
                    "[Screen] COLLATE Latin1_General_100_BIN2 IN (N'Catechists', N'Classrooms')");
            });

        migrationBuilder.CreateIndex(
            name: "IX_CatalogImportReceipts_ExpiresAtUtc",
            table: "CatalogImportReceipts",
            column: "ExpiresAtUtc");
    }

    protected override void Down(MigrationBuilder migrationBuilder) =>
        migrationBuilder.DropTable(name: "CatalogImportReceipts");
}
