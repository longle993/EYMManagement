using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EYMManagement.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddAttendanceReporting : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "OccurrenceRosters",
                columns: table => new
                {
                    ScheduleId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    LessonDate = table.Column<DateOnly>(type: "date", nullable: false),
                    AcademicYearId = table.Column<Guid>(type: "uniqueidentifier", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OccurrenceRosters", x => new { x.ScheduleId, x.LessonDate });
                    table.ForeignKey(
                        name: "FK_OccurrenceRosters_AcademicYears_AcademicYearId",
                        column: x => x.AcademicYearId,
                        principalTable: "AcademicYears",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_OccurrenceRosters_LessonScheduleLessons_ScheduleId_LessonDate",
                        columns: x => new { x.ScheduleId, x.LessonDate },
                        principalTable: "LessonScheduleLessons",
                        principalColumns: new[] { "ScheduleId", "LessonDate" },
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ScheduleRosters",
                columns: table => new
                {
                    ScheduleId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    AcademicYearId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Mode = table.Column<string>(type: "nvarchar(24)", maxLength: 24, nullable: false),
                    Ids = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ScheduleRosters", x => x.ScheduleId);
                    table.ForeignKey(
                        name: "FK_ScheduleRosters_AcademicYears_AcademicYearId",
                        column: x => x.AcademicYearId,
                        principalTable: "AcademicYears",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_ScheduleRosters_LessonSchedules_ScheduleId",
                        column: x => x.ScheduleId,
                        principalTable: "LessonSchedules",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AttendanceLeaves",
                columns: table => new
                {
                    ScheduleId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    LessonDate = table.Column<DateOnly>(type: "date", nullable: false),
                    CatechistId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false),
                    Active = table.Column<bool>(type: "bit", nullable: false),
                    Reason = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AttendanceLeaves", x => new { x.ScheduleId, x.LessonDate, x.CatechistId });
                    table.ForeignKey(
                        name: "FK_AttendanceLeaves_OccurrenceRosters_ScheduleId_LessonDate",
                        columns: x => new { x.ScheduleId, x.LessonDate },
                        principalTable: "OccurrenceRosters",
                        principalColumns: new[] { "ScheduleId", "LessonDate" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "ExpectedCatechists",
                columns: table => new
                {
                    ScheduleId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    LessonDate = table.Column<DateOnly>(type: "date", nullable: false),
                    CatechistId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    DisplayName = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ExpectedCatechists", x => new { x.ScheduleId, x.LessonDate, x.CatechistId });
                    table.ForeignKey(
                        name: "FK_ExpectedCatechists_OccurrenceRosters_ScheduleId_LessonDate",
                        columns: x => new { x.ScheduleId, x.LessonDate },
                        principalTable: "OccurrenceRosters",
                        principalColumns: new[] { "ScheduleId", "LessonDate" },
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "AttendanceLeaveChanges",
                columns: table => new
                {
                    ScheduleId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    LessonDate = table.Column<DateOnly>(type: "date", nullable: false),
                    CatechistId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false),
                    ActorId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ChangedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    Action = table.Column<string>(type: "nvarchar(8)", maxLength: 8, nullable: false),
                    Reason = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AttendanceLeaveChanges", x => new { x.ScheduleId, x.LessonDate, x.CatechistId, x.Version });
                    table.ForeignKey(
                        name: "FK_AttendanceLeaveChanges_AttendanceLeaves_ScheduleId_LessonDate_CatechistId",
                        columns: x => new { x.ScheduleId, x.LessonDate, x.CatechistId },
                        principalTable: "AttendanceLeaves",
                        principalColumns: new[] { "ScheduleId", "LessonDate", "CatechistId" },
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "RosterMemberships",
                columns: table => new
                {
                    ScheduleId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    LessonDate = table.Column<DateOnly>(type: "date", nullable: false),
                    CatechistId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ClassroomId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ClassroomLabel = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    DivisionId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    DivisionLabel = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RosterMemberships", x => new { x.ScheduleId, x.LessonDate, x.CatechistId, x.ClassroomId });
                    table.ForeignKey(
                        name: "FK_RosterMemberships_ExpectedCatechists_ScheduleId_LessonDate_CatechistId",
                        columns: x => new { x.ScheduleId, x.LessonDate, x.CatechistId },
                        principalTable: "ExpectedCatechists",
                        principalColumns: new[] { "ScheduleId", "LessonDate", "CatechistId" },
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_OccurrenceRosters_AcademicYearId_LessonDate",
                table: "OccurrenceRosters",
                columns: new[] { "AcademicYearId", "LessonDate" });

            migrationBuilder.CreateIndex(
                name: "IX_ScheduleRosters_AcademicYearId",
                table: "ScheduleRosters",
                column: "AcademicYearId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AttendanceLeaveChanges");

            migrationBuilder.DropTable(
                name: "RosterMemberships");

            migrationBuilder.DropTable(
                name: "ScheduleRosters");

            migrationBuilder.DropTable(
                name: "AttendanceLeaves");

            migrationBuilder.DropTable(
                name: "ExpectedCatechists");

            migrationBuilder.DropTable(
                name: "OccurrenceRosters");
        }
    }
}
