using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EYMManagement.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddAccountCatechistLinks : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "AccountCatechistLinks",
                columns: table => new
                {
                    AccountId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    CatechistId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    UpdatedBy = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AccountCatechistLinks", x => x.AccountId);
                    table.UniqueConstraint("AK_AccountCatechistLinks_CatechistId", x => x.CatechistId);
                    table.ForeignKey(
                        name: "FK_AccountCatechistLinks_AccessUser_AccountId",
                        column: x => x.AccountId,
                        principalTable: "AccessUser",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_AccountCatechistLinks_Catechists_CatechistId",
                        column: x => x.CatechistId,
                        principalTable: "Catechists",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateTable(
                name: "AccountCatechistUnlinkAudit",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    AccountId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    CatechistId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    UpdatedBy = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AccountCatechistUnlinkAudit", x => x.Id);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AccountCatechistLinks");

            migrationBuilder.DropTable(
                name: "AccountCatechistUnlinkAudit");
        }
    }
}
