using GymDesk.Infrastructure.Documents;
using GymDesk.Infrastructure.Notifications;

namespace GymDesk.Infrastructure.Services;

public sealed class DtvService(GymOps ops, IFileStorage files, IEmailSender email) : IDtvService
{
    public async Task<DtvSettingsDto> SettingsAsync(CancellationToken ct)
    {
        ops.RequireOwner();
        return MapSettings(await ops.RequireGymAsync(ct));
    }

    public async Task<DtvSettingsDto> SaveSettingsAsync(DtvSettingsUpdate request, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        gym.SatCertified = request.SatCertified;
        gym.SatCertificateNumber = Blank(request.SatCertificateNumber);
        gym.LegalName = Blank(request.LegalName);
        gym.SignatoryName = Blank(request.SignatoryName);
        gym.DtvTurnaroundEn = Blank(request.DtvTurnaroundEn);
        gym.DtvTurnaroundTh = Blank(request.DtvTurnaroundTh);
        gym.DtvRefundEn = Blank(request.DtvRefundEn);
        gym.DtvRefundTh = Blank(request.DtvRefundTh);
        gym.PassportRetentionDays = Math.Clamp(request.PassportRetentionDays, 1, 3650);
        gym.OfferDtvPrograms = request.OfferDtvPrograms && DtvRules.CanOffer(gym.SatCertified, gym.SatCertificateNumber);
        if (request.OfferDtvPrograms && !gym.OfferDtvPrograms)
            throw new AppException("sat_required", "DTV programs can be offered only after the gym is marked SAT-certified and a certificate number is saved.");
        await ops.Db.SaveChangesAsync(ct);
        return MapSettings(gym);
    }

    public async Task<DtvPublicDto> PublicAsync(string slug, CancellationToken ct)
    {
        var gym = await GymAsync(slug, ct);
        if (!gym.OfferDtvPrograms)
            return EmptyPublic();
        var programs = await ops.Db.Packages.Where(p => p.GymId == gym.Id && p.IsActive && p.DtvEligible).OrderBy(p => p.SortOrder).ToListAsync(ct);
        return new DtvPublicDto(true, DtvRules.DisclaimerEn, DtvRules.DisclaimerTh, DtvRules.UnverifiedEn, DtvRules.UnverifiedTh,
            gym.DtvTurnaroundEn, gym.DtvTurnaroundTh, gym.DtvRefundEn, gym.DtvRefundTh,
            programs.Select(p => new DtvProgramDto(p.Id, p.Name, p.Name, p.DurationDays, p.SessionsPerWeek, p.PublicPrice)).ToList(),
            DtvRules.Embassies.ToList());
    }

    public async Task StartAsync(string slug, string? source, CancellationToken ct)
    {
        var gym = await GymAsync(slug, ct);
        if (!gym.OfferDtvPrograms)
            throw new AppException("not_found", "This gym does not offer DTV programs.", 404);
        ops.Db.DtvFunnel.Add(new DtvFunnelEvent { GymId = gym.Id, Source = SourceCode.Clean(source) ?? "direct", Step = "started" });
        await ops.Db.SaveChangesAsync(ct);
    }

    public async Task<DtvCreatedDto> SubmitAsync(string slug, DtvIntakeRequest request, CancellationToken ct)
    {
        var gym = await GymAsync(slug, ct);
        if (!gym.OfferDtvPrograms)
            throw new AppException("not_found", "This gym does not offer DTV programs.", 404);
        var intake = new DtvIntake(
            request.FirstName, request.LastName, request.Email, request.Phone, request.CountryOfOrigin, request.Nationality,
            ParseDate(request.DateOfBirth, "date_of_birth"), request.PassportNumber, ParseDate(request.PassportExpiry, "passport_expiry"),
            request.HomeAddress, ParseDate(request.PlannedArrival, "arrival"), request.EmbassyCode, request.CurrentlyInThailand,
            request.CurrentVisaType, string.IsNullOrWhiteSpace(request.CurrentVisaExpiry) ? null : ParseDate(request.CurrentVisaExpiry, "current_visa"),
            request.TermsAccepted);
        var errors = DtvRules.Validate(intake);
        if (errors.Count > 0)
            throw new AppException(errors[0], "The DTV form is incomplete.");
        var package = await ops.Db.Packages.FirstOrDefaultAsync(p => p.Id == request.PackageId && p.GymId == gym.Id && p.IsActive && p.DtvEligible, ct)
            ?? throw new AppException("not_found", "That program is not a DTV program at this gym.", 404);

        var arrival = intake.PlannedArrival;
        var application = new DtvApplication
        {
            GymId = gym.Id,
            Status = DtvStatus.PaymentPending,
            FirstName = intake.FirstName.Trim(),
            LastName = intake.LastName.Trim(),
            Email = intake.Email.Trim(),
            Phone = intake.Phone.Trim(),
            CountryOfOrigin = intake.CountryOfOrigin.Trim(),
            Nationality = intake.Nationality.Trim(),
            DateOfBirth = intake.DateOfBirth,
            PassportNumber = intake.PassportNumber.Trim(),
            PassportExpiry = intake.PassportExpiry,
            HomeAddress = intake.HomeAddress.Trim(),
            PlannedArrival = arrival,
            EmbassyCode = intake.EmbassyCode,
            CurrentlyInThailand = intake.CurrentlyInThailand,
            CurrentVisaType = Blank(intake.CurrentVisaType),
            CurrentVisaExpiry = intake.CurrentVisaExpiry,
            Comments = Blank(request.Comments),
            TermsAcceptedAtUtc = DateTime.UtcNow,
            Source = SourceCode.Clean(request.Source),
            PackageId = package.Id,
            ProgramName = package.Name,
            ProgramNameTh = package.NameTh,
            SessionsPerWeek = package.SessionsPerWeek,
            DurationDays = package.DurationDays,
            Price = package.PublicPrice,
            AccessToken = Guid.NewGuid().ToString("N"),
            ReferenceNumber = "DTV-" + DateTime.UtcNow.ToString("yyyyMMdd") + "-" + Guid.NewGuid().ToString("N")[..6].ToUpperInvariant(),
            ProgramStart = arrival,
            ProgramEnd = package.DurationDays is int days ? arrival.AddDays(days - 1) : arrival
        };
        ops.Db.DtvApplications.Add(application);
        var payment = new Payment
        {
            GymId = gym.Id,
            Description = application.ProgramName,
            Amount = package.PublicPrice,
            Method = PaymentMethod.PromptPay,
            Status = PaymentRecordStatus.Pending,
            PromptPayPayload = string.IsNullOrWhiteSpace(gym.PromptPayId) ? "DEMO-REF-" + application.ReferenceNumber : PromptPay.Build(gym.PromptPayId, gym.PromptPayIdType, package.PublicPrice, gym.MerchantName, gym.City),
            TierName = "Public"
        };
        ops.Db.Payments.Add(payment);
        application.PaymentId = payment.Id;
        ops.Db.DtvEvents.Add(new DtvEvent { GymId = gym.Id, ApplicationId = application.Id, ToStatus = DtvStatus.PaymentPending.ToString(), Note = "Submitted", Actor = "student" });
        var source = application.Source ?? "direct";
        ops.Db.DtvFunnel.Add(new DtvFunnelEvent { GymId = gym.Id, Source = source, Step = "submitted" });
        await ops.Db.SaveChangesAsync(ct);
        await NotifyAsync(application, gym, ct);
        return new DtvCreatedDto(application.Id, application.AccessToken, application.Status.ToString(), application.Price, payment.Id, payment.PromptPayPayload);
    }

    public async Task AttachPassportAsync(string slug, Guid id, Stream content, string fileName, string contentType, CancellationToken ct)
    {
        var gym = await GymAsync(slug, ct);
        var application = await OwnAsync(gym.Id, id, ct);
        var stored = await files.SaveAsync(content, fileName, contentType, ct);
        application.PassportPhotoKey = stored.Key;
        application.PassportDeletedAtUtc = null;
        await ops.Db.SaveChangesAsync(ct);
    }

    public async Task<List<DtvListItemDto>> ListAsync(string? status, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        await PurgePassportsAsync(gym, ct);
        var rows = ops.Db.DtvApplications.Where(a => a.GymId == gym.Id);
        if (!string.IsNullOrWhiteSpace(status) && Enum.TryParse<DtvStatus>(status, out var parsed))
            rows = rows.Where(a => a.Status == parsed);
        return await rows.OrderByDescending(a => a.CreatedAtUtc).Select(a => new DtvListItemDto(
            a.Id, a.FirstName + " " + a.LastName, a.Status.ToString(), a.ProgramName, a.EmbassyCode, a.Price, a.AmountPaid, a.ReferenceNumber, a.Source)).ToListAsync(ct);
    }

    public async Task<DtvDetailDto> GetAsync(Guid id, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var application = await OwnAsync(gym.Id, id, ct);
        ops.Db.DtvAudits.Add(new DtvAudit { GymId = gym.Id, ApplicationId = id, Action = "read", ActorUserId = ops.Current.UserId });
        await ops.Db.SaveChangesAsync(ct);
        return await DetailAsync(application, ct);
    }

    public async Task<DtvDetailDto> ChangeStatusAsync(Guid id, string status, string? note, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var application = await OwnAsync(gym.Id, id, ct);
        if (!Enum.TryParse<DtvStatus>(status, out var next) || !DtvRules.CanMove(application.Status, next, false))
            throw new AppException("invalid_status", "That status change is not allowed.");
        await MoveAsync(application, gym, next, note, "owner", ct);
        return await DetailAsync(application, ct);
    }

    public async Task<DtvDetailDto> IssueAsync(Guid id, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var application = await OwnAsync(gym.Id, id, ct);
        if (application.Status is not (DtvStatus.Paid or DtvStatus.DocumentsInProgress or DtvStatus.ExtraDocumentsRequested))
            throw new AppException("invalid_status", "Issue the letter only after payment, while documents are in progress.");
        var today = GymClock.Today(gym.TimeZoneId);
        var letter = DtvRules.MapLetter(application, gym, today);
        var body = DtvRules.LetterText(letter);
        var version = await ops.Db.DtvDocuments.Where(d => d.ApplicationId == application.Id && d.Kind == "letter").CountAsync(ct) + 1;
        var pdf = PlainPdf.FromLines(body.Split('\n'));
        await using var stream = new MemoryStream(pdf);
        var stored = await files.SaveAsync(stream, "letter.pdf", "application/pdf", ct);
        ops.Db.DtvDocuments.Add(new DtvDocument
        {
            GymId = gym.Id, ApplicationId = application.Id, Kind = "letter", Version = version,
            StorageKey = stored.Key, FileName = application.ReferenceNumber + "-v" + version + ".pdf", Body = body
        });
        var receipt = DtvRules.ReceiptText(letter);
        var receiptPdf = PlainPdf.FromLines(receipt.Split('\n'));
        await using var receiptStream = new MemoryStream(receiptPdf);
        var receiptFile = await files.SaveAsync(receiptStream, "receipt.pdf", "application/pdf", ct);
        ops.Db.DtvDocuments.Add(new DtvDocument
        {
            GymId = gym.Id, ApplicationId = application.Id, Kind = "receipt", Version = version,
            StorageKey = receiptFile.Key, FileName = application.ReferenceNumber + "-receipt-v" + version + ".pdf", Body = receipt
        });
        if (application.Status != DtvStatus.LetterIssued && DtvRules.CanMove(application.Status, DtvStatus.LetterIssued, false))
            await MoveAsync(application, gym, DtvStatus.LetterIssued, "Letter issued", "owner", ct);
        else
            await ops.Db.SaveChangesAsync(ct);
        return await DetailAsync(application, ct);
    }

    public async Task DeletePassportAsync(Guid id, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var application = await OwnAsync(gym.Id, id, ct);
        application.PassportPhotoKey = null;
        application.PassportNumber = "deleted";
        application.PassportDeletedAtUtc = DateTime.UtcNow;
        ops.Db.DtvAudits.Add(new DtvAudit { GymId = gym.Id, ApplicationId = id, Action = "delete-passport", ActorUserId = ops.Current.UserId });
        await ops.Db.SaveChangesAsync(ct);
    }

    public async Task<DtvDetailDto> PublicStatusAsync(string slug, string token, CancellationToken ct)
    {
        var gym = await GymAsync(slug, ct);
        var application = await ops.Db.DtvApplications.FirstOrDefaultAsync(a => a.GymId == gym.Id && a.AccessToken == token, ct)
            ?? throw new AppException("not_found", "Application not found.", 404);
        return await DetailAsync(application, ct);
    }

    public async Task<DtvDetailDto> StudentReportAsync(string slug, string token, string status, CancellationToken ct)
    {
        var gym = await GymAsync(slug, ct);
        var application = await ops.Db.DtvApplications.FirstOrDefaultAsync(a => a.GymId == gym.Id && a.AccessToken == token, ct)
            ?? throw new AppException("not_found", "Application not found.", 404);
        if (!Enum.TryParse<DtvStatus>(status, out var next) || !DtvRules.CanMove(application.Status, next, true))
            throw new AppException("invalid_status", "That update is not available yet.");
        await MoveAsync(application, gym, next, "Student report", "student", ct);
        return await DetailAsync(application, ct);
    }

    public async Task<(byte[] Bytes, string FileName)?> DownloadOwnedAsync(Guid documentId, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        return await DownloadAsync(gym.Id, documentId, ct);
    }

    public async Task<(byte[] Bytes, string FileName)?> DownloadForStudentAsync(string slug, string token, Guid documentId, CancellationToken ct)
    {
        var gym = await GymAsync(slug, ct);
        var application = await ops.Db.DtvApplications.FirstOrDefaultAsync(a => a.GymId == gym.Id && a.AccessToken == token, ct)
            ?? throw new AppException("not_found", "Application not found.", 404);
        var document = await ops.Db.DtvDocuments.FirstOrDefaultAsync(d => d.Id == documentId && d.ApplicationId == application.Id && d.GymId == gym.Id, ct);
        return document is null ? null : await DownloadAsync(gym.Id, document.Id, ct);
    }

    public async Task<(byte[] Bytes, string FileName)?> DownloadAsync(Guid gymId, Guid documentId, CancellationToken ct)
    {
        var document = await ops.Db.DtvDocuments.FirstOrDefaultAsync(d => d.Id == documentId && d.GymId == gymId, ct);
        if (document is null) return null;
        if (document.StorageKey is { Length: > 0 } key)
        {
            var opened = await files.OpenReadAsync(key, ct);
            if (opened is not null)
            {
                await using var stream = opened.Value.Stream;
                using var memory = new MemoryStream();
                await stream.CopyToAsync(memory, ct);
                return (memory.ToArray(), document.FileName);
            }
        }
        return (PlainPdf.FromLines(document.Body.Split('\n')), document.FileName);
    }

    public async Task<DtvSummaryDto> SummaryAsync(CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var apps = await ops.Db.DtvApplications.Where(a => a.GymId == gym.Id).ToListAsync(ct);
        var funnel = await ops.Db.DtvFunnel.Where(f => f.GymId == gym.Id).ToListAsync(ct);
        var sources = apps.Select(a => a.Source ?? "direct").Concat(funnel.Select(f => f.Source)).Distinct();
        return new DtvSummaryDto(
            apps.GroupBy(a => a.Status.ToString()).Select(g => new DtvCountDto(g.Key, g.Count())).OrderBy(g => g.Status).ToList(),
            apps.Sum(a => a.AmountPaid),
            sources.Select(source => new DtvSourceDto(
                source,
                funnel.Count(f => f.Source == source && f.Step == "started"),
                apps.Count(a => (a.Source ?? "direct") == source),
                apps.Count(a => (a.Source ?? "direct") == source && a.AmountPaid > 0))).ToList());
    }

    public async Task NotePaidAsync(Guid paymentId, CancellationToken ct)
    {
        var application = await ops.Db.DtvApplications.FirstOrDefaultAsync(a => a.PaymentId == paymentId, ct);
        if (application is null || application.Status != DtvStatus.PaymentPending) return;
        var payment = await ops.Db.Payments.FirstAsync(p => p.Id == paymentId, ct);
        application.AmountPaid = payment.Amount;
        var gym = await ops.Db.Gyms.FirstAsync(g => g.Id == application.GymId, ct);
        ops.Db.DtvFunnel.Add(new DtvFunnelEvent { GymId = gym.Id, Source = application.Source ?? "direct", Step = "paid" });
        await MoveAsync(application, gym, DtvStatus.Paid, "Payment received", "owner", ct);
    }

    public async Task<List<DtvChecklistDto>> ChecklistAsync(CancellationToken ct)
    {
        var rows = await ops.Db.DtvChecklist.OrderBy(i => i.EmbassyCode).ThenBy(i => i.SortOrder).ToListAsync(ct);
        return rows.Select(MapItem).ToList();
    }

    public async Task<DtvChecklistDto> SaveChecklistAsync(Guid id, DtvChecklistUpdate request, CancellationToken ct)
    {
        if (ops.Current.Role != Roles.PlatformAdmin)
            throw new AppException("forbidden", "Only a platform admin can edit embassy checklists.", 403);
        var item = await ops.Db.DtvChecklist.FirstOrDefaultAsync(i => i.Id == id, ct)
            ?? throw new AppException("not_found", "Checklist item not found.", 404);
        item.TitleEn = request.TitleEn.Trim();
        item.TitleTh = request.TitleTh.Trim();
        item.SourceUrl = Blank(request.SourceUrl);
        item.LastReviewed = string.IsNullOrWhiteSpace(request.LastReviewed) ? null : ParseDate(request.LastReviewed, "last_reviewed");
        item.Verified = DtvRules.ConfirmVerified(request.Verified, item.SourceUrl, item.LastReviewed);
        await ops.Db.SaveChangesAsync(ct);
        return MapItem(item);
    }

    private async Task MoveAsync(DtvApplication application, Gym gym, DtvStatus next, string? note, string actor, CancellationToken ct)
    {
        var from = application.Status;
        application.Status = next;
        ops.Db.DtvEvents.Add(new DtvEvent { GymId = gym.Id, ApplicationId = application.Id, FromStatus = from.ToString(), ToStatus = next.ToString(), Note = Blank(note), Actor = actor });
        await ops.Db.SaveChangesAsync(ct);
        await NotifyAsync(application, gym, ct);
    }

    private async Task NotifyAsync(DtvApplication application, Gym gym, CancellationToken ct)
    {
        var subject = "DTV " + application.ReferenceNumber + " - " + application.Status;
        var body = "Your DTV application status is " + application.Status + ".\nReference " + application.ReferenceNumber + ".\n\n" + DtvRules.DisclaimerEn + "\n" + DtvRules.UnverifiedEn;
        try { await email.SendAsync(application.Email, subject, body, ct); }
        catch { /* email is best effort */ }
    }

    private async Task PurgePassportsAsync(Gym gym, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var rows = await ops.Db.DtvApplications.Where(a => a.GymId == gym.Id && a.PassportPhotoKey != null && a.PassportDeletedAtUtc == null).ToListAsync(ct);
        var changed = false;
        foreach (var row in rows)
        {
            if (!DtvRules.PassportDueForDeletion(row.CreatedAtUtc, gym.PassportRetentionDays, now)) continue;
            row.PassportPhotoKey = null;
            row.PassportDeletedAtUtc = now;
            changed = true;
        }
        if (changed) await ops.Db.SaveChangesAsync(ct);
    }

    private async Task<DtvDetailDto> DetailAsync(DtvApplication application, CancellationToken ct)
    {
        var events = await ops.Db.DtvEvents.Where(e => e.ApplicationId == application.Id).OrderBy(e => e.CreatedAtUtc)
            .Select(e => new DtvEventDto(e.FromStatus, e.ToStatus, e.Note, e.Actor, e.CreatedAtUtc)).ToListAsync(ct);
        var documents = await ops.Db.DtvDocuments.Where(d => d.ApplicationId == application.Id).OrderBy(d => d.CreatedAtUtc)
            .Select(d => new DtvDocumentDto(d.Id, d.Kind, d.Version, d.FileName, d.CreatedAtUtc)).ToListAsync(ct);
        var checklist = await ops.Db.DtvChecklist.Where(i => i.EmbassyCode == application.EmbassyCode)
            .OrderBy(i => i.SortOrder).ToListAsync(ct);
        return new DtvDetailDto(
            application.Id, application.Status.ToString(), application.ReferenceNumber, application.FirstName, application.LastName,
            application.Email, application.Phone, application.CountryOfOrigin, application.Nationality, GymClock.DateText(application.DateOfBirth),
            application.PassportNumber, GymClock.DateText(application.PassportExpiry), application.PassportPhotoKey is not null,
            application.HomeAddress, GymClock.DateText(application.PlannedArrival), application.EmbassyCode, application.CurrentlyInThailand,
            application.CurrentVisaType, application.CurrentVisaExpiry is DateOnly visa ? GymClock.DateText(visa) : null, application.Comments,
            application.ProgramName, application.ProgramNameTh, application.SessionsPerWeek, application.DurationDays, application.Price, application.AmountPaid,
            application.PaymentId, application.Source, application.ProgramStart is DateOnly start ? GymClock.DateText(start) : null,
            application.ProgramEnd is DateOnly end ? GymClock.DateText(end) : null, application.AccessToken,
            DtvRules.DisclaimerEn, DtvRules.DisclaimerTh, events, documents, checklist.Select(MapItem).ToList());
    }

    private async Task<DtvApplication> OwnAsync(Guid gymId, Guid id, CancellationToken ct) =>
        await ops.Db.DtvApplications.FirstOrDefaultAsync(a => a.Id == id && a.GymId == gymId, ct)
        ?? throw new AppException("not_found", "Application not found.", 404);

    private async Task<Gym> GymAsync(string slug, CancellationToken ct) =>
        await ops.Db.Gyms.FirstOrDefaultAsync(g => g.Slug == slug && g.IsActive, ct)
        ?? throw new AppException("not_found", "Gym not found.", 404);

    private static DtvSettingsDto MapSettings(Gym gym) => new(
        gym.SatCertified, gym.SatCertificateNumber, gym.OfferDtvPrograms, DtvRules.CanOffer(gym.SatCertified, gym.SatCertificateNumber),
        gym.LegalName, gym.SignatoryName, gym.DtvTurnaroundEn, gym.DtvTurnaroundTh, gym.DtvRefundEn, gym.DtvRefundTh,
        gym.PassportRetentionDays, DtvRules.DisclaimerEn, DtvRules.DisclaimerTh, DtvRules.UnverifiedEn, DtvRules.UnverifiedTh);

    private static DtvChecklistDto MapItem(DtvChecklistItem item) => new(
        item.Id, item.EmbassyCode, item.TitleEn, item.TitleTh, item.Verified,
        item.LastReviewed is DateOnly day ? GymClock.DateText(day) : null, item.SourceUrl, DtvRules.UnverifiedEn, DtvRules.UnverifiedTh);

    private static DtvPublicDto EmptyPublic() => new(false, DtvRules.DisclaimerEn, DtvRules.DisclaimerTh, DtvRules.UnverifiedEn, DtvRules.UnverifiedTh, null, null, null, null, [], DtvRules.Embassies.ToList());

    private static DateOnly ParseDate(string? value, string code)
    {
        if (!DateOnly.TryParse(value, out var date))
            throw new AppException(code, "A date is missing or not yyyy-mm-dd.");
        return date;
    }

    private static string? Blank(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
