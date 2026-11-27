namespace GymDesk.Domain.Rules;

public static class GymClock
{
    public static TimeZoneInfo Zone(string? timeZoneId)
    {
        var id = string.IsNullOrWhiteSpace(timeZoneId) ? "Asia/Bangkok" : timeZoneId;
        return TimeZoneInfo.FindSystemTimeZoneById(id);
    }

    public static DateOnly Today(string? timeZoneId)
    {
        var local = TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, Zone(timeZoneId));
        return DateOnly.FromDateTime(local);
    }

    public static DateTime ToUtc(DateOnly date, TimeOnly time, string? timeZoneId)
    {
        var local = date.ToDateTime(time, DateTimeKind.Unspecified);
        return TimeZoneInfo.ConvertTimeToUtc(local, Zone(timeZoneId));
    }

    public static DateTime LocalDayStartUtc(DateOnly date, string? timeZoneId) =>
        ToUtc(date, TimeOnly.MinValue, timeZoneId);

    public static (DateOnly Date, TimeOnly Time) ToLocal(DateTime utc, string? timeZoneId)
    {
        var specified = DateTime.SpecifyKind(utc, DateTimeKind.Utc);
        var local = TimeZoneInfo.ConvertTimeFromUtc(specified, Zone(timeZoneId));
        return (DateOnly.FromDateTime(local), TimeOnly.FromDateTime(local));
    }

    public static string DateText(DateOnly date) => date.ToString("yyyy-MM-dd");

    public static string TimeText(TimeOnly time) => time.ToString("HH:mm");
}
