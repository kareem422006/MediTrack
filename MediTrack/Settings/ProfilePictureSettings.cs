namespace MediTrack.Settings;

/// <summary>
/// Configuration options for profile picture storage, validation, and image processing,
/// bound from the "ProfilePictures" configuration section.
/// </summary>
public class ProfilePictureSettings
{
    public string StoragePath { get; set; } = "Storage/ProfilePictures";
    public long MaxUploadBytes { get; set; } = 1_048_576;
    public int OutputSizePx { get; set; } = 256;
    public int MinInputSizePx { get; set; } = 64;
    public int MaxInputSizePx { get; set; } = 6000;
    public int JpegQuality { get; set; } = 80;
    public long MaxStoredBytes { get; set; } = 102_400;
}
