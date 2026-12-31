using System.Data;

namespace GymDesk.Infrastructure.Services;

public sealed class BookingService(GymOps ops) : IBookingService
{
    public async Task<CheckoutDto> BookClassAsync(string? gymSlug, ClassBookRequest request, bool staff, CancellationToken ct)
    {
        if (staff)
            ops.RequireStaff();
        var gym = await GymAsync(gymSlug, staff, ct);
        var session = await ops.Db.ClassSessions.FirstOrDefaultAsync(s => s.Id == request.ClassSessionId && s.GymId == gym.Id, ct)
            ?? throw new AppException("not_found", "Class not found.", 404);
        if (session.Status != ClassSessionStatus.Scheduled)
            throw new AppException("class_cancelled", "This class was cancelled.");
        var local = GymClock.ToLocal(session.StartsAtUtc, gym.TimeZoneId);
        if (await ops.Db.ClosedDays.AnyAsync(day => day.GymId == gym.Id && day.Date == local.Date, ct))
            throw new AppException("gym_closed", "The gym is closed that day.");
        if (!staff && !BookingRules.StudentBookingOpen(session.StartsAtUtc, DateTime.UtcNow))
            throw new AppException("class_started", "This class has already started.");

        var student = await ops.ResolveStudentAsync(gym, request.StudentId, request.DisplayName, request.Phone, request.LineId, request.Email, staff, ct);
        await using var tx = await ops.Db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        if (await ActiveCount(session.Id, student.Id, ct) > 0)
            throw new AppException("already_booked", "Already booked into this class.");
        var taken = await ActiveCount(session.Id, null, ct);
        if (!BookingRules.CanAcceptAnother(session.Capacity, taken))
            throw new AppException("class_full", "This class is full.");

        var pass = await ops.BestPassAsync(student.Id, local.Date, ct);
        var due = 0m;
        Guid? tierId = null;
        var tierName = "Public";
        if (pass is null)
            (due, tierId, tierName) = await ops.DropInQuoteAsync(gym, student, ct);

        var template = await ops.Db.ClassTemplates.FirstAsync(t => t.Id == session.ClassTemplateId, ct);
        var description = $"{template.NameTh} · {When.Label(local.Date)} {GymClock.TimeText(local.Time)}";
        var booking = new Booking
        {
            GymId = gym.Id,
            StudentId = student.Id,
            Kind = request.WalkIn ? BookingKind.WalkIn : BookingKind.Class,
            ClassSessionId = session.Id,
            StudentPackageId = pass?.Id,
            Status = BookingStatus.Confirmed,
            PaymentStatus = due <= 0 ? PaymentStatus.Paid : PaymentStatus.Unpaid,
            AmountDue = due,
            Source = SourceCode.Clean(request.Source),
            GuestName = student.DisplayName,
            GuestPhone = student.Phone,
            Description = description
        };
        ops.Db.Bookings.Add(booking);

        Payment? payment = null;
        if (due > 0)
        {
            payment = ops.Billing.OpenCharge(gym, student, due, description, tierId, tierName, booking.Id, null, null);
            ops.Db.Payments.Add(payment);
        }

        if (request.MarkPaid && payment is not null)
        {
            if (!staff)
                throw new AppException("forbidden", "Only staff can mark a payment.", 403);
            await ops.Billing.MarkAsync(payment, Fields.PayMethod(request.Method), null, ops.Current.UserId, ct);
        }

        if (request.CheckInNow)
        {
            if (!staff)
                throw new AppException("forbidden", "Only staff can check a student in.", 403);
            await ops.CheckInAsync(booking, ct);
        }

        await ops.Notifier.PushAsync(student, gym.Id, NotificationType.BookingConfirmed,
            "จองแล้ว", "Booked", description, description, null, ct);
        await ops.Db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return ops.Checkout(student, booking.Id, null, null, payment, booking.AmountDue);
    }

    public async Task<CheckoutDto> RequestPrivateAsync(string? gymSlug, PrivateBookRequest request, bool staff, CancellationToken ct)
    {
        if (staff)
            ops.RequireStaff();
        var gym = await GymAsync(gymSlug, staff, ct);
        var slot = await ops.Db.PrivateSlots.FirstOrDefaultAsync(s => s.Id == request.SlotId && s.GymId == gym.Id, ct)
            ?? throw new AppException("not_found", "That time is not available.", 404);
        if (slot.Status != PrivateSlotStatus.Open)
            throw new AppException("slot_unavailable", "That time was just taken.");

        var student = await ops.ResolveStudentAsync(gym, request.StudentId, request.DisplayName, request.Phone, request.LineId, request.Email, staff, ct);
        var local = GymClock.ToLocal(slot.StartsAtUtc, gym.TimeZoneId);
        var pass = await ops.BestPassAsync(student.Id, local.Date, ct);
        var due = pass is null ? gym.PrivateSessionPrice : 0m;
        var trainer = await ops.Db.Trainers.FirstAsync(t => t.Id == slot.TrainerId, ct);
        var description = $"ส่วนตัว · {trainer.DisplayNameTh ?? trainer.DisplayName} · {When.Label(local.Date)} {GymClock.TimeText(local.Time)}";
        var booking = new Booking
        {
            GymId = gym.Id,
            StudentId = student.Id,
            Kind = BookingKind.Private,
            PrivateSlotId = slot.Id,
            StudentPackageId = pass?.Id,
            Status = BookingStatus.Pending,
            PaymentStatus = due <= 0 ? PaymentStatus.Paid : PaymentStatus.Unpaid,
            AmountDue = due,
            Source = SourceCode.Clean(request.Source),
            GuestName = student.DisplayName,
            GuestPhone = student.Phone,
            Description = description
        };
        ops.Db.Bookings.Add(booking);
        slot.Status = PrivateSlotStatus.Requested;
        slot.StudentId = student.Id;
        slot.BookingId = booking.Id;

        Payment? payment = null;
        if (due > 0)
        {
            payment = ops.Billing.OpenCharge(gym, student, due, description, student.PriceTierId, "Public", booking.Id, null, null);
            ops.Db.Payments.Add(payment);
        }

        await ops.Notifier.PushAsync(student, gym.Id, NotificationType.BookingConfirmed,
            "ส่งคำขอแล้ว", "Request sent", description + " · รอครูยืนยัน", description + " · waiting for the trainer", null, ct);
        await ops.Db.SaveChangesAsync(ct);
        return ops.Checkout(student, booking.Id, null, null, payment, due);
    }

    public async Task AcceptPrivateAsync(Guid slotId, CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        var slot = await OwnSlotAsync(slotId, gym.Id, ct);
        if (slot.Status != PrivateSlotStatus.Requested || slot.BookingId is not Guid bookingId)
            throw new AppException("slot_unavailable", "There is no request on this time.");
        var booking = await ops.Db.Bookings.FirstAsync(b => b.Id == bookingId, ct);
        slot.Status = PrivateSlotStatus.Accepted;
        booking.Status = BookingStatus.Confirmed;
        var student = await ops.Db.Students.FirstAsync(s => s.Id == slot.StudentId, ct);
        await ops.Notifier.PushAsync(student, gym.Id, NotificationType.PrivateAccepted,
            "ครูรับนัดแล้ว", "Private session confirmed", booking.Description ?? "", booking.Description ?? "", null, ct);
        await ops.Db.SaveChangesAsync(ct);
    }

    public async Task DeclinePrivateAsync(Guid slotId, string? reason, CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        var slot = await OwnSlotAsync(slotId, gym.Id, ct);
        if (slot.Status != PrivateSlotStatus.Requested || slot.BookingId is not Guid bookingId)
            throw new AppException("slot_unavailable", "There is no request on this time.");
        var booking = await ops.Db.Bookings.FirstAsync(b => b.Id == bookingId, ct);
        var student = slot.StudentId is Guid studentId ? await ops.Db.Students.FirstOrDefaultAsync(s => s.Id == studentId, ct) : null;
        booking.Status = BookingStatus.Cancelled;
        booking.CancellationReason = reason?.Trim();
        booking.CancelledAtUtc = DateTime.UtcNow;
        slot.Status = PrivateSlotStatus.Open;
        slot.StudentId = null;
        slot.BookingId = null;
        await ops.Notifier.PushAsync(student, gym.Id, NotificationType.PrivateDeclined,
            "ครูยังรับนัดนี้ไม่ได้", "Private session declined", reason?.Trim() ?? "", reason?.Trim() ?? "", null, ct);
        await ops.Db.SaveChangesAsync(ct);
    }

    public async Task CancelBookingAsync(Guid bookingId, string? reason, CancellationToken ct)
    {
        var gym = await ops.RequireGymAsync(ct);
        var booking = await ops.Db.Bookings.FirstOrDefaultAsync(b => b.Id == bookingId && b.GymId == gym.Id, ct)
            ?? throw new AppException("not_found", "Booking not found.", 404);
        if (!ops.Current.IsStaff && booking.StudentId != ops.Current.StudentId)
            throw new AppException("forbidden", "You can only cancel your own booking.", 403);
        if (booking.Status is BookingStatus.Cancelled)
            return;
        if (await ops.Db.Attendances.AnyAsync(a => a.BookingId == booking.Id, ct))
            throw new AppException("already_checked_in", "This student is already checked in.");

        var start = await StartOfAsync(booking, ct);
        await ops.ConsumeForPolicyAsync(booking, start, gym, false, ct);
        var late = BookingRules.ConsumesSessionOnCancel(start, DateTime.UtcNow, gym.CancellationNoticeHours, true);
        if (booking.PrivateSlotId is Guid slotId)
        {
            var slot = await ops.Db.PrivateSlots.FirstOrDefaultAsync(s => s.Id == slotId, ct);
            if (slot is not null)
            {
                if (!late && slot.Status is PrivateSlotStatus.Requested or PrivateSlotStatus.Accepted)
                {
                    slot.Status = PrivateSlotStatus.Open;
                    slot.StudentId = null;
                    slot.BookingId = null;
                }
                else
                {
                    slot.Status = PrivateSlotStatus.Cancelled;
                    slot.CancellationReason = reason?.Trim();
                    slot.CancelledAtUtc = DateTime.UtcNow;
                    slot.CancelledByRole = ops.Current.Role;
                }
            }
        }

        booking.Status = BookingStatus.Cancelled;
        booking.CancellationReason = reason?.Trim();
        booking.CancelledAtUtc = DateTime.UtcNow;
        var student = booking.StudentId is Guid sid ? await ops.Db.Students.FirstOrDefaultAsync(s => s.Id == sid, ct) : null;
        await ops.Notifier.PushAsync(student, gym.Id, NotificationType.Cancelled,
            "ยกเลิกแล้ว", "Cancelled", booking.Description ?? "", reason?.Trim() ?? "", null, ct);
        await ops.Db.SaveChangesAsync(ct);
    }

    public async Task NoShowAsync(Guid bookingId, CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        var booking = await ops.Db.Bookings.FirstOrDefaultAsync(b => b.Id == bookingId && b.GymId == gym.Id, ct)
            ?? throw new AppException("not_found", "Booking not found.", 404);
        if (await ops.Db.Attendances.AnyAsync(a => a.BookingId == booking.Id, ct))
            throw new AppException("already_checked_in", "This student is already checked in.");
        var start = await StartOfAsync(booking, ct);
        await ops.ConsumeForPolicyAsync(booking, start, gym, true, ct);
        booking.Status = BookingStatus.NoShow;
        booking.CancellationReason = "no-show";
        booking.CancelledAtUtc = DateTime.UtcNow;
        if (booking.PrivateSlotId is Guid slotId)
        {
            var slot = await ops.Db.PrivateSlots.FirstOrDefaultAsync(s => s.Id == slotId, ct);
            if (slot is not null)
            {
                slot.Status = PrivateSlotStatus.Cancelled;
                slot.CancellationReason = "no-show";
                slot.CancelledAtUtc = DateTime.UtcNow;
                slot.CancelledByRole = ops.Current.Role;
            }
        }
        await ops.Db.SaveChangesAsync(ct);
    }

    public async Task<SchedulePrivateDto> CreateSlotAsync(CreateSlotRequest request, CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        var trainerId = ops.Current.IsTrainer
            ? ops.Current.TrainerId ?? throw new AppException("forbidden", "Trainer profile missing.", 403)
            : request.TrainerId ?? throw new AppException("trainer_required", "Choose a trainer.");
        var trainer = await ops.Db.Trainers.FirstOrDefaultAsync(t => t.Id == trainerId && t.GymId == gym.Id && t.IsActive, ct)
            ?? throw new AppException("not_found", "Trainer not found.", 404);
        var date = Fields.Date(request.Date);
        var time = Fields.Clock(request.StartTime);
        var minutes = request.DurationMinutes is < 15 or > 240 ? 60 : request.DurationMinutes;
        var start = GymClock.ToUtc(date, time, gym.TimeZoneId);
        var slot = new PrivateSlot
        {
            GymId = gym.Id,
            TrainerId = trainer.Id,
            StartsAtUtc = start,
            EndsAtUtc = start.AddMinutes(minutes),
            Status = PrivateSlotStatus.Open
        };
        ops.Db.PrivateSlots.Add(slot);
        await ops.Db.SaveChangesAsync(ct);
        var local = GymClock.ToLocal(slot.StartsAtUtc, gym.TimeZoneId);
        var end = GymClock.ToLocal(slot.EndsAtUtc, gym.TimeZoneId);
        return new SchedulePrivateDto(slot.Id, GymClock.DateText(local.Date), GymClock.TimeText(local.Time), GymClock.TimeText(end.Time),
            slot.Status.ToString(), trainer.DisplayNameTh ?? trainer.DisplayName, trainer.Id, null, null);
    }

    public async Task CancelSlotAsync(Guid slotId, string? reason, CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        var slot = await OwnSlotAsync(slotId, gym.Id, ct);
        if (slot.BookingId is Guid bookingId)
            await CancelBookingAsync(bookingId, reason, ct);
        slot.Status = PrivateSlotStatus.Cancelled;
        slot.CancellationReason = reason?.Trim();
        slot.CancelledAtUtc = DateTime.UtcNow;
        slot.CancelledByRole = ops.Current.Role;
        await ops.Db.SaveChangesAsync(ct);
    }

    private async Task<Gym> GymAsync(string? slug, bool staff, CancellationToken ct)
    {
        if (staff || string.IsNullOrWhiteSpace(slug))
            return await ops.RequireGymAsync(ct);
        var gym = await ops.GymBySlugAsync(slug, ct);
        if (ops.Current.GymId is Guid own && own != gym.Id)
            throw new AppException("forbidden", "This account belongs to another gym.", 403);
        return gym;
    }

    private async Task<PrivateSlot> OwnSlotAsync(Guid slotId, Guid gymId, CancellationToken ct)
    {
        var slot = await ops.Db.PrivateSlots.FirstOrDefaultAsync(s => s.Id == slotId && s.GymId == gymId, ct)
            ?? throw new AppException("not_found", "Time slot not found.", 404);
        if (ops.Current.IsTrainer && ops.Current.TrainerId != slot.TrainerId)
            throw new AppException("forbidden", "This time belongs to another trainer.", 403);
        return slot;
    }

    private async Task<int> ActiveCount(Guid sessionId, Guid? studentId, CancellationToken ct)
    {
        var query = ops.Db.Bookings.Where(b => b.ClassSessionId == sessionId
            && (b.Status == BookingStatus.Pending || b.Status == BookingStatus.Confirmed || b.Status == BookingStatus.Completed));
        if (studentId is Guid id)
            query = query.Where(b => b.StudentId == id);
        return await query.CountAsync(ct);
    }

    private async Task<DateTime> StartOfAsync(Booking booking, CancellationToken ct)
    {
        if (booking.ClassSessionId is Guid sessionId)
            return await ops.Db.ClassSessions.Where(s => s.Id == sessionId).Select(s => s.StartsAtUtc).FirstAsync(ct);
        if (booking.PrivateSlotId is Guid slotId)
            return await ops.Db.PrivateSlots.Where(s => s.Id == slotId).Select(s => s.StartsAtUtc).FirstAsync(ct);
        return booking.CreatedAtUtc;
    }
}
