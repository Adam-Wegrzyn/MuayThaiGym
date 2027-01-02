using System.Text.Json;
using GymDesk.Application;
using GymDesk.Domain.Entities;
using GymDesk.Domain.Enums;
using GymDesk.Domain.Rules;

namespace GymDesk.Tests;

public class MonthBucketTests
{
    [Fact]
    public void November_2026_splits_into_five_weeks()
    {
        var weeks = MonthBuckets.Weeks(2026, 11);
        Assert.Equal([(1, 7), (8, 14), (15, 21), (22, 28), (29, 30)], weeks);
    }

    [Theory]
    [InlineData(true, false, null, false, "room")]
    [InlineData(false, true, null, false, "private")]
    [InlineData(false, false, PackageKind.DropIn, false, "dropin")]
    [InlineData(false, false, PackageKind.Monthly, false, "package")]
    [InlineData(false, false, null, true, "dropin")]
    public void Income_bucket_follows_what_was_sold(bool roomOnly, bool isPrivate, PackageKind? kind, bool classBooking, string bucket) =>
        Assert.Equal(bucket, MonthBuckets.IncomeBucket(roomOnly, isPrivate, kind, classBooking));
}

public class CapacityTests
{
    [Theory]
    [InlineData(BookingStatus.Pending, true)]
    [InlineData(BookingStatus.Confirmed, true)]
    [InlineData(BookingStatus.Completed, true)]
    [InlineData(BookingStatus.Cancelled, false)]
    [InlineData(BookingStatus.NoShow, false)]
    public void Only_active_bookings_take_a_spot(BookingStatus status, bool counts) =>
        Assert.Equal(counts, BookingRules.CountsTowardCapacity(status));

    [Fact]
    public void Class_rejects_a_booking_once_capacity_is_reached()
    {
        Assert.True(BookingRules.CanAcceptAnother(16, 15));
        Assert.False(BookingRules.CanAcceptAnother(16, 16));
        Assert.False(BookingRules.CanAcceptAnother(1, 1));
    }

    [Fact]
    public void Student_booking_closes_when_the_class_starts()
    {
        var start = new DateTime(2026, 12, 31, 0, 30, 0, DateTimeKind.Utc);
        Assert.True(BookingRules.StudentBookingOpen(start, start.AddMinutes(-1)));
        Assert.False(BookingRules.StudentBookingOpen(start, start));
        Assert.False(BookingRules.StudentBookingOpen(start, start.AddMinutes(1)));
    }
}

public class RoomOverlapTests
{
    private static RoomSpan Stay(int startDay, int endDay) =>
        new(new DateOnly(2026, 11, startDay), new DateOnly(2026, 11, endDay), RoomBookingStatus.Reserved);

    [Fact]
    public void Checkout_morning_does_not_block_the_same_day_check_in()
    {
        var existing = new[] { Stay(20, 27) };
        Assert.True(BookingRules.RoomIsFree(existing, new DateOnly(2026, 11, 27), new DateOnly(2026, 11, 30)));
    }

    [Fact]
    public void Overlapping_dates_are_rejected()
    {
        var existing = new[] { Stay(20, 28) };
        Assert.False(BookingRules.RoomIsFree(existing, new DateOnly(2026, 11, 27), new DateOnly(2026, 11, 30)));
    }

    [Fact]
    public void Cancelled_stays_do_not_block_the_room()
    {
        var existing = new[] { new RoomSpan(new DateOnly(2026, 11, 20), new DateOnly(2026, 11, 30), RoomBookingStatus.Cancelled) };
        Assert.True(BookingRules.RoomIsFree(existing, new DateOnly(2026, 11, 22), new DateOnly(2026, 11, 24)));
    }

    [Fact]
    public void A_dorm_with_five_beds_stays_open_after_one_booking()
    {
        var existing = new[] { Stay(20, 24) };
        Assert.True(BookingRules.RoomIsFree(existing, new DateOnly(2026, 11, 21), new DateOnly(2026, 11, 23), 5));
        Assert.Equal(4, BookingRules.BedsLeft(existing, new DateOnly(2026, 11, 21), new DateOnly(2026, 11, 23), 5));
    }

    [Fact]
    public void A_dorm_is_full_when_every_bed_is_taken()
    {
        var existing = Enumerable.Range(0, 5).Select(_ => Stay(20, 24)).ToArray();
        Assert.False(BookingRules.RoomIsFree(existing, new DateOnly(2026, 11, 21), new DateOnly(2026, 11, 23), 5));
    }

    [Fact]
    public void Check_out_must_be_after_check_in()
    {
        var ex = Assert.Throws<GymDesk.Domain.Common.AppException>(() =>
            BookingRules.RoomIsFree([], new DateOnly(2026, 11, 28), new DateOnly(2026, 11, 28)));
        Assert.Equal("invalid_dates", ex.Code);
    }
}

public class SessionAndExpiryTests
{
    [Theory]
    [InlineData(PackageKind.DropIn, true)]
    [InlineData(PackageKind.Sessions, true)]
    [InlineData(PackageKind.Weekly, false)]
    [InlineData(PackageKind.Monthly, false)]
    [InlineData(PackageKind.MultiMonth, false)]
    public void Only_drop_in_and_session_packs_deduct(PackageKind kind, bool sessionBased) =>
        Assert.Equal(sessionBased, BookingRules.IsSessionBased(kind));

    [Fact]
    public void Check_in_deducts_one_session_and_exhausts_the_last()
    {
        var first = BookingRules.DeductSession(3);
        Assert.Equal(2, first.Remaining);
        Assert.False(first.Exhausted);

        var last = BookingRules.DeductSession(1);
        Assert.Equal(0, last.Remaining);
        Assert.True(last.Exhausted);
    }

    [Fact]
    public void Cannot_deduct_when_nothing_is_left()
    {
        var ex = Assert.Throws<GymDesk.Domain.Common.AppException>(() => BookingRules.DeductSession(0));
        Assert.Equal("no_sessions_left", ex.Code);
    }

    [Fact]
    public void Expiry_is_inclusive()
    {
        var start = new DateOnly(2026, 11, 27);
        var expires = BookingRules.InclusiveExpiry(start, 7);
        Assert.Equal(new DateOnly(2026, 12, 3), expires);
        Assert.False(BookingRules.IsExpired(expires, new DateOnly(2026, 12, 3)));
        Assert.True(BookingRules.IsExpired(expires, new DateOnly(2026, 12, 4)));
        Assert.False(BookingRules.IsExpired(null, new DateOnly(2026, 12, 4)));
    }

    [Fact]
    public void A_pass_is_not_usable_when_expired_exhausted_or_out_of_sessions()
    {
        var today = new DateOnly(2026, 11, 27);
        Assert.True(BookingRules.IsUsable(StudentPackageStatus.Active, today, today, PackageKind.Sessions, 2));
        Assert.False(BookingRules.IsUsable(StudentPackageStatus.Active, today.AddDays(-1), today, PackageKind.Monthly, null));
        Assert.False(BookingRules.IsUsable(StudentPackageStatus.Active, today.AddDays(10), today, PackageKind.Sessions, 0));
        Assert.False(BookingRules.IsUsable(StudentPackageStatus.Exhausted, today.AddDays(10), today, PackageKind.Sessions, 2));
        Assert.True(BookingRules.IsUsable(StudentPackageStatus.Active, today.AddDays(10), today, PackageKind.Monthly, null));
    }

    [Fact]
    public void Late_cancel_and_no_show_follow_the_gym_rule()
    {
        var start = new DateTime(2026, 11, 27, 1, 0, 0, DateTimeKind.Utc);
        var early = start.AddHours(-25);
        var late = start.AddHours(-2);

        Assert.False(BookingRules.ConsumesSessionOnCancel(start, early, 24, true));
        Assert.True(BookingRules.ConsumesSessionOnCancel(start, late, 24, true));
        Assert.False(BookingRules.ConsumesSessionOnCancel(start, late, 24, false));
        Assert.True(BookingRules.ConsumesSessionOnNoShow(true));
        Assert.False(BookingRules.ConsumesSessionOnNoShow(false));
    }
}

public class HiddenTierPricingTests
{
    [Fact]
    public void Public_quote_ignores_a_hidden_tier()
    {
        Assert.Equal(500m, Pricing.Quote(500m, allowHiddenTier: false, PricingMode.FixedPrice, 350m));
        Assert.Equal(9000m, Pricing.Quote(9000m, allowHiddenTier: false, PricingMode.PercentOff, 30m));
    }

    [Fact]
    public void Staff_or_a_private_code_can_apply_a_fixed_or_percent_tier()
    {
        Assert.Equal(350m, Pricing.Quote(500m, true, PricingMode.FixedPrice, 350m));
        Assert.Equal(6300m, Pricing.Quote(9000m, true, PricingMode.PercentOff, 30m));
        Assert.Equal(0m, Pricing.Quote(500m, true, PricingMode.PercentOff, 100m));
    }

    [Fact]
    public void Missing_tier_row_stays_on_the_public_price() =>
        Assert.Equal(500m, Pricing.Quote(500m, true, null, null));

    [Fact]
    public void Room_quantity_uses_nights_rounded_weeks_and_months()
    {
        var start = new DateOnly(2026, 11, 1);
        Assert.Equal(3, Pricing.Quantity(RatePeriod.Night, start, start.AddDays(3)));
        Assert.Equal(2, Pricing.Quantity(RatePeriod.Week, start, start.AddDays(8)));
        Assert.Equal(2, Pricing.Quantity(RatePeriod.Month, start, start.AddDays(31)));
        Assert.Equal(1600m, Pricing.RoomTotal(800m, RatePeriod.Night, start, start.AddDays(2)));
    }

    [Fact]
    public void Public_package_dto_never_carries_tier_prices()
    {
        var local = new PriceTier { Name = "Local", NameTh = "คนท้องถิ่น", IsHidden = true };
        var package = new Package
        {
            Name = "Drop-in",
            NameTh = "รายครั้ง",
            Kind = PackageKind.DropIn,
            PublicPrice = 500m,
            SessionCount = 1,
            DurationDays = 1,
            TierPrices =
            [
                new PackageTierPrice { PriceTierId = local.Id, Mode = PricingMode.FixedPrice, Amount = 350m }
            ]
        };

        var dto = PublicCatalog.Package(package);
        var json = JsonSerializer.Serialize(dto);

        Assert.Equal(500m, dto.PublicPrice);
        Assert.DoesNotContain("350", json);
        Assert.DoesNotContain("Local", json);
        Assert.DoesNotContain("คนท้องถิ่น", json);
    }
}

public class PhoneNumberTests
{
    [Theory]
    [InlineData("089 123 4567")]
    [InlineData("089-123-4567")]
    [InlineData("+66 89 123 4567")]
    [InlineData("66891234567")]
    public void Thai_mobile_numbers_share_one_key(string raw) =>
        Assert.Equal("0891234567", PhoneNumber.Key(raw));

    [Fact]
    public void Different_mobiles_do_not_match() =>
        Assert.False(PhoneNumber.Same("0891234567", "0891234568"));
}

public class PromptPayTests
{
    [Fact]
    public void Payload_is_a_dynamic_emv_promptpay_qr_for_the_exact_amount()
    {
        var payload = PromptPay.Build("089-123-4567", PromptPayIdType.Mobile, 500m, "Muay Thai Gym", "Bangkok");

        Assert.StartsWith("000201", payload);
        Assert.Contains("010212", payload);
        Assert.Contains("0016A000000677010111", payload);
        Assert.Contains("01130066891234567", payload);
        Assert.Contains("5303764", payload);
        Assert.Contains("5406500.00", payload);
        Assert.Contains("5802TH", payload);
        Assert.Contains("5913MUAY THAI GYM", payload);
        Assert.Contains("6007BANGKOK", payload);
        Assert.True(PromptPay.Verify(payload));
        Assert.Equal("0066891234567", PromptPay.FormatMobile("+66 89 123 4567"));
    }

    [Fact]
    public void National_id_uses_tag_02_and_a_bad_crc_fails()
    {
        var payload = PromptPay.Build("1234567890123", PromptPayIdType.NationalId, 1.5m, "Gym", "Bangkok");
        Assert.Contains("02131234567890123", payload);
        Assert.Contains("54041.50", payload);
        Assert.True(PromptPay.Verify(payload));
        Assert.False(PromptPay.Verify(payload[..^1] + (payload[^1] == '0' ? "1" : "0")));
    }
}

public class SourceCodeTests
{
    [Theory]
    [InlineData("Instagram", "instagram")]
    [InlineData("line", "line")]
    [InlineData("flyer-soi24", "flyer-soi24")]
    [InlineData("  Google Ads! ", "googleads")]
    [InlineData("", null)]
    public void Booking_source_is_normalised(string raw, string? expected) =>
        Assert.Equal(expected, SourceCode.Clean(raw));
}
