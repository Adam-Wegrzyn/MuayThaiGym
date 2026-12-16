using System.IdentityModel.Tokens.Jwt;
using System.Text;
using GymDesk.Infrastructure.Identity;
using GymDesk.Infrastructure.Notifications;
using GymDesk.Infrastructure.Services;
using GymDesk.Infrastructure.Storage;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;

namespace GymDesk.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddGymDesk(this IServiceCollection services, IConfiguration config)
    {
        var provider = config["Database:Provider"] ?? "SqlServer";
        var connection = config.GetConnectionString("prodConnection")
            ?? config["Database:ConnectionString"]
            ?? throw new InvalidOperationException("Set ConnectionStrings:prodConnection or Database:ConnectionString.");
        services.AddDbContext<GymDeskDbContext>(options =>
        {
            if (provider.Equals("Postgres", StringComparison.OrdinalIgnoreCase) || provider.Equals("PostgreSQL", StringComparison.OrdinalIgnoreCase))
                options.UseNpgsql(connection);
            else if (provider.Equals("Sqlite", StringComparison.OrdinalIgnoreCase))
                options.UseSqlite(connection);
            else
                options.UseSqlServer(connection);
        });

        services.AddIdentityCore<AppUser>(options =>
            {
                options.Password.RequiredLength = 6;
                options.Password.RequireDigit = true;
                options.Password.RequireUppercase = false;
                options.Password.RequireLowercase = false;
                options.Password.RequireNonAlphanumeric = false;
                options.User.RequireUniqueEmail = true;
            })
            .AddRoles<IdentityRole>()
            .AddEntityFrameworkStores<GymDeskDbContext>();

        JwtSecurityTokenHandler.DefaultInboundClaimTypeMap.Clear();
        var jwt = config.GetSection("Jwt");
        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.MapInboundClaims = false;
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidateAudience = true,
                    ValidateLifetime = true,
                    ValidateIssuerSigningKey = true,
                    ValidIssuer = jwt["Issuer"],
                    ValidAudience = jwt["Audience"],
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt["Key"] ?? throw new InvalidOperationException("Jwt:Key is required."))),
                    RoleClaimType = "role",
                    NameClaimType = "name"
                };
            });
        services.AddAuthorization(options =>
        {
            options.AddPolicy("Staff", policy => policy.RequireRole(Roles.Owner, Roles.Trainer));
        });

        services.AddHttpContextAccessor();
        services.AddScoped<ICurrentUser, CurrentUser>();
        services.AddScoped<Billing>();
        services.AddScoped<Notifier>();
        services.AddScoped<GymOps>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<ScheduleService>();
        services.AddScoped<IScheduleService>(sp => sp.GetRequiredService<ScheduleService>());
        services.AddScoped<IBookingService, BookingService>();
        services.AddScoped<IPackageService, PackageService>();
        services.AddScoped<IRoomService, RoomService>();
        services.AddScoped<IStudentService, StudentService>();
        services.AddScoped<IPaymentService, PaymentService>();
        services.AddScoped<ICheckInService, CheckInService>();
        services.AddScoped<IDashboardService, DashboardService>();
        services.AddScoped<IPassService, PassService>();
        services.AddScoped<INotificationQuery, NotificationQuery>();
        services.AddScoped<ISettingsService, SettingsService>();
        services.AddScoped<IPublicService, PublicService>();
        services.AddScoped<IDtvService, DtvService>();
        services.AddScoped<IPageService, PageService>();
        services.AddScoped<IEmailSender, LogEmailSender>();
        services.AddHttpClient<ILineMessagingClient, LineMessagingClient>();

        if ((config["Storage:Provider"] ?? "Local").Equals("Azure", StringComparison.OrdinalIgnoreCase))
            services.AddSingleton<IFileStorage, AzureBlobFileStorage>();
        else
            services.AddSingleton<IFileStorage, LocalFileStorage>();

        return services;
    }
}
