using GymDesk.Domain.Enums;

namespace GymDesk.Domain.Rules;

public static class MonthBuckets
{
    public static IReadOnlyList<(int From, int To)> Weeks(int year, int month)
    {
        var last = DateTime.DaysInMonth(year, month);
        var weeks = new List<(int From, int To)>();
        for (var start = 1; start <= last; start += 7)
            weeks.Add((start, Math.Min(start + 6, last)));
        return weeks;
    }

    public static string IncomeBucket(bool roomOnly, bool isPrivate, PackageKind? packageKind, bool classBooking)
    {
        if (roomOnly)
            return "room";
        if (isPrivate)
            return "private";
        if (packageKind == PackageKind.DropIn || (packageKind is null && classBooking))
            return "dropin";
        if (packageKind is not null)
            return "package";
        return classBooking ? "dropin" : "package";
    }
}
