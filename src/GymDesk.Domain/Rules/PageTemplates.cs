namespace GymDesk.Domain.Rules;

public static class PageTemplates
{
    public static readonly string[] All = ["hero", "split", "gallery", "trainers", "packages", "rooms", "schedule", "dtv", "faq", "banner", "contact"];

    public static bool Known(string? type) => type is not null && All.Contains(type);

    public static IReadOnlyList<string> Move(IReadOnlyList<string> ids, string id, int direction)
    {
        var list = ids.ToList();
        var index = list.IndexOf(id);
        var next = index + direction;
        if (index < 0 || next < 0 || next >= list.Count) return list;
        (list[index], list[next]) = (list[next], list[index]);
        return list;
    }
}
