namespace MediTrack.Settings;

/// <summary>
/// Transactional email settings bound from the "Brevo" configuration section.
/// </summary>
public class BrevoSettings
{
    public string ApiKey { get; set; } = string.Empty;
    public int TemplateId { get; set; } = 1;
    public string SupportEmail { get; set; } = string.Empty;
    public string LogoUrl { get; set; } = string.Empty;
}
