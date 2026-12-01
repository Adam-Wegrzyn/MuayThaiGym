using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GymDesk.Application;
using GymDesk.Domain.Entities;
using GymDesk.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GymDesk.Tests;

public class DtvApiFactory : WebApplicationFactory<Program>
{
    private readonly string database = Path.Combine(Path.GetTempPath(), "gymdesk-dtv-" + Guid.NewGuid().ToString("N") + ".db");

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

public class DtvApiTests : IClassFixture<DtvApiFactory>
{
    private readonly DtvApiFactory factory;

    public DtvApiTests(DtvApiFactory factory) => this.factory = factory;

    [Fact]
    public async Task Intake_stays_inside_one_gym()
    {
        using var scope = factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<GymDeskDbContext>();
        var gymA = Gym("gym-a");
        var gymB = Gym("gym-b");
        var program = Program(gymA.Id);
        db.Gyms.AddRange(gymA, gymB);
        db.Packages.Add(program);
        await db.SaveChangesAsync();

        var client = factory.CreateClient();
        var created = await client.PostAsJsonAsync("/api/public/gym-a/dtv/applications", Intake(program.Id));
        Assert.Equal(HttpStatusCode.OK, created.StatusCode);
        var body = await created.Content.ReadFromJsonAsync<DtvCreatedDto>();
        Assert.NotNull(body);

        var foreign = await client.GetAsync("/api/public/gym-b/dtv/status/" + body!.Token);
        Assert.Equal(HttpStatusCode.NotFound, foreign.StatusCode);

        var tokens = scope.ServiceProvider.GetRequiredService<ITokenIssuer>();
        var ownerB = tokens.Create("owner-b", "Owner B", "Owner", "th", gymB.Id, gymB.Slug, null, null);
        var list = factory.CreateClient();
        list.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", ownerB);
        var theirs = await list.GetAsync("/api/dtv/applications");
        Assert.Equal(HttpStatusCode.OK, theirs.StatusCode);
        var rows = await theirs.Content.ReadFromJsonAsync<List<DtvListItemDto>>();
        Assert.NotNull(rows);
        Assert.Empty(rows!);

        var ownerA = tokens.Create("owner-a", "Owner A", "Owner", "th", gymA.Id, gymA.Slug, null, null);
        var mine = factory.CreateClient();
        mine.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", ownerA);
        var seen = await mine.GetFromJsonAsync<List<DtvListItemDto>>("/api/dtv/applications");
        Assert.Single(seen!);
        Assert.Equal("Narin Demo", seen![0].Name);

        var stored = await db.DtvApplications.SingleAsync();
        Assert.Equal(gymA.Id, stored.GymId);
    }

    private static Gym Gym(string slug) => new()
    {
        Name = slug,
        Slug = slug,
        SatCertified = true,
        SatCertificateNumber = "SAT-DEMO-0000",
        OfferDtvPrograms = true,
        LegalName = slug,
        MerchantName = "GYM",
        City = "Bangkok"
    };

    private static Package Program(Guid gymId) => new()
    {
        GymId = gymId,
        Name = "6 Months",
        NameTh = "6 Months",
        Kind = GymDesk.Domain.Enums.PackageKind.MultiMonth,
        DurationDays = 180,
        SessionsPerWeek = 5,
        PublicPrice = 48000,
        IsActive = true,
        DtvEligible = true
    };

    private static object Intake(Guid packageId) => new
    {
        firstName = "Narin",
        lastName = "Demo",
        email = "narin.demo@example.com",
        phone = "+1-000-000-0101",
        countryOfOrigin = "Sampleland",
        nationality = "Sampleland",
        dateOfBirth = "1990-01-01",
        passportNumber = "X0000001",
        passportExpiry = "2030-01-01",
        homeAddress = "1 Demo Street, Sample City",
        plannedArrival = "2026-07-01",
        embassyCode = "london",
        currentlyInThailand = false,
        termsAccepted = true,
        packageId,
        source = "instagram"
    };
}
