using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EYMManagement.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddAccessSessionRenewal : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "FamilyId",
                table: "AccessSession",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "AccessSessionFamily",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    UserId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    AccountStamp = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Epoch = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ExpiresAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    RevokedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    UpdatedBy = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AccessSessionFamily", x => x.Id);
                    table.ForeignKey(
                        name: "FK_AccessSessionFamily_AccessUser_UserId",
                        column: x => x.UserId,
                        principalTable: "AccessUser",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "AccessRefreshCredential",
                columns: table => new
                {
                    Digest = table.Column<byte[]>(type: "binary(32)", fixedLength: true, nullable: false),
                    FamilyId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ConsumedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    UpdatedBy = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AccessRefreshCredential", x => x.Digest);
                    table.ForeignKey(
                        name: "FK_AccessRefreshCredential_AccessSessionFamily_FamilyId",
                        column: x => x.FamilyId,
                        principalTable: "AccessSessionFamily",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_AccessSession_FamilyId",
                table: "AccessSession",
                column: "FamilyId");

            migrationBuilder.CreateIndex(
                name: "IX_AccessRefreshCredential_FamilyId",
                table: "AccessRefreshCredential",
                column: "FamilyId");

            migrationBuilder.CreateIndex(
                name: "IX_AccessRefreshCredential_FamilyId_Active",
                table: "AccessRefreshCredential",
                column: "FamilyId",
                unique: true,
                filter: "[ConsumedAt] IS NULL");

            migrationBuilder.CreateIndex(
                name: "IX_AccessSessionFamily_ExpiresAt_Id",
                table: "AccessSessionFamily",
                columns: new[] { "ExpiresAt", "Id" });

            migrationBuilder.CreateIndex(
                name: "IX_AccessSessionFamily_UserId",
                table: "AccessSessionFamily",
                column: "UserId");

            migrationBuilder.AddForeignKey(
                name: "FK_AccessSession_AccessSessionFamily_FamilyId",
                table: "AccessSession",
                column: "FamilyId",
                principalTable: "AccessSessionFamily",
                principalColumn: "Id",
                onDelete: ReferentialAction.Cascade);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                UPDATE [AccessSession]
                SET [Status] = N'Inactive',
                    [UpdatedAt] = SYSUTCDATETIME(),
                    [UpdatedBy] = N'migration:20261226000000_AddAccessSessionRenewal:down'
                WHERE [FamilyId] IS NOT NULL
                  AND [Status] <> N'Inactive';
                """);

            migrationBuilder.DropForeignKey(
                name: "FK_AccessSession_AccessSessionFamily_FamilyId",
                table: "AccessSession");

            migrationBuilder.DropTable(
                name: "AccessRefreshCredential");

            migrationBuilder.DropTable(
                name: "AccessSessionFamily");

            migrationBuilder.DropIndex(
                name: "IX_AccessSession_FamilyId",
                table: "AccessSession");

            migrationBuilder.DropColumn(
                name: "FamilyId",
                table: "AccessSession");
        }
    }
}
