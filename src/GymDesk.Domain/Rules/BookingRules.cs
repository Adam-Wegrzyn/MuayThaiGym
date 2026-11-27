using GymDesk.Domain.Common;
using GymDesk.Domain.Enums;

namespace GymDesk.Domain.Rules;

public readonly record struct RoomSpan(DateOnly CheckIn, DateOnly CheckOut, RoomBookingStatus Status);

public readonly record struct SessionDeduction(int Remaining, bool Exhausted);

public static class BookingRules
{
    public static bool CountsTowardCapacity(BookingStatus status) =>
        status is BookingStatus.Pending or BookingStatus.Confirmed or BookingStatus.Completed;

    public static bool CanAcceptAnother(int capacity, int counted) => counted < capacity;

    public static bool BlocksRoom(RoomBookingStatus status) => status != RoomBookingStatus.Cancelled;

    /// <summary>Checkout is exclusive: leaving on the morning of <paramref name="end"/> does not overlap a stay that starts that day.</summary>
    public static bool Overlaps(DateOnly start, DateOnly end, DateOnly otherStart, DateOnly otherEnd) =>
        start < otherEnd && otherStart < end;

    public static bool RoomIsFree(IEnumerable<RoomSpan> existing, DateOnly start, DateOnly end)
    {
        if (end <= start)
            throw new AppException("invalid_dates", "Check-out must be after check-in.");

        return existing.Where(span => BlocksRoom(span.Status)).All(span => !Overlaps(start, end, span.CheckIn, span.CheckOut));
    }

    public static bool IsSessionBased(PackageKind kind) =>
        kind is PackageKind.DropIn or PackageKind.Sessions;

    public static bool IsExpired(DateOnly? expiresOn, DateOnly today) =>
        expiresOn is DateOnly expiry && today > expiry;

    public static bool IsUsable(StudentPackageStatus status, DateOnly? expiresOn, DateOnly today, PackageKind kind, int? sessionsRemaining)
    {
        if (status != StudentPackageStatus.Active)
            return false;
        if (IsExpired(expiresOn, today))
            return false;
        if (IsSessionBased(kind) && (sessionsRemaining ?? 0) <= 0)
            return false;
        return true;
    }

    public static DateOnly? InclusiveExpiry(DateOnly start, int? durationDays)
    {
        if (durationDays is null or <= 0)
            return null;
        return start.AddDays(durationDays.Value - 1);
    }

    public static SessionDeduction DeductSession(int sessionsRemaining)
    {
        if (sessionsRemaining <= 0)
            throw new AppException("no_sessions_left", "No sessions left on this pass.");

        var left = sessionsRemaining - 1;
        return new SessionDeduction(left, left == 0);
    }

    public static bool ConsumesSessionOnCancel(DateTime sessionStartsAtUtc, DateTime cancelledAtUtc, int noticeHours, bool lateCancelCountsAsUsed)
    {
        if (!lateCancelCountsAsUsed)
            return false;
        return sessionStartsAtUtc - cancelledAtUtc < TimeSpan.FromHours(noticeHours);
    }

    public static bool ConsumesSessionOnNoShow(bool noShowCountsAsUsed) => noShowCountsAsUsed;
}
