using System.Net.Http.Json;
using MediTrack.Common.Constants;
using MediTrack.Settings;
using Microsoft.Extensions.Options;

namespace MediTrack.Features.Auth;

/// <summary>
/// Sends transactional OTP emails via the Brevo SMTP API.
/// </summary>
public class BrevoEmailSender(HttpClient http, IOptions<BrevoSettings> options)
{
    private readonly BrevoSettings _settings = options.Value;

    public async Task SendCodeAsync(
        string toEmail,
        string toName,
        string code,
        string purpose,
        int expiryMinutes,
        string device,
        CancellationToken ct)
    {
        var isReset = purpose == MediTrackConstants.CodePurposes.PasswordReset;

        var payload = new
        {
            to = new[] { new { email = toEmail, name = toName } },
            templateId = _settings.TemplateId,
            @params = new Dictionary<string, string>
            {
                ["OTP_CODE"] = code,
                ["EXPIRY_MINUTES"] = expiryMinutes.ToString(),
                ["USER_NAME"] = toName,
                ["LOGO_URL"] = _settings.LogoUrl,
                ["REQUEST_TIME"] = DateTime.UtcNow.ToString("dd MMM yyyy, HH:mm") + " UTC",
                ["DEVICE"] = device,
                ["SUPPORT_EMAIL"] = _settings.SupportEmail,
                ["YEAR"] = DateTime.UtcNow.Year.ToString(),
                ["HEADING"] = isReset ? "Reset your password" : "Verify your email address",
                ["INTRO"] = isReset
                    ? "enter the code below in MediTrack to set a new password."
                    : "enter the code below in MediTrack to confirm your email and finish signing in."
            }
        };

        using var req = new HttpRequestMessage(HttpMethod.Post, "smtp/email")
        {
            Content = JsonContent.Create(payload)
        };
        req.Headers.Add("api-key", _settings.ApiKey);

        using var res = await http.SendAsync(req, ct);
        if (!res.IsSuccessStatusCode)
        {
            var body = await res.Content.ReadAsStringAsync(ct);
            throw new InvalidOperationException($"Brevo returned {(int)res.StatusCode}: {body}");
        }
    }
}
