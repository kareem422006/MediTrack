using System.Security.Cryptography;
using System.Text;
using MediTrack.Settings;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace MediTrack.Features.Auth;

/// <summary>
/// Hashes and verifies user passwords using ASP.NET Core Identity's PBKDF2 hasher.
/// </summary>
public class PasswordService
{
    private readonly PasswordHasher<object> _hasher = new();

    public string Hash(string password) => _hasher.HashPassword(null!, password);

    public bool Verify(string hash, string password) =>
        _hasher.VerifyHashedPassword(null!, hash, password) != PasswordVerificationResult.Failed;
}

/// <summary>
/// Generates and HMAC-hashes 6-digit OTP verification codes.
/// </summary>
public class OtpService(IOptions<JwtSettings> jwt)
{
    public string NewCode() => RandomNumberGenerator.GetInt32(0, 1_000_000).ToString("D6");

    public string Hash(string nationalId, string purpose, string code)
    {
        using var h = new HMACSHA256(Encoding.UTF8.GetBytes(jwt.Value.Key));
        return Convert.ToHexString(h.ComputeHash(Encoding.UTF8.GetBytes($"{nationalId}|{purpose}|{code}")));
    }

    public bool Matches(string nationalId, string purpose, string code, string? storedHash) =>
        storedHash is not null &&
        CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(Hash(nationalId, purpose, code)),
            Encoding.UTF8.GetBytes(storedHash));
}

/// <summary>
/// Issues and validates JWT access and refresh tokens.
/// </summary>
public class JwtTokenService(IOptions<JwtSettings> options)
{
    private readonly JwtSettings _settings = options.Value;
    private readonly JsonWebTokenHandler _handler = new();

    private string RefreshAudience => _settings.Audience + ".refresh";
    private SymmetricSecurityKey Key => new(Encoding.UTF8.GetBytes(_settings.Key));

    public DateTime AccessExpiresAt => DateTime.UtcNow.AddMinutes(_settings.AccessMinutes);

    public string CreateAccessToken(string nationalId, IEnumerable<string> roles) =>
        Create(
            new Dictionary<string, object> { ["sub"] = nationalId, ["role"] = roles.ToArray() },
            _settings.Audience,
            DateTime.UtcNow.AddMinutes(_settings.AccessMinutes));

    public string CreateRefreshToken(string nationalId, LoginAs loginAs) =>
        Create(
            new Dictionary<string, object> { ["sub"] = nationalId, ["login_as"] = loginAs.ToString() },
            RefreshAudience,
            DateTime.UtcNow.AddDays(_settings.RefreshDays));

    public async Task<(string NationalId, LoginAs LoginAs)?> ValidateRefreshTokenAsync(string refreshToken)
    {
        var result = await _handler.ValidateTokenAsync(refreshToken, new TokenValidationParameters
        {
            ValidIssuer = _settings.Issuer,
            ValidAudience = RefreshAudience,
            IssuerSigningKey = Key,
            ClockSkew = TimeSpan.Zero
        });

        if (!result.IsValid) return null;
        if (!result.Claims.TryGetValue("sub", out var subObj) || subObj is not string nationalId) return null;
        if (!result.Claims.TryGetValue("login_as", out var modeObj) || modeObj is not string modeStr) return null;
        if (!Enum.TryParse<LoginAs>(modeStr, out var loginAs)) return null;

        return (nationalId, loginAs);
    }

    private string Create(Dictionary<string, object> claims, string audience, DateTime expires) =>
        _handler.CreateToken(new SecurityTokenDescriptor
        {
            Claims = claims,
            Issuer = _settings.Issuer,
            Audience = audience,
            Expires = expires,
            SigningCredentials = new SigningCredentials(Key, SecurityAlgorithms.HmacSha256)
        });
}
