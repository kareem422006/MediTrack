using System.Net.Http.Json;
using MediTrack.Application.Common.Interfaces;
using MediTrack.Application.Features.Auth;
using MediTrack.Infrastructure.Settings;
using Microsoft.Extensions.Options;

namespace MediTrack.Infrastructure.Services;

public class BrevoEmailSender(HttpClient http, IOptions<BrevoSettings> options) : IEmailSender
{
    private readonly BrevoSettings _s = options.Value;

    public async Task SendCodeAsync(string toEmail, string toName, string code, string purpose,
        int expiryMinutes, string device, CancellationToken ct)
    {
        var reset = purpose == CodePurposes.PasswordReset;

        var payload = new
        {
            to = new[] { new { email = toEmail, name = toName } },
            templateId = _s.TemplateId,
            @params = new Dictionary<string, string>
            {
                ["OTP_CODE"] = code,
                ["EXPIRY_MINUTES"] = expiryMinutes.ToString(),
                ["USER_NAME"] = toName,
                ["LOGO_URL"] = _s.LogoUrl,
                ["REQUEST_TIME"] = DateTime.UtcNow.ToString("dd MMM yyyy, HH:mm") + " UTC",
                ["DEVICE"] = device,
                ["SUPPORT_EMAIL"] = _s.SupportEmail,
                ["YEAR"] = DateTime.UtcNow.Year.ToString(),
                ["HEADING"] = reset ? "Reset your password" : "Verify your email address",
                ["INTRO"] = reset
                    ? "enter the code below in MediTrack to set a new password."
                    : "enter the code below in MediTrack to confirm your email and finish signing in."
            }
        };

        using var req = new HttpRequestMessage(HttpMethod.Post, "smtp/email")
        {
            Content = JsonContent.Create(payload)
        };
        req.Headers.Add("api-key", _s.ApiKey);

        using var res = await http.SendAsync(req, ct);
        if (!res.IsSuccessStatusCode)
        {
            var body = await res.Content.ReadAsStringAsync(ct);
            throw new InvalidOperationException($"Brevo returned {(int)res.StatusCode}: {body}");
        }
    }
}