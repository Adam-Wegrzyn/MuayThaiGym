using System.Text.Json.Serialization;
using GymDesk.Api.Auth;
using GymDesk.Application;
using GymDesk.Api.Middleware;
using GymDesk.Infrastructure;
using GymDesk.Infrastructure.Persistence;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddGymDesk(builder.Configuration);
builder.Services.AddSingleton<ITokenIssuer, JwtTokenService>();
builder.Services.AddControllers().AddJsonOptions(options =>
    options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddOpenApi();
builder.Services.AddCors(options => options.AddPolicy("app", policy =>
{
    var origins = builder.Configuration.GetSection("Cors:Origins").Get<string[]>()
        ?? ["http://127.0.0.1:4318", "http://localhost:4318"];
    policy.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod();
}));

var app = builder.Build();
if (app.Environment.IsEnvironment("Testing"))
{
    using var scope = app.Services.CreateScope();
    var db = scope.ServiceProvider.GetRequiredService<GymDeskDbContext>();
    await db.Database.EnsureCreatedAsync();
}
else
{
    await app.Services.MigrateAndSeedAsync(app.Configuration);
}
app.UseMiddleware<ExceptionMiddleware>();
app.UseCors("app");
app.UseAuthentication();
app.UseAuthorization();
app.UseDefaultFiles();
app.UseStaticFiles();
app.MapControllers();
app.MapOpenApi();
app.MapGet("/api/health", () => Results.Ok(new { ok = true }));
app.MapFallbackToFile("index.html");
app.Run();

public partial class Program;
