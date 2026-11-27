namespace GymDesk.Domain.Rules;

public static class SourceCode
{
    public static string? Clean(string? src)
    {
        if (string.IsNullOrWhiteSpace(src))
            return null;

        var cleaned = new string(src.Trim().ToLowerInvariant()
            .Where(c => char.IsLetterOrDigit(c) || c is '-' or '_')
            .Take(64)
            .ToArray());
        return cleaned.Length == 0 ? null : cleaned;
    }
}
