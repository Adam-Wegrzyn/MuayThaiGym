namespace GymDesk.Infrastructure.Services;

public sealed class DashboardService(GymOps ops, ScheduleService schedule) : IDashboardService
{
    public async Task<TodayDto> TodayAsync(DateOnly? date, CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        var today = GymClock.Today(gym.TimeZoneId);
        var classDay = date ?? today;
        var from = classDay < today ? classDay : today;
        var to = classDay > today.AddDays(14) ? classDay : today.AddDays(14);
        await SessionGenerator.EnsureAsync(ops.Db, gym, from, to, ct);
        var closed = await ops.Db.ClosedDays.AnyAsync(d => d.GymId == gym.Id && d.Date == classDay, ct);
        var start = GymClock.LocalDayStartUtc(classDay, gym.TimeZoneId);
        var end = GymClock.LocalDayStartUtc(classDay.AddDays(1), gym.TimeZoneId);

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
                roster,
                GymClock.DateText(local.Date)));
        }

        var horizon = today.AddDays(14);
        var horizonEnd = GymClock.LocalDayStartUtc(horizon.AddDays(1), gym.TimeZoneId);
        var upcomingSessions = await ops.Db.ClassSessions.Where(s => s.GymId == gym.Id && s.StartsAtUtc >= start && s.StartsAtUtc < horizonEnd && s.Status == ClassSessionStatus.Scheduled)
            .OrderBy(s => s.StartsAtUtc).ToListAsync(ct);
        var upcomingIds = upcomingSessions.Select(s => s.Id).ToList();
        var upcomingBookings = await ops.Db.Bookings.Where(b => b.ClassSessionId != null && upcomingIds.Contains(b.ClassSessionId.Value)
            && b.Status != BookingStatus.Cancelled && b.Status != BookingStatus.NoShow).ToListAsync(ct);
        var bookingStudentIds = upcomingBookings.Select(b => b.StudentId).Distinct().ToList();
        var bookingNames = await ops.Db.Students.Where(s => bookingStudentIds.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s.DisplayName, ct);
        var classBookingsAhead = new List<ClassBookingDto>();
        foreach (var session in upcomingSessions)
        {
            var local = GymClock.ToLocal(session.StartsAtUtc, gym.TimeZoneId);
            templates.TryGetValue(session.ClassTemplateId, out var template);
            foreach (var booking in upcomingBookings.Where(b => b.ClassSessionId == session.Id))
            {
                classBookingsAhead.Add(new ClassBookingDto(
                    booking.Id,
                    booking.StudentId is Guid studentId && bookingNames.TryGetValue(studentId, out var bookedName) ? bookedName : booking.GuestName ?? "—",
                    template?.Name ?? "Class",
                    template?.NameTh ?? "คลาส",
                    GymClock.DateText(local.Date),
                    GymClock.TimeText(local.Time),
                    booking.PaymentStatus.ToString(),
                    booking.AmountDue));
            }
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

        var passHorizon = today.AddDays(7);
        var expiringPasses = await ops.Db.StudentPackages.Where(p => p.GymId == gym.Id && p.Status == StudentPackageStatus.Active && p.ExpiresOn != null && p.ExpiresOn >= today && p.ExpiresOn <= passHorizon).ToListAsync(ct);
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
        var unpaidStayIds = pendingPays.Where(p => p.RoomBookingId != null).Select(p => p.RoomBookingId!.Value).Distinct().ToList();
        var unpaidStays = await ops.Db.RoomBookings.Where(r => unpaidStayIds.Contains(r.Id)).ToDictionaryAsync(r => r.Id, ct);
        var unpaid = pendingPays.Where(p => p.Amount > 0).Select(p => new UnpaidDto(
            p.Id,
            p.StudentId,
            p.StudentId is Guid id ? unpaidNames.GetValueOrDefault(id, "—") : "—",
            StayText.StayDescription(p, unpaidStays),
            p.Amount,
            p.RoomBookingId,
            p.BookingId)).ToList();

        var roomRows = await ops.Db.Rooms.Where(r => r.GymId == gym.Id && r.IsActive).OrderBy(r => r.SortOrder).ToListAsync(ct);
        var stays = await ops.Db.RoomBookings.Where(r => r.GymId == gym.Id && r.Status != RoomBookingStatus.Cancelled && r.CheckInDate <= today && r.CheckOutDate > today).ToListAsync(ct);
        var stayIds = stays.Select(s => s.StudentId).Distinct().ToList();
        var stayNames = await ops.Db.Students.Where(s => stayIds.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s.DisplayName, ct);
        var rooms = roomRows.Select(room =>
        {
            var stay = stays.FirstOrDefault(s => s.RoomId == room.Id);
            return new RoomDayDto(room.Id, room.Name, room.NameTh, room.Type.ToString(), stay is null ? "free" : "occupied",
                stay is null ? null : stayNames.GetValueOrDefault(stay.StudentId), stay is null ? null : GymClock.DateText(stay.CheckOutDate),
                stay?.Id,
                stay is null ? null : GymClock.DateText(stay.CheckInDate),
                stay?.Price,
                stay?.PaymentStatus.ToString());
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
            GymClock.DateText(classDay),
            When.Label(classDay),
            When.Thai[(int)classDay.DayOfWeek],
            When.English[(int)classDay.DayOfWeek],
            closed,
            paid.Sum(p => p.Amount),
            revenue,
            classes,
            privates,
            expiring,
            unpaid,
            rooms,
            classBookingsAhead);
    }

    public async Task<MonthReportDto> MonthAsync(int year, int month, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var today = GymClock.Today(gym.TimeZoneId);
        if (year < 2000 || month is < 1 or > 12 || year > today.Year || (year == today.Year && month > today.Month))
        {
            year = today.Year;
            month = today.Month;
        }

        var start = new DateOnly(year, month, 1);
        var from = GymClock.LocalDayStartUtc(start, gym.TimeZoneId);
        var to = GymClock.LocalDayStartUtc(start.AddMonths(1), gym.TimeZoneId);
        var payments = await ops.Db.Payments.Where(p => p.GymId == gym.Id && p.Amount > 0
            && p.Status != PaymentRecordStatus.Refunded && p.Status != PaymentRecordStatus.Failed
            && ((p.Status == PaymentRecordStatus.Paid && p.PaidAtUtc >= from && p.PaidAtUtc < to)
                || (p.Status == PaymentRecordStatus.Pending && p.CreatedAtUtc >= from && p.CreatedAtUtc < to)))
            .ToListAsync(ct);

        var packageIds = payments.Where(p => p.StudentPackageId != null).Select(p => p.StudentPackageId!.Value).Distinct().ToList();
        var packages = await ops.Db.StudentPackages.Where(p => packageIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, ct);
        var bookingIds = payments.Where(p => p.BookingId != null).Select(p => p.BookingId!.Value).Distinct().ToList();
        var bookings = await ops.Db.Bookings.Where(b => bookingIds.Contains(b.Id)).ToDictionaryAsync(b => b.Id, ct);
        var roomBookingIds = payments.Where(p => p.RoomBookingId != null).Select(p => p.RoomBookingId!.Value).Distinct().ToList();
        var roomBookings = await ops.Db.RoomBookings.Where(r => roomBookingIds.Contains(r.Id)).ToDictionaryAsync(r => r.Id, ct);
        var roomIds = roomBookings.Values.Select(r => r.RoomId).Distinct().ToList();
        var rooms = await ops.Db.Rooms.Where(r => roomIds.Contains(r.Id)).ToDictionaryAsync(r => r.Id, ct);
        var studentIds = payments.Where(p => p.StudentId != null).Select(p => p.StudentId!.Value).Distinct().ToList();
        var students = await ops.Db.Students.Where(s => studentIds.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s.DisplayName, ct);

        DateOnly LocalDay(DateTime utc) => GymClock.ToLocal(utc, gym.TimeZoneId).Date;
        string BucketOf(Payment payment)
        {
            var roomOnly = payment.RoomBookingId is not null && payment.StudentPackageId is null;
            var isPrivate = payment.BookingId is Guid bookingId && bookings.TryGetValue(bookingId, out var booking) && booking.Kind == BookingKind.Private;
            PackageKind? kind = payment.StudentPackageId is Guid packageId && packages.TryGetValue(packageId, out var package) ? package.PackageKind : null;
            var classBooking = payment.BookingId is Guid id && bookings.TryGetValue(id, out var row) && row.Kind is BookingKind.Class or BookingKind.WalkIn;
            return MonthBuckets.IncomeBucket(roomOnly, isPrivate, kind, classBooking);
        }

        var received = payments.Where(p => p.Status == PaymentRecordStatus.Paid).ToList();
        var open = payments.Where(p => p.Status == PaymentRecordStatus.Pending).ToList();
        var weeks = MonthBuckets.Weeks(year, month).Select(range => new MonthWeekDto(
            range.From,
            range.To,
            received.Where(p => p.PaidAtUtc is DateTime paidAt && LocalDay(paidAt).Day >= range.From && LocalDay(paidAt).Day <= range.To).Sum(p => p.Amount))).ToList();
        var products = new[] { "package", "dropin", "private", "room" }
            .Select(key => new MonthSliceDto(key, received.Where(p => BucketOf(p) == key).Sum(p => p.Amount))).ToList();
        var tiers = received.GroupBy(p => string.IsNullOrWhiteSpace(p.TierName) ? "Public" : p.TierName)
            .Select(group => new TierRevenueDto(group.Key, group.Sum(p => p.Amount)))
            .OrderByDescending(row => row.Amount).ToList();
        var methods = new[] { PaymentMethod.Cash, PaymentMethod.PromptPay, PaymentMethod.Gateway }
            .Select(method => new MonthSliceDto(method.ToString(), received.Where(p => p.Method == method).Sum(p => p.Amount)))
            .Where(row => row.Key != PaymentMethod.Gateway.ToString() || row.Amount > 0).ToList();

        var rows = payments.Select(payment =>
        {
            var bucket = BucketOf(payment);
            var description = payment.Description ?? "";
            var descriptionTh = description;
            if (payment.StudentPackageId is Guid packageId && packages.TryGetValue(packageId, out var package))
            {
                description = package.PackageName;
                descriptionTh = package.PackageNameTh;
            }
            else if (payment.RoomBookingId is Guid roomBookingId && roomBookings.TryGetValue(roomBookingId, out var stay) && rooms.TryGetValue(stay.RoomId, out var room))
            {
                var dates = $"{When.Label(stay.CheckInDate)} – {When.Label(stay.CheckOutDate)}";
                description = $"{room.Name} · {dates}";
                descriptionTh = $"{(string.IsNullOrWhiteSpace(room.NameTh) ? room.Name : room.NameTh)} · {dates}";
            }
            else if (bucket == "private")
            {
                description = "Private";
                descriptionTh = "ส่วนตัว";
            }

            var when = payment.Status == PaymentRecordStatus.Paid && payment.PaidAtUtc is DateTime paidAt
                ? LocalDay(paidAt)
                : LocalDay(payment.CreatedAtUtc);
            return new MonthPaymentDto(
                payment.Id,
                payment.StudentId,
                payment.StudentId is Guid studentId ? students.GetValueOrDefault(studentId, "—") : "—",
                description,
                descriptionTh,
                payment.Amount,
                payment.Status.ToString(),
                payment.Method.ToString(),
                bucket,
                string.IsNullOrWhiteSpace(payment.TierName) ? "Public" : payment.TierName,
                GymClock.DateText(when));
        }).OrderByDescending(row => row.Date).ThenBy(row => row.StudentName).ToList();

        return new MonthReportDto(year, month, received.Sum(p => p.Amount), open.Sum(p => p.Amount), weeks, products, tiers, methods, rows);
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

public sealed class PaymentService(GymOps ops, IFileStorage files, IDtvService dtv) : IPaymentService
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
        await dtv.NotePaidAsync(payment.Id, ct);
        return await LoadAsync(id, ct);
    }

    public async Task ClearBookAsync(CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var payments = await ops.Db.Payments.Where(p => p.GymId == gym.Id).ToListAsync(ct);
        ops.Db.Payments.RemoveRange(payments);

        foreach (var booking in await ops.Db.Bookings.Where(b => b.GymId == gym.Id).ToListAsync(ct))
        {
            booking.AmountDue = 0;
            booking.AmountPaid = 0;
            booking.PaymentStatus = PaymentStatus.Paid;
        }
        foreach (var pass in await ops.Db.StudentPackages.Where(p => p.GymId == gym.Id).ToListAsync(ct))
        {
            pass.AmountPaid = 0;
            pass.PaymentStatus = PaymentStatus.Paid;
        }
        foreach (var stay in await ops.Db.RoomBookings.Where(r => r.GymId == gym.Id).ToListAsync(ct))
            stay.PaymentStatus = PaymentStatus.Paid;
        foreach (var application in await ops.Db.DtvApplications.Where(a => a.GymId == gym.Id).ToListAsync(ct))
        {
            application.AmountPaid = 0;
            application.PaymentId = null;
        }

        await ops.Db.SaveChangesAsync(ct);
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
        var description = payment.Description;
        if (payment.RoomBookingId is Guid stayId)
        {
            var stay = await ops.Db.RoomBookings.FirstOrDefaultAsync(r => r.Id == stayId, ct);
            if (stay is not null)
                description = StayText.StayDescription(payment, new Dictionary<Guid, RoomBooking> { [stay.Id] = stay });
        }
        return new PaymentDto(payment.Id, payment.StudentId, name, description, payment.Amount, payment.Status.ToString(),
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

file static class StayText
{
    public static string StayDescription(Payment payment, IReadOnlyDictionary<Guid, RoomBooking> stays)
    {
        var text = string.IsNullOrWhiteSpace(payment.Description) ? "ค้างจ่าย" : payment.Description;
        if (payment.RoomBookingId is not Guid stayId || !stays.TryGetValue(stayId, out var stay))
            return text;
        var dates = $"{When.Label(stay.CheckInDate)} – {When.Label(stay.CheckOutDate)}";
        return text.Contains(dates, StringComparison.Ordinal) ? text : $"{text} · {dates}";
    }
}
