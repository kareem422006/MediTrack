using System.Security.Cryptography;
using System.Text;
using MediTrack.Settings;
using Microsoft.Extensions.Options;

namespace MediTrack.Services;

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
