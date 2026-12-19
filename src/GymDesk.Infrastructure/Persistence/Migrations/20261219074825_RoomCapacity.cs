using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GymDesk.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class RoomCapacity : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "Capacity",
                table: "Rooms",
                type: "int",
                nullable: false,
                defaultValue: 1);
            migrationBuilder.Sql("UPDATE Rooms SET Capacity = 5 WHERE Type = 'Dorm'");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Capacity",
                table: "Rooms");
        }
    }
}
