using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EYMManagement.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddLessonSchedules : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "LessonSchedules",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Name = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Note = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    StartDate = table.Column<DateOnly>(type: "date", nullable: false),
                    EndDate = table.Column<DateOnly>(type: "date", nullable: false),
                    WeekdayMask = table.Column<int>(type: "int", nullable: false),
                    StartTime = table.Column<TimeOnly>(type: "time(7)", nullable: false),
                    EndTime = table.Column<TimeOnly>(type: "time(7)", nullable: false),
                    EarlyAttendanceMinutes = table.Column<long>(type: "bigint", nullable: false),
                    LateAttendanceMinutes = table.Column<long>(type: "bigint", nullable: false),
                    Status = table.Column<int>(type: "int", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                    CreatedBy = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    UpdatedBy = table.Column<string>(type: "nvarchar(max)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LessonSchedules", x => x.Id);
                    table.CheckConstraint("CK_LessonSchedules_AttendanceMinutes", "[EarlyAttendanceMinutes] >= 0 AND [LateAttendanceMinutes] >= 0");
                    table.CheckConstraint("CK_LessonSchedules_DateRange", "[EndDate] >= [StartDate]");
                    table.CheckConstraint("CK_LessonSchedules_Status", "[Status] IN (0, 1)");
                    table.CheckConstraint("CK_LessonSchedules_TimeRange", "[EndTime] > [StartTime]");
                    table.CheckConstraint("CK_LessonSchedules_WeekdayMask", "[WeekdayMask] BETWEEN 1 AND 127");
                });

            migrationBuilder.CreateTable(
                name: "LessonScheduleLessons",
                columns: table => new
                {
                    ScheduleId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    LessonDate = table.Column<DateOnly>(type: "date", nullable: false),
                    StartTime = table.Column<TimeOnly>(type: "time(7)", nullable: false),
                    EndTime = table.Column<TimeOnly>(type: "time(7)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LessonScheduleLessons", x => new { x.ScheduleId, x.LessonDate });
                    table.CheckConstraint("CK_LessonScheduleLessons_TimeRange", "[EndTime] > [StartTime]");
                    table.ForeignKey(
                        name: "FK_LessonScheduleLessons_LessonSchedules_ScheduleId",
                        column: x => x.ScheduleId,
                        principalTable: "LessonSchedules",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateIndex(
                name: "IX_LessonScheduleLessons_LessonDate_StartTime_EndTime_ScheduleId",
                table: "LessonScheduleLessons",
                columns: new[] { "LessonDate", "StartTime", "EndTime", "ScheduleId" });

            migrationBuilder.CreateIndex(
                name: "IX_LessonSchedules_StartDate_StartTime_Id",
                table: "LessonSchedules",
                columns: new[] { "StartDate", "StartTime", "Id" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "LessonScheduleLessons");

            migrationBuilder.DropTable(
                name: "LessonSchedules");
        }
    }
}
