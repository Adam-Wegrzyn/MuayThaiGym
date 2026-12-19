namespace GymDesk.Application;

/// <summary>
/// Shapes returned by the public booking page. Tier prices are not on these types.
/// </summary>
public static class PublicCatalog
{
    public static PublicPackageDto Package(Package package) => new(
        package.Id,
        package.Name,
        package.NameTh,
        package.Description,
        package.DescriptionTh,
        package.Kind.ToString(),
        package.SessionCount,
        package.DurationDays,
        package.IncludesAccommodation,
        package.PublicPrice,
        package.DtvEligible,
        package.SessionsPerWeek);

    public static PublicRoomDto Room(Room room, bool? free, int? bedsLeft = null) => new(
        room.Id,
        room.Name,
        room.NameTh,
        room.Type.ToString(),
        room.PublicPricePerNight,
        room.PublicPricePerWeek,
        room.PublicPricePerMonth,
        free,
        room.Capacity < 1 ? 1 : room.Capacity,
        bedsLeft);
}

public record PublicPackageDto(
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
    bool DtvEligible,
    int? SessionsPerWeek);

public record PublicRoomDto(
    Guid Id,
    string Name,
    string? NameTh,
    string Type,
    decimal PricePerNight,
    decimal PricePerWeek,
    decimal PricePerMonth,
    bool? Free,
    int Capacity,
    int? BedsLeft);
