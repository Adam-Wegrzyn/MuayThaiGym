namespace GymDesk.Application;

public record DtvSettingsDto(
    bool SatCertified,
    string? SatCertificateNumber,
    bool OfferDtvPrograms,
    bool CanOffer,
    string? LegalName,
    string? SignatoryName,
    string? DtvTurnaroundEn,
    string? DtvTurnaroundTh,
    string? DtvRefundEn,
    string? DtvRefundTh,
    int PassportRetentionDays,
    string DisclaimerEn,
    string DisclaimerTh,
    string UnverifiedEn,
    string UnverifiedTh);

public record DtvSettingsUpdate(
    bool SatCertified,
    string? SatCertificateNumber,
    bool OfferDtvPrograms,
    string? LegalName,
    string? SignatoryName,
    string? DtvTurnaroundEn,
    string? DtvTurnaroundTh,
    string? DtvRefundEn,
    string? DtvRefundTh,
    int PassportRetentionDays);

public record DtvPublicDto(
    bool Offered,
    string DisclaimerEn,
    string DisclaimerTh,
    string UnverifiedEn,
    string UnverifiedTh,
    string? TurnaroundEn,
    string? TurnaroundTh,
    string? RefundEn,
    string? RefundTh,
    List<DtvProgramDto> Programs,
    List<string> Embassies);

public record DtvProgramDto(Guid Id, string Name, string NameTh, int? DurationDays, int? SessionsPerWeek, decimal PublicPrice);

public record DtvIntakeRequest(
    string FirstName,
    string LastName,
    string Email,
    string Phone,
    string CountryOfOrigin,
    string Nationality,
    string DateOfBirth,
    string PassportNumber,
    string PassportExpiry,
    string HomeAddress,
    string PlannedArrival,
    string EmbassyCode,
    bool CurrentlyInThailand,
    string? CurrentVisaType,
    string? CurrentVisaExpiry,
    string? Comments,
    bool TermsAccepted,
    Guid PackageId,
    string? Source);

public record DtvCreatedDto(Guid Id, string Token, string Status, decimal AmountDue, Guid? PaymentId, string? PromptPayPayload);

public record DtvListItemDto(Guid Id, string Name, string Status, string ProgramName, string EmbassyCode, decimal Price, decimal AmountPaid, string ReferenceNumber, string? Source);

public record DtvEventDto(string? FromStatus, string ToStatus, string? Note, string Actor, DateTime AtUtc);

public record DtvDocumentDto(Guid Id, string Kind, int Version, string FileName, DateTime AtUtc);

public record DtvChecklistDto(Guid Id, string EmbassyCode, string TitleEn, string TitleTh, bool Verified, string? LastReviewed, string? SourceUrl, string UnverifiedEn, string UnverifiedTh);

public record DtvDetailDto(
    Guid Id,
    string Status,
    string ReferenceNumber,
    string FirstName,
    string LastName,
    string Email,
    string Phone,
    string CountryOfOrigin,
    string Nationality,
    string DateOfBirth,
    string PassportNumber,
    string PassportExpiry,
    bool HasPassportPhoto,
    string HomeAddress,
    string PlannedArrival,
    string EmbassyCode,
    bool CurrentlyInThailand,
    string? CurrentVisaType,
    string? CurrentVisaExpiry,
    string? Comments,
    string ProgramName,
    string ProgramNameTh,
    int? SessionsPerWeek,
    int? DurationDays,
    decimal Price,
    decimal AmountPaid,
    Guid? PaymentId,
    string? Source,
    string? ProgramStart,
    string? ProgramEnd,
    string Token,
    string DisclaimerEn,
    string DisclaimerTh,
    List<DtvEventDto> Timeline,
    List<DtvDocumentDto> Documents,
    List<DtvChecklistDto> Checklist);

public record DtvStatusChange(string Status, string? Note);

public record DtvStudentReport(string Status);

public record DtvSummaryDto(List<DtvCountDto> ByStatus, decimal Revenue, List<DtvSourceDto> Sources);

public record DtvCountDto(string Status, int Count);

public record DtvSourceDto(string Source, int Started, int Submitted, int Paid);

public record DtvChecklistUpdate(string TitleEn, string TitleTh, bool Verified, string? LastReviewed, string? SourceUrl);

public interface IDtvService
{
    Task<DtvSettingsDto> SettingsAsync(CancellationToken ct);
    Task<DtvSettingsDto> SaveSettingsAsync(DtvSettingsUpdate request, CancellationToken ct);
    Task<DtvPublicDto> PublicAsync(string slug, CancellationToken ct);
    Task StartAsync(string slug, string? source, CancellationToken ct);
    Task<DtvCreatedDto> SubmitAsync(string slug, DtvIntakeRequest request, CancellationToken ct);
    Task AttachPassportAsync(string slug, Guid id, Stream content, string fileName, string contentType, CancellationToken ct);
    Task<List<DtvListItemDto>> ListAsync(string? status, CancellationToken ct);
    Task<DtvDetailDto> GetAsync(Guid id, CancellationToken ct);
    Task<DtvDetailDto> ChangeStatusAsync(Guid id, string status, string? note, CancellationToken ct);
    Task<DtvDetailDto> IssueAsync(Guid id, CancellationToken ct);
    Task DeletePassportAsync(Guid id, CancellationToken ct);
    Task<DtvDetailDto> PublicStatusAsync(string slug, string token, CancellationToken ct);
    Task<DtvDetailDto> StudentReportAsync(string slug, string token, string status, CancellationToken ct);
    Task<(byte[] Bytes, string FileName)?> DownloadOwnedAsync(Guid documentId, CancellationToken ct);
    Task<(byte[] Bytes, string FileName)?> DownloadForStudentAsync(string slug, string token, Guid documentId, CancellationToken ct);
    Task<DtvSummaryDto> SummaryAsync(CancellationToken ct);
    Task NotePaidAsync(Guid paymentId, CancellationToken ct);
    Task<List<DtvChecklistDto>> ChecklistAsync(CancellationToken ct);
    Task<DtvChecklistDto> SaveChecklistAsync(Guid id, DtvChecklistUpdate request, CancellationToken ct);
}
