using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EYMManagement.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddCurrentAcademicYear : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsCurrent",
                table: "AcademicYears",
                type: "bit",
                nullable: false,
                defaultValueSql: "0");

            migrationBuilder.CreateIndex(
                name: "UX_AcademicYears_IsCurrent",
                table: "AcademicYears",
                column: "IsCurrent",
                unique: true,
                filter: "[IsCurrent] = 1");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "UX_AcademicYears_IsCurrent",
                table: "AcademicYears");

            migrationBuilder.DropColumn(
                name: "IsCurrent",
                table: "AcademicYears");
        }
    }
}
