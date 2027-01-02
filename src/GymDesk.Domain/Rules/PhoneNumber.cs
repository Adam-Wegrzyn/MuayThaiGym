namespace GymDesk.Domain.Rules;

public static class PhoneNumber
{
    public static string Key(string? raw)
    {
        var digits = new string((raw ?? "").Where(char.IsDigit).ToArray());
        if (digits.StartsWith("0066", StringComparison.Ordinal))
            digits = digits[4..];
        else if (digits.StartsWith("66", StringComparison.Ordinal) && digits.Length >= 11)
            digits = digits[2..];
        if (digits.Length == 9 && digits[0] is '6' or '8' or '9')
            digits = "0" + digits;
        return digits;
    }

    public static string? Canonical(string? raw)
    {
        var key = Key(raw);
        return key.Length == 0 ? null : key;
    }

    public static bool Same(string? left, string? right)
    {
        var a = Key(left);
        var b = Key(right);
        return a.Length > 0 && a == b;
    }
}
