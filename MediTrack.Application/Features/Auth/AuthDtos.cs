using System.ComponentModel.DataAnnotations;

namespace MediTrack.Application.Features.Auth;

public static class CodePurposes
{
    public const string EmailConfirm = "EmailConfirm";
    public const string PasswordReset = "PasswordReset";
}

public enum AuthError { None, InvalidCredentials, EmailNotConfirmed, InvalidCode, AlreadyExists }

public record TokenResponse(string AccessToken, string RefreshToken, DateTime AccessExpiresAt);
public record AuthResult(AuthError Error, TokenResponse? Tokens = null);

// Mirrors the Person columns + Password
public record SignupRequest(
    [Required, StringLength(20), RegularExpression(@"^\d+$", ErrorMessage = "National ID must be digits only.")]
    string NationalId,
    [StringLength(30, MinimumLength = 3), RegularExpression(@"^[A-Za-z0-9_.]+$", ErrorMessage = "Username: letters, digits, _ and . only.")]
    string? Username,
    [Required, EmailAddress, StringLength(100)] string Email,
    [Required, StringLength(100, MinimumLength = 8)] string Password,
    [Required, StringLength(40)] string FirstName,
    [Required, StringLength(40)] string MiddleName,
    [Required, StringLength(40)] string LastName,
    [Required, StringLength(10)] string Gender,
    DateOnly BirthDate,
    [Required, StringLength(30)] string Street,
    [Required, StringLength(20)] string City,
    [Required, StringLength(40)] string Governorate);

public record LoginRequest(
    [Required] string Identifier,
    [Required] string Password);

public record EmailRequest([Required, EmailAddress] string Email);

public record ConfirmEmailRequest(
    [Required, EmailAddress] string Email,
    [Required, StringLength(6, MinimumLength = 6)] string Code);

public record ResetPasswordRequest(
    [Required, EmailAddress] string Email,
    [Required, StringLength(6, MinimumLength = 6)] string Code,
    [Required, StringLength(100, MinimumLength = 8)] string NewPassword);

public record RefreshRequest([Required] string RefreshToken);