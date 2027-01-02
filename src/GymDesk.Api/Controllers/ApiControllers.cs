using GymDesk.Application;
using GymDesk.Domain.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymDesk.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(IAuthService auth) : ControllerBase
{
    [HttpPost("login")]
    public Task<AuthResponse> Login(LoginRequest request, CancellationToken ct) => auth.LoginAsync(request, ct);

    [HttpPost("register")]
    public Task<AuthResponse> Register(RegisterRequest request, CancellationToken ct) => auth.RegisterStudentAsync(request, ct);

    [Authorize]
    [HttpGet("me")]
    public Task<AuthResponse> Me(CancellationToken ct) => auth.MeAsync(ct);

    [Authorize]
    [HttpPut("password")]
    public async Task<IActionResult> Password(ChangePasswordRequest request, CancellationToken ct)
    {
        await auth.ChangePasswordAsync(request, ct);
        return NoContent();
    }
}

[ApiController]
[Route("api/public/{slug}")]
public class PublicController(IPublicService catalog, IBookingService bookings, IPackageService packages, IRoomService rooms, IPageService pages) : ControllerBase
{
    [HttpGet]
    public Task<PublicHomeDto> Home(string slug, CancellationToken ct) => catalog.HomeAsync(slug, ct);

    [HttpGet("classes")]
    public Task<List<PublicClassDto>> Classes(string slug, [FromQuery] DateOnly from, [FromQuery] DateOnly to, CancellationToken ct) =>
        catalog.ClassesAsync(slug, from, to, ct);

    [HttpGet("rooms")]
    public Task<List<PublicRoomDto>> Rooms(string slug, [FromQuery] DateOnly? checkIn, [FromQuery] DateOnly? checkOut, CancellationToken ct) =>
        catalog.RoomsAsync(slug, checkIn, checkOut, ct);

    [HttpGet("passes/{token}")]
    public Task<PassDto> Pass(string slug, string token, CancellationToken ct) => catalog.PassAsync(slug, token, ct);

    [HttpPost("passes/lookup")]
    public Task<PassLookupDto> FindPass(string slug, PassLookupRequest request, CancellationToken ct) =>
        catalog.FindPassAsync(slug, request.Phone, ct);

    [HttpPost("class-bookings")]
    public Task<CheckoutDto> BookClass(string slug, ClassBookRequest request, CancellationToken ct) =>
        bookings.BookClassAsync(slug, WithSource(request), false, ct);

    [HttpPost("private-requests")]
    public Task<CheckoutDto> RequestPrivate(string slug, PrivateBookRequest request, CancellationToken ct) =>
        bookings.RequestPrivateAsync(slug, request with { Source = SourceOf(request.Source) }, false, ct);

    [HttpGet("page")]
    public Task<PublicPageDto> Page(string slug, CancellationToken ct) => pages.PublicAsync(slug, ct);

    [HttpPost("room-bookings")]
    public Task<CheckoutDto> BookRoom(string slug, RoomBookRequest request, CancellationToken ct) =>
        rooms.BookPublicAsync(slug, request with { Source = SourceOf(request.Source) }, ct);

    [HttpPost("package-purchases")]
    public Task<CheckoutDto> BuyPackage(string slug, PackagePurchaseRequest request, CancellationToken ct) =>
        packages.PurchaseAsync(slug, request with { Source = SourceOf(request.Source) }, false, ct);

    private ClassBookRequest WithSource(ClassBookRequest request) => request with { Source = SourceOf(request.Source) };

    private string? SourceOf(string? body) => string.IsNullOrWhiteSpace(body) ? Request.Query["src"].ToString() : body;
}

[ApiController]
[Authorize(Policy = "Staff")]
[Route("api/today")]
public class TodayController(IDashboardService dashboard) : ControllerBase
{
    [HttpGet]
    public Task<TodayDto> Get([FromQuery] DateOnly? date, CancellationToken ct) => dashboard.TodayAsync(date, ct);
}

[ApiController]
[Authorize(Policy = "Staff")]
[Route("api/reports")]
public class ReportsController(IDashboardService dashboard) : ControllerBase
{
    [HttpGet("month")]
    public Task<MonthReportDto> Month([FromQuery] int year, [FromQuery] int month, CancellationToken ct) =>
        dashboard.MonthAsync(year, month, ct);
}

[ApiController]
[Authorize(Policy = "Staff")]
[Route("api/schedule")]
public class ScheduleController(IScheduleService schedule) : ControllerBase
{
    [HttpGet]
    public Task<ScheduleDto> Get([FromQuery] DateOnly from, [FromQuery] DateOnly to, CancellationToken ct) => schedule.GetAsync(from, to, ct);

    [Authorize(Roles = "Owner")]
    [HttpPost("generate")]
    public async Task<IActionResult> Generate(GenerateRequest request, CancellationToken ct)
    {
        await schedule.GenerateAsync(request.Days, ct);
        return NoContent();
    }

    [HttpGet("templates")]
    public Task<List<ClassTemplateDto>> Templates(CancellationToken ct) => schedule.TemplatesAsync(ct);

    [Authorize(Roles = "Owner")]
    [HttpPost("templates")]
    public Task<ClassTemplateDto> CreateTemplate(TemplateWriteRequest request, CancellationToken ct) => schedule.SaveTemplateAsync(null, request, ct);

    [Authorize(Roles = "Owner")]
    [HttpPut("templates/{id:guid}")]
    public Task<ClassTemplateDto> UpdateTemplate(Guid id, TemplateWriteRequest request, CancellationToken ct) => schedule.SaveTemplateAsync(id, request, ct);

    [HttpGet("closed-days")]
    public Task<List<ClosedDayDto>> ClosedDays(CancellationToken ct) => schedule.ClosedDaysAsync(ct);

    [Authorize(Roles = "Owner")]
    [HttpPost("closed-days")]
    public Task<ClosedDayDto> AddClosedDay(ClosedDayWrite request, CancellationToken ct) => schedule.AddClosedDayAsync(request, ct);

    [Authorize(Roles = "Owner")]
    [HttpDelete("closed-days/{id:guid}")]
    public async Task<IActionResult> RemoveClosedDay(Guid id, CancellationToken ct)
    {
        await schedule.RemoveClosedDayAsync(id, ct);
        return NoContent();
    }

    [Authorize(Roles = "Owner")]
    [HttpPost("sessions/{id:guid}/cancel")]
    public async Task<IActionResult> CancelSession(Guid id, CancellationToken ct)
    {
        await schedule.CancelSessionAsync(id, ct);
        return NoContent();
    }
}

[ApiController]
[Authorize]
[Route("api/bookings")]
public class BookingsController(IBookingService bookings) : ControllerBase
{
    [HttpPost("classes")]
    public Task<CheckoutDto> BookClass(ClassBookRequest request, CancellationToken ct) =>
        bookings.BookClassAsync(null, request, User.IsInRole("Trainer") || User.IsInRole("Owner"), ct);

    [HttpPost("walk-ins")]
    [Authorize(Policy = "Staff")]
    public Task<CheckoutDto> WalkIn(ClassBookRequest request, CancellationToken ct) =>
        bookings.BookClassAsync(null, request with { WalkIn = true }, true, ct);

    [HttpPost("privates")]
    public Task<CheckoutDto> RequestPrivate(PrivateBookRequest request, CancellationToken ct) =>
        bookings.RequestPrivateAsync(null, request, User.IsInRole("Trainer") || User.IsInRole("Owner"), ct);

    [HttpPost("{id:guid}/cancel")]
    public async Task<IActionResult> Cancel(Guid id, ReasonRequest request, CancellationToken ct)
    {
        await bookings.CancelBookingAsync(id, request.Reason, ct);
        return NoContent();
    }

    [Authorize(Policy = "Staff")]
    [HttpPost("{id:guid}/no-show")]
    public async Task<IActionResult> NoShow(Guid id, CancellationToken ct)
    {
        await bookings.NoShowAsync(id, ct);
        return NoContent();
    }
}

[ApiController]
[Authorize(Policy = "Staff")]
[Route("api/privates")]
public class PrivatesController(IBookingService bookings) : ControllerBase
{
    [HttpPost]
    public Task<SchedulePrivateDto> Create(CreateSlotRequest request, CancellationToken ct) => bookings.CreateSlotAsync(request, ct);

    [HttpPost("{id:guid}/accept")]
    public async Task<IActionResult> Accept(Guid id, CancellationToken ct)
    {
        await bookings.AcceptPrivateAsync(id, ct);
        return NoContent();
    }

    [HttpPost("{id:guid}/decline")]
    public async Task<IActionResult> Decline(Guid id, ReasonRequest request, CancellationToken ct)
    {
        await bookings.DeclinePrivateAsync(id, request.Reason, ct);
        return NoContent();
    }

    [HttpPost("{id:guid}/cancel")]
    public async Task<IActionResult> Cancel(Guid id, ReasonRequest request, CancellationToken ct)
    {
        await bookings.CancelSlotAsync(id, request.Reason, ct);
        return NoContent();
    }
}

[ApiController]
[Authorize]
[Route("api/packages")]
public class PackagesController(IPackageService packages) : ControllerBase
{
    [Authorize(Policy = "Staff")]
    [HttpGet]
    public Task<List<PackageStaffDto>> List(CancellationToken ct) => packages.ListAsync(ct);

    [Authorize(Roles = "Owner")]
    [HttpPost]
    public Task<PackageStaffDto> Create(PackageWriteRequest request, CancellationToken ct) => packages.SaveAsync(null, request, ct);

    [Authorize(Roles = "Owner")]
    [HttpPut("{id:guid}")]
    public Task<PackageStaffDto> Update(Guid id, PackageWriteRequest request, CancellationToken ct) => packages.SaveAsync(id, request, ct);

    [HttpPost("purchase")]
    public Task<CheckoutDto> Purchase(PackagePurchaseRequest request, CancellationToken ct) =>
        packages.PurchaseAsync(null, request, User.IsInRole("Owner") || User.IsInRole("Trainer"), ct);

    [Authorize(Policy = "Staff")]
    [HttpGet("tiers")]
    public Task<List<PriceTierDto>> Tiers(CancellationToken ct) => packages.TiersAsync(ct);

    [Authorize(Roles = "Owner")]
    [HttpPost("tiers")]
    public Task<PriceTierDto> AddTier(PriceTierWrite request, CancellationToken ct) => packages.AddTierAsync(request, ct);

    [Authorize(Roles = "Owner")]
    [HttpPost("discount-codes")]
    public async Task<IActionResult> AddCode(DiscountWrite request, CancellationToken ct)
    {
        await packages.AddDiscountAsync(request, ct);
        return NoContent();
    }
}

[ApiController]
[Authorize(Policy = "Staff")]
[Route("api/rooms")]
public class RoomsController(IRoomService rooms) : ControllerBase
{
    [HttpGet]
    public Task<List<RoomStaffDto>> List(CancellationToken ct) => rooms.ListAsync(ct);

    [Authorize(Roles = "Owner")]
    [HttpPost]
    public Task<RoomStaffDto> Create(RoomWriteRequest request, CancellationToken ct) => rooms.SaveAsync(null, request, ct);

    [Authorize(Roles = "Owner")]
    [HttpPut("{id:guid}")]
    public Task<RoomStaffDto> Update(Guid id, RoomWriteRequest request, CancellationToken ct) => rooms.SaveAsync(id, request, ct);

    [Authorize(Roles = "Owner")]
    [HttpDelete("{id:guid}")]
    public async Task<IActionResult> Delete(Guid id, CancellationToken ct)
    {
        await rooms.DeleteAsync(id, ct);
        return NoContent();
    }

    [HttpGet("occupancy")]
    public Task<List<ScheduleRoomDto>> Occupancy([FromQuery] DateOnly from, [FromQuery] DateOnly to, CancellationToken ct) =>
        rooms.OccupancyAsync(from, to, ct);

    [HttpPost("bookings")]
    public Task<CheckoutDto> Book(RoomBookRequest request, CancellationToken ct) => rooms.BookAsync(request, ct);

    [HttpPost("bookings/{id:guid}/cancel")]
    public async Task<IActionResult> Cancel(Guid id, CancellationToken ct)
    {
        await rooms.CancelAsync(id, ct);
        return NoContent();
    }

    [Authorize(Roles = "Owner")]
    [HttpPost("/api/payments/{id:guid}/remove")]
    public async Task<IActionResult> RemoveUnpaid(Guid id, CancellationToken ct)
    {
        await rooms.RemoveUnpaidAsync(id, ct);
        return NoContent();
    }
}

[ApiController]
[Authorize(Policy = "Staff")]
[Route("api/students")]
public class StudentsController(IStudentService students) : ControllerBase
{
    [HttpGet]
    public Task<List<StudentListItem>> Search([FromQuery] string? q, CancellationToken ct) => students.SearchAsync(q, ct);

    [HttpGet("{id:guid}")]
    public Task<StudentDetailDto> Get(Guid id, CancellationToken ct) => students.GetAsync(id, ct);

    [HttpPost]
    public Task<StudentDetailDto> Create(StudentWriteRequest request, CancellationToken ct) => students.SaveAsync(null, request, ct);

    [HttpPut("{id:guid}")]
    public Task<StudentDetailDto> Update(Guid id, StudentWriteRequest request, CancellationToken ct) => students.SaveAsync(id, request, ct);

    [HttpPut("{id:guid}/tier")]
    public async Task<IActionResult> Tier(Guid id, AssignTierRequest request, CancellationToken ct)
    {
        await students.AssignTierAsync(id, request.PriceTierId, ct);
        return NoContent();
    }
}

[ApiController]
[Authorize]
[Route("api/payments")]
public class PaymentsController(IPaymentService payments) : ControllerBase
{
    [HttpGet("{id:guid}")]
    public Task<PaymentDto> Get(Guid id, CancellationToken ct) => payments.GetAsync(id, ct);

    [Authorize(Roles = "Owner")]
    [HttpPost("clear")]
    public async Task<IActionResult> Clear(CancellationToken ct)
    {
        await payments.ClearBookAsync(ct);
        return NoContent();
    }

    [Authorize(Policy = "Staff")]
    [HttpPost("{id:guid}/mark-paid")]
    public Task<PaymentDto> MarkPaid(Guid id, MarkPaidRequest request, CancellationToken ct) => payments.MarkPaidAsync(id, request, ct);

    [Authorize(Policy = "Staff")]
    [HttpPost("{id:guid}/slip")]
    [RequestSizeLimit(10_000_000)]
    public async Task<PaymentDto> Slip(Guid id, IFormFile file, CancellationToken ct)
    {
        if (file.Length == 0)
            throw new AppException("invalid_file", "Choose a photo.");
        await using var stream = file.OpenReadStream();
        return await payments.AttachSlipAsync(id, stream, file.FileName, file.ContentType, ct);
    }
}

[ApiController]
[Authorize(Policy = "Staff")]
[Route("api/files")]
public class FilesController(IFileStorage storage) : ControllerBase
{
    [HttpGet("{key}")]
    public async Task<IActionResult> Get(string key, CancellationToken ct)
    {
        var opened = await storage.OpenReadAsync(key, ct);
        return opened is null ? NotFound() : File(opened.Value.Stream, opened.Value.ContentType);
    }
}

[ApiController]
[Authorize(Policy = "Staff")]
[Route("api/checkin")]
public class CheckInController(ICheckInService checkIn) : ControllerBase
{
    [HttpPost("{bookingId:guid}")]
    public Task<TodayRosterDto> CheckIn(Guid bookingId, CancellationToken ct) => checkIn.CheckInAsync(bookingId, ct);
}

[ApiController]
[Authorize]
[Route("api/me")]
public class MeController(IPassService passes) : ControllerBase
{
    [HttpGet("pass")]
    public Task<PassDto> Pass(CancellationToken ct) => passes.MineAsync(ct);
}

[ApiController]
[Authorize]
[Route("api/notifications")]
public class NotificationsController(INotificationQuery notifications) : ControllerBase
{
    [HttpGet]
    public Task<List<NotificationDto>> List(CancellationToken ct) => notifications.ListAsync(ct);

    [HttpPost("{id:guid}/read")]
    public async Task<IActionResult> Read(Guid id, CancellationToken ct)
    {
        await notifications.MarkReadAsync(id, ct);
        return NoContent();
    }
}

[ApiController]
[Authorize(Roles = "Owner")]
[Route("api/settings")]
public class SettingsController(ISettingsService settings) : ControllerBase
{
    [HttpGet]
    public Task<SettingsDto> Get(CancellationToken ct) => settings.GetAsync(ct);

    [HttpPut]
    public Task<SettingsDto> Update(SettingsUpdate request, CancellationToken ct) => settings.UpdateAsync(request, ct);

    [HttpGet("owners")]
    public Task<List<OwnerDto>> Owners(CancellationToken ct) => settings.OwnersAsync(ct);

    [HttpPost("owners")]
    public Task<OwnerDto> AddOwner(OwnerWriteRequest request, CancellationToken ct) => settings.AddOwnerAsync(request, ct);
}

[ApiController]
[Route("api/trainers")]
public class TrainersController(ISettingsService settings) : ControllerBase
{
    [Authorize(Policy = "Staff")]
    [HttpGet]
    public Task<List<TrainerDto>> List(CancellationToken ct) => settings.TrainersAsync(ct);

    [Authorize(Roles = "Owner")]
    [HttpPost]
    public Task<TrainerDto> Create(TrainerWriteRequest request, CancellationToken ct) => settings.SaveTrainerAsync(null, request, ct);

    [Authorize(Roles = "Owner")]
    [HttpPut("{id:guid}")]
    public Task<TrainerDto> Update(Guid id, TrainerWriteRequest request, CancellationToken ct) => settings.SaveTrainerAsync(id, request, ct);
}
