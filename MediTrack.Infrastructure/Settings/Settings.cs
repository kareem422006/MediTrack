namespace MediTrack.Infrastructure.Settings;

public class JwtSettings
{
    public string Key { get; set; } = "";
    public string Issuer { get; set; } = "";
    public string Audience { get; set; } = "";
    public int AccessMinutes { get; set; } = 15;
    public int RefreshDays { get; set; } = 10;
}

public class BrevoSettings
{
    public string ApiKey { get; set; } = "";
    public int TemplateId { get; set; } = 1;
    public string SupportEmail { get; set; } = "";
    public string LogoUrl { get; set; } = "";
}