using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace GymDesk.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class DtvPrograms : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "DtvEligible",
                table: "Packages",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "SessionsPerWeek",
                table: "Packages",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DtvRefundEn",
                table: "Gyms",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DtvRefundTh",
                table: "Gyms",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DtvTurnaroundEn",
                table: "Gyms",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DtvTurnaroundTh",
                table: "Gyms",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LegalName",
                table: "Gyms",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LogoKey",
                table: "Gyms",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "OfferDtvPrograms",
                table: "Gyms",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "PassportRetentionDays",
                table: "Gyms",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "SatCertificateKey",
                table: "Gyms",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SatCertificateNumber",
                table: "Gyms",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "SatCertified",
                table: "Gyms",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "SignatoryName",
                table: "Gyms",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SignatureKey",
                table: "Gyms",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "DtvApplications",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    GymId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Status = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                    FirstName = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    LastName = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                    Email = table.Column<string>(type: "nvarchar(160)", maxLength: 160, nullable: false),
                    Phone = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CountryOfOrigin = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Nationality = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    DateOfBirth = table.Column<DateOnly>(type: "date", nullable: false),
                    PassportNumber = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    PassportExpiry = table.Column<DateOnly>(type: "date", nullable: false),
                    PassportPhotoKey = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    HomeAddress = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    PlannedArrival = table.Column<DateOnly>(type: "date", nullable: false),
                    EmbassyCode = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    CurrentlyInThailand = table.Column<bool>(type: "bit", nullable: false),
                    CurrentVisaType = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    CurrentVisaExpiry = table.Column<DateOnly>(type: "date", nullable: true),
                    Comments = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    TermsAcceptedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false),
                    Source = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    PackageId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    ProgramName = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    ProgramNameTh = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    SessionsPerWeek = table.Column<int>(type: "int", nullable: true),
                    DurationDays = table.Column<int>(type: "int", nullable: true),
                    Price = table.Column<decimal>(type: "decimal(12,2)", precision: 12, scale: 2, nullable: false),
                    AmountPaid = table.Column<decimal>(type: "decimal(12,2)", precision: 12, scale: 2, nullable: false),
                    PaymentId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    AccessToken = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                    ReferenceNumber = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    ProgramStart = table.Column<DateOnly>(type: "date", nullable: true),
                    ProgramEnd = table.Column<DateOnly>(type: "date", nullable: true),
                    PassportDeletedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DtvApplications", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "DtvAudits",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    GymId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ApplicationId = table.Column<Guid>(type: "uniqueidentifier", nullable: true),
                    Action = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    ActorUserId = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DtvAudits", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "DtvChecklist",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    EmbassyCode = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                    SortOrder = table.Column<int>(type: "int", nullable: false),
                    TitleEn = table.Column<string>(type: "nvarchar(240)", maxLength: 240, nullable: false),
                    TitleTh = table.Column<string>(type: "nvarchar(240)", maxLength: 240, nullable: false),
                    Verified = table.Column<bool>(type: "bit", nullable: false),
                    LastReviewed = table.Column<DateOnly>(type: "date", nullable: true),
                    SourceUrl = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DtvChecklist", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "DtvDocuments",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    GymId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ApplicationId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Kind = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Version = table.Column<int>(type: "int", nullable: false),
                    StorageKey = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    FileName = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Body = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DtvDocuments", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "DtvEvents",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    GymId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ApplicationId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    FromStatus = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    ToStatus = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    Note = table.Column<string>(type: "nvarchar(max)", nullable: true),
                    Actor = table.Column<string>(type: "nvarchar(max)", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DtvEvents", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "DtvFunnel",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    GymId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Source = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    Step = table.Column<string>(type: "nvarchar(450)", nullable: false),
                    CreatedAtUtc = table.Column<DateTime>(type: "datetime2", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DtvFunnel", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_DtvApplications_AccessToken",
                table: "DtvApplications",
                column: "AccessToken",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_DtvApplications_GymId_Status",
                table: "DtvApplications",
                columns: new[] { "GymId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_DtvAudits_GymId_ApplicationId",
                table: "DtvAudits",
                columns: new[] { "GymId", "ApplicationId" });

            migrationBuilder.CreateIndex(
                name: "IX_DtvChecklist_EmbassyCode_SortOrder",
                table: "DtvChecklist",
                columns: new[] { "EmbassyCode", "SortOrder" });

            migrationBuilder.CreateIndex(
                name: "IX_DtvFunnel_GymId_Source_Step",
                table: "DtvFunnel",
                columns: new[] { "GymId", "Source", "Step" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "DtvApplications");

            migrationBuilder.DropTable(
                name: "DtvAudits");

            migrationBuilder.DropTable(
                name: "DtvChecklist");

            migrationBuilder.DropTable(
                name: "DtvDocuments");

            migrationBuilder.DropTable(
                name: "DtvEvents");

            migrationBuilder.DropTable(
                name: "DtvFunnel");

            migrationBuilder.DropColumn(
                name: "DtvEligible",
                table: "Packages");

            migrationBuilder.DropColumn(
                name: "SessionsPerWeek",
                table: "Packages");

            migrationBuilder.DropColumn(
                name: "DtvRefundEn",
                table: "Gyms");

            migrationBuilder.DropColumn(
                name: "DtvRefundTh",
                table: "Gyms");

            migrationBuilder.DropColumn(
                name: "DtvTurnaroundEn",
                table: "Gyms");

            migrationBuilder.DropColumn(
                name: "DtvTurnaroundTh",
                table: "Gyms");

            migrationBuilder.DropColumn(
                name: "LegalName",
                table: "Gyms");

            migrationBuilder.DropColumn(
                name: "LogoKey",
                table: "Gyms");

            migrationBuilder.DropColumn(
                name: "OfferDtvPrograms",
                table: "Gyms");

            migrationBuilder.DropColumn(
                name: "PassportRetentionDays",
                table: "Gyms");

            migrationBuilder.DropColumn(
                name: "SatCertificateKey",
                table: "Gyms");

            migrationBuilder.DropColumn(
                name: "SatCertificateNumber",
                table: "Gyms");

            migrationBuilder.DropColumn(
                name: "SatCertified",
                table: "Gyms");

            migrationBuilder.DropColumn(
                name: "SignatoryName",
                table: "Gyms");

            migrationBuilder.DropColumn(
                name: "SignatureKey",
                table: "Gyms");
        }
    }
}
