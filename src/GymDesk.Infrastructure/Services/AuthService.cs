using GymDesk.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;

namespace GymDesk.Infrastructure.Services;

public sealed class AuthService(UserManager<AppUser> users, GymDeskDbContext db, ICurrentUser current, ITokenIssuer tokens) : IAuthService
{
    public async Task<AuthResponse> LoginAsync(LoginRequest request, CancellationToken ct)
    {
        var email = request.Email.Trim();
        var user = await users.FindByEmailAsync(email);
        if (user is null || !await users.CheckPasswordAsync(user, request.Password))
            throw new AppException("invalid_credentials", "Email or password is wrong.", 401);
        return await IssueAsync(user, ct);
    }

    public async Task<AuthResponse> RegisterStudentAsync(RegisterRequest request, CancellationToken ct)
    {
        var gym = await db.Gyms.FirstOrDefaultAsync(g => g.Slug == request.GymSlug.Trim(), ct)
            ?? throw new AppException("not_found", "Gym not found.", 404);
        var email = request.Email.Trim();
        if (await users.FindByEmailAsync(email) is not null)
            throw new AppException("email_taken", "That email is already registered.");

        var phone = PhoneNumber.Canonical(request.Phone);
        Student? student = null;
        if (phone is not null)
        {
            var rows = await db.Students.Where(s => s.GymId == gym.Id && s.Phone != null).ToListAsync(ct);
            student = rows.FirstOrDefault(s => PhoneNumber.Same(s.Phone, phone));
        }
        if (student is null)
        {
            student = new Student
            {
                GymId = gym.Id,
                DisplayName = request.DisplayName.Trim(),
                Phone = phone,
                LineId = Blank(request.LineId),
                Email = email,
                PassToken = GymOps.NewToken()
            };
            db.Students.Add(student);
        }
        else
        {
            student.Email ??= email;
            if (!string.IsNullOrWhiteSpace(request.LineId))
                student.LineId = request.LineId.Trim();
        }

        await db.SaveChangesAsync(ct);
        var user = new AppUser
        {
            UserName = email,
            Email = email,
            DisplayName = request.DisplayName.Trim(),
            PhoneNumber = phone,
            LineId = Blank(request.LineId),
            GymId = gym.Id,
            StudentId = student.Id,
            PreferredLanguage = "th"
        };
        var created = await users.CreateAsync(user, request.Password);
        if (!created.Succeeded)
            throw new AppException("invalid_password", string.Join(" ", created.Errors.Select(error => error.Description)));
        await users.AddToRoleAsync(user, Roles.Student);
        student.UserId = user.Id;
        await db.SaveChangesAsync(ct);
        return await IssueAsync(user, ct);
    }

    public async Task<AuthResponse> MeAsync(CancellationToken ct)
    {
        if (current.UserId is null)
            throw new AppException("forbidden", "Sign in first.", 401);
        var user = await users.FindByIdAsync(current.UserId)
            ?? throw new AppException("forbidden", "Sign in first.", 401);
        return await IssueAsync(user, ct);
    }

    public async Task ChangePasswordAsync(ChangePasswordRequest request, CancellationToken ct)
    {
        if (current.UserId is null)
            throw new AppException("forbidden", "Sign in first.", 401);
        var user = await users.FindByIdAsync(current.UserId)
            ?? throw new AppException("forbidden", "Sign in first.", 401);
        if (string.IsNullOrWhiteSpace(request.CurrentPassword) || string.IsNullOrWhiteSpace(request.NewPassword))
            throw new AppException("invalid_password", "Enter the current password and a new password.");
        var changed = await users.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword);
        if (!changed.Succeeded)
        {
            if (changed.Errors.Any(error => error.Code == "PasswordMismatch"))
                throw new AppException("invalid_credentials", "Email or password is wrong.", 401);
            throw new AppException("invalid_password", string.Join(" ", changed.Errors.Select(error => error.Description)));
        }
    }

    private async Task<AuthResponse> IssueAsync(AppUser user, CancellationToken ct)
    {
        var roles = await users.GetRolesAsync(user);
        var role = roles.FirstOrDefault() ?? Roles.Student;
        string? slug = null;
        if (user.GymId is Guid gymId)
            slug = await db.Gyms.Where(g => g.Id == gymId).Select(g => g.Slug).FirstOrDefaultAsync(ct);
        var token = tokens.Create(user.Id, user.DisplayName, role, user.PreferredLanguage ?? "th", user.GymId, slug, user.StudentId, user.TrainerId);
        return new AuthResponse(token, role, user.DisplayName, user.GymId, slug, user.PreferredLanguage ?? "th", user.StudentId, user.TrainerId);
    }

    private static string? Blank(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
