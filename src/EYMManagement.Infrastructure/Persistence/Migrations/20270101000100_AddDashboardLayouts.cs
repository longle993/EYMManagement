using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EYMManagement.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddDashboardLayouts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "DashboardLayouts",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Name = table.Column<string>(type: "nvarchar(160)", maxLength: 160, nullable: false),
                    Enabled = table.Column<bool>(type: "bit", nullable: false),
                    RoleIds = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    WidgetsJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    UpdatedBy = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DashboardLayouts", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "DashboardArrangements",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false),
                    OrderedLayoutIds = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    DefaultLayoutId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    Status = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    UpdatedBy = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DashboardArrangements", x => x.Id);
                    table.CheckConstraint("CK_DashboardArrangements_Singleton", "[Id] = 1");
                    table.ForeignKey(
                        name: "FK_DashboardArrangements_DashboardLayouts_DefaultLayoutId",
                        column: x => x.DefaultLayoutId,
                        principalTable: "DashboardLayouts",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateTable(
                name: "DashboardPreferences",
                columns: table => new
                {
                    AccountId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    LayoutId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    UpdatedBy = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DashboardPreferences", x => x.AccountId);
                    table.ForeignKey(
                        name: "FK_DashboardPreferences_AccessUser_AccountId",
                        column: x => x.AccountId,
                        principalTable: "AccessUser",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_DashboardPreferences_DashboardLayouts_LayoutId",
                        column: x => x.LayoutId,
                        principalTable: "DashboardLayouts",
                        principalColumn: "Id");
                });

            migrationBuilder.InsertData(
                table: "DashboardArrangements",
                columns: new[] { "Id", "CreatedAt", "CreatedBy", "DefaultLayoutId", "OrderedLayoutIds", "Status", "UpdatedAt", "UpdatedBy", "Version" },
                values: new object[] { 1, new DateTime(1970, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "system", null, "[]", "Active", new DateTime(1970, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), "system", 0L });

            migrationBuilder.CreateIndex(
                name: "IX_DashboardArrangements_DefaultLayoutId",
                table: "DashboardArrangements",
                column: "DefaultLayoutId");

            migrationBuilder.CreateIndex(
                name: "IX_DashboardPreferences_LayoutId",
                table: "DashboardPreferences",
                column: "LayoutId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "DashboardArrangements");

            migrationBuilder.DropTable(
                name: "DashboardPreferences");

            migrationBuilder.DropTable(
                name: "DashboardLayouts");
        }
    }
}
