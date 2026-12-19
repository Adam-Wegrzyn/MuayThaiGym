using GymDesk.Domain.Common;
using GymDesk.Domain.Enums;

namespace GymDesk.Domain.Entities;

public class Gym : Entity
{
    public string Name { get; set; } = "";
    public string Slug { get; set; } = "";
    public string TimeZoneId { get; set; } = "Asia/Bangkok";
    public string Currency { get; set; } = "THB";
    public string? TaglineTh { get; set; }
    public string? TaglineEn { get; set; }
    public string? Address { get; set; }
    public string? Phone { get; set; }
    public string? LineId { get; set; }
    public string? Email { get; set; }
    public string? PromptPayId { get; set; }
    public PromptPayIdType PromptPayIdType { get; set; } = PromptPayIdType.Mobile;
    public string MerchantName { get; set; } = "";
    public string City { get; set; } = "Bangkok";
    public int CancellationNoticeHours { get; set; } = 24;
    public bool NoShowCountsAsUsed { get; set; } = true;
    public bool LateCancelCountsAsUsed { get; set; } = true;
    public decimal PrivateSessionPrice { get; set; }
    public string DefaultLanguage { get; set; } = "th";
    public bool IsActive { get; set; } = true;
    public bool SatCertified { get; set; }
    public string? SatCertificateNumber { get; set; }
    public string? SatCertificateKey { get; set; }
    public bool OfferDtvPrograms { get; set; }
    public string? LegalName { get; set; }
    public string? SignatoryName { get; set; }
    public string? LogoKey { get; set; }
    public string? SignatureKey { get; set; }
    public string? DtvTurnaroundEn { get; set; }
    public string? DtvTurnaroundTh { get; set; }
    public string? DtvRefundEn { get; set; }
    public string? DtvRefundTh { get; set; }
    public int PassportRetentionDays { get; set; } = 90;
    public string? PublicRefundEn { get; set; }
    public string? PublicRefundTh { get; set; }
}

public class Trainer : Entity
{
    public Guid GymId { get; set; }
    public string? UserId { get; set; }
    public string DisplayName { get; set; } = "";
    public string? DisplayNameTh { get; set; }
    public string? Bio { get; set; }
    public string? Phone { get; set; }
    public string? LineId { get; set; }
    public string Color { get; set; } = "#D83A2E";
    public bool IsActive { get; set; } = true;
}

public class Student : Entity
{
    public Guid GymId { get; set; }
    public string? UserId { get; set; }
    public string DisplayName { get; set; } = "";
    public string? Phone { get; set; }
    public string? LineId { get; set; }
    /// <summary>LINE Messaging API user id, set when the student links the gym bot later.</summary>
    public string? LineUserId { get; set; }
    public string? Email { get; set; }
    public Guid? PriceTierId { get; set; }
    public string? Notes { get; set; }
    public string PassToken { get; set; } = "";
    public bool IsActive { get; set; } = true;
}

public class PriceTier : Entity
{
    public Guid GymId { get; set; }
    public string Name { get; set; } = "";
    public string? NameTh { get; set; }
    public bool IsHidden { get; set; } = true;
    public bool IsActive { get; set; } = true;
    public int SortOrder { get; set; }
}

public class DiscountCode : Entity
{
    public Guid GymId { get; set; }
    public string Code { get; set; } = "";
    public Guid PriceTierId { get; set; }
    public DateTime? ExpiresAtUtc { get; set; }
    public bool IsActive { get; set; } = true;
}

public class Package : Entity
{
    public Guid GymId { get; set; }
    public string Name { get; set; } = "";
    public string NameTh { get; set; } = "";
    public string? Description { get; set; }
    public string? DescriptionTh { get; set; }
    public PackageKind Kind { get; set; }
    public int? SessionCount { get; set; }
    public int? DurationDays { get; set; }
    public bool IncludesAccommodation { get; set; }
    public decimal PublicPrice { get; set; }
    public bool IsActive { get; set; } = true;
    public int SortOrder { get; set; }
    public bool DtvEligible { get; set; }
    public int? SessionsPerWeek { get; set; }
    public List<PackageTierPrice> TierPrices { get; set; } = [];
}

public class PackageTierPrice : Entity
{
    public Guid GymId { get; set; }
    public Guid PackageId { get; set; }
    public Guid PriceTierId { get; set; }
    public PricingMode Mode { get; set; }
    public decimal Amount { get; set; }
}

public class Room : Entity
{
    public Guid GymId { get; set; }
    public string Name { get; set; } = "";
    public string? NameTh { get; set; }
    public RoomType Type { get; set; }
    public decimal PublicPricePerNight { get; set; }
    public decimal PublicPricePerWeek { get; set; }
    public decimal PublicPricePerMonth { get; set; }
    public bool IsActive { get; set; } = true;
    public int SortOrder { get; set; }
    /// <summary>How many people can stay on the same nights. A private room is 1. A dorm is the bed count.</summary>
    public int Capacity { get; set; } = 1;
    public List<RoomTierPrice> TierPrices { get; set; } = [];
}

public class RoomTierPrice : Entity
{
    public Guid GymId { get; set; }
    public Guid RoomId { get; set; }
    public Guid PriceTierId { get; set; }
    public RatePeriod Period { get; set; }
    public PricingMode Mode { get; set; }
    public decimal Amount { get; set; }
}

public class ClassTemplate : Entity
{
    public Guid GymId { get; set; }
    public string Name { get; set; } = "";
    public string NameTh { get; set; } = "";
    public DayOfWeek DayOfWeek { get; set; }
    public TimeOnly LocalStartTime { get; set; }
    public int DurationMinutes { get; set; } = 60;
    public int Capacity { get; set; }
    public Guid? TrainerId { get; set; }
    public bool IsActive { get; set; } = true;
}

public class ClosedDay : Entity
{
    public Guid GymId { get; set; }
    public DateOnly Date { get; set; }
    public string? Reason { get; set; }
}

public class ClassSession : Entity
{
    public Guid GymId { get; set; }
    public Guid ClassTemplateId { get; set; }
    public DateTime StartsAtUtc { get; set; }
    public DateTime EndsAtUtc { get; set; }
    public int Capacity { get; set; }
    public Guid? TrainerId { get; set; }
    public ClassSessionStatus Status { get; set; } = ClassSessionStatus.Scheduled;
}

public class PrivateSlot : Entity
{
    public Guid GymId { get; set; }
    public Guid TrainerId { get; set; }
    public DateTime StartsAtUtc { get; set; }
    public DateTime EndsAtUtc { get; set; }
    public PrivateSlotStatus Status { get; set; } = PrivateSlotStatus.Open;
    public Guid? StudentId { get; set; }
    public Guid? BookingId { get; set; }
    public string? CancellationReason { get; set; }
    public string? CancelledByRole { get; set; }
    public DateTime? CancelledAtUtc { get; set; }
}

public class StudentPackage : Entity
{
    public Guid GymId { get; set; }
    public Guid StudentId { get; set; }
    public Guid PackageId { get; set; }
    public string PackageName { get; set; } = "";
    public string PackageNameTh { get; set; } = "";
    public PackageKind PackageKind { get; set; }
    public Guid? PriceTierId { get; set; }
    public string TierName { get; set; } = "Public";
    public string? DiscountCode { get; set; }
    public decimal PublicPrice { get; set; }
    public decimal Price { get; set; }
    public int? SessionsTotal { get; set; }
    public int? SessionsRemaining { get; set; }
    public DateOnly StartsOn { get; set; }
    public DateOnly? ExpiresOn { get; set; }
    public bool IncludesAccommodation { get; set; }
    public StudentPackageStatus Status { get; set; } = StudentPackageStatus.Active;
    public string? Source { get; set; }
    public PaymentStatus PaymentStatus { get; set; } = PaymentStatus.Unpaid;
    public decimal AmountPaid { get; set; }
}

public class RoomBooking : Entity
{
    public Guid GymId { get; set; }
    public Guid RoomId { get; set; }
    public Guid StudentId { get; set; }
    public Guid? StudentPackageId { get; set; }
    public DateOnly CheckInDate { get; set; }
    public DateOnly CheckOutDate { get; set; }
    public RoomBookingStatus Status { get; set; } = RoomBookingStatus.Reserved;
    public RatePeriod Period { get; set; }
    public decimal Price { get; set; }
    public Guid? PriceTierId { get; set; }
    public string TierName { get; set; } = "Public";
    public bool IncludedInPackage { get; set; }
    public PaymentStatus PaymentStatus { get; set; } = PaymentStatus.Unpaid;
    public string? Source { get; set; }
}

public class Booking : Entity
{
    public Guid GymId { get; set; }
    public Guid? StudentId { get; set; }
    public BookingKind Kind { get; set; }
    public Guid? ClassSessionId { get; set; }
    public Guid? PrivateSlotId { get; set; }
    public Guid? StudentPackageId { get; set; }
    public BookingStatus Status { get; set; } = BookingStatus.Confirmed;
    public PaymentStatus PaymentStatus { get; set; } = PaymentStatus.Unpaid;
    public decimal AmountDue { get; set; }
    public decimal AmountPaid { get; set; }
    public string? Source { get; set; }
    public string? GuestName { get; set; }
    public string? GuestPhone { get; set; }
    public string? Description { get; set; }
    public string? CancellationReason { get; set; }
    public DateTime? CancelledAtUtc { get; set; }
    public bool SessionConsumed { get; set; }
}

public class Attendance : Entity
{
    public Guid GymId { get; set; }
    public Guid BookingId { get; set; }
    public Guid StudentId { get; set; }
    public DateTime CheckedInAtUtc { get; set; }
    public string? CheckedInByUserId { get; set; }
    public bool SessionDeducted { get; set; }
    public Guid? StudentPackageId { get; set; }
}

public class Payment : Entity
{
    public Guid GymId { get; set; }
    public Guid? BookingId { get; set; }
    public Guid? StudentPackageId { get; set; }
    public Guid? RoomBookingId { get; set; }
    public Guid? StudentId { get; set; }
    public string? Description { get; set; }
    public decimal Amount { get; set; }
    public PaymentMethod Method { get; set; } = PaymentMethod.PromptPay;
    public PaymentRecordStatus Status { get; set; } = PaymentRecordStatus.Pending;
    public DateTime? PaidAtUtc { get; set; }
    public string? MarkedByUserId { get; set; }
    public string? SlipPhotoKey { get; set; }
    public string? PromptPayPayload { get; set; }
    public string? ExternalReference { get; set; }
    public string? Gateway { get; set; }
    public Guid? PriceTierId { get; set; }
    public string TierName { get; set; } = "Public";
    public string? Notes { get; set; }
}

public class AppNotification : Entity
{
    public Guid GymId { get; set; }
    public string? UserId { get; set; }
    public Guid? StudentId { get; set; }
    public NotificationChannel Channel { get; set; } = NotificationChannel.InApp;
    public NotificationType Type { get; set; }
    public string TitleTh { get; set; } = "";
    public string TitleEn { get; set; } = "";
    public string BodyTh { get; set; } = "";
    public string BodyEn { get; set; } = "";
    public bool IsRead { get; set; }
    public string? PayloadJson { get; set; }
}
