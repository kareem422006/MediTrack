using MediTrack.Application.Features.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Controllers;

[ApiController]
[AllowAnonymous]
[Route("api/v1/[controller]")]
public class AuthController(AuthService auth, IConfiguration config) : ControllerBase
{
    private const string RefreshCookie = "refreshToken";
    private const string CookiePath = "/api/v1/auth";

    private string Device
    {
        get
        {
            var ua = Request.Headers.UserAgent.ToString();
            if (string.IsNullOrWhiteSpace(ua)) return "Unknown device";
            return ua.Length > 100 ? ua[..100] : ua;
        }
    }

    [HttpPost("signup")]
    public async Task<IActionResult> Signup(SignupRequest req, CancellationToken ct) =>
        Map(await auth.SignupAsync(req, Device, ct), "Account created. Check your email for the verification code.");

    [HttpPost("confirm-email")]
    public async Task<IActionResult> ConfirmEmail(ConfirmEmailRequest req, CancellationToken ct) =>
        Map(await auth.ConfirmEmailAsync(req, ct), "Email confirmed.");

    [HttpPost("resend-confirmation")]
    public async Task<IActionResult> Resend(EmailRequest req, CancellationToken ct)
    {
        await auth.ResendConfirmationAsync(req.Email, Device, ct);
        return Ok(new { message = "If that account needs confirmation, a code was sent." });
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequest req, CancellationToken ct) =>
        Map(await auth.LoginAsync(req, ct), "Logged in.");

    [HttpPost("refresh")]
    public async Task<IActionResult> Refresh(CancellationToken ct)
    {
        var token = Request.Cookies[RefreshCookie];
        if (string.IsNullOrEmpty(token))
            return Unauthorized(new { message = "No refresh token." });

        var result = await auth.RefreshAsync(new RefreshRequest(token), ct);
        if (result.Error != AuthError.None) ClearRefreshCookie();   // bad or expired cookie: remove it
        return Map(result, "Refreshed.");
    }

    [HttpPost("logout")]
    public IActionResult Logout()
    {
        ClearRefreshCookie();
        return Ok(new { message = "Logged out." });
    }

    [HttpPost("forgot-password")]
    public async Task<IActionResult> Forgot(EmailRequest req, CancellationToken ct)
    {
        await auth.ForgotPasswordAsync(req.Email, Device, ct);
        return Ok(new { message = "If that email exists, a code has been sent." });
    }

    [HttpPost("reset-password")]
    public async Task<IActionResult> Reset(ResetPasswordRequest req, CancellationToken ct) =>
        Map(await auth.ResetPasswordAsync(req, ct), "Password updated. You can now log in.");

    //helpers

    private CookieOptions CookieOptions(DateTimeOffset? expires)
    {
        var sameSite = Enum.TryParse<SameSiteMode>(config["Cookie:SameSite"], true, out var s)
            ? s : SameSiteMode.Strict;

        return new CookieOptions
        {
            HttpOnly = true,
            Secure = true,                 // HTTPS only (required when SameSite=None)
            SameSite = sameSite,
            Path = CookiePath,             // /api/v1/auth/*
            Expires = expires
        };
    }

    private void SetRefreshCookie(string refreshToken)
    {
        var days = config.GetValue("Jwt:RefreshDays", 10);
        Response.Cookies.Append(RefreshCookie, refreshToken,
            CookieOptions(DateTimeOffset.UtcNow.AddDays(days)));
    }

    private void ClearRefreshCookie() =>
        Response.Cookies.Delete(RefreshCookie, CookieOptions(null));

    private IActionResult Map(AuthResult r, string okMessage)
    {
        switch (r.Error)
        {
            case AuthError.None when r.Tokens is not null:
                SetRefreshCookie(r.Tokens.RefreshToken);
                return Ok(new { accessToken = r.Tokens.AccessToken, accessExpiresAt = r.Tokens.AccessExpiresAt });
            case AuthError.None:
                return Ok(new { message = okMessage });
            case AuthError.InvalidCredentials:
                return Unauthorized(new { message = "Invalid credentials." });
            case AuthError.EmailNotConfirmed:
                return StatusCode(403, new { message = "Email not confirmed." });
            case AuthError.InvalidCode:
                return BadRequest(new { message = "Invalid or expired code." });
            case AuthError.AlreadyExists:
                return Conflict(new { message = "An account with this National ID, email or username already exists." });
            default:
                return BadRequest();
        }
    }
}