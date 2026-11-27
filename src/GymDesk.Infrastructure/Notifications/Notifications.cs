using System.Net;
using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace GymDesk.Infrastructure.Notifications;

public sealed class LogEmailSender(IConfiguration config, ILogger<LogEmailSender> logger) : IEmailSender
{
    public async Task SendAsync(string to, string subject, string body, CancellationToken ct)
    {
        var host = config["Smtp:Host"];
        if (string.IsNullOrWhiteSpace(host))
        {
            logger.LogInformation("Email to {To}: {Subject} — {Body}", to, subject, body);
            return;
        }

        using var message = new System.Net.Mail.MailMessage(config["Smtp:From"] ?? "camp@localhost", to, subject, body);
        using var client = new System.Net.Mail.SmtpClient(host, int.TryParse(config["Smtp:Port"], out var port) ? port : 587);
        var user = config["Smtp:User"];
        if (!string.IsNullOrWhiteSpace(user))
            client.Credentials = new NetworkCredential(user, config["Smtp:Password"]);
        client.EnableSsl = !string.Equals(config["Smtp:Ssl"], "false", StringComparison.OrdinalIgnoreCase);
        await client.SendMailAsync(message, ct);
    }
}

public sealed class LineMessagingClient(HttpClient http, IConfiguration config, ILogger<LineMessagingClient> logger) : ILineMessagingClient
{
    public async Task PushAsync(string lineUserId, string text, CancellationToken ct)
    {
        var token = config["Line:ChannelAccessToken"];
        if (string.IsNullOrWhiteSpace(token))
        {
            logger.LogInformation("LINE Messaging API is not configured. Would push to {UserId}: {Text}", lineUserId, text);
            return;
        }

        using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.line.me/v2/bot/message/push");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        request.Content = new StringContent(JsonSerializer.Serialize(new
        {
            to = lineUserId,
            messages = new[] { new { type = "text", text } }
        }), Encoding.UTF8, "application/json");
        using var response = await http.SendAsync(request, ct);
        if (!response.IsSuccessStatusCode)
            logger.LogWarning("LINE push failed with {Status}", (int)response.StatusCode);
    }
}

public sealed class Notifier(GymDeskDbContext db, IEmailSender email, ILineMessagingClient line, ILogger<Notifier> logger)
{
    public async Task PushAsync(Student? student, Guid gymId, NotificationType type, string titleTh, string titleEn, string bodyTh, string bodyEn, string? payload, CancellationToken ct)
    {
        db.Notifications.Add(new AppNotification
        {
            GymId = gymId,
            StudentId = student?.Id,
            UserId = student?.UserId,
            Type = type,
            Channel = NotificationChannel.InApp,
            TitleTh = titleTh,
            TitleEn = titleEn,
            BodyTh = bodyTh,
            BodyEn = bodyEn,
            PayloadJson = payload
        });

        if (student?.Email is { Length: > 0 } to)
        {
            try { await email.SendAsync(to, titleTh, $"{bodyTh}\n{bodyEn}", ct); }
            catch (Exception ex) { logger.LogWarning(ex, "Email notification failed"); }
        }

        if (student?.LineUserId is { Length: > 0 } lineUser)
        {
            try { await line.PushAsync(lineUser, titleTh + "\n" + bodyTh, ct); }
            catch (Exception ex) { logger.LogWarning(ex, "LINE notification failed"); }
        }
    }
}
