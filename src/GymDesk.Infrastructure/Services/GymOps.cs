using System.Security.Cryptography;

namespace GymDesk.Infrastructure.Services;

public static class Fields
{
    public static DateOnly Date(string? value)
    {
        if (string.IsNullOrWhiteSpace(value) || !DateOnly.TryParse(value, out var date))
            throw new AppException("invalid_dates", "Use the date yyyy-MM-dd.");
        return date;
    }

    public static TimeOnly Clock(string? value)
    {
        if (string.IsNullOrWhiteSpace(value) || !TimeOnly.TryParse(value, out var time))
            throw new AppException("invalid_time", "Use the time HH:mm.");
        return time;
    }

    public static PaymentMethod PayMethod(string? value)
    {
        if (string.IsNullOrWhiteSpace(value) || value.Equals("cash", StringComparison.OrdinalIgnoreCase))
            return PaymentMethod.Cash;
        if (value.Equals("promptpay", StringComparison.OrdinalIgnoreCase))
            return PaymentMethod.PromptPay;
        throw new AppException("invalid_method", "Use cash or PromptPay.");
    }

    public static TEnum EnumOf<TEnum>(string? value) where TEnum : struct, Enum
    {
        if (string.IsNullOrWhiteSpace(value) || !Enum.TryParse<TEnum>(value, true, out var parsed))
            throw new AppException("invalid_value", "That value is not recognised.");
        return parsed;
    }
}

public static class When
{
    public static readonly string[] Thai = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
    public static readonly string[] English = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    public static string Label(DateOnly date) => date.ToString("dd/MM/yyyy");
}

public sealed class GymOps(GymDeskDbContext db, ICurrentUser current, Billing billing, Notifications.Notifier notifier)
{
    public GymDeskDbContext Db { get; } = db;
    public ICurrentUser Current { get; } = current;
    public Billing Billing { get; } = billing;
    public Notifications.Notifier Notifier { get; } = notifier;

    public void RequireStaff()
    {
        if (!Current.IsStaff || Current.GymId is null)
            throw new AppException("forbidden", "Staff only.", 403);
    }

    public void RequireOwner()
    {
        if (!Current.IsOwner || Current.GymId is null)
            throw new AppException("forbidden", "Owner only.", 403);
    }

    public async Task<Gym> RequireGymAsync(CancellationToken ct)
    {
        if (Current.GymId is not Guid id)
            throw new AppException("forbidden", "This account is not in a gym.", 403);
        return await Db.Gyms.FirstOrDefaultAsync(g => g.Id == id, ct)
            ?? throw new AppException("not_found", "Gym not found.", 404);
    }

    public async Task<Gym> GymBySlugAsync(string? slug, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(slug))
            throw new AppException("not_found", "Gym not found.", 404);
        return await Db.Gyms.FirstOrDefaultAsync(g => g.Slug == slug && g.IsActive, ct)
            ?? throw new AppException("not_found", "Gym not found.", 404);
    }

    public static string NewToken() => Convert.ToHexString(RandomNumberGenerator.GetBytes(8)).ToLowerInvariant();

    public CheckoutDto Checkout(Student student, Guid? bookingId, Guid? packageId, Guid? roomId, Payment? payment, decimal due) =>
        new(bookingId, packageId, roomId, payment?.Id, student.PassToken, due, payment?.PromptPayPayload,
            due <= 0 ? "paid" : payment?.Status.ToString().ToLowerInvariant() ?? "unpaid");

    public async Task<Student> ResolveStudentAsync(Gym gym, Guid? studentId, string? name, string? phone, string? line, string? email, bool staff, CancellationToken ct)
    {
        if (studentId is Guid requested)
        {
            if (!staff && Current.StudentId != requested)
                throw new AppException("forbidden", "You can only book for yourself.", 403);
            return await Db.Students.FirstOrDefaultAsync(s => s.Id == requested && s.GymId == gym.Id, ct)
                ?? throw new AppException("not_found", "Student not found.", 404);
        }

        if (!staff && Current.IsStudent && Current.StudentId is Guid mine && Current.GymId == gym.Id)
            return await Db.Students.FirstAsync(s => s.Id == mine, ct);

        if (string.IsNullOrWhiteSpace(name) || string.IsNullOrWhiteSpace(phone))
            throw new AppException("name_phone", "Name and phone are required.");

        var trimmedName = name.Trim();
        var phoneKey = PhoneNumber.Canonical(phone) ?? throw new AppException("name_phone", "Name and phone are required.");
        var candidates = await Db.Students.Where(s => s.GymId == gym.Id && s.Phone != null).ToListAsync(ct);
        var matches = candidates.Where(s => PhoneNumber.Same(s.Phone, phoneKey)).ToList();
        var found = matches.FirstOrDefault(s => string.Equals(s.DisplayName, trimmedName, StringComparison.OrdinalIgnoreCase))
            ?? matches.FirstOrDefault();
        if (found is not null)
        {
            found.Phone = phoneKey;
            if (!string.IsNullOrWhiteSpace(line))
                found.LineId = line.Trim();
            if (string.IsNullOrWhiteSpace(found.Email) && !string.IsNullOrWhiteSpace(email))
                found.Email = email.Trim();
            return found;
        }

        var student = new Student
        {
            GymId = gym.Id,
            DisplayName = trimmedName,
            Phone = phoneKey,
            LineId = string.IsNullOrWhiteSpace(line) ? null : line.Trim(),
            Email = string.IsNullOrWhiteSpace(email) ? null : email.Trim(),
            PassToken = NewToken()
        };
        Db.Students.Add(student);
        return student;
    }

    public async Task<StudentPackage?> BestPassAsync(Guid studentId, DateOnly day, CancellationToken ct)
    {
        var passes = await Db.StudentPackages.Where(p => p.StudentId == studentId).ToListAsync(ct);
        foreach (var pass in passes)
            RefreshExpiry(pass, day);
        return passes
            .Where(p => BookingRules.IsUsable(p.Status, p.ExpiresOn, day, p.PackageKind, p.SessionsRemaining))
            .OrderBy(p => BookingRules.IsSessionBased(p.PackageKind) ? 1 : 0)
            .ThenBy(p => p.ExpiresOn ?? DateOnly.MaxValue)
            .FirstOrDefault();
    }

    public static void RefreshExpiry(StudentPackage pass, DateOnly today)
    {
        if (pass.Status == StudentPackageStatus.Active && BookingRules.IsExpired(pass.ExpiresOn, today))
            pass.Status = StudentPackageStatus.Expired;
        if (pass.Status == StudentPackageStatus.Active && BookingRules.IsSessionBased(pass.PackageKind) && (pass.SessionsRemaining ?? 0) <= 0)
            pass.Status = StudentPackageStatus.Exhausted;
    }

    public async Task<Guid> TierFromCodeAsync(Guid gymId, string code, CancellationToken ct)
    {
        var normalized = code.Trim().ToUpperInvariant();
        var row = await Db.DiscountCodes.FirstOrDefaultAsync(c => c.GymId == gymId && c.Code == normalized && c.IsActive, ct)
            ?? throw new AppException("invalid_code", "That code is not valid.");
        if (row.ExpiresAtUtc is DateTime expires && expires < DateTime.UtcNow)
            throw new AppException("invalid_code", "That code has expired.");
        return row.PriceTierId;
    }

    public async Task<(decimal Price, Guid? TierId, string TierName)> ResolveAsync(Guid gymId, decimal publicPrice, Guid? tierId, PricingMode? mode, decimal? amount, bool allow, CancellationToken ct)
    {
        if (!allow || tierId is null || mode is null || amount is null)
            return (Pricing.Quote(publicPrice, false, null, null), null, "Public");
        var tier = await Db.PriceTiers.FirstOrDefaultAsync(t => t.Id == tierId && t.GymId == gymId && t.IsActive, ct);
        if (tier is null)
            return (publicPrice, null, "Public");
        return (Pricing.Quote(publicPrice, true, mode, amount), tier.Id, tier.Name);
    }

    public async Task<(decimal Price, Guid? TierId, string TierName)> DropInQuoteAsync(Gym gym, Student student, CancellationToken ct)
    {
        var drop = await Db.Packages.Include(p => p.TierPrices)
            .Where(p => p.GymId == gym.Id && p.IsActive && p.Kind == PackageKind.DropIn)
            .OrderBy(p => p.SortOrder)
            .FirstOrDefaultAsync(ct);
        if (drop is null)
            return (0, null, "Public");
        var row = student.PriceTierId is Guid tierId ? drop.TierPrices.FirstOrDefault(t => t.PriceTierId == tierId) : null;
        return await ResolveAsync(gym.Id, drop.PublicPrice, student.PriceTierId, row?.Mode, row?.Amount, row is not null, ct);
    }

    public async Task<RoomBooking> ReserveRoomAsync(Gym gym, Room room, Student student, DateOnly checkIn, DateOnly checkOut, decimal price, Guid? tierId, string tierName, RatePeriod period, Guid? packageId, bool included, string? source, CancellationToken ct)
    {
        var rows = await Db.RoomBookings.Where(r => r.RoomId == room.Id && r.Status != RoomBookingStatus.Cancelled).ToListAsync(ct);
        var spans = rows.Select(r => new RoomSpan(r.CheckInDate, r.CheckOutDate, r.Status));
        if (!BookingRules.RoomIsFree(spans, checkIn, checkOut, room.Capacity))
            throw new AppException("room_taken", "That room is already booked for those dates.");

        var stay = new RoomBooking
        {
            GymId = gym.Id,
            RoomId = room.Id,
            StudentId = student.Id,
            StudentPackageId = packageId,
            CheckInDate = checkIn,
            CheckOutDate = checkOut,
            Status = RoomBookingStatus.Reserved,
            Period = period,
            Price = price,
            PriceTierId = tierId,
            TierName = tierName,
            IncludedInPackage = included,
            PaymentStatus = included || price <= 0 ? PaymentStatus.Paid : PaymentStatus.Unpaid,
            Source = SourceCode.Clean(source)
        };
        Db.RoomBookings.Add(stay);
        return stay;
    }

    private async Task<DateOnly> BookingDayAsync(Booking booking, Gym gym, CancellationToken ct)
    {
        if (booking.ClassSessionId is Guid sessionId)
        {
            var starts = await Db.ClassSessions.Where(s => s.Id == sessionId).Select(s => s.StartsAtUtc).FirstAsync(ct);
            return GymClock.ToLocal(starts, gym.TimeZoneId).Date;
        }
        if (booking.PrivateSlotId is Guid slotId)
        {
            var starts = await Db.PrivateSlots.Where(s => s.Id == slotId).Select(s => s.StartsAtUtc).FirstAsync(ct);
            return GymClock.ToLocal(starts, gym.TimeZoneId).Date;
        }
        return GymClock.Today(gym.TimeZoneId);
    }

    public async Task CheckInAsync(Booking booking, CancellationToken ct)
    {
        if (booking.Status is BookingStatus.Cancelled or BookingStatus.NoShow)
            throw new AppException("cannot_check_in", "This booking is not active.");
        if (await Db.Attendances.AnyAsync(a => a.BookingId == booking.Id, ct))
            return;
        if (booking.StudentId is not Guid studentId)
            throw new AppException("not_found", "This booking has no student.", 404);

        var deducted = false;
        Guid? passId = booking.StudentPackageId;
        if (passId is Guid packageId && !booking.SessionConsumed)
        {
            var pass = await Db.StudentPackages.FirstAsync(p => p.Id == packageId, ct);
            var gym = await Db.Gyms.FirstAsync(g => g.Id == booking.GymId, ct);
            var day = await BookingDayAsync(booking, gym, ct);
            RefreshExpiry(pass, day);
            if (!BookingRules.IsUsable(pass.Status, pass.ExpiresOn, day, pass.PackageKind, pass.SessionsRemaining))
                throw new AppException(BookingRules.IsExpired(pass.ExpiresOn, day) ? "package_expired" : "no_sessions_left",
                    BookingRules.IsExpired(pass.ExpiresOn, day) ? "This pass has expired." : "No sessions left on this pass.");
            if (BookingRules.IsSessionBased(pass.PackageKind))
            {
                var result = BookingRules.DeductSession(pass.SessionsRemaining ?? 0);
                pass.SessionsRemaining = result.Remaining;
                if (result.Exhausted)
                    pass.Status = StudentPackageStatus.Exhausted;
                booking.SessionConsumed = true;
                deducted = true;
            }
        }

        booking.Status = BookingStatus.Completed;
        Db.Attendances.Add(new Attendance
        {
            GymId = booking.GymId,
            BookingId = booking.Id,
            StudentId = studentId,
            CheckedInAtUtc = DateTime.UtcNow,
            CheckedInByUserId = Current.UserId,
            SessionDeducted = deducted,
            StudentPackageId = passId
        });

        if (booking.PrivateSlotId is Guid slotId)
        {
            var slot = await Db.PrivateSlots.FirstOrDefaultAsync(s => s.Id == slotId, ct);
            if (slot is not null)
                slot.Status = PrivateSlotStatus.Completed;
        }
    }

    public async Task ConsumeForPolicyAsync(Booking booking, DateTime startsAtUtc, Gym gym, bool noShow, CancellationToken ct)
    {
        if (booking.SessionConsumed || booking.StudentPackageId is not Guid packageId)
            return;
        var pass = await Db.StudentPackages.FirstOrDefaultAsync(p => p.Id == packageId, ct);
        if (pass is null || !BookingRules.IsSessionBased(pass.PackageKind))
            return;
        var consume = noShow
            ? BookingRules.ConsumesSessionOnNoShow(gym.NoShowCountsAsUsed)
            : BookingRules.ConsumesSessionOnCancel(startsAtUtc, DateTime.UtcNow, gym.CancellationNoticeHours, gym.LateCancelCountsAsUsed);
        if (!consume || (pass.SessionsRemaining ?? 0) <= 0)
            return;
        var result = BookingRules.DeductSession(pass.SessionsRemaining ?? 0);
        pass.SessionsRemaining = result.Remaining;
        if (result.Exhausted)
            pass.Status = StudentPackageStatus.Exhausted;
        booking.SessionConsumed = true;
    }

    public async Task<TodayRosterDto> RosterAsync(Booking booking, CancellationToken ct)
    {
        var student = booking.StudentId is Guid studentId
            ? await Db.Students.FirstOrDefaultAsync(s => s.Id == studentId, ct)
            : null;
        var pass = booking.StudentPackageId is Guid packageId
            ? await Db.StudentPackages.FirstOrDefaultAsync(p => p.Id == packageId, ct)
            : null;
        var payment = await Db.Payments.Where(p => p.BookingId == booking.Id && p.Status == PaymentRecordStatus.Pending)
            .OrderByDescending(p => p.CreatedAtUtc)
            .FirstOrDefaultAsync(ct);
        var checkedIn = booking.Status == BookingStatus.Completed || await Db.Attendances.AnyAsync(a => a.BookingId == booking.Id, ct);
        return new TodayRosterDto(
            booking.Id,
            student?.Id,
            student?.DisplayName ?? booking.GuestName ?? "—",
            checkedIn,
            booking.PaymentStatus.ToString(),
            booking.AmountDue,
            payment?.Id,
            pass?.SessionsRemaining,
            pass?.PackageNameTh);
    }

    public async Task<PassDto> BuildPassAsync(Gym gym, Student student, bool includeTier, CancellationToken ct)
    {
        var today = GymClock.Today(gym.TimeZoneId);
        var passes = await Db.StudentPackages.Where(p => p.StudentId == student.Id).OrderByDescending(p => p.CreatedAtUtc).ToListAsync(ct);
        foreach (var pass in passes)
            RefreshExpiry(pass, today);

        var payments = await Db.Payments.Where(p => p.StudentId == student.Id).OrderByDescending(p => p.CreatedAtUtc).ToListAsync(ct);
        var bookings = await Db.Bookings.Where(b => b.StudentId == student.Id && b.Status != BookingStatus.Cancelled).ToListAsync(ct);
        var sessionIds = bookings.Where(b => b.ClassSessionId != null).Select(b => b.ClassSessionId!.Value).ToList();
        var sessions = await Db.ClassSessions.Where(s => sessionIds.Contains(s.Id)).ToListAsync(ct);
        var templateIds = sessions.Select(s => s.ClassTemplateId).Distinct().ToList();
        var templates = await Db.ClassTemplates.Where(t => templateIds.Contains(t.Id)).ToDictionaryAsync(t => t.Id, ct);
        var slotIds = bookings.Where(b => b.PrivateSlotId != null).Select(b => b.PrivateSlotId!.Value).ToList();
        var slots = await Db.PrivateSlots.Where(s => slotIds.Contains(s.Id)).ToDictionaryAsync(s => s.Id, ct);
        var stays = await Db.RoomBookings.Where(r => r.StudentId == student.Id && r.Status != RoomBookingStatus.Cancelled).ToListAsync(ct);
        var roomIds = stays.Select(r => r.RoomId).Distinct().ToList();
        var rooms = await Db.Rooms.Where(r => roomIds.Contains(r.Id)).ToDictionaryAsync(r => r.Id, ct);
        var notes = await Db.Notifications.Where(n => n.StudentId == student.Id).OrderByDescending(n => n.CreatedAtUtc).Take(20).ToListAsync(ct);
        string? tierName = null;
        if (includeTier && student.PriceTierId is Guid tierId)
            tierName = await Db.PriceTiers.Where(t => t.Id == tierId).Select(t => t.Name).FirstOrDefaultAsync(ct);

        var attended = (await Db.Attendances.Where(a => a.StudentId == student.Id).Select(a => a.BookingId).ToListAsync(ct)).ToHashSet();
        var upcoming = new List<UpcomingDto>();
        foreach (var booking in bookings)
        {
            DateTime startUtc;
            string title;
            if (booking.ClassSessionId is Guid sessionId && sessions.FirstOrDefault(s => s.Id == sessionId) is { } session)
            {
                startUtc = session.StartsAtUtc;
                title = templates.TryGetValue(session.ClassTemplateId, out var template) ? template.NameTh : booking.Description ?? "Class";
            }
            else if (booking.PrivateSlotId is Guid privateId && slots.TryGetValue(privateId, out var slot))
            {
                startUtc = slot.StartsAtUtc;
                title = "ส่วนตัว";
            }
            else
            {
                continue;
            }

            var local = GymClock.ToLocal(startUtc, gym.TimeZoneId);
            if (local.Date < today.AddDays(-60))
                continue;
            var openPay = payments.FirstOrDefault(p => p.BookingId == booking.Id && p.Status == PaymentRecordStatus.Pending);
            upcoming.Add(new UpcomingDto(
                booking.Id,
                booking.Kind.ToString(),
                title,
                GymClock.DateText(local.Date),
                GymClock.TimeText(local.Time),
                booking.Status.ToString(),
                booking.PaymentStatus.ToString(),
                booking.AmountDue,
                openPay?.Id,
                attended.Contains(booking.Id) || booking.Status == BookingStatus.Completed,
                booking.Source));
        }

        await Db.SaveChangesAsync(ct);
        return new PassDto(
            student.Id,
            student.DisplayName,
            student.Phone,
            student.LineId,
            student.Email,
            tierName,
            student.PassToken,
            passes.Select(pass => new PassItemDto(
                pass.Id,
                pass.PackageName,
                pass.PackageNameTh,
                pass.PackageKind.ToString(),
                pass.SessionsTotal,
                pass.SessionsRemaining,
                GymClock.DateText(pass.StartsOn),
                pass.ExpiresOn is DateOnly expiry ? GymClock.DateText(expiry) : null,
                pass.Status.ToString(),
                pass.PaymentStatus.ToString(),
                pass.Price,
                pass.AmountPaid,
                pass.IncludesAccommodation,
                payments.FirstOrDefault(p => p.StudentPackageId == pass.Id && p.Status == PaymentRecordStatus.Pending)?.Id,
                pass.Source)).ToList(),
            upcoming.OrderBy(item => item.Date).ThenBy(item => item.StartTime).ToList(),
            stays.Select(stay =>
            {
                rooms.TryGetValue(stay.RoomId, out var room);
                return new RoomStayDto(
                stay.Id,
                room?.Name ?? "Room",
                room?.NameTh,
                GymClock.DateText(stay.CheckInDate),
                GymClock.DateText(stay.CheckOutDate),
                stay.Status.ToString(),
                stay.Price,
                stay.IncludedInPackage);
            }).ToList(),
            payments.Take(20).Select(payment => new PaymentRowDto(
                payment.Id,
                payment.Description,
                payment.Amount,
                payment.Status.ToString(),
                payment.Method.ToString(),
                payment.Status == PaymentRecordStatus.Pending ? payment.PromptPayPayload : null,
                payment.SlipPhotoKey is not null,
                includeTier ? payment.TierName : "")).ToList(),
            notes.Select(note => new NotificationDto(note.Id, note.Type.ToString(), note.TitleTh, note.TitleEn, note.BodyTh, note.BodyEn, note.IsRead, note.CreatedAtUtc)).ToList());
    }
}
