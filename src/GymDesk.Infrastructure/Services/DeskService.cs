namespace GymDesk.Infrastructure.Services;

public sealed class DashboardService(GymOps ops, ScheduleService schedule) : IDashboardService
{
    public async Task<TodayDto> TodayAsync(CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        var today = GymClock.Today(gym.TimeZoneId);
        await SessionGenerator.EnsureAsync(ops.Db, gym, today, today, ct);
        var closed = await ops.Db.ClosedDays.AnyAsync(d => d.GymId == gym.Id && d.Date == today, ct);
        var start = GymClock.LocalDayStartUtc(today, gym.TimeZoneId);
        var end = GymClock.LocalDayStartUtc(today.AddDays(1), gym.TimeZoneId);

        var sessions = await ops.Db.ClassSessions.Where(s => s.GymId == gym.Id && s.StartsAtUtc >= start && s.StartsAtUtc < end && s.Status == ClassSessionStatus.Scheduled)
            .OrderBy(s => s.StartsAtUtc).ToListAsync(ct);
        var sessionIds = sessions.Select(s => s.Id).ToList();
        var classBookings = await ops.Db.Bookings.Where(b => b.ClassSessionId != null && sessionIds.Contains(b.ClassSessionId.Value)
            && b.Status != BookingStatus.Cancelled && b.Status != BookingStatus.NoShow).ToListAsync(ct);
        var templates = await ops.Db.ClassTemplates.Where(t => t.GymId == gym.Id).ToDictionaryAsync(t => t.Id, ct);
        var trainers = await ops.Db.Trainers.Where(t => t.GymId == gym.Id).ToDictionaryAsync(t => t.Id, t => t.DisplayNameTh ?? t.DisplayName, ct);

        var classes = new List<TodayClassDto>();
        foreach (var session in sessions)
        {
            var local = GymClock.ToLocal(session.StartsAtUtc, gym.TimeZoneId);
            var finish = GymClock.ToLocal(session.EndsAtUtc, gym.TimeZoneId);
            templates.TryGetValue(session.ClassTemplateId, out var template);
            var roster = new List<TodayRosterDto>();
            foreach (var booking in classBookings.Where(b => b.ClassSessionId == session.Id))
                roster.Add(await ops.RosterAsync(booking, ct));
            classes.Add(new TodayClassDto(
                session.Id,
                template?.Name ?? "Class",
                template?.NameTh ?? "คลาส",
                GymClock.TimeText(local.Time),
                GymClock.TimeText(finish.Time),
                session.Capacity,
                roster.Count,
                session.TrainerId is Guid trainerId ? trainers.GetValueOrDefault(trainerId) : null,
                roster));
        }

        var privateRows = await schedule.PrivatesAsync(gym, today, today, ops.Current.IsTrainer ? ops.Current.TrainerId : null, ct);
        var privateIds = privateRows.Select(row => row.Id).ToList();
        var slotBookings = await ops.Db.Bookings.Where(b => b.PrivateSlotId != null && privateIds.Contains(b.PrivateSlotId.Value)).ToListAsync(ct);
        var pendingPays = await ops.Db.Payments.Where(p => p.GymId == gym.Id && p.Status == PaymentRecordStatus.Pending).ToListAsync(ct);
        var privates = privateRows.Select(row =>
        {
            var booking = slotBookings.FirstOrDefault(b => b.Id == row.BookingId);
            var pay = booking is null ? null : pendingPays.FirstOrDefault(p => p.BookingId == booking.Id);
            return new TodayPrivateDto(row.Id, row.BookingId, row.TrainerName, row.TrainerId, row.StartTime, row.EndTime, row.Status, row.StudentName, pay?.Id, booking?.AmountDue ?? 0);
        }).ToList();

        var horizon = today.AddDays(7);
        var expiringPasses = await ops.Db.StudentPackages.Where(p => p.GymId == gym.Id && p.Status == StudentPackageStatus.Active && p.ExpiresOn != null && p.ExpiresOn >= today && p.ExpiresOn <= horizon).ToListAsync(ct);
        var studentIds = expiringPasses.Select(p => p.StudentId).Distinct().ToList();
        var names = await ops.Db.Students.Where(s => studentIds.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s, ct);
        foreach (var pass in expiringPasses)
        {
            var payload = pass.Id.ToString();
            var exists = await ops.Db.Notifications.AnyAsync(n => n.Type == NotificationType.ExpiryReminder && n.PayloadJson == payload, ct);
            if (!exists && names.TryGetValue(pass.StudentId, out var student))
            {
                var when = When.Label(pass.ExpiresOn!.Value);
                await ops.Notifier.PushAsync(student, gym.Id, NotificationType.ExpiryReminder,
                    "แพ็กเกจใกล้หมดอายุ", "Package expiring soon",
                    $"{pass.PackageNameTh} · ถึง {when}", $"{pass.PackageName} · until {when}", payload, ct);
            }
        }
        await ops.Db.SaveChangesAsync(ct);

        var expiring = expiringPasses.Select(pass => new ExpiringPassDto(
            pass.Id,
            pass.StudentId,
            names.TryGetValue(pass.StudentId, out var student) ? student.DisplayName : "—",
            pass.PackageNameTh,
            pass.ExpiresOn is DateOnly expiry ? GymClock.DateText(expiry) : null,
            pass.SessionsRemaining,
            pass.PackageKind.ToString(),
            pass.PackageName)).ToList();

        var unpaidStudents = pendingPays.Where(p => p.StudentId != null).Select(p => p.StudentId!.Value).Distinct().ToList();
        var unpaidNames = await ops.Db.Students.Where(s => unpaidStudents.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s.DisplayName, ct);
        var unpaid = pendingPays.Where(p => p.Amount > 0).Select(p => new UnpaidDto(
            p.Id,
            p.StudentId,
            p.StudentId is Guid id ? unpaidNames.GetValueOrDefault(id, "—") : "—",
            p.Description ?? "ค้างจ่าย",
            p.Amount)).ToList();

        var roomRows = await ops.Db.Rooms.Where(r => r.GymId == gym.Id && r.IsActive).OrderBy(r => r.SortOrder).ToListAsync(ct);
        var stays = await ops.Db.RoomBookings.Where(r => r.GymId == gym.Id && r.Status != RoomBookingStatus.Cancelled && r.CheckInDate <= today && r.CheckOutDate > today).ToListAsync(ct);
        var stayIds = stays.Select(s => s.StudentId).Distinct().ToList();
        var stayNames = await ops.Db.Students.Where(s => stayIds.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s.DisplayName, ct);
        var rooms = roomRows.Select(room =>
        {
            var stay = stays.FirstOrDefault(s => s.RoomId == room.Id);
            return new RoomDayDto(room.Id, room.Name, room.NameTh, room.Type.ToString(), stay is null ? "free" : "occupied",
                stay is null ? null : stayNames.GetValueOrDefault(stay.StudentId), stay is null ? null : GymClock.DateText(stay.CheckOutDate));
        }).ToList();

        var monthStart = new DateOnly(today.Year, today.Month, 1);
        var monthFrom = GymClock.LocalDayStartUtc(monthStart, gym.TimeZoneId);
        var monthTo = GymClock.LocalDayStartUtc(monthStart.AddMonths(1), gym.TimeZoneId);
        var paid = await ops.Db.Payments.Where(p => p.GymId == gym.Id && p.Status == PaymentRecordStatus.Paid && p.PaidAtUtc >= monthFrom && p.PaidAtUtc < monthTo).ToListAsync(ct);
        var revenue = paid.GroupBy(p => string.IsNullOrWhiteSpace(p.TierName) ? "Public" : p.TierName)
            .Select(group => new TierRevenueDto(group.Key, group.Sum(p => p.Amount)))
            .OrderByDescending(row => row.Amount)
            .ToList();

        return new TodayDto(
            GymClock.DateText(today),
            When.Label(today),
            When.Thai[(int)today.DayOfWeek],
            When.English[(int)today.DayOfWeek],
            closed,
            paid.Sum(p => p.Amount),
            revenue,
            classes,
            privates,
            expiring,
            unpaid,
            rooms);
    }
}

public sealed class CheckInService(GymOps ops) : ICheckInService
{
    public async Task<TodayRosterDto> CheckInAsync(Guid bookingId, CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        var booking = await ops.Db.Bookings.FirstOrDefaultAsync(b => b.Id == bookingId && b.GymId == gym.Id, ct)
            ?? throw new AppException("not_found", "Booking not found.", 404);
        await ops.CheckInAsync(booking, ct);
        await ops.Db.SaveChangesAsync(ct);
        return await ops.RosterAsync(booking, ct);
    }
}

public sealed class PaymentService(GymOps ops, IFileStorage files) : IPaymentService
{
    public Task<PaymentDto> GetAsync(Guid id, CancellationToken ct) => LoadAsync(id, ct);

    public async Task<PaymentDto> MarkPaidAsync(Guid id, MarkPaidRequest request, CancellationToken ct)
    {
        ops.RequireStaff();
        var payment = await OwnAsync(id, ct);
        await ops.Billing.MarkAsync(payment, Fields.PayMethod(request.Method), request.Amount, ops.Current.UserId, ct);
        var student = payment.StudentId is Guid studentId ? await ops.Db.Students.FirstOrDefaultAsync(s => s.Id == studentId, ct) : null;
        await ops.Notifier.PushAsync(student, payment.GymId, NotificationType.PaymentReceived,
            "รับเงินแล้ว", "Payment received", payment.Description ?? "", payment.Description ?? "", null, ct);
        await ops.Db.SaveChangesAsync(ct);
        return await LoadAsync(id, ct);
    }

    public async Task<PaymentDto> AttachSlipAsync(Guid id, Stream content, string fileName, string contentType, CancellationToken ct)
    {
        ops.RequireStaff();
        var payment = await OwnAsync(id, ct);
        var stored = await files.SaveAsync(content, fileName, contentType, ct);
        payment.SlipPhotoKey = stored.Key;
        await ops.Db.SaveChangesAsync(ct);
        return await LoadAsync(id, ct);
    }

    private async Task<Payment> OwnAsync(Guid id, CancellationToken ct)
    {
        var gym = await ops.RequireGymAsync(ct);
        return await ops.Db.Payments.FirstOrDefaultAsync(p => p.Id == id && p.GymId == gym.Id, ct)
            ?? throw new AppException("not_found", "Payment not found.", 404);
    }

    private async Task<PaymentDto> LoadAsync(Guid id, CancellationToken ct)
    {
        var payment = await ops.Db.Payments.FirstOrDefaultAsync(p => p.Id == id, ct)
            ?? throw new AppException("not_found", "Payment not found.", 404);
        var allowed = ops.Current.IsStaff && ops.Current.GymId == payment.GymId
            || ops.Current.StudentId is Guid studentId && studentId == payment.StudentId;
        if (!allowed)
            throw new AppException("forbidden", "You cannot open this payment.", 403);
        var name = payment.StudentId is Guid sid
            ? await ops.Db.Students.Where(s => s.Id == sid).Select(s => s.DisplayName).FirstOrDefaultAsync(ct)
            : null;
        decimal due = payment.Amount;
        decimal paid = payment.Status == PaymentRecordStatus.Paid ? payment.Amount : 0;
        if (payment.BookingId is Guid bookingId)
        {
            var booking = await ops.Db.Bookings.FirstAsync(b => b.Id == bookingId, ct);
            due = booking.AmountDue;
            paid = booking.AmountPaid;
        }
        else if (payment.StudentPackageId is Guid packageId)
        {
            var pass = await ops.Db.StudentPackages.FirstAsync(p => p.Id == packageId, ct);
            due = pass.Price;
            paid = pass.AmountPaid;
        }
        return new PaymentDto(payment.Id, payment.StudentId, name, payment.Description, payment.Amount, payment.Status.ToString(),
            payment.Method.ToString(), payment.Status == PaymentRecordStatus.Pending ? payment.PromptPayPayload : null,
            payment.SlipPhotoKey is not null, payment.TierName, due, paid);
    }
}

public sealed class PassService(GymOps ops) : IPassService
{
    public async Task<PassDto> MineAsync(CancellationToken ct)
    {
        if (ops.Current.StudentId is not Guid studentId || ops.Current.GymId is not Guid gymId)
            throw new AppException("forbidden", "This account has no pass.", 403);
        var gym = await ops.Db.Gyms.FirstAsync(g => g.Id == gymId, ct);
        var student = await ops.Db.Students.FirstAsync(s => s.Id == studentId, ct);
        return await ops.BuildPassAsync(gym, student, false, ct);
    }
}

public sealed class NotificationQuery(GymOps ops) : INotificationQuery
{
    public async Task<List<NotificationDto>> ListAsync(CancellationToken ct)
    {
        var gym = await ops.RequireGymAsync(ct);
        var query = ops.Db.Notifications.Where(n => n.GymId == gym.Id);
        if (ops.Current.IsStudent)
            query = query.Where(n => n.StudentId == ops.Current.StudentId);
        var rows = await query.OrderByDescending(n => n.CreatedAtUtc).Take(40).ToListAsync(ct);
        return rows.Select(n => new NotificationDto(n.Id, n.Type.ToString(), n.TitleTh, n.TitleEn, n.BodyTh, n.BodyEn, n.IsRead, n.CreatedAtUtc)).ToList();
    }

    public async Task MarkReadAsync(Guid id, CancellationToken ct)
    {
        var gym = await ops.RequireGymAsync(ct);
        var note = await ops.Db.Notifications.FirstOrDefaultAsync(n => n.Id == id && n.GymId == gym.Id, ct)
            ?? throw new AppException("not_found", "Notification not found.", 404);
        if (ops.Current.IsStudent && note.StudentId != ops.Current.StudentId)
            throw new AppException("forbidden", "Not your notification.", 403);
        note.IsRead = true;
        await ops.Db.SaveChangesAsync(ct);
    }
}
