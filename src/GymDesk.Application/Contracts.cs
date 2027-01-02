namespace GymDesk.Application;

public interface ICurrentUser
{
    string? UserId { get; }
    Guid? GymId { get; }
    string? Role { get; }
    Guid? StudentId { get; }
    Guid? TrainerId { get; }
    string? DisplayName { get; }
    bool IsOwner { get; }
    bool IsTrainer { get; }
    bool IsStaff { get; }
    bool IsStudent { get; }
}

public record StoredFile(string Key, string ContentType);

public interface IFileStorage
{
    Task<StoredFile> SaveAsync(Stream content, string fileName, string contentType, CancellationToken ct);
    Task<(Stream Stream, string ContentType)?> OpenReadAsync(string key, CancellationToken ct);
}

public interface IEmailSender
{
    Task SendAsync(string to, string subject, string body, CancellationToken ct);
}

public interface ILineMessagingClient
{
    Task PushAsync(string lineUserId, string text, CancellationToken ct);
}

public record AuthResponse(
    string Token,
    string Role,
    string DisplayName,
    Guid? GymId,
    string? GymSlug,
    string PreferredLanguage,
    Guid? StudentId,
    Guid? TrainerId);

public record LoginRequest(string Email, string Password);

public record ChangePasswordRequest(string CurrentPassword, string NewPassword);

public record OwnerDto(string Id, string DisplayName, string Email);

public record OwnerWriteRequest(string DisplayName, string Email, string Password);

public record RegisterRequest(
    string GymSlug,
    string DisplayName,
    string Email,
    string Password,
    string? Phone,
    string? LineId);

public record GymPublicDto(
    string Name,
    string Slug,
    string? TaglineTh,
    string? TaglineEn,
    string? Address,
    string? Phone,
    string? LineId,
    string? Email,
    string Currency,
    string TimeZoneId);

public record PublicClassDto(
    Guid Id,
    string Name,
    string NameTh,
    string Date,
    string StartTime,
    string EndTime,
    int Capacity,
    int Booked,
    int SpotsLeft,
    string? TrainerName,
    string Status,
    bool Started);

public record PublicTrainerDto(Guid Id, string DisplayName, string? DisplayNameTh, string? Bio, string Color);

public record PublicSlotDto(
    Guid Id,
    Guid TrainerId,
    string TrainerName,
    string Date,
    string StartTime,
    string EndTime);

public record PassLookupDto(string PassToken);

public record PassLookupRequest(string? Phone);

public record PublicHomeDto(
    GymPublicDto Gym,
    List<PublicClassDto> Upcoming,
    List<PublicPackageDto> Packages,
    List<PublicRoomDto> Rooms,
    List<PublicTrainerDto> Trainers,
    List<PublicSlotDto> Slots,
    List<string> ClosedDays);

public record ClassBookRequest(
    Guid ClassSessionId,
    Guid? StudentId,
    string? DisplayName,
    string? Phone,
    string? LineId,
    string? Email,
    string? Source,
    bool WalkIn,
    bool CheckInNow,
    bool MarkPaid,
    string? Method);

public record PrivateBookRequest(
    Guid SlotId,
    Guid? StudentId,
    string? DisplayName,
    string? Phone,
    string? LineId,
    string? Email,
    string? Source);

public record CreateSlotRequest(Guid? TrainerId, string Date, string StartTime, int DurationMinutes);

public record ReasonRequest(string? Reason);

public record PackagePurchaseRequest(
    Guid? StudentId,
    string? DisplayName,
    string? Phone,
    string? LineId,
    string? Email,
    Guid PackageId,
    string? DiscountCode,
    bool UseProfileTier,
    Guid? RoomId,
    string? CheckIn,
    string? CheckOut,
    string? Source,
    bool MarkPaid,
    string? Method);

public record RoomBookRequest(
    Guid RoomId,
    Guid? StudentId,
    string? DisplayName,
    string? Phone,
    string? LineId,
    string? Email,
    string? CheckIn,
    string? CheckOut,
    string Period,
    string? Source,
    bool MarkPaid,
    string? Method);

public record CheckoutDto(
    Guid? BookingId,
    Guid? StudentPackageId,
    Guid? RoomBookingId,
    Guid? PaymentId,
    string PassToken,
    decimal AmountDue,
    string? PromptPayPayload,
    string Status);

public record TierRevenueDto(string TierName, decimal Amount);

public record TodayRosterDto(
    Guid BookingId,
    Guid? StudentId,
    string Name,
    bool CheckedIn,
    string PaymentStatus,
    decimal AmountDue,
    Guid? PaymentId,
    int? SessionsRemaining,
    string? PackageNameTh);

public record TodayClassDto(
    Guid SessionId,
    string Name,
    string NameTh,
    string StartTime,
    string EndTime,
    int Capacity,
    int Booked,
    string? TrainerName,
    List<TodayRosterDto> Roster,
    string Date);

public record ClassBookingDto(
    Guid BookingId,
    string StudentName,
    string ClassName,
    string ClassNameTh,
    string Date,
    string StartTime,
    string PaymentStatus,
    decimal AmountDue);

public record TodayPrivateDto(
    Guid SlotId,
    Guid? BookingId,
    string TrainerName,
    Guid TrainerId,
    string StartTime,
    string EndTime,
    string Status,
    string? StudentName,
    Guid? PaymentId,
    decimal AmountDue);

public record ExpiringPassDto(
    Guid StudentPackageId,
    Guid StudentId,
    string StudentName,
    string PackageNameTh,
    string? ExpiresOn,
    int? SessionsRemaining,
    string Kind,
    string? PackageName = null);

public record UnpaidDto(
    Guid PaymentId,
    Guid? StudentId,
    string StudentName,
    string Description,
    decimal Amount,
    Guid? RoomBookingId,
    Guid? BookingId);

public record RoomDayDto(
    Guid RoomId,
    string Name,
    string? NameTh,
    string Type,
    string State,
    string? GuestName,
    string? Until,
    Guid? StayId,
    string? CheckIn,
    decimal? Price,
    string? PaymentStatus);

public record MonthWeekDto(int From, int To, decimal Amount);

public record MonthSliceDto(string Key, decimal Amount);

public record MonthPaymentDto(
    Guid PaymentId,
    Guid? StudentId,
    string StudentName,
    string Description,
    string DescriptionTh,
    decimal Amount,
    string Status,
    string Method,
    string Bucket,
    string TierName,
    string Date);

public record MonthReportDto(
    int Year,
    int Month,
    decimal Received,
    decimal Open,
    List<MonthWeekDto> Weeks,
    List<MonthSliceDto> Products,
    List<TierRevenueDto> Tiers,
    List<MonthSliceDto> Methods,
    List<MonthPaymentDto> Payments);

public record TodayDto(
    string Date,
    string DateLabel,
    string WeekdayTh,
    string WeekdayEn,
    bool GymClosed,
    decimal MonthRevenue,
    List<TierRevenueDto> RevenueByTier,
    List<TodayClassDto> Classes,
    List<TodayPrivateDto> Privates,
    List<ExpiringPassDto> Expiring,
    List<UnpaidDto> Unpaid,
    List<RoomDayDto> Rooms,
    List<ClassBookingDto> ClassBookings);

public record ScheduleClassDto(
    Guid Id,
    string Date,
    string StartTime,
    string EndTime,
    string Name,
    string NameTh,
    string Status,
    int Capacity,
    int Booked,
    int SpotsLeft,
    string? TrainerName,
    Guid? TrainerId,
    List<string> Guests,
    bool Started);

public record SchedulePrivateDto(
    Guid Id,
    string Date,
    string StartTime,
    string EndTime,
    string Status,
    string TrainerName,
    Guid TrainerId,
    string? StudentName,
    Guid? BookingId);

public record ScheduleRoomDto(
    Guid Id,
    Guid RoomId,
    string RoomName,
    string? RoomNameTh,
    string Type,
    string CheckIn,
    string CheckOut,
    string Status,
    string GuestName);

public record ScheduleDto(
    string From,
    string To,
    List<ScheduleClassDto> Classes,
    List<SchedulePrivateDto> Privates,
    List<ScheduleRoomDto> Rooms);

public record ClassTemplateDto(
    Guid Id,
    string Name,
    string NameTh,
    int DayOfWeek,
    string LocalStartTime,
    int DurationMinutes,
    int Capacity,
    Guid? TrainerId,
    string? TrainerName,
    bool IsActive);

public record TemplateWriteRequest(
    string Name,
    string NameTh,
    int DayOfWeek,
    string LocalStartTime,
    int DurationMinutes,
    int Capacity,
    Guid? TrainerId,
    bool IsActive);

public record ClosedDayDto(Guid Id, string Date, string? Reason);
public record ClosedDayWrite(string Date, string? Reason);
public record GenerateRequest(int Days);

public record PassItemDto(
    Guid Id,
    string Name,
    string NameTh,
    string Kind,
    int? SessionsTotal,
    int? SessionsRemaining,
    string? StartsOn,
    string? ExpiresOn,
    string Status,
    string PaymentStatus,
    decimal Price,
    decimal AmountPaid,
    bool IncludesAccommodation,
    Guid? PaymentId,
    string? Source);

public record UpcomingDto(
    Guid BookingId,
    string Kind,
    string Title,
    string Date,
    string StartTime,
    string Status,
    string PaymentStatus,
    decimal AmountDue,
    Guid? PaymentId,
    bool CheckedIn,
    string? Source);

public record RoomStayDto(
    Guid Id,
    string RoomName,
    string? RoomNameTh,
    string CheckIn,
    string CheckOut,
    string Status,
    decimal Price,
    bool IncludedInPackage);

public record PaymentRowDto(
    Guid Id,
    string? Description,
    decimal Amount,
    string Status,
    string Method,
    string? PromptPayPayload,
    bool HasSlip,
    string TierName);

public record NotificationDto(
    Guid Id,
    string Type,
    string TitleTh,
    string TitleEn,
    string BodyTh,
    string BodyEn,
    bool IsRead,
    DateTime CreatedAtUtc);

public record PassDto(
    Guid StudentId,
    string StudentName,
    string? Phone,
    string? LineId,
    string? Email,
    string? PriceTierName,
    string PassToken,
    List<PassItemDto> Packages,
    List<UpcomingDto> Upcoming,
    List<RoomStayDto> Rooms,
    List<PaymentRowDto> Payments,
    List<NotificationDto> Notifications);

public record StudentListItem(
    Guid Id,
    string DisplayName,
    string? Phone,
    string? LineId,
    string? PriceTierName,
    string? PassSummary,
    string? PackageName = null,
    string? PackageNameTh = null);

public record StudentDetailDto(
    Guid Id,
    string DisplayName,
    string? Phone,
    string? LineId,
    string? Email,
    string? Notes,
    Guid? PriceTierId,
    string? PriceTierName,
    string PassToken,
    PassDto Pass);

public record StudentWriteRequest(
    string DisplayName,
    string? Phone,
    string? LineId,
    string? Email,
    Guid? PriceTierId,
    string? Notes);

public record AssignTierRequest(Guid? PriceTierId);

public record PaymentDto(
    Guid Id,
    Guid? StudentId,
    string? StudentName,
    string? Description,
    decimal Amount,
    string Status,
    string Method,
    string? PromptPayPayload,
    bool HasSlip,
    string TierName,
    decimal ParentDue,
    decimal ParentPaid);

public record MarkPaidRequest(string Method, decimal? Amount);

public record TierPriceDto(Guid PriceTierId, string TierName, string Mode, decimal Amount, decimal ResolvedPrice);

public record PackageStaffDto(
    Guid Id,
    string Name,
    string NameTh,
    string? Description,
    string? DescriptionTh,
    string Kind,
    int? SessionCount,
    int? DurationDays,
    bool IncludesAccommodation,
    decimal PublicPrice,
    bool IsActive,
    int SortOrder,
    bool DtvEligible,
    int? SessionsPerWeek,
    List<TierPriceDto> TierPrices);

public record PackageWriteRequest(
    string Name,
    string NameTh,
    string? Description,
    string? DescriptionTh,
    string Kind,
    int? SessionCount,
    int? DurationDays,
    bool IncludesAccommodation,
    decimal PublicPrice,
    bool IsActive,
    int SortOrder,
    List<TierPriceWrite>? TierPrices,
    bool DtvEligible = false,
    int? SessionsPerWeek = null);

public record TierPriceWrite(Guid PriceTierId, string Mode, decimal Amount);

public record RoomTierDto(Guid PriceTierId, string TierName, string Period, string Mode, decimal Amount, decimal ResolvedPrice);

public record RoomStaffDto(
    Guid Id,
    string Name,
    string? NameTh,
    string Type,
    decimal PublicPricePerNight,
    decimal PublicPricePerWeek,
    decimal PublicPricePerMonth,
    bool IsActive,
    int SortOrder,
    int Capacity,
    List<RoomTierDto> TierPrices);

public record RoomWriteRequest(
    string Name,
    string? NameTh,
    string? Type,
    decimal PublicPricePerNight,
    decimal PublicPricePerWeek,
    decimal PublicPricePerMonth,
    bool IsActive,
    int SortOrder,
    List<RoomTierWrite>? TierPrices,
    int Capacity = 1);

public record RoomTierWrite(Guid PriceTierId, string Period, string Mode, decimal Amount);

public record PriceTierDto(Guid Id, string Name, string? NameTh, bool IsHidden, bool IsActive);
public record PriceTierWrite(string Name, string? NameTh, bool IsHidden);
public record DiscountWrite(string Code, Guid PriceTierId);

public record TrainerDto(
    Guid Id,
    string DisplayName,
    string? DisplayNameTh,
    string? Bio,
    string? Phone,
    string? LineId,
    string? Email,
    string Color,
    bool IsActive);

public record TrainerWriteRequest(
    string DisplayName,
    string? DisplayNameTh,
    string? Bio,
    string? Phone,
    string? LineId,
    string? Email,
    string? Password,
    string? Color,
    bool IsActive);

public record SettingsDto(
    string Name,
    string Slug,
    string? TaglineTh,
    string? TaglineEn,
    string? Address,
    string? Phone,
    string? LineId,
    string? Email,
    string? PromptPayId,
    string PromptPayIdType,
    string MerchantName,
    string City,
    int CancellationNoticeHours,
    bool NoShowCountsAsUsed,
    bool LateCancelCountsAsUsed,
    decimal PrivateSessionPrice,
    string DefaultLanguage,
    string TimeZoneId);

public record SettingsUpdate(
    string Name,
    string? TaglineTh,
    string? TaglineEn,
    string? Address,
    string? Phone,
    string? LineId,
    string? Email,
    string? PromptPayId,
    string PromptPayIdType,
    string MerchantName,
    string City,
    int CancellationNoticeHours,
    bool NoShowCountsAsUsed,
    bool LateCancelCountsAsUsed,
    decimal PrivateSessionPrice,
    string DefaultLanguage);

public interface ITokenIssuer
{
    string Create(string userId, string displayName, string role, string language, Guid? gymId, string? gymSlug, Guid? studentId, Guid? trainerId);
}

public interface IAuthService
{
    Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken ct);
    Task<AuthResponse> RegisterStudentAsync(RegisterRequest request, CancellationToken ct);
    Task<AuthResponse> MeAsync(CancellationToken ct);
    Task ChangePasswordAsync(ChangePasswordRequest request, CancellationToken ct);
}

public interface IPublicService
{
    Task<PublicHomeDto> HomeAsync(string slug, CancellationToken ct);
    Task<List<PublicClassDto>> ClassesAsync(string slug, DateOnly from, DateOnly to, CancellationToken ct);
    Task<List<PublicRoomDto>> RoomsAsync(string slug, DateOnly? checkIn, DateOnly? checkOut, CancellationToken ct);
    Task<PassDto> PassAsync(string slug, string token, CancellationToken ct);
    Task<PassLookupDto> FindPassAsync(string slug, string? phone, CancellationToken ct);
}

public interface IScheduleService
{
    Task<ScheduleDto> GetAsync(DateOnly from, DateOnly to, CancellationToken ct);
    Task GenerateAsync(int days, CancellationToken ct);
    Task<List<ClassTemplateDto>> TemplatesAsync(CancellationToken ct);
    Task<ClassTemplateDto> SaveTemplateAsync(Guid? id, TemplateWriteRequest request, CancellationToken ct);
    Task<List<ClosedDayDto>> ClosedDaysAsync(CancellationToken ct);
    Task<ClosedDayDto> AddClosedDayAsync(ClosedDayWrite request, CancellationToken ct);
    Task RemoveClosedDayAsync(Guid id, CancellationToken ct);
    Task CancelSessionAsync(Guid id, CancellationToken ct);
}

public interface IBookingService
{
    Task<CheckoutDto> BookClassAsync(string? gymSlug, ClassBookRequest request, bool staff, CancellationToken ct);
    Task<CheckoutDto> RequestPrivateAsync(string? gymSlug, PrivateBookRequest request, bool staff, CancellationToken ct);
    Task AcceptPrivateAsync(Guid slotId, CancellationToken ct);
    Task DeclinePrivateAsync(Guid slotId, string? reason, CancellationToken ct);
    Task CancelBookingAsync(Guid bookingId, string? reason, CancellationToken ct);
    Task NoShowAsync(Guid bookingId, CancellationToken ct);
    Task<SchedulePrivateDto> CreateSlotAsync(CreateSlotRequest request, CancellationToken ct);
    Task CancelSlotAsync(Guid slotId, string? reason, CancellationToken ct);
}

public interface IPackageService
{
    Task<List<PackageStaffDto>> ListAsync(CancellationToken ct);
    Task<PackageStaffDto> SaveAsync(Guid? id, PackageWriteRequest request, CancellationToken ct);
    Task<CheckoutDto> PurchaseAsync(string? gymSlug, PackagePurchaseRequest request, bool staff, CancellationToken ct);
    Task<List<PriceTierDto>> TiersAsync(CancellationToken ct);
    Task<PriceTierDto> AddTierAsync(PriceTierWrite request, CancellationToken ct);
    Task AddDiscountAsync(DiscountWrite request, CancellationToken ct);
}

public interface IRoomService
{
    Task<List<RoomStaffDto>> ListAsync(CancellationToken ct);
    Task<RoomStaffDto> SaveAsync(Guid? id, RoomWriteRequest request, CancellationToken ct);
    Task DeleteAsync(Guid id, CancellationToken ct);
    Task<List<ScheduleRoomDto>> OccupancyAsync(DateOnly from, DateOnly to, CancellationToken ct);
    Task<CheckoutDto> BookAsync(RoomBookRequest request, CancellationToken ct);
    Task<CheckoutDto> BookPublicAsync(string slug, RoomBookRequest request, CancellationToken ct);
    Task CancelAsync(Guid roomBookingId, CancellationToken ct);
    Task RemoveUnpaidAsync(Guid paymentId, CancellationToken ct);
}

public interface IStudentService
{
    Task<List<StudentListItem>> SearchAsync(string? query, CancellationToken ct);
    Task<StudentDetailDto> GetAsync(Guid id, CancellationToken ct);
    Task<StudentDetailDto> SaveAsync(Guid? id, StudentWriteRequest request, CancellationToken ct);
    Task AssignTierAsync(Guid id, Guid? priceTierId, CancellationToken ct);
}

public interface IPaymentService
{
    Task<PaymentDto> GetAsync(Guid id, CancellationToken ct);
    Task<PaymentDto> MarkPaidAsync(Guid id, MarkPaidRequest request, CancellationToken ct);
    Task<PaymentDto> AttachSlipAsync(Guid id, Stream content, string fileName, string contentType, CancellationToken ct);
    Task ClearBookAsync(CancellationToken ct);
}

public interface ICheckInService
{
    Task<TodayRosterDto> CheckInAsync(Guid bookingId, CancellationToken ct);
}

public interface IDashboardService
{
    Task<TodayDto> TodayAsync(DateOnly? date, CancellationToken ct);
    Task<MonthReportDto> MonthAsync(int year, int month, CancellationToken ct);
}

public interface IPassService
{
    Task<PassDto> MineAsync(CancellationToken ct);
}

public interface INotificationQuery
{
    Task<List<NotificationDto>> ListAsync(CancellationToken ct);
    Task MarkReadAsync(Guid id, CancellationToken ct);
}

public interface ISettingsService
{
    Task<SettingsDto> GetAsync(CancellationToken ct);
    Task<SettingsDto> UpdateAsync(SettingsUpdate request, CancellationToken ct);
    Task<List<TrainerDto>> TrainersAsync(CancellationToken ct);
    Task<TrainerDto> SaveTrainerAsync(Guid? id, TrainerWriteRequest request, CancellationToken ct);
    Task<List<OwnerDto>> OwnersAsync(CancellationToken ct);
    Task<OwnerDto> AddOwnerAsync(OwnerWriteRequest request, CancellationToken ct);
}
