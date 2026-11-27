namespace GymDesk.Infrastructure.Services;

public sealed class Billing(GymDeskDbContext db)
{
    public Payment OpenCharge(Gym gym, Student student, decimal amount, string description, Guid? tierId, string tierName, Guid? bookingId, Guid? packageId, Guid? roomBookingId)
    {
        return new Payment
        {
            GymId = gym.Id,
            StudentId = student.Id,
            BookingId = bookingId,
            StudentPackageId = packageId,
            RoomBookingId = roomBookingId,
            Description = description,
            Amount = decimal.Round(amount, 2),
            Method = PaymentMethod.PromptPay,
            Status = PaymentRecordStatus.Pending,
            PromptPayPayload = Payload(gym, amount),
            PriceTierId = tierId,
            TierName = string.IsNullOrWhiteSpace(tierName) ? "Public" : tierName
        };
    }

    public async Task MarkAsync(Payment payment, PaymentMethod method, decimal? amount, string? userId, CancellationToken ct)
    {
        if (payment.Status is PaymentRecordStatus.Paid)
            throw new AppException("already_paid", "This is already marked paid.");
        if (payment.Status is PaymentRecordStatus.Refunded or PaymentRecordStatus.Failed)
            throw new AppException("already_paid", "This payment can no longer be collected.");

        var pay = decimal.Round(amount ?? payment.Amount, 2);
        if (pay <= 0)
            throw new AppException("invalid_amount", "Amount must be greater than zero.");
        if (pay > payment.Amount)
            pay = payment.Amount;

        if (pay < payment.Amount)
        {
            var rest = payment.Amount - pay;
            var gym = await db.Gyms.FirstAsync(g => g.Id == payment.GymId, ct);
            payment.Amount = pay;
            db.Payments.Add(new Payment
            {
                GymId = payment.GymId,
                StudentId = payment.StudentId,
                BookingId = payment.BookingId,
                StudentPackageId = payment.StudentPackageId,
                RoomBookingId = payment.RoomBookingId,
                Description = payment.Description,
                Amount = rest,
                Method = PaymentMethod.PromptPay,
                Status = PaymentRecordStatus.Pending,
                PromptPayPayload = Payload(gym, rest),
                PriceTierId = payment.PriceTierId,
                TierName = payment.TierName
            });
        }

        payment.Status = PaymentRecordStatus.Paid;
        payment.Method = method;
        payment.PaidAtUtc = DateTime.UtcNow;
        payment.MarkedByUserId = userId;
        await SyncAsync(payment, ct);
    }

    public async Task SyncAsync(Payment anchor, CancellationToken ct)
    {
        if (anchor.BookingId is Guid bookingId)
        {
            var booking = await db.Bookings.FirstAsync(b => b.Id == bookingId, ct);
            var (paid, status) = Rollup(booking.AmountDue, await RowsAsync(p => p.BookingId == bookingId, ct));
            booking.AmountPaid = paid;
            booking.PaymentStatus = status;
        }

        if (anchor.StudentPackageId is Guid packageId)
        {
            var pass = await db.StudentPackages.FirstAsync(p => p.Id == packageId, ct);
            var (paid, status) = Rollup(pass.Price, await RowsAsync(p => p.StudentPackageId == packageId, ct));
            pass.AmountPaid = paid;
            pass.PaymentStatus = status;
        }

        if (anchor.RoomBookingId is Guid roomId)
        {
            var stay = await db.RoomBookings.FirstAsync(r => r.Id == roomId, ct);
            var (paid, status) = Rollup(stay.Price, await RowsAsync(p => p.RoomBookingId == roomId, ct));
            stay.PaymentStatus = status;
        }
    }

    public static (decimal Paid, PaymentStatus Status) Rollup(decimal due, IEnumerable<Payment> rows)
    {
        var paid = rows.Where(row => row.Status == PaymentRecordStatus.Paid).Sum(row => row.Amount);
        var refunded = rows.Where(row => row.Status == PaymentRecordStatus.Refunded).Sum(row => row.Amount);
        var status = refunded > 0 && paid <= 0
            ? PaymentStatus.Refunded
            : paid <= 0
                ? PaymentStatus.Unpaid
                : due <= 0 || paid >= due
                    ? PaymentStatus.Paid
                    : PaymentStatus.PartiallyPaid;
        return (paid, status);
    }

    private async Task<List<Payment>> RowsAsync(Func<Payment, bool> match, CancellationToken ct)
    {
        var stored = await db.Payments.ToListAsync(ct);
        return stored.Concat(db.Payments.Local).Where(match).DistinctBy(row => row.Id).ToList();
    }

    private static string? Payload(Gym gym, decimal amount)
    {
        if (amount <= 0 || string.IsNullOrWhiteSpace(gym.PromptPayId))
            return null;
        try
        {
            return PromptPay.Build(gym.PromptPayId, gym.PromptPayIdType, amount, gym.MerchantName, gym.City);
        }
        catch (AppException)
        {
            return null;
        }
    }
}
