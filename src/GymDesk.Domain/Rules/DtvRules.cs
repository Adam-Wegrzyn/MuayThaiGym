using GymDesk.Domain.Entities;
using GymDesk.Domain.Enums;

namespace GymDesk.Domain.Rules;

public static class DtvRules
{
    public const string UnverifiedEn = "To be verified - not guaranteed";
    public const string UnverifiedTh = "ยังไม่ได้ตรวจสอบ - ไม่รับประกัน";
    public const string DisclaimerEn = "This information may be incomplete or out of date. It is not 100% guaranteed. Students must check with their embassy and thaievisa.go.th. The visa decision is made by Thai authorities only. The gym only provides training documents.";
    public const string DisclaimerTh = "ข้อมูลนี้อาจไม่ครบหรือไม่เป็นปัจจุบัน และไม่รับประกัน 100% นักเรียนต้องตรวจสอบกับสถานทูตของตนเองและ thaievisa.go.th การตัดสินวีซ่าเป็นของหน่วยงานไทยเท่านั้น ค่ายมวยให้เฉพาะเอกสารการฝึก";

    public static readonly string[] Embassies = ["generic", "london", "los-angeles", "singapore", "paris"];

    public static bool CanOffer(bool satCertified, string? certificateNumber) =>
        satCertified && !string.IsNullOrWhiteSpace(certificateNumber);

    public static bool ConfirmVerified(bool verified, string? sourceUrl, DateOnly? lastReviewed) =>
        verified && !string.IsNullOrWhiteSpace(sourceUrl) && lastReviewed is not null;

    public static IReadOnlyList<string> Validate(DtvIntake intake)
    {
        var errors = new List<string>();
        if (string.IsNullOrWhiteSpace(intake.FirstName)) errors.Add("first_name");
        if (string.IsNullOrWhiteSpace(intake.LastName)) errors.Add("last_name");
        if (string.IsNullOrWhiteSpace(intake.Email) || !intake.Email.Contains('@')) errors.Add("email");
        if (string.IsNullOrWhiteSpace(intake.Phone)) errors.Add("phone");
        if (string.IsNullOrWhiteSpace(intake.CountryOfOrigin)) errors.Add("country");
        if (string.IsNullOrWhiteSpace(intake.Nationality)) errors.Add("nationality");
        if (intake.DateOfBirth == default || intake.DateOfBirth > intake.PlannedArrival) errors.Add("date_of_birth");
        if (string.IsNullOrWhiteSpace(intake.PassportNumber)) errors.Add("passport_number");
        if (intake.PassportExpiry == default) errors.Add("passport_expiry");
        if (string.IsNullOrWhiteSpace(intake.HomeAddress)) errors.Add("address");
        if (intake.PlannedArrival == default) errors.Add("arrival");
        if (string.IsNullOrWhiteSpace(intake.EmbassyCode) || !Embassies.Contains(intake.EmbassyCode)) errors.Add("embassy");
        if (!intake.TermsAccepted) errors.Add("terms");
        if (intake.CurrentlyInThailand && (string.IsNullOrWhiteSpace(intake.CurrentVisaType) || intake.CurrentVisaExpiry is null))
            errors.Add("current_visa");
        if (intake.PassportExpiry != default && intake.PlannedArrival != default && intake.PassportExpiry < intake.PlannedArrival.AddMonths(6))
            errors.Add("passport_window");
        return errors;
    }

    public static bool CanMove(DtvStatus from, DtvStatus to, bool byStudent)
    {
        if (from == to) return false;
        if (byStudent)
        {
            return (from, to) switch
            {
                (DtvStatus.LetterIssued, DtvStatus.AppliedAtEmbassy) => true,
                (DtvStatus.AppliedAtEmbassy, DtvStatus.Approved) => true,
                (DtvStatus.AppliedAtEmbassy, DtvStatus.Refused) => true,
                (DtvStatus.Approved, DtvStatus.Arrived) => true,
                _ => false
            };
        }

        return (from, to) switch
        {
            (DtvStatus.Submitted, DtvStatus.PaymentPending) => true,
            (DtvStatus.Submitted, DtvStatus.Cancelled) => true,
            (DtvStatus.PaymentPending, DtvStatus.Paid) => true,
            (DtvStatus.PaymentPending, DtvStatus.Cancelled) => true,
            (DtvStatus.Paid, DtvStatus.DocumentsInProgress) => true,
            (DtvStatus.Paid, DtvStatus.Cancelled) => true,
            (DtvStatus.DocumentsInProgress, DtvStatus.LetterIssued) => true,
            (DtvStatus.DocumentsInProgress, DtvStatus.ExtraDocumentsRequested) => true,
            (DtvStatus.DocumentsInProgress, DtvStatus.Cancelled) => true,
            (DtvStatus.ExtraDocumentsRequested, DtvStatus.DocumentsInProgress) => true,
            (DtvStatus.LetterIssued, DtvStatus.ExtraDocumentsRequested) => true,
            (DtvStatus.LetterIssued, DtvStatus.Cancelled) => true,
            (DtvStatus.AppliedAtEmbassy, DtvStatus.Cancelled) => true,
            (DtvStatus.Approved, DtvStatus.Cancelled) => true,
            (DtvStatus.Refused, DtvStatus.Cancelled) => true,
            _ => false
        };
    }

    public static DtvLetter MapLetter(DtvApplication application, Gym gym, DateOnly issuedOn) => new(
        application.ReferenceNumber,
        $"{application.FirstName} {application.LastName}".Trim(),
        application.Nationality,
        application.PassportNumber,
        application.ProgramName,
        application.ProgramNameTh,
        application.ProgramStart ?? application.PlannedArrival,
        application.ProgramEnd ?? (application.ProgramStart ?? application.PlannedArrival).AddDays(Math.Max(0, (application.DurationDays ?? 1) - 1)),
        application.SessionsPerWeek,
        application.AmountPaid > 0 ? application.AmountPaid : application.Price,
        gym.SatCertificateNumber ?? "",
        string.IsNullOrWhiteSpace(gym.LegalName) ? gym.Name : gym.LegalName,
        gym.Address ?? "",
        gym.SignatoryName ?? "",
        gym.Phone,
        gym.Email,
        issuedOn);

    public static string LetterText(DtvLetter letter)
    {
        var sessions = letter.SessionsPerWeek is int count ? count.ToString() : "—";
        return string.Join('\n', [
            letter.GymLegalName,
            letter.GymAddress,
            $"Ref {letter.Reference}",
            $"Date {letter.IssuedOn:dd/MM/yyyy}",
            "",
            "Enrollment letter",
            letter.StudentName,
            $"Nationality: {letter.Nationality}",
            $"Passport: {letter.PassportNumber}",
            $"Program: {letter.ProgramName}",
            $"Dates: {letter.Start:dd/MM/yyyy} - {letter.End:dd/MM/yyyy}",
            $"Sessions per week: {sessions}",
            $"Paid: {letter.PricePaid:0} THB",
            $"SAT certificate: {letter.SatNumber}",
            $"Signatory: {letter.Signatory}",
            "",
            DisclaimerEn,
            UnverifiedEn
        ]);
    }

    public static string ReceiptText(DtvLetter letter) =>
        string.Join('\n', [
            letter.GymLegalName,
            $"Receipt {letter.Reference}",
            letter.StudentName,
            letter.ProgramName,
            $"{letter.PricePaid:0} THB",
            letter.IssuedOn.ToString("dd/MM/yyyy"),
            DisclaimerEn,
            UnverifiedEn
        ]);

    public static bool PassportDueForDeletion(DateTime storedAtUtc, int retentionDays, DateTime nowUtc) =>
        retentionDays > 0 && storedAtUtc.AddDays(retentionDays) <= nowUtc;
}

public readonly record struct DtvIntake(
    string FirstName,
    string LastName,
    string Email,
    string Phone,
    string CountryOfOrigin,
    string Nationality,
    DateOnly DateOfBirth,
    string PassportNumber,
    DateOnly PassportExpiry,
    string HomeAddress,
    DateOnly PlannedArrival,
    string EmbassyCode,
    bool CurrentlyInThailand,
    string? CurrentVisaType,
    DateOnly? CurrentVisaExpiry,
    bool TermsAccepted);

public readonly record struct DtvLetter(
    string Reference,
    string StudentName,
    string Nationality,
    string PassportNumber,
    string ProgramName,
    string ProgramNameTh,
    DateOnly Start,
    DateOnly End,
    int? SessionsPerWeek,
    decimal PricePaid,
    string SatNumber,
    string GymLegalName,
    string GymAddress,
    string Signatory,
    string? Phone,
    string? Email,
    DateOnly IssuedOn);
