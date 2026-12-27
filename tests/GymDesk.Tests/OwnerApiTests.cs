using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GymDesk.Application;
using GymDesk.Domain.Entities;
using GymDesk.Domain.Enums;
using GymDesk.Infrastructure.Identity;
using GymDesk.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace GymDesk.Tests;

public class OwnerApiFactory : WebApplicationFactory<Program>
{
    private readonly string database = Path.Combine(Path.GetTempPath(), "gymdesk-owner-" + Guid.NewGuid().ToString("N") + ".db");

    protected override void ConfigureWebHost(Microsoft.AspNetCore.Hosting.IWebHostBuilder builder)
    {
        builder.UseSetting("Database:Provider", "Sqlite");
        builder.UseSetting("Database:ConnectionString", "Data Source=" + database);
        builder.UseEnvironment("Testing");
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (File.Exists(database)) File.Delete(database);
    }
}

public class OwnerApiTests : IClassFixture<OwnerApiFactory>
{
    private readonly OwnerApiFactory factory;

    public OwnerApiTests(OwnerApiFactory factory) => this.factory = factory;

    [Fact]
    public async Task Owner_can_add_another_owner_who_sees_the_same_gym()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<GymDeskDbContext>();
        var roles = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole>>();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<AppUser>>();
        foreach (var role in new[] { Roles.Owner, Roles.Trainer, Roles.Student })
        {
            if (!await roles.RoleExistsAsync(role))
                await roles.CreateAsync(new IdentityRole(role));
        }

        var gym = new Gym { Name = "Kontong", Slug = "owner-gym", TimeZoneId = "Asia/Bangkok", MerchantName = "Kontong", City = "Samut Prakan" };
        db.Gyms.Add(gym);
        await db.SaveChangesAsync();

        var first = new AppUser { UserName = "first@gym.test", Email = "first@gym.test", DisplayName = "First", GymId = gym.Id, PreferredLanguage = "th" };
        Assert.True((await users.CreateAsync(first, "Owner12")).Succeeded);
        await users.AddToRoleAsync(first, Roles.Owner);

        var trainer = new AppUser { UserName = "kru@gym.test", Email = "kru@gym.test", DisplayName = "Kru", GymId = gym.Id, PreferredLanguage = "th" };
        Assert.True((await users.CreateAsync(trainer, "Owner12")).Succeeded);
        await users.AddToRoleAsync(trainer, Roles.Trainer);

        var client = factory.CreateClient();
        var login = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest("first@gym.test", "Owner12"));
        Assert.Equal(HttpStatusCode.OK, login.StatusCode);
        var session = await login.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.NotNull(session);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", session!.Token);
        var created = await client.PostAsJsonAsync("/api/settings/owners", new OwnerWriteRequest("Gym Owner", "owner@gym.test", "Owner34"));
        Assert.Equal(HttpStatusCode.OK, created.StatusCode);
        var owner = await created.Content.ReadFromJsonAsync<OwnerDto>();
        Assert.Equal("owner@gym.test", owner!.Email);

        var listed = await client.GetFromJsonAsync<List<OwnerDto>>("/api/settings/owners");
        Assert.Equal(2, listed!.Count);

        var again = await client.PostAsJsonAsync("/api/settings/owners", new OwnerWriteRequest("Gym Owner", "owner@gym.test", "Owner34"));
        Assert.Equal(HttpStatusCode.BadRequest, again.StatusCode);

        var second = factory.CreateClient();
        var secondLogin = await second.PostAsJsonAsync("/api/auth/login", new LoginRequest("owner@gym.test", "Owner34"));
        Assert.Equal(HttpStatusCode.OK, secondLogin.StatusCode);
        var secondSession = await secondLogin.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.Equal("Owner", secondSession!.Role);
        second.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", secondSession.Token);
        var settings = await second.GetAsync("/api/settings");
        Assert.Equal(HttpStatusCode.OK, settings.StatusCode);

        var changed = await second.PutAsJsonAsync("/api/auth/password", new ChangePasswordRequest("Owner34", "Owner56"));
        Assert.Equal(HttpStatusCode.NoContent, changed.StatusCode);
        var oldPassword = await factory.CreateClient().PostAsJsonAsync("/api/auth/login", new LoginRequest("owner@gym.test", "Owner34"));
        Assert.Equal(HttpStatusCode.Unauthorized, oldPassword.StatusCode);
        var newPassword = await factory.CreateClient().PostAsJsonAsync("/api/auth/login", new LoginRequest("owner@gym.test", "Owner56"));
        Assert.Equal(HttpStatusCode.OK, newPassword.StatusCode);

        var tokens = scope.ServiceProvider.GetRequiredService<ITokenIssuer>();
        var trainerClient = factory.CreateClient();
        trainerClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", tokens.Create(trainer.Id, trainer.DisplayName, Roles.Trainer, "th", gym.Id, gym.Slug, null, null));
        var blocked = await trainerClient.PostAsJsonAsync("/api/settings/owners", new OwnerWriteRequest("Nope", "nope@gym.test", "Owner78"));
        Assert.Equal(HttpStatusCode.Forbidden, blocked.StatusCode);

        var student = await client.PostAsJsonAsync("/api/students", new StudentWriteRequest("Will", "0811111111", null, null, null, null));
        Assert.Equal(HttpStatusCode.OK, student.StatusCode);
        var createdStudent = await student.Content.ReadFromJsonAsync<StudentDetailDto>();
        var renamed = await client.PutAsJsonAsync($"/api/students/{createdStudent!.Id}", new StudentWriteRequest("William", "0822222222", "will-line", null, null, null));
        Assert.Equal(HttpStatusCode.OK, renamed.StatusCode);
        var detail = await renamed.Content.ReadFromJsonAsync<StudentDetailDto>();
        Assert.Equal("William", detail!.DisplayName);
        Assert.Equal("0822222222", detail.Phone);

        var trainerSaved = await client.PostAsJsonAsync("/api/trainers", new TrainerWriteRequest("Kru Lek", "ครูเล็ก", null, "0833333333", null, "lek@gym.test", "Owner12", null, true));
        Assert.Equal(HttpStatusCode.OK, trainerSaved.StatusCode);
        var trainers = await client.GetFromJsonAsync<List<TrainerDto>>("/api/trainers");
        Assert.Contains(trainers!, row => row.DisplayName == "Kru Lek");
    }
}
