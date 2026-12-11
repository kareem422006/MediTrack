using System.Text;
using MediTrack.Dtos;
using MediTrack.Settings;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace MediTrack.Services;

public class JwtTokenService(IOptions<JwtSettings> options)
{
    private readonly JwtSettings _s = options.Value;
    private readonly JsonWebTokenHandler _handler = new();

    private string RefreshAudience => _s.Audience + ".refresh";
    private SymmetricSecurityKey Key => new(Encoding.UTF8.GetBytes(_s.Key));

    public DateTime AccessExpiresAt => DateTime.UtcNow.AddMinutes(_s.AccessMinutes);

    public string CreateAccessToken(string nationalId, IEnumerable<string> roles) =>
        Create(new Dictionary<string, object> { ["sub"] = nationalId, ["role"] = roles.ToArray() },
               _s.Audience, DateTime.UtcNow.AddMinutes(_s.AccessMinutes));

    public string CreateRefreshToken(string nationalId, LoginAs loginAs) =>
        Create(new Dictionary<string, object> { ["sub"] = nationalId, ["login_as"] = loginAs.ToString() },
               RefreshAudience, DateTime.UtcNow.AddDays(_s.RefreshDays));

    public async Task<(string NationalId, LoginAs LoginAs)?> ValidateRefreshTokenAsync(string refreshToken)
    {
        var result = await _handler.ValidateTokenAsync(refreshToken, new TokenValidationParameters
        {
            ValidIssuer = _s.Issuer,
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
            Issuer = _s.Issuer,
            Audience = audience,
            Expires = expires,
            SigningCredentials = new SigningCredentials(Key, SecurityAlgorithms.HmacSha256)
        });
}
