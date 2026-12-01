using System.Text;

namespace GymDesk.Infrastructure.Documents;

public static class PlainPdf
{
    public static byte[] FromLines(IEnumerable<string> lines)
    {
        var text = string.Join("\n", lines.Select(Latin));
        var commands = new StringBuilder();
        var y = 800;
        foreach (var line in text.Split('\n'))
        {
            if (y < 48)
                break;
            commands.Append("BT /F1 11 Tf 48 ").Append(y).Append(" Td (").Append(Escape(line)).Append(") Tj ET\n");
            y -= 16;
        }

        var stream = commands.ToString();
        var objects = new[]
        {
            "<< /Type /Catalog /Pages 2 0 R >>",
            "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
            "<< /Length " + stream.Length + " >>\nstream\n" + stream + "endstream",
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"
        };
        var builder = new StringBuilder("%PDF-1.4\n");
        var offsets = new List<int>();
        for (var i = 0; i < objects.Length; i++)
        {
            offsets.Add(builder.Length);
            builder.Append(i + 1).Append(" 0 obj\n").Append(objects[i]).Append("\nendobj\n");
        }

        var xref = builder.Length;
        builder.Append("xref\n0 ").Append(objects.Length + 1).Append("\n0000000000 65535 f \n");
        foreach (var offset in offsets)
            builder.Append(offset.ToString("D10")).Append(" 00000 n \n");
        builder.Append("trailer << /Size ").Append(objects.Length + 1).Append(" /Root 1 0 R >>\nstartxref\n").Append(xref).Append("\n%%EOF");
        return Encoding.ASCII.GetBytes(builder.ToString());
    }

    private static string Latin(string line)
    {
        var chars = line.Select(ch => ch is >= ' ' and <= '~' ? ch : ' ').ToArray();
        return new string(chars).TrimEnd();
    }

    private static string Escape(string line) => line.Replace("\\", "\\\\").Replace("(", "\\(").Replace(")", "\\)");
}
