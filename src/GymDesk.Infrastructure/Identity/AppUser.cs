using Microsoft.AspNetCore.Identity;

namespace GymDesk.Infrastructure.Identity;

public class AppUser : IdentityUser
{
    public Guid? GymId { get; set; }
    public string DisplayName { get; set; } = "";
    public string? LineId { get; set; }
    public string PreferredLanguage { get; set; } = "th";
    public Guid? StudentId { get; set; }
    public Guid? TrainerId { get; set; }
}
