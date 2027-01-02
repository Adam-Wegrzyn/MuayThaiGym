namespace GymDesk.Infrastructure.Services;

public sealed class ScheduleService(GymOps ops) : IScheduleService
{
    public async Task<ScheduleDto> GetAsync(DateOnly from, DateOnly to, CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        await SessionGenerator.EnsureAsync(ops.Db, gym, from, to, ct);
        var classes = await ClassesAsync(gym, from, to, ct);
        var privates = await PrivatesAsync(gym, from, to, ops.Current.IsTrainer ? ops.Current.TrainerId : null, ct);
        var rooms = await new RoomService(ops).OccupancyAsync(from, to, ct);
        return new ScheduleDto(GymClock.DateText(from), GymClock.DateText(to), classes, privates, rooms);
    }

    public async Task GenerateAsync(int days, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var today = GymClock.Today(gym.TimeZoneId);
        var span = Math.Clamp(days, 1, 90);
        await SessionGenerator.EnsureAsync(ops.Db, gym, today, today.AddDays(span), ct);
    }

    public async Task<List<ClassTemplateDto>> TemplatesAsync(CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        var templates = await ops.Db.ClassTemplates.Where(t => t.GymId == gym.Id).OrderBy(t => t.DayOfWeek).ThenBy(t => t.LocalStartTime).ToListAsync(ct);
        var trainers = await ops.Db.Trainers.Where(t => t.GymId == gym.Id).ToDictionaryAsync(t => t.Id, t => t.DisplayNameTh ?? t.DisplayName, ct);
        return templates.Select(template => Map(template, trainers)).ToList();
    }

    public async Task<ClassTemplateDto> SaveTemplateAsync(Guid? id, TemplateWriteRequest request, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var template = id is Guid templateId
            ? await ops.Db.ClassTemplates.FirstOrDefaultAsync(t => t.Id == templateId && t.GymId == gym.Id, ct)
                ?? throw new AppException("not_found", "Class not found.", 404)
            : new ClassTemplate { GymId = gym.Id };
        if (id is null)
            ops.Db.ClassTemplates.Add(template);
        template.Name = (request.Name ?? "").Trim();
        template.NameTh = (request.NameTh ?? "").Trim();
        template.DayOfWeek = (DayOfWeek)Math.Clamp(request.DayOfWeek, 0, 6);
        template.LocalStartTime = Fields.Clock(request.LocalStartTime);
        template.DurationMinutes = request.DurationMinutes is < 15 or > 240 ? 60 : request.DurationMinutes;
        template.Capacity = Math.Max(1, request.Capacity);
        template.TrainerId = request.TrainerId;
        template.IsActive = request.IsActive;
        if (string.IsNullOrWhiteSpace(template.Name))
            throw new AppException("invalid_value", "A class needs a name.");
        if (string.IsNullOrWhiteSpace(template.NameTh))
            template.NameTh = template.Name;
        var closed = (await ops.Db.ClosedDays.Where(d => d.GymId == gym.Id).Select(d => d.Date).ToListAsync(ct)).ToHashSet();
        var future = await ops.Db.ClassSessions.Where(s => s.ClassTemplateId == template.Id && s.StartsAtUtc >= DateTime.UtcNow).ToListAsync(ct);
        if (!template.IsActive)
        {
            var futureIds = future.Select(s => s.Id).ToList();
            var booked = await ops.Db.Bookings.AnyAsync(b => b.ClassSessionId != null && futureIds.Contains(b.ClassSessionId.Value)
                && (b.Status == BookingStatus.Pending || b.Status == BookingStatus.Confirmed || b.Status == BookingStatus.Completed), ct);
            if (booked)
                throw new AppException("class_busy", "Someone is booked into this class. Remove that booking first.");
        }
        foreach (var session in future)
        {
            var localDay = GymClock.ToLocal(session.StartsAtUtc, gym.TimeZoneId).Date;
            if (!template.IsActive || closed.Contains(localDay))
            {
                if (session.Status == ClassSessionStatus.Scheduled)
                    session.Status = ClassSessionStatus.Cancelled;
                continue;
            }
            if (session.Status == ClassSessionStatus.Cancelled)
                session.Status = ClassSessionStatus.Scheduled;
            var local = GymClock.ToLocal(session.StartsAtUtc, gym.TimeZoneId);
            var starts = GymClock.ToUtc(local.Date, template.LocalStartTime, gym.TimeZoneId);
            session.StartsAtUtc = starts;
            session.EndsAtUtc = starts.AddMinutes(template.DurationMinutes);
            session.Capacity = template.Capacity;
            session.TrainerId = template.TrainerId;
        }
        await ops.Db.SaveChangesAsync(ct);
        var today = GymClock.Today(gym.TimeZoneId);
        await SessionGenerator.EnsureAsync(ops.Db, gym, today, today.AddDays(14), ct);
        var trainers = await ops.Db.Trainers.Where(t => t.GymId == gym.Id).ToDictionaryAsync(t => t.Id, t => t.DisplayNameTh ?? t.DisplayName, ct);
        return Map(template, trainers);
    }

    public async Task<List<ClosedDayDto>> ClosedDaysAsync(CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        var days = await ops.Db.ClosedDays.Where(d => d.GymId == gym.Id).OrderBy(d => d.Date).ToListAsync(ct);
        return days.Select(d => new ClosedDayDto(d.Id, GymClock.DateText(d.Date), d.Reason)).ToList();
    }

    public async Task<ClosedDayDto> AddClosedDayAsync(ClosedDayWrite request, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var date = Fields.Date(request.Date);
        var day = await ops.Db.ClosedDays.FirstOrDefaultAsync(d => d.GymId == gym.Id && d.Date == date, ct);
        if (day is null)
        {
            day = new ClosedDay { GymId = gym.Id, Date = date, Reason = request.Reason?.Trim() };
            ops.Db.ClosedDays.Add(day);
        }
        else
        {
            day.Reason = request.Reason?.Trim();
        }

        var start = GymClock.LocalDayStartUtc(date, gym.TimeZoneId);
        var end = GymClock.LocalDayStartUtc(date.AddDays(1), gym.TimeZoneId);
        var sessions = await ops.Db.ClassSessions.Where(s => s.GymId == gym.Id && s.StartsAtUtc >= start && s.StartsAtUtc < end && s.Status == ClassSessionStatus.Scheduled).ToListAsync(ct);
        foreach (var session in sessions)
            session.Status = ClassSessionStatus.Cancelled;
        await ops.Db.SaveChangesAsync(ct);
        return new ClosedDayDto(day.Id, GymClock.DateText(day.Date), day.Reason);
    }

    public async Task RemoveClosedDayAsync(Guid id, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var day = await ops.Db.ClosedDays.FirstOrDefaultAsync(d => d.Id == id && d.GymId == gym.Id, ct)
            ?? throw new AppException("not_found", "Closed day not found.", 404);
        ops.Db.ClosedDays.Remove(day);
        await ops.Db.SaveChangesAsync(ct);
        await SessionGenerator.EnsureAsync(ops.Db, gym, day.Date, day.Date, ct);
    }

    public async Task CancelSessionAsync(Guid id, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var session = await ops.Db.ClassSessions.FirstOrDefaultAsync(s => s.Id == id && s.GymId == gym.Id, ct)
            ?? throw new AppException("not_found", "Class not found.", 404);
        var booked = await ops.Db.Bookings.AnyAsync(b => b.ClassSessionId == session.Id
            && (b.Status == BookingStatus.Pending || b.Status == BookingStatus.Confirmed || b.Status == BookingStatus.Completed), ct);
        if (booked)
            throw new AppException("class_busy", "Someone is booked into this class. Remove that booking first.");
        session.Status = ClassSessionStatus.Cancelled;
        await ops.Db.SaveChangesAsync(ct);
    }

    private async Task<List<ScheduleClassDto>> ClassesAsync(Gym gym, DateOnly from, DateOnly to, CancellationToken ct)
    {
        var start = GymClock.LocalDayStartUtc(from, gym.TimeZoneId);
        var end = GymClock.LocalDayStartUtc(to.AddDays(1), gym.TimeZoneId);
        var sessions = await ops.Db.ClassSessions.Where(s => s.GymId == gym.Id && s.StartsAtUtc >= start && s.StartsAtUtc < end && s.Status == ClassSessionStatus.Scheduled).OrderBy(s => s.StartsAtUtc).ToListAsync(ct);
        var ids = sessions.Select(s => s.Id).ToList();
        var bookings = await ops.Db.Bookings.Where(b => b.ClassSessionId != null && ids.Contains(b.ClassSessionId.Value)
            && (b.Status == BookingStatus.Pending || b.Status == BookingStatus.Confirmed || b.Status == BookingStatus.Completed)).ToListAsync(ct);
        var guestIds = bookings.Select(b => b.StudentId).Distinct().ToList();
        var guestNames = await ops.Db.Students.Where(s => guestIds.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s.DisplayName, ct);
        var templates = await ops.Db.ClassTemplates.Where(t => t.GymId == gym.Id).ToDictionaryAsync(t => t.Id, ct);
        var trainers = await ops.Db.Trainers.Where(t => t.GymId == gym.Id).ToDictionaryAsync(t => t.Id, t => t.DisplayNameTh ?? t.DisplayName, ct);
        return sessions.Select(session =>
        {
            var local = GymClock.ToLocal(session.StartsAtUtc, gym.TimeZoneId);
            var finish = GymClock.ToLocal(session.EndsAtUtc, gym.TimeZoneId);
            templates.TryGetValue(session.ClassTemplateId, out var template);
            var bookedRows = bookings.Where(b => b.ClassSessionId == session.Id).ToList();
            var booked = bookedRows.Count;
            var guests = bookedRows.Select(b => b.StudentId is Guid studentId && guestNames.TryGetValue(studentId, out var guest) ? guest : b.GuestName ?? "").Where(name => name.Length > 0).ToList();
            return new ScheduleClassDto(
                session.Id,
                GymClock.DateText(local.Date),
                GymClock.TimeText(local.Time),
                GymClock.TimeText(finish.Time),
                template?.Name ?? "Class",
                template?.NameTh ?? "คลาส",
                session.Status.ToString(),
                session.Capacity,
                booked,
                Math.Max(0, session.Capacity - booked),
                session.TrainerId is Guid trainerId && trainers.TryGetValue(trainerId, out var name) ? name : null,
                session.TrainerId,
                guests,
                session.StartsAtUtc <= DateTime.UtcNow);
        }).ToList();
    }

    internal async Task<List<SchedulePrivateDto>> PrivatesAsync(Gym gym, DateOnly from, DateOnly to, Guid? trainerId, CancellationToken ct)
    {
        var start = GymClock.LocalDayStartUtc(from, gym.TimeZoneId);
        var end = GymClock.LocalDayStartUtc(to.AddDays(1), gym.TimeZoneId);
        var query = ops.Db.PrivateSlots.Where(s => s.GymId == gym.Id && s.StartsAtUtc >= start && s.StartsAtUtc < end
            && s.Status != PrivateSlotStatus.Declined);
        if (trainerId is Guid only)
            query = query.Where(s => s.TrainerId == only);
        var slots = await query.OrderBy(s => s.StartsAtUtc).ToListAsync(ct);
        var trainers = await ops.Db.Trainers.Where(t => t.GymId == gym.Id).ToDictionaryAsync(t => t.Id, t => t.DisplayNameTh ?? t.DisplayName, ct);
        var studentIds = slots.Where(s => s.StudentId != null).Select(s => s.StudentId!.Value).Distinct().ToList();
        var students = await ops.Db.Students.Where(s => studentIds.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s.DisplayName, ct);
        return slots.Select(slot =>
        {
            var local = GymClock.ToLocal(slot.StartsAtUtc, gym.TimeZoneId);
            var finish = GymClock.ToLocal(slot.EndsAtUtc, gym.TimeZoneId);
            return new SchedulePrivateDto(
                slot.Id,
                GymClock.DateText(local.Date),
                GymClock.TimeText(local.Time),
                GymClock.TimeText(finish.Time),
                slot.Status.ToString(),
                trainers.GetValueOrDefault(slot.TrainerId, "Trainer"),
                slot.TrainerId,
                slot.StudentId is Guid studentId ? students.GetValueOrDefault(studentId) : null,
                slot.BookingId);
        }).ToList();
    }

    internal async Task<List<PublicClassDto>> PublicClassesAsync(Gym gym, DateOnly from, DateOnly to, CancellationToken ct)
    {
        var rows = await ClassesAsync(gym, from, to, ct);
        return rows.Where(row => row.Status == ClassSessionStatus.Scheduled.ToString()).Select(row => new PublicClassDto(
            row.Id, row.Name, row.NameTh, row.Date, row.StartTime, row.EndTime, row.Capacity, row.Booked, row.SpotsLeft, row.TrainerName, row.Status, row.Started)).ToList();
    }

    private static ClassTemplateDto Map(ClassTemplate template, IReadOnlyDictionary<Guid, string> trainers) => new(
        template.Id,
        template.Name,
        template.NameTh,
        (int)template.DayOfWeek,
        GymClock.TimeText(template.LocalStartTime),
        template.DurationMinutes,
        template.Capacity,
        template.TrainerId,
        template.TrainerId is Guid trainerId ? trainers.GetValueOrDefault(trainerId) : null,
        template.IsActive);
}

public sealed class PublicService(GymOps ops, ScheduleService schedule) : IPublicService
{
    public async Task<PublicHomeDto> HomeAsync(string slug, CancellationToken ct)
    {
        var gym = await ops.GymBySlugAsync(slug, ct);
        var today = GymClock.Today(gym.TimeZoneId);
        await SessionGenerator.EnsureAsync(ops.Db, gym, today, today.AddDays(14), ct);
        var classes = await schedule.PublicClassesAsync(gym, today, today.AddDays(14), ct);
        var packages = await ops.Db.Packages.Where(p => p.GymId == gym.Id && p.IsActive).OrderBy(p => p.SortOrder).ToListAsync(ct);
        var rooms = await RoomsAsync(slug, today, today.AddDays(1), ct);
        var trainers = await ops.Db.Trainers.Where(t => t.GymId == gym.Id && t.IsActive)
            .Select(t => new PublicTrainerDto(t.Id, t.DisplayName, t.DisplayNameTh, t.Bio, t.Color)).ToListAsync(ct);
        var slots = await OpenSlotsAsync(gym, today, today.AddDays(14), ct);
        var closedDays = await ops.Db.ClosedDays
            .Where(day => day.GymId == gym.Id && day.Date >= today && day.Date <= today.AddDays(14))
            .OrderBy(day => day.Date)
            .Select(day => GymClock.DateText(day.Date))
            .ToListAsync(ct);
        return new PublicHomeDto(MapGym(gym), classes, packages.Select(PublicCatalog.Package).ToList(), rooms, trainers, slots, closedDays);
    }

    public async Task<List<PublicClassDto>> ClassesAsync(string slug, DateOnly from, DateOnly to, CancellationToken ct)
    {
        var gym = await ops.GymBySlugAsync(slug, ct);
        await SessionGenerator.EnsureAsync(ops.Db, gym, from, to, ct);
        return await schedule.PublicClassesAsync(gym, from, to, ct);
    }

    public async Task<List<PublicRoomDto>> RoomsAsync(string slug, DateOnly? checkIn, DateOnly? checkOut, CancellationToken ct)
    {
        var gym = await ops.GymBySlugAsync(slug, ct);
        var rooms = await ops.Db.Rooms.Where(r => r.GymId == gym.Id && r.IsActive).OrderBy(r => r.SortOrder).ToListAsync(ct);
        if (checkIn is null || checkOut is null)
            return rooms.Select(room => PublicCatalog.Room(room, null)).ToList();
        var stays = await ops.Db.RoomBookings.Where(r => r.GymId == gym.Id && r.Status != RoomBookingStatus.Cancelled).ToListAsync(ct);
        return rooms.Select(room =>
        {
            var spans = stays.Where(stay => stay.RoomId == room.Id).Select(stay => new RoomSpan(stay.CheckInDate, stay.CheckOutDate, stay.Status));
            var free = checkOut > checkIn && BookingRules.RoomIsFree(spans, checkIn.Value, checkOut.Value, room.Capacity);
            var left = checkOut > checkIn ? BookingRules.BedsLeft(spans, checkIn.Value, checkOut.Value, room.Capacity) : 0;
            return PublicCatalog.Room(room, free, left);
        }).ToList();
    }

    public async Task<PassLookupDto> FindPassAsync(string slug, string? phone, CancellationToken ct)
    {
        var gym = await ops.GymBySlugAsync(slug, ct);
        var key = PhoneNumber.Key(phone);
        if (key.Length < 8)
            throw new AppException("pass_not_found", "No booking found for this phone.", 404);
        var students = await ops.Db.Students.Where(s => s.GymId == gym.Id && s.Phone != null).ToListAsync(ct);
        var matches = students.Where(s => PhoneNumber.Same(s.Phone, key)).ToList();
        if (matches.Count == 0)
            throw new AppException("pass_not_found", "No booking found for this phone.", 404);
        if (matches.Count > 1)
            throw new AppException("phone_shared", "More than one student uses this phone. Ask the gym.", 409);
        return new PassLookupDto(matches[0].PassToken);
    }

    public async Task<PassDto> PassAsync(string slug, string token, CancellationToken ct)
    {
        var gym = await ops.GymBySlugAsync(slug, ct);
        var student = await ops.Db.Students.FirstOrDefaultAsync(s => s.GymId == gym.Id && s.PassToken == token, ct)
            ?? throw new AppException("not_found", "Pass not found.", 404);
        return await ops.BuildPassAsync(gym, student, false, ct);
    }

    private async Task<List<PublicSlotDto>> OpenSlotsAsync(Gym gym, DateOnly from, DateOnly to, CancellationToken ct)
    {
        var rows = await schedule.PrivatesAsync(gym, from, to, null, ct);
        return rows.Where(row => row.Status == PrivateSlotStatus.Open.ToString())
            .Select(row => new PublicSlotDto(row.Id, row.TrainerId, row.TrainerName, row.Date, row.StartTime, row.EndTime))
            .ToList();
    }

    private static GymPublicDto MapGym(Gym gym) => new(gym.Name, gym.Slug, gym.TaglineTh, gym.TaglineEn, gym.Address, gym.Phone, gym.LineId, gym.Email, gym.Currency, gym.TimeZoneId);
}
