namespace GymDesk.Infrastructure.Services;

public sealed class PackageService(GymOps ops) : IPackageService
{
    public async Task<List<PackageStaffDto>> ListAsync(CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        var packages = await ops.Db.Packages.Include(p => p.TierPrices).Where(p => p.GymId == gym.Id).OrderBy(p => p.SortOrder).ToListAsync(ct);
        var tiers = await ops.Db.PriceTiers.Where(t => t.GymId == gym.Id).ToDictionaryAsync(t => t.Id, ct);
        return packages.Select(package => Map(package, tiers)).ToList();
    }

    public async Task<PackageStaffDto> SaveAsync(Guid? id, PackageWriteRequest request, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var package = id is Guid packageId
            ? await ops.Db.Packages.Include(p => p.TierPrices).FirstOrDefaultAsync(p => p.Id == packageId && p.GymId == gym.Id, ct)
                ?? throw new AppException("not_found", "Package not found.", 404)
            : new Package { GymId = gym.Id };
        if (id is null)
            ops.Db.Packages.Add(package);

        package.Name = (request.Name ?? "").Trim();
        package.NameTh = (request.NameTh ?? "").Trim();
        if (package.Name.Length == 0 && package.NameTh.Length == 0)
            throw new AppException("invalid_value", "A package needs a name.");
        if (package.Name.Length == 0)
            package.Name = package.NameTh;
        if (package.NameTh.Length == 0)
            package.NameTh = package.Name;
        package.Description = request.Description?.Trim();
        package.DescriptionTh = request.DescriptionTh?.Trim();
        if (!string.IsNullOrWhiteSpace(request.Kind))
            package.Kind = Fields.EnumOf<PackageKind>(request.Kind);
        else if (id is null)
            package.Kind = PackageKind.Sessions;
        package.SessionCount = request.SessionCount;
        package.DurationDays = request.DurationDays;
        package.IncludesAccommodation = request.IncludesAccommodation;
        package.PublicPrice = request.PublicPrice;
        package.IsActive = request.IsActive;
        package.SortOrder = request.SortOrder;
        package.DtvEligible = request.DtvEligible;
        package.SessionsPerWeek = request.SessionsPerWeek;
        foreach (var tier in request.TierPrices ?? [])
        {
            if (tier.PriceTierId == Guid.Empty)
                continue;
            var row = package.TierPrices.FirstOrDefault(item => item.PriceTierId == tier.PriceTierId);
            if (row is null)
            {
                row = new PackageTierPrice { GymId = gym.Id, PackageId = package.Id, PriceTierId = tier.PriceTierId };
                package.TierPrices.Add(row);
            }
            row.Mode = string.IsNullOrWhiteSpace(tier.Mode) ? PricingMode.FixedPrice : Fields.EnumOf<PricingMode>(tier.Mode);
            row.Amount = tier.Amount;
        }

        await ops.Db.SaveChangesAsync(ct);
        var tiers = await ops.Db.PriceTiers.Where(t => t.GymId == gym.Id).ToDictionaryAsync(t => t.Id, ct);
        return Map(package, tiers);
    }

    public async Task<CheckoutDto> PurchaseAsync(string? gymSlug, PackagePurchaseRequest request, bool staff, CancellationToken ct)
    {
        if (staff)
            ops.RequireStaff();
        var gym = staff || string.IsNullOrWhiteSpace(gymSlug)
            ? await ops.RequireGymAsync(ct)
            : await ops.GymBySlugAsync(gymSlug, ct);
        var package = await ops.Db.Packages.Include(p => p.TierPrices)
            .FirstOrDefaultAsync(p => p.Id == request.PackageId && p.GymId == gym.Id && p.IsActive, ct)
            ?? throw new AppException("not_found", "Package not found.", 404);
        var student = await ops.ResolveStudentAsync(gym, request.StudentId, request.DisplayName, request.Phone, request.LineId, request.Email, staff, ct);

        Guid? tierId = null;
        var allow = false;
        string? code = null;
        if (!string.IsNullOrWhiteSpace(request.DiscountCode))
        {
            tierId = await ops.TierFromCodeAsync(gym.Id, request.DiscountCode, ct);
            allow = true;
            code = request.DiscountCode.Trim().ToUpperInvariant();
        }
        else if (student.PriceTierId is Guid profile && (staff ? request.UseProfileTier : true))
        {
            tierId = profile;
            allow = true;
        }

        var tierRow = tierId is Guid chosen ? package.TierPrices.FirstOrDefault(t => t.PriceTierId == chosen) : null;
        var (price, appliedTier, tierName) = await ops.ResolveAsync(gym.Id, package.PublicPrice, tierId, tierRow?.Mode, tierRow?.Amount, allow && tierRow is not null, ct);
        var start = string.IsNullOrWhiteSpace(request.CheckIn) ? GymClock.Today(gym.TimeZoneId) : Fields.Date(request.CheckIn);
        var sessions = BookingRules.IsSessionBased(package.Kind) ? package.SessionCount ?? 1 : (int?)null;
        var pass = new StudentPackage
        {
            GymId = gym.Id,
            StudentId = student.Id,
            PackageId = package.Id,
            PackageName = package.Name,
            PackageNameTh = package.NameTh,
            PackageKind = package.Kind,
            PriceTierId = appliedTier,
            TierName = tierName,
            DiscountCode = code,
            PublicPrice = package.PublicPrice,
            Price = price,
            SessionsTotal = sessions,
            SessionsRemaining = sessions,
            StartsOn = start,
            ExpiresOn = BookingRules.InclusiveExpiry(start, package.DurationDays),
            IncludesAccommodation = package.IncludesAccommodation,
            Status = StudentPackageStatus.Active,
            Source = SourceCode.Clean(request.Source),
            PaymentStatus = price <= 0 ? PaymentStatus.Paid : PaymentStatus.Unpaid
        };
        ops.Db.StudentPackages.Add(pass);

        RoomBooking? stay = null;
        if (package.IncludesAccommodation)
        {
            if (request.RoomId is not Guid roomId)
                throw new AppException("room_required", "Pick a room.");
            var room = await ops.Db.Rooms.FirstOrDefaultAsync(r => r.Id == roomId && r.GymId == gym.Id && r.IsActive, ct)
                ?? throw new AppException("not_found", "Room not found.", 404);
            var checkIn = Fields.Date(request.CheckIn);
            var checkOut = string.IsNullOrWhiteSpace(request.CheckOut) && package.DurationDays is int days
                ? checkIn.AddDays(days)
                : Fields.Date(request.CheckOut);
            stay = await ops.ReserveRoomAsync(gym, room, student, checkIn, checkOut, 0, appliedTier, tierName, RatePeriod.Night, pass.Id, true, request.Source, ct);
        }

        Payment? payment = null;
        if (price > 0)
        {
            payment = ops.Billing.OpenCharge(gym, student, price, package.NameTh, appliedTier, tierName, null, pass.Id, null);
            ops.Db.Payments.Add(payment);
            if (request.MarkPaid)
            {
                if (!staff)
                    throw new AppException("forbidden", "Only staff can mark a payment.", 403);
                await ops.Billing.MarkAsync(payment, Fields.PayMethod(request.Method), null, ops.Current.UserId, ct);
            }
        }

        await ops.Notifier.PushAsync(student, gym.Id, NotificationType.BookingConfirmed,
            "ซื้อแพ็กเกจแล้ว", "Package purchased", package.NameTh, package.Name, null, ct);
        await ops.Db.SaveChangesAsync(ct);
        return ops.Checkout(student, null, pass.Id, stay?.Id, payment, price);
    }

    public async Task<List<PriceTierDto>> TiersAsync(CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        return await ops.Db.PriceTiers.Where(t => t.GymId == gym.Id).OrderBy(t => t.SortOrder)
            .Select(t => new PriceTierDto(t.Id, t.Name, t.NameTh, t.IsHidden, t.IsActive))
            .ToListAsync(ct);
    }

    public async Task<PriceTierDto> AddTierAsync(PriceTierWrite request, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var tier = new PriceTier
        {
            GymId = gym.Id,
            Name = request.Name.Trim(),
            NameTh = request.NameTh?.Trim(),
            IsHidden = request.IsHidden,
            SortOrder = await ops.Db.PriceTiers.CountAsync(t => t.GymId == gym.Id, ct)
        };
        ops.Db.PriceTiers.Add(tier);
        await ops.Db.SaveChangesAsync(ct);
        return new PriceTierDto(tier.Id, tier.Name, tier.NameTh, tier.IsHidden, tier.IsActive);
    }

    public async Task AddDiscountAsync(DiscountWrite request, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var code = request.Code.Trim().ToUpperInvariant();
        if (await ops.Db.DiscountCodes.AnyAsync(c => c.GymId == gym.Id && c.Code == code, ct))
            throw new AppException("invalid_code", "That code already exists.");
        ops.Db.DiscountCodes.Add(new DiscountCode { GymId = gym.Id, Code = code, PriceTierId = request.PriceTierId, IsActive = true });
        await ops.Db.SaveChangesAsync(ct);
    }

    private static PackageStaffDto Map(Package package, IReadOnlyDictionary<Guid, PriceTier> tiers) => new(
        package.Id,
        package.Name,
        package.NameTh,
        package.Description,
        package.DescriptionTh,
        package.Kind.ToString(),
        package.SessionCount,
        package.DurationDays,
        package.IncludesAccommodation,
        package.PublicPrice,
        package.IsActive,
        package.SortOrder,
        package.DtvEligible,
        package.SessionsPerWeek,
        package.TierPrices.Select(row =>
        {
            tiers.TryGetValue(row.PriceTierId, out var tier);
            return new TierPriceDto(row.PriceTierId, tier?.Name ?? "", row.Mode.ToString(), row.Amount, Pricing.Quote(package.PublicPrice, true, row.Mode, row.Amount));
        }).ToList());
}

public sealed class RoomService(GymOps ops) : IRoomService
{
    public async Task<List<RoomStaffDto>> ListAsync(CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        var rooms = await ops.Db.Rooms.Include(r => r.TierPrices).Where(r => r.GymId == gym.Id).OrderBy(r => r.SortOrder).ToListAsync(ct);
        var tiers = await ops.Db.PriceTiers.Where(t => t.GymId == gym.Id).ToDictionaryAsync(t => t.Id, ct);
        return rooms.Select(room => Map(room, tiers)).ToList();
    }

    public async Task<RoomStaffDto> SaveAsync(Guid? id, RoomWriteRequest request, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var room = id is Guid roomId
            ? await ops.Db.Rooms.Include(r => r.TierPrices).FirstOrDefaultAsync(r => r.Id == roomId && r.GymId == gym.Id, ct)
                ?? throw new AppException("not_found", "Room not found.", 404)
            : new Room { GymId = gym.Id };
        if (id is null)
            ops.Db.Rooms.Add(room);
        if (string.IsNullOrWhiteSpace(request.Name))
            throw new AppException("invalid_value", "A room needs a name.");
        room.Name = request.Name.Trim();
        room.NameTh = request.NameTh?.Trim();
        if (!string.IsNullOrWhiteSpace(request.Type))
            room.Type = Fields.EnumOf<RoomType>(request.Type);
        else if (id is null)
            room.Type = RoomType.Private;
        room.PublicPricePerNight = request.PublicPricePerNight;
        room.PublicPricePerWeek = request.PublicPricePerWeek;
        room.PublicPricePerMonth = request.PublicPricePerMonth;
        room.IsActive = id is null || request.IsActive;
        if (id is null)
            room.SortOrder = request.SortOrder > 0 ? request.SortOrder : (await ops.Db.Rooms.Where(r => r.GymId == gym.Id).MaxAsync(r => (int?)r.SortOrder, ct) ?? 0) + 1;
        else if (request.SortOrder > 0)
            room.SortOrder = request.SortOrder;
        room.Capacity = request.Capacity < 1 ? 1 : request.Capacity;
        if (request.TierPrices is not null)
        {
            ops.Db.RoomTierPrices.RemoveRange(room.TierPrices);
            room.TierPrices.Clear();
            foreach (var tier in request.TierPrices)
            {
                room.TierPrices.Add(new RoomTierPrice
                {
                    GymId = gym.Id,
                    RoomId = room.Id,
                    PriceTierId = tier.PriceTierId,
                    Period = Fields.EnumOf<RatePeriod>(tier.Period),
                    Mode = Fields.EnumOf<PricingMode>(tier.Mode),
                    Amount = tier.Amount
                });
            }
        }
        await ops.Db.SaveChangesAsync(ct);
        var tiers = await ops.Db.PriceTiers.Where(t => t.GymId == gym.Id).ToDictionaryAsync(t => t.Id, ct);
        return Map(room, tiers);
    }

    public async Task DeleteAsync(Guid id, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var room = await ops.Db.Rooms.Include(r => r.TierPrices).FirstOrDefaultAsync(r => r.Id == id && r.GymId == gym.Id, ct)
            ?? throw new AppException("not_found", "Room not found.", 404);
        var today = GymClock.Today(gym.TimeZoneId);
        var booked = await ops.Db.RoomBookings.AnyAsync(b => b.RoomId == room.Id && b.Status != RoomBookingStatus.Cancelled && b.CheckOutDate > today, ct);
        if (booked)
            throw new AppException("room_busy", "Someone is staying. Delete this room after they check out.");
        var history = await ops.Db.RoomBookings.AnyAsync(b => b.RoomId == room.Id, ct);
        if (history)
        {
            room.IsActive = false;
        }
        else
        {
            ops.Db.RoomTierPrices.RemoveRange(room.TierPrices);
            ops.Db.Rooms.Remove(room);
        }
        await ops.Db.SaveChangesAsync(ct);
    }

    public async Task<List<ScheduleRoomDto>> OccupancyAsync(DateOnly from, DateOnly to, CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        var stays = await ops.Db.RoomBookings.Where(r => r.GymId == gym.Id && r.Status != RoomBookingStatus.Cancelled && r.CheckInDate <= to && r.CheckOutDate > from).ToListAsync(ct);
        var rooms = await ops.Db.Rooms.Where(r => r.GymId == gym.Id).ToDictionaryAsync(r => r.Id, ct);
        var students = await NamesAsync(stays.Select(s => s.StudentId), ct);
        return stays.Select(stay =>
        {
            rooms.TryGetValue(stay.RoomId, out var room);
            return new ScheduleRoomDto(
                stay.Id,
                stay.RoomId,
                room?.Name ?? "Room",
                room?.NameTh,
                room?.Type.ToString() ?? "",
                GymClock.DateText(stay.CheckInDate),
                GymClock.DateText(stay.CheckOutDate),
                stay.Status.ToString(),
                students.GetValueOrDefault(stay.StudentId, "—"));
        }).ToList();
    }

    public Task<CheckoutDto> BookPublicAsync(string slug, RoomBookRequest request, CancellationToken ct) =>
        BookCoreAsync(slug, request with { MarkPaid = false }, ct);

    public async Task<CheckoutDto> BookAsync(RoomBookRequest request, CancellationToken ct)
    {
        ops.RequireStaff();
        return await BookCoreAsync(null, request, ct);
    }

    private async Task<CheckoutDto> BookCoreAsync(string? slug, RoomBookRequest request, CancellationToken ct)
    {
        var gym = slug is null
            ? await ops.RequireGymAsync(ct)
            : await ops.Db.Gyms.FirstOrDefaultAsync(g => g.Slug == slug && g.IsActive, ct)
                ?? throw new AppException("not_found", "Gym not found.", 404);
        var room = await ops.Db.Rooms.Include(r => r.TierPrices).FirstOrDefaultAsync(r => r.Id == request.RoomId && r.GymId == gym.Id && r.IsActive, ct)
            ?? throw new AppException("not_found", "Room not found.", 404);
        var student = await ops.ResolveStudentAsync(gym, request.StudentId, request.DisplayName, request.Phone, request.LineId, request.Email, slug is null, ct);
        var checkIn = Fields.Date(request.CheckIn);
        var checkOut = Fields.Date(request.CheckOut);
        var nights = checkOut.DayNumber - checkIn.DayNumber;
        var period = nights >= 30 && room.PublicPricePerMonth > 0 ? RatePeriod.Month : RatePeriod.Night;
        var unit = period == RatePeriod.Month ? room.PublicPricePerMonth : room.PublicPricePerNight;
        var tierRow = slug is null && student.PriceTierId is Guid tierId
            ? room.TierPrices.FirstOrDefault(t => t.PriceTierId == tierId && t.Period == period)
            : null;
        var (unitPrice, applied, tierName) = await ops.ResolveAsync(gym.Id, unit, student.PriceTierId, tierRow?.Mode, tierRow?.Amount, tierRow is not null, ct);
        var nightPrice = period == RatePeriod.Night ? unitPrice : room.PublicPricePerNight;
        var monthPrice = period == RatePeriod.Month ? unitPrice : room.PublicPricePerMonth;
        var total = Pricing.StayTotal(nightPrice, monthPrice, checkIn, checkOut);
        var stay = await ops.ReserveRoomAsync(gym, room, student, checkIn, checkOut, total, applied, tierName, period, null, false, request.Source, ct);
        Payment? payment = null;
        if (total > 0)
        {
            payment = ops.Billing.OpenCharge(gym, student, total, StayCharge(room.Name, checkIn, checkOut), applied, tierName, null, null, stay.Id);
            ops.Db.Payments.Add(payment);
            if (request.MarkPaid)
                await ops.Billing.MarkAsync(payment, Fields.PayMethod(request.Method), null, ops.Current.UserId, ct);
        }
        await ops.Db.SaveChangesAsync(ct);
        return ops.Checkout(student, null, null, stay.Id, payment, total);
    }

    public async Task CancelAsync(Guid roomBookingId, CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        var stay = await ops.Db.RoomBookings.FirstOrDefaultAsync(r => r.Id == roomBookingId && r.GymId == gym.Id, ct)
            ?? throw new AppException("not_found", "Room booking not found.", 404);
        stay.Status = RoomBookingStatus.Cancelled;
        var linked = await ops.Db.Payments.Where(p => p.RoomBookingId == stay.Id && p.Status != PaymentRecordStatus.Refunded).ToListAsync(ct);
        foreach (var payment in linked)
        {
            if (payment.Status == PaymentRecordStatus.Paid)
                payment.Status = PaymentRecordStatus.Refunded;
            else
                ops.Db.Payments.Remove(payment);
        }
        await ops.Db.SaveChangesAsync(ct);
    }

    public async Task RemoveUnpaidAsync(Guid paymentId, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var payment = await ops.Db.Payments.FirstOrDefaultAsync(p => p.Id == paymentId && p.GymId == gym.Id, ct)
            ?? throw new AppException("not_found", "Payment not found.", 404);
        if (payment.Status is not (PaymentRecordStatus.Pending or PaymentRecordStatus.Paid))
            throw new AppException("invalid_status", "That payment cannot be removed.");
        if (payment.RoomBookingId is Guid stayId)
        {
            var stay = await ops.Db.RoomBookings.FirstOrDefaultAsync(r => r.Id == stayId && r.GymId == gym.Id, ct);
            if (stay is not null)
                ops.Db.RoomBookings.Remove(stay);
        }
        if (payment.BookingId is Guid bookingId)
        {
            var booking = await ops.Db.Bookings.FirstOrDefaultAsync(b => b.Id == bookingId && b.GymId == gym.Id, ct);
            if (booking is not null)
                booking.Status = BookingStatus.Cancelled;
        }
        if (payment.Status == PaymentRecordStatus.Paid)
            payment.Status = PaymentRecordStatus.Refunded;
        else
            ops.Db.Payments.Remove(payment);
        await ops.Db.SaveChangesAsync(ct);
    }

    private async Task<Dictionary<Guid, string>> NamesAsync(IEnumerable<Guid> ids, CancellationToken ct)
    {
        var list = ids.Distinct().ToList();
        return await ops.Db.Students.Where(s => list.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s.DisplayName, ct);
    }

    private static string StayCharge(string roomName, DateOnly checkIn, DateOnly checkOut) =>
        $"{roomName} · {When.Label(checkIn)} – {When.Label(checkOut)}";

    private static RoomStaffDto Map(Room room, IReadOnlyDictionary<Guid, PriceTier> tiers) => new(
        room.Id,
        room.Name,
        room.NameTh,
        room.Type.ToString(),
        room.PublicPricePerNight,
        room.PublicPricePerWeek,
        room.PublicPricePerMonth,
        room.IsActive,
        room.SortOrder,
        room.Capacity < 1 ? 1 : room.Capacity,
        room.TierPrices.Select(row =>
        {
            tiers.TryGetValue(row.PriceTierId, out var tier);
            var published = row.Period switch
            {
                RatePeriod.Week => room.PublicPricePerWeek,
                RatePeriod.Month => room.PublicPricePerMonth,
                _ => room.PublicPricePerNight
            };
            return new RoomTierDto(row.PriceTierId, tier?.Name ?? "", row.Period.ToString(), row.Mode.ToString(), row.Amount, Pricing.Quote(published, true, row.Mode, row.Amount));
        }).ToList());
}
