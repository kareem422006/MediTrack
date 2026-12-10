using System.Text;
using MediTrack.Application.Common.Interfaces;
using MediTrack.Infrastructure.Settings;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace MediTrack.Infrastructure.Services;

public class JwtTokenService(IOptions<JwtSettings> options) : IJwtTokenService
{
    private readonly JwtSettings _s = options.Value;
    private readonly JsonWebTokenHandler _handler = new();

    // The refresh token has a different audience, so it can't be used as an access token.
    private string RefreshAudience => _s.Audience + ".refresh";
    private SymmetricSecurityKey Key => new(Encoding.UTF8.GetBytes(_s.Key));

    public DateTime AccessExpiresAt => DateTime.UtcNow.AddMinutes(_s.AccessMinutes);

    public string CreateAccessToken(string nationalId, IEnumerable<string> roles) =>
        Create(new Dictionary<string, object> { ["sub"] = nationalId, ["role"] = roles.ToArray() },
               _s.Audience, DateTime.UtcNow.AddMinutes(_s.AccessMinutes));

    public string CreateRefreshToken(string nationalId) =>
        Create(new Dictionary<string, object> { ["sub"] = nationalId },
               RefreshAudience, DateTime.UtcNow.AddDays(_s.RefreshDays));

    public async Task<string?> ValidateRefreshTokenAsync(string refreshToken)
    {
        var result = await _handler.ValidateTokenAsync(refreshToken, new TokenValidationParameters
        {
            ValidIssuer = _s.Issuer,
            ValidAudience = RefreshAudience,
            IssuerSigningKey = Key,
            ClockSkew = TimeSpan.Zero
        });
        return result.IsValid && result.Claims.TryGetValue("sub", out var sub) ? sub as string : null;
    }

    private string Create(Dictionary<string, object> claims, string audience, DateTime expires) =>
        _handler.CreateToken(new SecurityTokenDescriptor
        {
            Claims = claims,
            Issuer = _s.Issuer,
            Audience = audience,
            Expires = expires,
            SigningCredentials = new SigningCredentials(Key, SecurityAlgorithms.HmacSha256)
        });
}