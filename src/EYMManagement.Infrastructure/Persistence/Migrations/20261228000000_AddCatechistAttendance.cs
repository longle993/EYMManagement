using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EYMManagement.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCatechistAttendance : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.EnsureSchema(
                name: "dbo");

            migrationBuilder.CreateTable(
                name: "AttendanceMonths",
                schema: "dbo",
                columns: table => new
                {
                    Month = table.Column<string>(type: "nvarchar(6)", maxLength: 6, nullable: false),
                    DdlVersion = table.Column<int>(type: "int", nullable: false),
                    SchemaId = table.Column<int>(type: "int", nullable: false),
                    TableObjectId = table.Column<int>(type: "int", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AttendanceMonths", x => x.Month);
                });

            migrationBuilder.CreateTable(
                name: "AttendanceReferences",
                schema: "dbo",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    CatechistId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ScheduleId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    LessonDate = table.Column<DateOnly>(type: "date", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AttendanceReferences", x => x.Id);
                    table.UniqueConstraint("AK_AttendanceReferences_Id_CatechistId_ScheduleId_LessonDate", x => new { x.Id, x.CatechistId, x.ScheduleId, x.LessonDate });
                    table.ForeignKey(
                        name: "FK_AttendanceReferences_Catechists_CatechistId",
                        column: x => x.CatechistId,
                        principalSchema: "dbo",
                        principalTable: "Catechists",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_AttendanceReferences_LessonScheduleLessons_ScheduleId_LessonDate",
                        columns: x => new { x.ScheduleId, x.LessonDate },
                        principalSchema: "dbo",
                        principalTable: "LessonScheduleLessons",
                        principalColumns: new[] { "ScheduleId", "LessonDate" });
                });

            migrationBuilder.CreateIndex(
                name: "IX_AttendanceReferences_CatechistId",
                schema: "dbo",
                table: "AttendanceReferences",
                column: "CatechistId");

            migrationBuilder.CreateIndex(
                name: "IX_AttendanceReferences_ScheduleId_LessonDate",
                schema: "dbo",
                table: "AttendanceReferences",
                columns: new[] { "ScheduleId", "LessonDate" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Keep the emptiness check valid until both tables are dropped.
            migrationBuilder.Sql("""
                IF EXISTS (SELECT 1 FROM [dbo].[AttendanceMonths] WITH (TABLOCKX, HOLDLOCK))
                    OR EXISTS (SELECT 1 FROM [dbo].[AttendanceReferences] WITH (TABLOCKX, HOLDLOCK))
                    THROW 51003, 'Cannot revert catechist attendance after a month or reference exists.', 1;
                """);

            migrationBuilder.DropTable(
                name: "AttendanceMonths",
                schema: "dbo");

            migrationBuilder.DropTable(
                name: "AttendanceReferences",
                schema: "dbo");
        }
    }
}
