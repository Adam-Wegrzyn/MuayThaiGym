using System.Security.Claims;
using Microsoft.AspNetCore.Http;

namespace GymDesk.Infrastructure.Identity;

public sealed class CurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    private ClaimsPrincipal? Principal => accessor.HttpContext?.User;

    public string? UserId => Principal?.FindFirstValue("sub");
    public string? Role => Principal?.FindFirstValue("role");
    public string? DisplayName => Principal?.FindFirstValue("name");
    public Guid? GymId => Parse("gymId");
    public Guid? StudentId => Parse("studentId");
    public Guid? TrainerId => Parse("trainerId");
    public bool IsOwner => Role == Roles.Owner;
    public bool IsTrainer => Role == Roles.Trainer;
    public bool IsStaff => IsOwner || IsTrainer;
    public bool IsStudent => Role == Roles.Student;

    private Guid? Parse(string claim)
    {
        var value = Principal?.FindFirstValue(claim);
        return Guid.TryParse(value, out var id) ? id : null;
    }
}
