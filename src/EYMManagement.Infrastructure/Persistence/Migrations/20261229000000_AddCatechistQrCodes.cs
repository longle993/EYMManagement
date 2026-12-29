using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EYMManagement.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCatechistQrCodes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "dbo");

            migrationBuilder.CreateTable(
                name: "CatechistQrCodes",
                schema: "dbo",
                columns: table => new
                {
                    CatechistId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    TokenDigest = table.Column<byte[]>(type: "binary(32)", fixedLength: true, nullable: false),
                    ProtectedPayload = table.Column<byte[]>(type: "varbinary(512)", maxLength: 512, nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    UpdatedBy = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CatechistQrCodes", x => x.CatechistId);
                    table.ForeignKey(
                        name: "FK_CatechistQrCodes_Catechists_CatechistId",
                        column: x => x.CatechistId,
                        principalSchema: "dbo",
                        principalTable: "Catechists",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "UX_CatechistQrCodes_TokenDigest",
                schema: "dbo",
                table: "CatechistQrCodes",
                column: "TokenDigest",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "CatechistQrCodes",
                schema: "dbo");
        }
    }
}
