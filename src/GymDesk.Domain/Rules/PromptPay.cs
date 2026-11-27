using System.Globalization;
using System.Text;
using GymDesk.Domain.Common;
using GymDesk.Domain.Enums;

namespace GymDesk.Domain.Rules;

/// <summary>
/// EMVCo merchant-presented QR for Thai PromptPay (AID A000000677010111).
/// </summary>
public static class PromptPay
{
    public const string Aid = "A000000677010111";

    public static string Build(string promptPayId, PromptPayIdType idType, decimal amount, string merchantName, string city)
    {
        if (amount <= 0)
            throw new AppException("invalid_amount", "PromptPay amount must be greater than zero.");

        var account = MerchantAccount(promptPayId, idType);
        var name = Sanitize(merchantName, 25, "MUAY THAI GYM");
        var merchantCity = Sanitize(city, 15, "Bangkok");
        var amountText = amount.ToString("0.00", CultureInfo.InvariantCulture);

        var body = string.Concat(
            Tlv("00", "01"),
            Tlv("01", "12"),
            Tlv("29", account),
            Tlv("52", "0000"),
            Tlv("53", "764"),
            Tlv("54", amountText),
            Tlv("58", "TH"),
            Tlv("59", name),
            Tlv("60", merchantCity),
            "6304");

        return body + Crc16(body);
    }

    public static bool Verify(string payload)
    {
        if (string.IsNullOrEmpty(payload) || payload.Length < 8 || !payload.Contains("6304", StringComparison.Ordinal))
            return false;

        var crcIndex = payload.LastIndexOf("6304", StringComparison.Ordinal);
        if (crcIndex < 0 || payload.Length != crcIndex + 8)
            return false;

        var signed = payload[..(crcIndex + 4)];
        var crc = payload[(crcIndex + 4)..];
        return string.Equals(Crc16(signed), crc, StringComparison.OrdinalIgnoreCase);
    }

    public static string FormatMobile(string raw)
    {
        var digits = Digits(raw);
        if (digits.StartsWith("66", StringComparison.Ordinal))
            digits = digits[2..];
        if (digits.StartsWith('0'))
            digits = digits[1..];
        if (digits.Length != 9)
            throw new AppException("invalid_promptpay", "PromptPay mobile must be a Thai phone number.");
        return "0066" + digits;
    }

    public static string Crc16(string value)
    {
        ushort crc = 0xFFFF;
        foreach (var b in Encoding.ASCII.GetBytes(value))
        {
            crc ^= (ushort)(b << 8);
            for (var i = 0; i < 8; i++)
            {
                if ((crc & 0x8000) != 0)
                    crc = (ushort)((crc << 1) ^ 0x1021);
                else
                    crc <<= 1;
            }
        }

        return crc.ToString("X4", CultureInfo.InvariantCulture);
    }

    private static string MerchantAccount(string promptPayId, PromptPayIdType idType)
    {
        var (tag, value) = idType switch
        {
            PromptPayIdType.Mobile => ("01", FormatMobile(promptPayId)),
            PromptPayIdType.NationalId => ("02", NationalId(promptPayId)),
            PromptPayIdType.EWallet => ("03", EWallet(promptPayId)),
            _ => throw new AppException("invalid_promptpay", "Unknown PromptPay id type.")
        };
        return Tlv("00", Aid) + Tlv(tag, value);
    }

    private static string NationalId(string raw)
    {
        var digits = Digits(raw);
        if (digits.Length != 13)
            throw new AppException("invalid_promptpay", "PromptPay national or tax id must be 13 digits.");
        return digits;
    }

    private static string EWallet(string raw)
    {
        var digits = Digits(raw);
        if (digits.Length is < 5 or > 20)
            throw new AppException("invalid_promptpay", "PromptPay e-wallet id is not valid.");
        return digits;
    }

    private static string Digits(string raw) => new(raw.Where(char.IsDigit).ToArray());

    private static string Sanitize(string? value, int max, string fallback)
    {
        var source = string.IsNullOrWhiteSpace(value) ? fallback : value;
        var ascii = new string(source
            .Normalize(NormalizationForm.FormD)
            .Where(c => c is >= 'A' and <= 'Z' or >= 'a' and <= 'z' or >= '0' and <= '9' or ' ')
            .ToArray())
            .Trim();
        if (ascii.Length == 0)
            ascii = fallback;
        return ascii.Length <= max ? ascii.ToUpperInvariant() : ascii[..max].Trim().ToUpperInvariant();
    }

    private static string Tlv(string id, string value) =>
        string.Create(CultureInfo.InvariantCulture, $"{id}{value.Length:00}{value}");
}
