using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using GymDesk.Application;
using Microsoft.IdentityModel.Tokens;

namespace GymDesk.Api.Auth;

public sealed class JwtTokenService(IConfiguration config) : ITokenIssuer
{
    public string Create(string userId, string displayName, string role, string language, Guid? gymId, string? gymSlug, Guid? studentId, Guid? trainerId)
    {
        var jwt = config.GetSection("Jwt");
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt["Key"]!));
        var days = int.TryParse(jwt["ExpiresDays"], out var parsed) ? parsed : 14;
        var token = new JwtSecurityToken(
            issuer: jwt["Issuer"],
            audience: jwt["Audience"],
            claims:
            [
                new Claim("sub", userId),
                new Claim("name", displayName),
                new Claim("role", role),
                new Claim("lang", language),
                new Claim("gymId", gymId?.ToString() ?? ""),
                new Claim("gymSlug", gymSlug ?? ""),
                new Claim("studentId", studentId?.ToString() ?? ""),
                new Claim("trainerId", trainerId?.ToString() ?? "")
            ],
            expires: DateTime.UtcNow.AddDays(days),
            signingCredentials: new SigningCredentials(key, SecurityAlgorithms.HmacSha256));
        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
