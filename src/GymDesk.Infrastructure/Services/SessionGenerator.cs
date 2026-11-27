namespace GymDesk.Infrastructure.Services;

public static class SessionGenerator
{
    public static async Task EnsureAsync(GymDeskDbContext db, Gym gym, DateOnly from, DateOnly to, CancellationToken ct)
    {
        if (to < from)
            return;

        var templates = await db.ClassTemplates.Where(t => t.GymId == gym.Id && t.IsActive).ToListAsync(ct);
        var closed = (await db.ClosedDays.Where(c => c.GymId == gym.Id && c.Date >= from && c.Date <= to)
            .Select(c => c.Date).ToListAsync(ct)).ToHashSet();
        var rangeStart = GymClock.LocalDayStartUtc(from, gym.TimeZoneId);
        var rangeEnd = GymClock.LocalDayStartUtc(to.AddDays(1), gym.TimeZoneId);
        var existing = await db.ClassSessions
            .Where(s => s.GymId == gym.Id && s.StartsAtUtc >= rangeStart.AddDays(-1) && s.StartsAtUtc < rangeEnd.AddDays(1))
            .ToListAsync(ct);

        for (var date = from; date <= to; date = date.AddDays(1))
        {
            foreach (var template in templates.Where(t => t.DayOfWeek == date.DayOfWeek))
            {
                var starts = GymClock.ToUtc(date, template.LocalStartTime, gym.TimeZoneId);
                var session = existing.FirstOrDefault(s => s.ClassTemplateId == template.Id && SameInstant(s.StartsAtUtc, starts));
                if (closed.Contains(date))
                {
                    if (session is { Status: ClassSessionStatus.Scheduled })
                        session.Status = ClassSessionStatus.Cancelled;
                    continue;
                }

                if (session is null)
                {
                    session = new ClassSession
                    {
                        GymId = gym.Id,
                        ClassTemplateId = template.Id,
                        StartsAtUtc = starts,
                        EndsAtUtc = starts.AddMinutes(template.DurationMinutes),
                        Capacity = template.Capacity,
                        TrainerId = template.TrainerId,
                        Status = ClassSessionStatus.Scheduled
                    };
                    db.ClassSessions.Add(session);
                    existing.Add(session);
                }
            }
        }

        await db.SaveChangesAsync(ct);
    }

    public static bool SameInstant(DateTime left, DateTime right) =>
        Math.Abs((Specify(left) - Specify(right)).TotalSeconds) < 1;

    private static DateTime Specify(DateTime value) => DateTime.SpecifyKind(value, DateTimeKind.Utc);
}
