using GymDesk.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;

namespace GymDesk.Infrastructure.Services;

public sealed class StudentService(GymOps ops) : IStudentService
{
    public async Task<List<StudentListItem>> SearchAsync(string? query, CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        var students = await ops.Db.Students.Where(s => s.GymId == gym.Id && s.IsActive).OrderBy(s => s.DisplayName).ToListAsync(ct);
        if (!string.IsNullOrWhiteSpace(query))
        {
            var term = query.Trim();
            var phoneTerm = PhoneNumber.Key(term);
            students = students.Where(s => s.DisplayName.Contains(term, StringComparison.OrdinalIgnoreCase)
                || (s.Phone != null && (s.Phone.Contains(term) || (phoneTerm.Length >= 3 && PhoneNumber.Key(s.Phone).Contains(phoneTerm))))
                || (s.LineId != null && s.LineId.Contains(term, StringComparison.OrdinalIgnoreCase))).ToList();
        }

        var list = students.Take(500).ToList();
        var ids = list.Select(s => s.Id).ToList();
        var passes = await ops.Db.StudentPackages.Where(p => ids.Contains(p.StudentId) && p.Status == StudentPackageStatus.Active).ToListAsync(ct);
        var tiers = await ops.Db.PriceTiers.Where(t => t.GymId == gym.Id).ToDictionaryAsync(t => t.Id, t => t.Name, ct);
        return list.Select(student =>
        {
            var pass = passes.Where(p => p.StudentId == student.Id).OrderBy(p => p.ExpiresOn ?? DateOnly.MaxValue).FirstOrDefault();
            string? summary = null;
            if (pass is not null)
            {
                summary = pass.SessionsRemaining is int left
                    ? $"{pass.PackageNameTh} · เหลือ {left}"
                    : $"{pass.PackageNameTh} · ถึง {When.Label(pass.ExpiresOn ?? pass.StartsOn)}";
            }
            return new StudentListItem(
                student.Id,
                student.DisplayName,
                student.Phone,
                student.LineId,
                student.PriceTierId is Guid tierId ? tiers.GetValueOrDefault(tierId) : null,
                summary,
                pass?.PackageName,
                pass?.PackageNameTh);
        }).ToList();
    }

    public async Task<StudentDetailDto> GetAsync(Guid id, CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        var student = await ops.Db.Students.FirstOrDefaultAsync(s => s.Id == id && s.GymId == gym.Id, ct)
            ?? throw new AppException("not_found", "Student not found.", 404);
        return await DetailAsync(gym, student, ct);
    }

    public async Task<StudentDetailDto> SaveAsync(Guid? id, StudentWriteRequest request, CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        var student = id is Guid studentId
            ? await ops.Db.Students.FirstOrDefaultAsync(s => s.Id == studentId && s.GymId == gym.Id, ct)
                ?? throw new AppException("not_found", "Student not found.", 404)
            : new Student { GymId = gym.Id, PassToken = GymOps.NewToken() };
        if (id is null)
            ops.Db.Students.Add(student);
        student.DisplayName = request.DisplayName.Trim();
        student.Phone = PhoneNumber.Canonical(request.Phone);
        student.LineId = Blank(request.LineId);
        student.Email = Blank(request.Email);
        student.PriceTierId = request.PriceTierId;
        student.Notes = Blank(request.Notes);
        await ops.Db.SaveChangesAsync(ct);
        return await DetailAsync(gym, student, ct);
    }

    public async Task AssignTierAsync(Guid id, Guid? priceTierId, CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        var student = await ops.Db.Students.FirstOrDefaultAsync(s => s.Id == id && s.GymId == gym.Id, ct)
            ?? throw new AppException("not_found", "Student not found.", 404);
        if (priceTierId is Guid tierId && !await ops.Db.PriceTiers.AnyAsync(t => t.Id == tierId && t.GymId == gym.Id, ct))
            throw new AppException("not_found", "Price tier not found.", 404);
        student.PriceTierId = priceTierId;
        await ops.Db.SaveChangesAsync(ct);
    }

    private async Task<StudentDetailDto> DetailAsync(Gym gym, Student student, CancellationToken ct)
    {
        string? tierName = null;
        if (student.PriceTierId is Guid tierId)
            tierName = await ops.Db.PriceTiers.Where(t => t.Id == tierId).Select(t => t.Name).FirstOrDefaultAsync(ct);
        var pass = await ops.BuildPassAsync(gym, student, true, ct);
        return new StudentDetailDto(student.Id, student.DisplayName, student.Phone, student.LineId, student.Email, student.Notes, student.PriceTierId, tierName, student.PassToken, pass);
    }

    private static string? Blank(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}

public sealed class SettingsService(GymOps ops, UserManager<AppUser> users, RoleManager<IdentityRole> roles) : ISettingsService
{
    public async Task<SettingsDto> GetAsync(CancellationToken ct)
    {
        ops.RequireOwner();
        return Map(await ops.RequireGymAsync(ct));
    }

    public async Task<SettingsDto> UpdateAsync(SettingsUpdate request, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        gym.Name = request.Name.Trim();
        gym.TaglineTh = request.TaglineTh?.Trim();
        gym.TaglineEn = request.TaglineEn?.Trim();
        gym.Address = request.Address?.Trim();
        gym.Phone = request.Phone?.Trim();
        gym.LineId = request.LineId?.Trim();
        gym.Email = request.Email?.Trim();
        gym.PromptPayId = request.PromptPayId?.Trim();
        gym.PromptPayIdType = Fields.EnumOf<PromptPayIdType>(request.PromptPayIdType);
        gym.MerchantName = request.MerchantName.Trim();
        gym.City = request.City.Trim();
        gym.CancellationNoticeHours = Math.Clamp(request.CancellationNoticeHours, 0, 168);
        gym.NoShowCountsAsUsed = request.NoShowCountsAsUsed;
        gym.LateCancelCountsAsUsed = request.LateCancelCountsAsUsed;
        gym.PrivateSessionPrice = request.PrivateSessionPrice;
        gym.DefaultLanguage = request.DefaultLanguage == "en" ? "en" : "th";
        await ops.Db.SaveChangesAsync(ct);
        return Map(gym);
    }

    public async Task<List<TrainerDto>> TrainersAsync(CancellationToken ct)
    {
        ops.RequireStaff();
        var gym = await ops.RequireGymAsync(ct);
        var trainers = await ops.Db.Trainers.Where(t => t.GymId == gym.Id).OrderBy(t => t.DisplayName).ToListAsync(ct);
        var ids = trainers.Where(t => t.UserId != null).Select(t => t.UserId!).ToList();
        var emails = await users.Users.Where(u => ids.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.Email, ct);
        return trainers.Select(t => new TrainerDto(
            t.Id, t.DisplayName, t.DisplayNameTh, t.Bio, t.Phone, t.LineId,
            t.UserId is not null && emails.TryGetValue(t.UserId, out var email) ? email : null,
            t.Color, t.IsActive)).ToList();
    }

    public async Task<TrainerDto> SaveTrainerAsync(Guid? id, TrainerWriteRequest request, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var trainer = id is Guid trainerId
            ? await ops.Db.Trainers.FirstOrDefaultAsync(t => t.Id == trainerId && t.GymId == gym.Id, ct)
                ?? throw new AppException("not_found", "Trainer not found.", 404)
            : new Trainer { GymId = gym.Id };
        if (id is null)
            ops.Db.Trainers.Add(trainer);
        trainer.DisplayName = request.DisplayName.Trim();
        trainer.DisplayNameTh = request.DisplayNameTh?.Trim();
        trainer.Bio = request.Bio?.Trim();
        trainer.Phone = request.Phone?.Trim();
        trainer.LineId = request.LineId?.Trim();
        trainer.Color = string.IsNullOrWhiteSpace(request.Color) ? "#D83A2E" : request.Color.Trim();
        trainer.IsActive = request.IsActive;

        if (trainer.UserId is null && !string.IsNullOrWhiteSpace(request.Email) && !string.IsNullOrWhiteSpace(request.Password))
        {
            var email = request.Email.Trim();
            var user = new AppUser
            {
                UserName = email,
                Email = email,
                DisplayName = trainer.DisplayName,
                GymId = gym.Id,
                TrainerId = trainer.Id,
                PreferredLanguage = "th",
                PhoneNumber = trainer.Phone
            };
            var created = await users.CreateAsync(user, request.Password);
            if (!created.Succeeded)
                throw new AppException("invalid_password", string.Join(" ", created.Errors.Select(error => error.Description)));
            await users.AddToRoleAsync(user, Roles.Trainer);
            trainer.UserId = user.Id;
        }

        await ops.Db.SaveChangesAsync(ct);
        return new TrainerDto(trainer.Id, trainer.DisplayName, trainer.DisplayNameTh, trainer.Bio, trainer.Phone, trainer.LineId, request.Email, trainer.Color, trainer.IsActive);
    }

    public async Task<List<OwnerDto>> OwnersAsync(CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var owners = await users.GetUsersInRoleAsync(Roles.Owner);
        return owners
            .Where(user => user.GymId == gym.Id)
            .OrderBy(user => user.DisplayName)
            .Select(user => new OwnerDto(user.Id, user.DisplayName, user.Email ?? ""))
            .ToList();
    }

    public async Task<OwnerDto> AddOwnerAsync(OwnerWriteRequest request, CancellationToken ct)
    {
        ops.RequireOwner();
        var gym = await ops.RequireGymAsync(ct);
        var name = request.DisplayName?.Trim() ?? "";
        var email = request.Email?.Trim() ?? "";
        if (name.Length == 0 || email.Length == 0 || !email.Contains('@'))
            throw new AppException("name_email", "Name and email are required.");
        if (string.IsNullOrWhiteSpace(request.Password))
            throw new AppException("invalid_password", "Password needs at least 6 characters and one digit.");
        if (await users.FindByEmailAsync(email) is not null)
            throw new AppException("email_taken", "That email is already registered.");
        if (!await roles.RoleExistsAsync(Roles.Owner))
            await roles.CreateAsync(new IdentityRole(Roles.Owner));

        var user = new AppUser
        {
            UserName = email,
            Email = email,
            DisplayName = name,
            GymId = gym.Id,
            PreferredLanguage = "th"
        };
        var created = await users.CreateAsync(user, request.Password);
        if (!created.Succeeded)
            throw new AppException("invalid_password", string.Join(" ", created.Errors.Select(error => error.Description)));
        await users.AddToRoleAsync(user, Roles.Owner);
        return new OwnerDto(user.Id, user.DisplayName, user.Email ?? email);
    }

    private static SettingsDto Map(Gym gym) => new(
        gym.Name, gym.Slug, gym.TaglineTh, gym.TaglineEn, gym.Address, gym.Phone, gym.LineId, gym.Email,
        gym.PromptPayId, gym.PromptPayIdType.ToString(), gym.MerchantName, gym.City, gym.CancellationNoticeHours,
        gym.NoShowCountsAsUsed, gym.LateCancelCountsAsUsed, gym.PrivateSessionPrice, gym.DefaultLanguage, gym.TimeZoneId);
}
