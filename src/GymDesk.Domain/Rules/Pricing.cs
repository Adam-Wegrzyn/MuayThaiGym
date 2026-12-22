using GymDesk.Domain.Common;
using GymDesk.Domain.Enums;

namespace GymDesk.Domain.Rules;

public static class Pricing
{
    public static decimal ApplyTier(decimal publicPrice, PricingMode mode, decimal amount)
    {
        var price = mode switch
        {
            PricingMode.FixedPrice => amount,
            PricingMode.PercentOff => publicPrice * (1m - Math.Clamp(amount, 0m, 100m) / 100m),
            _ => publicPrice
        };
        if (price < 0)
            price = 0;
        return decimal.Round(price, 2, MidpointRounding.AwayFromZero);
    }

    /// <summary>
    /// Hidden tiers are applied only when the caller is allowed to (staff, or a privately shared code).
    /// Public pages pass <paramref name="allowHiddenTier"/> false and always get the public price.
    /// </summary>
    public static decimal Quote(decimal publicPrice, bool allowHiddenTier, PricingMode? mode, decimal? amount)
    {
        var rounded = decimal.Round(publicPrice, 2, MidpointRounding.AwayFromZero);
        if (!allowHiddenTier || mode is null || amount is null)
            return rounded;
        return ApplyTier(rounded, mode.Value, amount.Value);
    }

    public static int Quantity(RatePeriod period, DateOnly checkIn, DateOnly checkOut)
    {
        var days = checkOut.DayNumber - checkIn.DayNumber;
        if (days <= 0)
            throw new AppException("invalid_dates", "Check-out must be after check-in.");

        return period switch
        {
            RatePeriod.Night => days,
            RatePeriod.Week => (int)Math.Ceiling(days / 7m),
            RatePeriod.Month => (int)Math.Ceiling(days / 30m),
            _ => days
        };
    }

    public static decimal RoomTotal(decimal unitPrice, RatePeriod period, DateOnly checkIn, DateOnly checkOut) =>
        decimal.Round(unitPrice * Quantity(period, checkIn, checkOut), 2, MidpointRounding.AwayFromZero);

    public static decimal StayTotal(decimal pricePerNight, decimal pricePerMonth, DateOnly checkIn, DateOnly checkOut)
    {
        var nights = checkOut.DayNumber - checkIn.DayNumber;
        if (nights <= 0)
            throw new AppException("invalid_dates", "Check-out must be after check-in.");
        if (pricePerMonth > 0 && nights >= 30)
        {
            var months = nights / 30;
            var rest = nights % 30;
            return decimal.Round(pricePerMonth * months + pricePerNight * rest, 2, MidpointRounding.AwayFromZero);
        }
        return decimal.Round(pricePerNight * nights, 2, MidpointRounding.AwayFromZero);
    }
}
