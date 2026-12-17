using MediTrack.Common.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace MediTrack.Features.Auth;

/// <summary>
/// Authentication, registration, email verification, and password reset endpoints.
/// </summary>
[ApiController]
[Route("api/v1/auth")]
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

    [AllowAnonymous]
    [HttpPost("signup")]
    public async Task<IActionResult> Signup(SignupRequest req, CancellationToken ct) =>
        Map(await auth.CreateAccountAsync(req, employee: null, isPatient: true, req.Patient, Device, ct),
            "Account created. Check your email for the verification code.");

    [Authorize]
    [HttpPost("register-patient")]
    public async Task<IActionResult> RegisterPatient(
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] PatientDetails? req,
        CancellationToken ct)
    {
        var nationalId = User.Identity?.Name;
        if (string.IsNullOrEmpty(nationalId))
            return Unauthorized(new { message = "Invalid credentials." });

        return Map(await auth.RegisterExistingUserAsPatientAsync(nationalId, req, ct),
            "Patient profile registered. Log in as Patient to receive a patient token.");
    }

    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    [HttpPost("admin/employees")]
    public async Task<IActionResult> CreateEmployeeByAdmin(AdminCreateEmployeeRequest req, CancellationToken ct) =>
        Map(await auth.CreateEmployeeByAdminAsync(User.Identity?.Name, req, Device, ct),
            "Employee account created. Verification code sent to their email.");

    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    [HttpPut("admin/employees/{nationalId}/promote-admin")]
    public async Task<IActionResult> PromoteToAdmin(string nationalId, CancellationToken ct) =>
        Map(await auth.PromoteToAdminAsync(User.Identity?.Name, nationalId, ct), "Employee promoted to admin.");

    [AllowAnonymous]
    [HttpPost("confirm-email")]
    public async Task<IActionResult> ConfirmEmail(ConfirmEmailRequest req, CancellationToken ct) =>
        Map(await auth.ConfirmEmailAsync(req, ct), "Email confirmed. You can now log in.");

    [AllowAnonymous]
    [HttpPost("resend-confirmation")]
    public async Task<IActionResult> Resend(EmailRequest req, CancellationToken ct)
    {
        await auth.ResendConfirmationAsync(req.Email, Device, ct);
        return Ok(new { message = "If that account needs confirmation, a code was sent." });
    }

    [AllowAnonymous]
    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequest req, CancellationToken ct) =>
        Map(await auth.LoginAsync(req, ct), "Logged in.");

    [AllowAnonymous]
    [HttpPost("refresh")]
    public async Task<IActionResult> Refresh(CancellationToken ct)
    {
        var token = Request.Cookies[RefreshCookie];
        if (string.IsNullOrEmpty(token))
            return Unauthorized(new { message = "No refresh token." });

        var result = await auth.RefreshAsync(new RefreshRequest(token), ct);
        if (result.Error != AuthError.None) ClearRefreshCookie();
        return Map(result, "Refreshed.");
    }

    [AllowAnonymous]
    [HttpPost("logout")]
    public IActionResult Logout()
    {
        ClearRefreshCookie();
        return Ok(new { message = "Logged out." });
    }

    /// <summary>
    /// Switches an authenticated dual-role user between Employee and Patient token modes in a single request.
    /// </summary>
    [Authorize]
    [HttpPost("switch-mode")]
    public async Task<IActionResult> SwitchMode(SwitchAccountModeRequest req, CancellationToken ct) =>
        Map(await auth.SwitchModeAsync(User.Identity?.Name, req.LoginAs, ct), "Account mode switched.");

    [AllowAnonymous]
    [HttpPost("forgot-password")]
    public async Task<IActionResult> Forgot(EmailRequest req, CancellationToken ct)
    {
        await auth.ForgotPasswordAsync(req.Email, Device, ct);
        return Ok(new { message = "If that email exists, a code has been sent." });
    }

    [AllowAnonymous]
    [HttpPost("reset-password")]
    public async Task<IActionResult> Reset(ResetPasswordRequest req, CancellationToken ct) =>
        Map(await auth.ResetPasswordAsync(req, ct), "Password updated. You can now log in.");

    internal static (int StatusCode, object Body) ResolveResponse(
        AuthResult r,
        string okMessage,
        HttpResponse response,
        IConfiguration config)
    {
        if (r.Error == AuthError.None && r.Tokens is not null)
        {
            var days = config.GetValue("Jwt:RefreshDays", 10);
            response.Cookies.Append(RefreshCookie, r.Tokens.RefreshToken,
                BuildCookieOptions(config, DateTimeOffset.UtcNow.AddDays(days)));
            return (StatusCodes.Status200OK, new { accessToken = r.Tokens.AccessToken, accessExpiresAt = r.Tokens.AccessExpiresAt });
        }

        return r.Error switch
        {
            AuthError.None => (StatusCodes.Status200OK, new { message = r.Message ?? okMessage }),
            AuthError.InvalidCredentials => (StatusCodes.Status401Unauthorized, new { message = r.Message ?? "Invalid credentials." }),
            AuthError.EmailNotConfirmed => (StatusCodes.Status403Forbidden, new { message = r.Message ?? "Email not confirmed." }),
            AuthError.Forbidden => (StatusCodes.Status403Forbidden, new { message = r.Message ?? "Forbidden." }),
            AuthError.InvalidCode => (StatusCodes.Status400BadRequest, new { message = r.Message ?? "Invalid or expired code." }),
            AuthError.AlreadyExists => (StatusCodes.Status409Conflict, new { message = r.Message ?? "An account with this National ID, email or username already exists." }),
            AuthError.NotFound => (StatusCodes.Status404NotFound, new { message = r.Message ?? "Resource not found." }),
            AuthError.ValidationFailed => (StatusCodes.Status400BadRequest, new { message = r.Message ?? "Validation failed." }),
            _ => (StatusCodes.Status400BadRequest, new { message = r.Message ?? "Request failed." })
        };
    }

    private static CookieOptions BuildCookieOptions(IConfiguration config, DateTimeOffset? expires)
    {
        var sameSite = Enum.TryParse<SameSiteMode>(config["Cookie:SameSite"], true, out var s)
            ? s : SameSiteMode.Strict;

        return new CookieOptions
        {
            HttpOnly = true,
            Secure = true,
            SameSite = sameSite,
            Path = CookiePath,
            Expires = expires
        };
    }

    private void ClearRefreshCookie() =>
        Response.Cookies.Delete(RefreshCookie, BuildCookieOptions(config, null));

    private IActionResult Map(AuthResult r, string okMessage)
    {
        var (statusCode, body) = ResolveResponse(r, okMessage, Response, config);
        return StatusCode(statusCode, body);
    }
}
