namespace MediTrack.Application.Common.Interfaces;

public interface IPasswordService
{
    string Hash(string password);
    bool Verify(string hash, string password);
}

public interface IOtpService
{
    string NewCode();
    string Hash(string nationalId, string purpose, string code);
    bool Matches(string nationalId, string purpose, string code, string? storedHash);
}

public interface IJwtTokenService
{
    string CreateAccessToken(string nationalId, IEnumerable<string> roles);
    string CreateRefreshToken(string nationalId);
    Task<string?> ValidateRefreshTokenAsync(string refreshToken);   // returns National_ID or null
    DateTime AccessExpiresAt { get; }
}

public interface IEmailSender
{
    Task SendCodeAsync(string toEmail, string toName, string code, string purpose,
        int expiryMinutes, string device, CancellationToken ct);
}