using GymDesk.Domain.Entities;
using GymDesk.Domain.Enums;
using GymDesk.Domain.Rules;

namespace GymDesk.Tests;

public class PageTemplateTests
{
    [Fact]
    public void Moving_a_section_swaps_its_place()
    {
        var moved = PageTemplates.Move(["hero", "split", "faq"], "faq", -1);
        Assert.Equal(["hero", "faq", "split"], moved);
        Assert.Equal(["hero", "split", "faq"], PageTemplates.Move(["hero", "split", "faq"], "hero", -1));
    }
}

public class DtvRulesTests
{
    static DtvIntake Sample(DateOnly arrival, DateOnly expiry, bool inThailand = false, bool terms = true) => new(
        "Narin", "Demo", "narin.demo@example.com", "+1-000-000-0101", "Sampleland", "Sampleland",
        new DateOnly(1990, 1, 1), "X0000001", expiry, "1 Demo Street", arrival, "london",
        inThailand, inThailand ? "tourist" : null, inThailand ? arrival.AddMonths(1) : null, terms);

    [Fact]
    public void Passport_must_last_six_months_after_arrival()
    {
        var arrival = new DateOnly(2026, 6, 1);
        Assert.Contains("passport_window", DtvRules.Validate(Sample(arrival, arrival.AddMonths(6).AddDays(-1))));
        Assert.DoesNotContain("passport_window", DtvRules.Validate(Sample(arrival, arrival.AddMonths(6))));
    }

    [Fact]
    public void Required_fields_and_terms_are_enforced()
    {
        var broken = Sample(new DateOnly(2026, 6, 1), new DateOnly(2027, 1, 1), terms: false) with { FirstName = " ", Email = "nope" };
        var errors = DtvRules.Validate(broken);
        Assert.Contains("first_name", errors);
        Assert.Contains("email", errors);
        Assert.Contains("terms", errors);
    }

    [Fact]
    public void A_stay_in_Thailand_needs_the_current_visa()
    {
        var arrival = new DateOnly(2026, 6, 1);
        var row = Sample(arrival, arrival.AddYears(1), inThailand: true) with { CurrentVisaType = null };
        Assert.Contains("current_visa", DtvRules.Validate(row));
    }

    [Fact]
    public void Dtv_stays_off_until_the_gym_is_sat_certified()
    {
        Assert.False(DtvRules.CanOffer(false, "SAT-1"));
        Assert.False(DtvRules.CanOffer(true, "  "));
        Assert.True(DtvRules.CanOffer(true, "SAT-DEMO-0000"));
    }

    [Theory]
    [InlineData(DtvStatus.PaymentPending, DtvStatus.Paid, false, true)]
    [InlineData(DtvStatus.Submitted, DtvStatus.Paid, false, false)]
    [InlineData(DtvStatus.LetterIssued, DtvStatus.AppliedAtEmbassy, true, true)]
    [InlineData(DtvStatus.Paid, DtvStatus.Approved, true, false)]
    [InlineData(DtvStatus.DocumentsInProgress, DtvStatus.LetterIssued, false, true)]
    public void Status_moves_only_along_the_allowed_path(DtvStatus from, DtvStatus to, bool byStudent, bool allowed) =>
        Assert.Equal(allowed, DtvRules.CanMove(from, to, byStudent));

    [Fact]
    public void Letter_is_english_and_carries_the_disclaimer()
    {
        var gym = new Gym { Name = "Muay Thai Gym", LegalName = "Muay Thai Gym", SatCertificateNumber = "SAT-DEMO-0000", SignatoryName = "Demo Owner", Address = "Bangkok" };
        var application = new DtvApplication
        {
            FirstName = "Narin", LastName = "Demo", Nationality = "Sampleland", PassportNumber = "X0000001",
            ProgramName = "6 Months", ProgramNameTh = "6 เดือน", PlannedArrival = new DateOnly(2026, 7, 1),
            DurationDays = 180, SessionsPerWeek = 5, Price = 48000, AmountPaid = 48000, ReferenceNumber = "DTV-DEMO-1"
        };
        var letter = DtvRules.MapLetter(application, gym, new DateOnly(2026, 6, 2));
        var text = DtvRules.LetterText(letter);
        Assert.Contains("Narin Demo", text);
        Assert.Contains("X0000001", text);
        Assert.Contains("6 Months", text);
        Assert.Contains("SAT-DEMO-0000", text);
        Assert.Contains(DtvRules.DisclaimerEn, text);
        Assert.Contains(DtvRules.UnverifiedEn, text);
        Assert.DoesNotContain("เดือน", text);
        Assert.DoesNotContain(DtvRules.DisclaimerTh, text);
        Assert.Contains(DtvRules.DisclaimerEn, DtvRules.ReceiptText(letter));
        Assert.DoesNotContain("ใบเสร็จ", DtvRules.ReceiptText(letter));
    }

    [Fact]
    public void A_checklist_item_cannot_be_marked_verified_without_a_source_and_review_date()
    {
        Assert.False(DtvRules.ConfirmVerified(true, null, new DateOnly(2026, 8, 1)));
        Assert.False(DtvRules.ConfirmVerified(true, "https://www.thaievisa.go.th", null));
        Assert.True(DtvRules.ConfirmVerified(true, "https://www.thaievisa.go.th", new DateOnly(2026, 8, 1)));
        Assert.False(DtvRules.ConfirmVerified(false, "https://www.thaievisa.go.th", new DateOnly(2026, 8, 1)));
    }

    [Fact]
    public void Passport_photos_are_due_for_deletion_after_the_gym_limit()
    {
        var stored = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);
        Assert.False(DtvRules.PassportDueForDeletion(stored, 90, stored.AddDays(89)));
        Assert.True(DtvRules.PassportDueForDeletion(stored, 90, stored.AddDays(90)));
    }
}
