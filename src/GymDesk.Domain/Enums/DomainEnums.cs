namespace GymDesk.Domain.Enums;

public static class Roles
{
    public const string Owner = "Owner";
    public const string Trainer = "Trainer";
    public const string Student = "Student";
    public const string PlatformAdmin = "PlatformAdmin";
}

public enum PromptPayIdType
{
    Mobile,
    NationalId,
    EWallet
}

public enum PackageKind
{
    DropIn,
    Sessions,
    Weekly,
    Monthly,
    MultiMonth
}

public enum PricingMode
{
    FixedPrice,
    PercentOff
}

public enum RoomType
{
    Private,
    Shared,
    Dorm
}

public enum RatePeriod
{
    Night,
    Week,
    Month
}

public enum ClassSessionStatus
{
    Scheduled,
    Cancelled
}

public enum PrivateSlotStatus
{
    Open,
    Requested,
    Accepted,
    Declined,
    Cancelled,
    Completed
}

public enum BookingKind
{
    Class,
    Private,
    WalkIn
}

public enum BookingStatus
{
    Pending,
    Confirmed,
    Cancelled,
    Completed,
    NoShow
}

public enum PaymentStatus
{
    Unpaid,
    Paid,
    PartiallyPaid,
    Refunded
}

public enum PaymentMethod
{
    Cash,
    PromptPay,
    Gateway
}

public enum PaymentRecordStatus
{
    Pending,
    Paid,
    Refunded,
    Failed
}

public enum StudentPackageStatus
{
    Active,
    Expired,
    Exhausted,
    Cancelled
}

public enum RoomBookingStatus
{
    Reserved,
    CheckedIn,
    CheckedOut,
    Cancelled
}

public enum DtvStatus
{
    Submitted,
    PaymentPending,
    Paid,
    DocumentsInProgress,
    LetterIssued,
    ExtraDocumentsRequested,
    AppliedAtEmbassy,
    Approved,
    Refused,
    Arrived,
    Cancelled
}

public enum NotificationChannel
{
    InApp,
    Email,
    Line
}

public enum NotificationType
{
    BookingConfirmed,
    PrivateAccepted,
    PrivateDeclined,
    Cancelled,
    ExpiryReminder,
    PaymentReceived
}
