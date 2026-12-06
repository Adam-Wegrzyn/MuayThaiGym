using GymDesk.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace GymDesk.Infrastructure.Persistence;

public class GymDeskDbContext(DbContextOptions<GymDeskDbContext> options) : IdentityDbContext<AppUser>(options)
{
    public DbSet<Gym> Gyms => Set<Gym>();
    public DbSet<Trainer> Trainers => Set<Trainer>();
    public DbSet<Student> Students => Set<Student>();
    public DbSet<PriceTier> PriceTiers => Set<PriceTier>();
    public DbSet<DiscountCode> DiscountCodes => Set<DiscountCode>();
    public DbSet<Package> Packages => Set<Package>();
    public DbSet<PackageTierPrice> PackageTierPrices => Set<PackageTierPrice>();
    public DbSet<Room> Rooms => Set<Room>();
    public DbSet<RoomTierPrice> RoomTierPrices => Set<RoomTierPrice>();
    public DbSet<ClassTemplate> ClassTemplates => Set<ClassTemplate>();
    public DbSet<ClosedDay> ClosedDays => Set<ClosedDay>();
    public DbSet<ClassSession> ClassSessions => Set<ClassSession>();
    public DbSet<PrivateSlot> PrivateSlots => Set<PrivateSlot>();
    public DbSet<StudentPackage> StudentPackages => Set<StudentPackage>();
    public DbSet<RoomBooking> RoomBookings => Set<RoomBooking>();
    public DbSet<Booking> Bookings => Set<Booking>();
    public DbSet<Attendance> Attendances => Set<Attendance>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<AppNotification> Notifications => Set<AppNotification>();
    public DbSet<DtvApplication> DtvApplications => Set<DtvApplication>();
    public DbSet<DtvEvent> DtvEvents => Set<DtvEvent>();
    public DbSet<DtvDocument> DtvDocuments => Set<DtvDocument>();
    public DbSet<DtvChecklistItem> DtvChecklist => Set<DtvChecklistItem>();
    public DbSet<DtvAudit> DtvAudits => Set<DtvAudit>();
    public DbSet<DtvFunnelEvent> DtvFunnel => Set<DtvFunnelEvent>();
    public DbSet<GymPageSection> PageSections => Set<GymPageSection>();
    public DbSet<GymPageImage> PageImages => Set<GymPageImage>();
    public DbSet<GymReview> Reviews => Set<GymReview>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        MapEnum<PromptPayIdType>(configurationBuilder);
        MapEnum<PackageKind>(configurationBuilder);
        MapEnum<PricingMode>(configurationBuilder);
        MapEnum<RoomType>(configurationBuilder);
        MapEnum<RatePeriod>(configurationBuilder);
        MapEnum<ClassSessionStatus>(configurationBuilder);
        MapEnum<PrivateSlotStatus>(configurationBuilder);
        MapEnum<BookingKind>(configurationBuilder);
        MapEnum<BookingStatus>(configurationBuilder);
        MapEnum<PaymentStatus>(configurationBuilder);
        MapEnum<PaymentMethod>(configurationBuilder);
        MapEnum<PaymentRecordStatus>(configurationBuilder);
        MapEnum<StudentPackageStatus>(configurationBuilder);
        MapEnum<RoomBookingStatus>(configurationBuilder);
        MapEnum<NotificationChannel>(configurationBuilder);
        MapEnum<NotificationType>(configurationBuilder);
        MapEnum<DtvStatus>(configurationBuilder);
    }

    private static void MapEnum<TEnum>(ModelConfigurationBuilder builder) where TEnum : struct, Enum =>
        builder.Properties<TEnum>().HaveConversion<string>().HaveMaxLength(32);

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<AppUser>(user =>
        {
            user.Property(x => x.DisplayName).HasMaxLength(120);
            user.Property(x => x.PreferredLanguage).HasMaxLength(8);
            user.Property(x => x.LineId).HasMaxLength(80);
            user.HasIndex(x => x.GymId);
        });

        modelBuilder.Entity<Gym>(gym =>
        {
            gym.Property(x => x.Name).HasMaxLength(160);
            gym.Property(x => x.Slug).HasMaxLength(80);
            gym.Property(x => x.TimeZoneId).HasMaxLength(64);
            gym.Property(x => x.Currency).HasMaxLength(8);
            gym.Property(x => x.PromptPayId).HasMaxLength(32);
            gym.Property(x => x.MerchantName).HasMaxLength(25);
            gym.Property(x => x.City).HasMaxLength(15);
            gym.HasIndex(x => x.Slug).IsUnique();
        });

        modelBuilder.Entity<Student>(student =>
        {
            student.Property(x => x.DisplayName).HasMaxLength(160);
            student.Property(x => x.Phone).HasMaxLength(40);
            student.Property(x => x.PassToken).HasMaxLength(32);
            student.Property(x => x.Notes).HasMaxLength(2000);
            student.HasIndex(x => x.PassToken).IsUnique();
            student.HasIndex(x => new { x.GymId, x.Phone });
        });

        modelBuilder.Entity<DiscountCode>(code =>
        {
            code.Property(x => x.Code).HasMaxLength(40);
            code.HasIndex(x => new { x.GymId, x.Code }).IsUnique();
        });

        modelBuilder.Entity<Package>().HasMany(x => x.TierPrices).WithOne().HasForeignKey(x => x.PackageId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<Room>().HasMany(x => x.TierPrices).WithOne().HasForeignKey(x => x.RoomId).OnDelete(DeleteBehavior.Cascade);

        modelBuilder.Entity<ClassSession>().HasIndex(x => new { x.ClassTemplateId, x.StartsAtUtc }).IsUnique();
        modelBuilder.Entity<ClassSession>().HasIndex(x => new { x.GymId, x.StartsAtUtc });
        modelBuilder.Entity<Booking>().HasIndex(x => x.ClassSessionId);
        modelBuilder.Entity<Booking>().HasIndex(x => new { x.GymId, x.StudentId });
        modelBuilder.Entity<RoomBooking>().HasIndex(x => new { x.RoomId, x.CheckInDate, x.CheckOutDate });
        modelBuilder.Entity<DtvApplication>(row =>
        {
            row.Property(x => x.FirstName).HasMaxLength(80);
            row.Property(x => x.LastName).HasMaxLength(80);
            row.Property(x => x.Email).HasMaxLength(160);
            row.Property(x => x.PassportNumber).HasMaxLength(40);
            row.Property(x => x.AccessToken).HasMaxLength(64);
            row.Property(x => x.ReferenceNumber).HasMaxLength(40);
            row.Property(x => x.EmbassyCode).HasMaxLength(40);
            row.HasIndex(x => new { x.GymId, x.Status });
            row.HasIndex(x => x.AccessToken).IsUnique();
        });
        modelBuilder.Entity<DtvChecklistItem>(row =>
        {
            row.Property(x => x.EmbassyCode).HasMaxLength(40);
            row.Property(x => x.TitleEn).HasMaxLength(240);
            row.Property(x => x.TitleTh).HasMaxLength(240);
            row.HasIndex(x => new { x.EmbassyCode, x.SortOrder });
        });
        modelBuilder.Entity<DtvFunnelEvent>().HasIndex(x => new { x.GymId, x.Source, x.Step });
        modelBuilder.Entity<DtvAudit>().HasIndex(x => new { x.GymId, x.ApplicationId });
        modelBuilder.Entity<GymPageSection>(row =>
        {
            row.Property(x => x.TemplateType).HasMaxLength(32);
            row.Property(x => x.Title).HasMaxLength(80);
            row.Property(x => x.TitleTh).HasMaxLength(80);
            row.Property(x => x.Body).HasMaxLength(400);
            row.HasIndex(x => new { x.GymId, x.SortOrder });
            row.HasMany(x => x.Images).WithOne().HasForeignKey(x => x.SectionId);
        });
        modelBuilder.Entity<GymPageImage>(row =>
        {
            row.Property(x => x.AltText).HasMaxLength(140);
            row.HasIndex(x => new { x.SectionId, x.SortOrder });
        });
        modelBuilder.Entity<GymReview>().HasIndex(x => new { x.GymId, x.SortOrder });
        modelBuilder.Entity<Payment>().HasIndex(x => new { x.GymId, x.PaidAtUtc });
        modelBuilder.Entity<Payment>().Property(x => x.PromptPayPayload).HasMaxLength(800);
        modelBuilder.Entity<Payment>().Property(x => x.Description).HasMaxLength(300);
        modelBuilder.Entity<Payment>().Property(x => x.ExternalReference).HasMaxLength(120);
        modelBuilder.Entity<Payment>().Property(x => x.Gateway).HasMaxLength(40);
        modelBuilder.Entity<Payment>().Property(x => x.TierName).HasMaxLength(80);
        modelBuilder.Entity<AppNotification>().Property(x => x.TitleTh).HasMaxLength(160);
        modelBuilder.Entity<AppNotification>().Property(x => x.TitleEn).HasMaxLength(160);
        modelBuilder.Entity<AppNotification>().Property(x => x.BodyTh).HasMaxLength(500);
        modelBuilder.Entity<AppNotification>().Property(x => x.BodyEn).HasMaxLength(500);

        foreach (var property in modelBuilder.Model.GetEntityTypes().SelectMany(type => type.GetProperties())
                     .Where(property => property.ClrType == typeof(decimal) || property.ClrType == typeof(decimal?)))
        {
            property.SetPrecision(12);
            property.SetScale(2);
        }

        foreach (var foreignKey in modelBuilder.Model.GetEntityTypes().SelectMany(type => type.GetForeignKeys()))
            foreignKey.DeleteBehavior = DeleteBehavior.Restrict;

        modelBuilder.Entity<Package>().HasMany(x => x.TierPrices).WithOne().HasForeignKey(x => x.PackageId).OnDelete(DeleteBehavior.Cascade);
        modelBuilder.Entity<Room>().HasMany(x => x.TierPrices).WithOne().HasForeignKey(x => x.RoomId).OnDelete(DeleteBehavior.Cascade);
    }
}

public class GymDeskDbContextFactory : IDesignTimeDbContextFactory<GymDeskDbContext>
{
    public GymDeskDbContext CreateDbContext(string[] args)
    {
        var connection = Environment.GetEnvironmentVariable("GYMDESK_CS")
            ?? "Server=localhost,1433;Database=GymDesk;User Id=sa;Password=GymDesk_Dev1!;TrustServerCertificate=True;Encrypt=True";
        var builder = new DbContextOptionsBuilder<GymDeskDbContext>();
        var provider = Environment.GetEnvironmentVariable("GYMDESK_PROVIDER") ?? "SqlServer";
        if (provider.Equals("Postgres", StringComparison.OrdinalIgnoreCase) || provider.Equals("PostgreSQL", StringComparison.OrdinalIgnoreCase))
            builder.UseNpgsql(connection);
        else
            builder.UseSqlServer(connection);
        return new GymDeskDbContext(builder.Options);
    }
}
