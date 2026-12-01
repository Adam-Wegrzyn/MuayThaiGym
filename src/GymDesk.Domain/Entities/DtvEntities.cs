using GymDesk.Domain.Common;
using GymDesk.Domain.Enums;

namespace GymDesk.Domain.Entities;

public class DtvApplication : Entity
{
    public Guid GymId { get; set; }
    public DtvStatus Status { get; set; } = DtvStatus.Submitted;
    public string FirstName { get; set; } = "";
    public string LastName { get; set; } = "";
    public string Email { get; set; } = "";
    public string Phone { get; set; } = "";
    public string CountryOfOrigin { get; set; } = "";
    public string Nationality { get; set; } = "";
    public DateOnly DateOfBirth { get; set; }
    public string PassportNumber { get; set; } = "";
    public DateOnly PassportExpiry { get; set; }
    public string? PassportPhotoKey { get; set; }
    public string HomeAddress { get; set; } = "";
    public DateOnly PlannedArrival { get; set; }
    public string EmbassyCode { get; set; } = "generic";
    public bool CurrentlyInThailand { get; set; }
    public string? CurrentVisaType { get; set; }
    public DateOnly? CurrentVisaExpiry { get; set; }
    public string? Comments { get; set; }
    public DateTime TermsAcceptedAtUtc { get; set; }
    public string? Source { get; set; }
    public Guid? PackageId { get; set; }
    public string ProgramName { get; set; } = "";
    public string ProgramNameTh { get; set; } = "";
    public int? SessionsPerWeek { get; set; }
    public int? DurationDays { get; set; }
    public decimal Price { get; set; }
    public decimal AmountPaid { get; set; }
    public Guid? PaymentId { get; set; }
    public string AccessToken { get; set; } = "";
    public string ReferenceNumber { get; set; } = "";
    public DateOnly? ProgramStart { get; set; }
    public DateOnly? ProgramEnd { get; set; }
    public DateTime? PassportDeletedAtUtc { get; set; }
}

public class DtvEvent : Entity
{
    public Guid GymId { get; set; }
    public Guid ApplicationId { get; set; }
    public string? FromStatus { get; set; }
    public string ToStatus { get; set; } = "";
    public string? Note { get; set; }
    public string Actor { get; set; } = "owner";
}

public class DtvDocument : Entity
{
    public Guid GymId { get; set; }
    public Guid ApplicationId { get; set; }
    public string Kind { get; set; } = "";
    public int Version { get; set; } = 1;
    public string? StorageKey { get; set; }
    public string FileName { get; set; } = "";
    public string Body { get; set; } = "";
}

public class DtvChecklistItem : Entity
{
    public string EmbassyCode { get; set; } = "generic";
    public int SortOrder { get; set; }
    public string TitleEn { get; set; } = "";
    public string TitleTh { get; set; } = "";
    public bool Verified { get; set; }
    public DateOnly? LastReviewed { get; set; }
    public string? SourceUrl { get; set; }
}

public class DtvAudit : Entity
{
    public Guid GymId { get; set; }
    public Guid? ApplicationId { get; set; }
    public string Action { get; set; } = "";
    public string? ActorUserId { get; set; }
}

public class DtvFunnelEvent : Entity
{
    public Guid GymId { get; set; }
    public string Source { get; set; } = "direct";
    public string Step { get; set; } = "started";
}
