using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EYMManagement.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddAccessLoginAttempts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "AccessLoginAttempt",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    SecretDigest = table.Column<byte[]>(type: "binary(32)", fixedLength: true, nullable: false),
                    Epoch = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    IssuanceExpiresAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(32)", nullable: false),
                    IssuedFamilyId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    RetentionExpiresAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    UpdatedBy = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AccessLoginAttempt", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_AccessLoginAttempt_RetentionExpiresAt_Id",
                table: "AccessLoginAttempt",
                columns: new[] { "RetentionExpiresAt", "Id" });

            migrationBuilder.CreateIndex(
                name: "IX_AccessLoginAttempt_Status_IssuanceExpiresAt_Id",
                table: "AccessLoginAttempt",
                columns: new[] { "Status", "IssuanceExpiresAt", "Id" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AccessLoginAttempt");
        }
    }
}
