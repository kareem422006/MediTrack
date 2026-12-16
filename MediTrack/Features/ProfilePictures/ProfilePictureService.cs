using System.Text.RegularExpressions;
using MediTrack.Common.Constants;
using MediTrack.Common.Results;
using MediTrack.Data;
using MediTrack.Settings;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SixLabors.ImageSharp;
using SixLabors.ImageSharp.Formats;
using SixLabors.ImageSharp.Formats.Bmp;
using SixLabors.ImageSharp.Formats.Gif;
using SixLabors.ImageSharp.Formats.Jpeg;
using SixLabors.ImageSharp.Formats.Png;
using SixLabors.ImageSharp.Formats.Webp;
using SixLabors.ImageSharp.PixelFormats;
using SixLabors.ImageSharp.Processing;

namespace MediTrack.Features.ProfilePictures;

/// <summary>
/// Manages profile picture metadata, retrieval (with role-based privacy and default SVG fallback),
/// validated image ingestion/processing, and deletion.
/// </summary>
public partial class ProfilePictureService(
    AppDbContext db,
    IOptions<ProfilePictureSettings> options,
    IHostEnvironment env,
    ILogger<ProfilePictureService> logger)
{
    private readonly ProfilePictureSettings _settings = options.Value;

    [GeneratedRegex(MediTrackConstants.ProfilePicture.FileNamePattern)]
    private static partial Regex ValidFileNameRegex();

    private static readonly HashSet<IImageFormat> AllowedFormats =
    [
        JpegFormat.Instance,
        PngFormat.Instance,
        WebpFormat.Instance,
        GifFormat.Instance,
        BmpFormat.Instance
    ];

    /// <summary>
    /// Returns whether the caller has a custom profile picture stored and the relative URL to fetch it.
    /// </summary>
    public async Task<ServiceResult<ProfilePictureInfoResponse>> GetInfoAsync(
        string? nationalId,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(nationalId))
            return ServiceResult<ProfilePictureInfoResponse>.Unauthorized();

        var profilePic = await db.People
            .AsNoTracking()
            .Where(p => p.NationalId == nationalId)
            .Select(p => p.ProfilePic)
            .FirstOrDefaultAsync(ct);

        var exists = await db.People
            .AsNoTracking()
            .AnyAsync(p => p.NationalId == nationalId, ct);

        if (!exists)
            return ServiceResult<ProfilePictureInfoResponse>.NotFound("Person was not found.");

        var hasCustom = false;
        if (!string.IsNullOrWhiteSpace(profilePic) && ValidFileNameRegex().IsMatch(profilePic))
        {
            var storageRoot = ResolveRoot(_settings.StoragePath);
            var fullPath = TryResolveSafePath(storageRoot, profilePic);
            hasCustom = fullPath is not null && File.Exists(fullPath);
        }

        return ServiceResult<ProfilePictureInfoResponse>.Ok(
            new ProfilePictureInfoResponse(hasCustom, $"/api/v1/profile-picture/{nationalId}"));
    }

    /// <summary>
    /// Resolves the target person's custom JPEG profile picture, enforcing that patients may only view
    /// their own picture or any doctor's picture, and returning 404 when no custom picture is stored.
    /// </summary>
    public async Task<ServiceResult<ProfilePictureFile>> GetPictureAsync(
        string? viewerNationalId,
        bool viewerIsEmployee,
        string targetNationalId,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(viewerNationalId))
            return ServiceResult<ProfilePictureFile>.Unauthorized();

        var person = await db.People
            .AsNoTracking()
            .Where(p => p.NationalId == targetNationalId)
            .Select(p => new { p.NationalId, p.ProfilePic })
            .FirstOrDefaultAsync(ct);

        if (person is null)
            return ServiceResult<ProfilePictureFile>.NotFound("Person was not found.");

        var isDoctor = await db.Doctors
            .AsNoTracking()
            .AnyAsync(d => d.NationalId == targetNationalId, ct);

        if (!viewerIsEmployee
            && !string.Equals(viewerNationalId, targetNationalId, StringComparison.Ordinal)
            && !isDoctor)
        {
            return ServiceResult<ProfilePictureFile>.Forbidden("You are not allowed to view this user's profile picture.");
        }

        if (!string.IsNullOrWhiteSpace(person.ProfilePic))
        {
            if (!ValidFileNameRegex().IsMatch(person.ProfilePic))
            {
                logger.LogWarning("Invalid Profile_pic value '{FileName}' for person {NationalId}.",
                    person.ProfilePic, targetNationalId);
            }
            else
            {
                var storageRoot = ResolveRoot(_settings.StoragePath);
                var fullPath = TryResolveSafePath(storageRoot, person.ProfilePic);
                if (fullPath is not null && File.Exists(fullPath))
                {
                    return ServiceResult<ProfilePictureFile>.Ok(new ProfilePictureFile(
                        fullPath,
                        MediTrackConstants.ProfilePicture.JpegContentType,
                        $"\"{person.ProfilePic}\""));
                }

                logger.LogWarning("Profile picture file '{FileName}' missing on disk for person {NationalId}.",
                    person.ProfilePic, targetNationalId);
            }
        }

        return ServiceResult<ProfilePictureFile>.NotFound("Profile picture was not found.");
    }

    /// <summary>
    /// Validates, center-crops, resizes, strips metadata, compresses as JPEG, and stores a new profile picture.
    /// </summary>
    public async Task<ServiceResult<ProfilePictureInfoResponse>> SetAsync(
        string? nationalId,
        Stream upload,
        long length,
        CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(nationalId))
            return ServiceResult<ProfilePictureInfoResponse>.Unauthorized();

        if (length <= 0)
            return ServiceResult<ProfilePictureInfoResponse>.ValidationFailed("Profile picture file cannot be empty.");

        if (length > _settings.MaxUploadBytes)
            return ServiceResult<ProfilePictureInfoResponse>.ValidationFailed(
                $"Profile picture exceeds the maximum allowed size of {_settings.MaxUploadBytes} bytes.");

        await using var inputBuffer = new MemoryStream();
        await CopyBoundedAsync(upload, inputBuffer, _settings.MaxUploadBytes + 1, ct);
        if (inputBuffer.Length == 0)
            return ServiceResult<ProfilePictureInfoResponse>.ValidationFailed("Profile picture file cannot be empty.");
        if (inputBuffer.Length > _settings.MaxUploadBytes)
            return ServiceResult<ProfilePictureInfoResponse>.ValidationFailed(
                $"Profile picture exceeds the maximum allowed size of {_settings.MaxUploadBytes} bytes.");

        inputBuffer.Position = 0;
        ImageInfo info;
        try
        {
            info = await Image.IdentifyAsync(inputBuffer, ct);
        }
        catch (Exception ex) when (ex is UnknownImageFormatException or InvalidImageContentException or NotSupportedException)
        {
            return ServiceResult<ProfilePictureInfoResponse>.ValidationFailed("Uploaded file is not a valid supported image.");
        }

        if (info.Metadata.DecodedImageFormat is null || !AllowedFormats.Contains(info.Metadata.DecodedImageFormat))
            return ServiceResult<ProfilePictureInfoResponse>.ValidationFailed(
                "Unsupported image format. Allowed formats are JPEG, PNG, WebP, GIF, and BMP.");

        if (info.Width < _settings.MinInputSizePx || info.Height < _settings.MinInputSizePx
            || info.Width > _settings.MaxInputSizePx || info.Height > _settings.MaxInputSizePx)
        {
            return ServiceResult<ProfilePictureInfoResponse>.ValidationFailed(
                $"Image dimensions must be between {_settings.MinInputSizePx}x{_settings.MinInputSizePx} and {_settings.MaxInputSizePx}x{_settings.MaxInputSizePx} pixels.");
        }

        inputBuffer.Position = 0;
        using var image = await Image.LoadAsync<Rgba32>(inputBuffer, ct);

        while (image.Frames.Count > 1)
            image.Frames.RemoveFrame(image.Frames.Count - 1);

        image.Mutate(ctx =>
        {
            ctx.AutoOrient();
            ctx.BackgroundColor(Color.White);
            ctx.Resize(new ResizeOptions
            {
                Size = new Size(_settings.OutputSizePx, _settings.OutputSizePx),
                Mode = ResizeMode.Crop,
                Position = AnchorPositionMode.Center
            });
        });

        image.Metadata.ExifProfile = null;
        image.Metadata.IptcProfile = null;
        image.Metadata.XmpProfile = null;
        image.Metadata.IccProfile = null;

        await using var encodedStream = new MemoryStream();
        var quality = _settings.JpegQuality;
        while (true)
        {
            encodedStream.SetLength(0);
            encodedStream.Position = 0;
            await image.SaveAsJpegAsync(encodedStream, new JpegEncoder { Quality = quality }, ct);

            if (encodedStream.Length <= _settings.MaxStoredBytes)
                break;

            if (quality <= MediTrackConstants.ProfilePicture.MinJpegQuality)
                return ServiceResult<ProfilePictureInfoResponse>.ValidationFailed(
                    $"Processed image exceeds the maximum stored size of {_settings.MaxStoredBytes} bytes.");

            quality = Math.Max(
                MediTrackConstants.ProfilePicture.MinJpegQuality,
                quality - MediTrackConstants.ProfilePicture.JpegQualityStep);
        }

        var person = await db.People.FirstOrDefaultAsync(p => p.NationalId == nationalId, ct);
        if (person is null)
            return ServiceResult<ProfilePictureInfoResponse>.NotFound("Person was not found.");

        var storageRoot = ResolveRoot(_settings.StoragePath);
        Directory.CreateDirectory(storageRoot);

        var newFileName = $"{Guid.NewGuid():N}.jpg";
        var newFullPath = TryResolveSafePath(storageRoot, newFileName)
            ?? throw new InvalidOperationException("Resolved profile picture path escaped storage root.");

        encodedStream.Position = 0;
        await using (var fs = new FileStream(newFullPath, FileMode.CreateNew, FileAccess.Write, FileShare.None))
        {
            await encodedStream.CopyToAsync(fs, ct);
        }

        var oldFileName = person.ProfilePic;
        person.ProfilePic = newFileName;

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch
        {
            TryDeleteFile(newFullPath, nationalId);
            throw;
        }

        if (!string.IsNullOrWhiteSpace(oldFileName) && ValidFileNameRegex().IsMatch(oldFileName))
        {
            var oldFullPath = TryResolveSafePath(storageRoot, oldFileName);
            if (oldFullPath is not null)
                TryDeleteFile(oldFullPath, nationalId);
        }

        return ServiceResult<ProfilePictureInfoResponse>.Ok(
            new ProfilePictureInfoResponse(true, $"/api/v1/profile-picture/{nationalId}"));
    }

    /// <summary>
    /// Clears the caller's profile picture reference in the database and deletes the stored file if present.
    /// </summary>
    public async Task<ServiceResult> DeleteAsync(string? nationalId, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(nationalId))
            return ServiceResult.Unauthorized();

        var person = await db.People.FirstOrDefaultAsync(p => p.NationalId == nationalId, ct);
        if (person is null)
            return ServiceResult.NotFound("Person was not found.");

        var oldFileName = person.ProfilePic;
        if (!string.IsNullOrWhiteSpace(oldFileName))
        {
            person.ProfilePic = null;
            await db.SaveChangesAsync(ct);

            if (ValidFileNameRegex().IsMatch(oldFileName))
            {
                var storageRoot = ResolveRoot(_settings.StoragePath);
                var oldFullPath = TryResolveSafePath(storageRoot, oldFileName);
                if (oldFullPath is not null)
                    TryDeleteFile(oldFullPath, nationalId);
            }
        }

        return ServiceResult.Ok();
    }

    private string ResolveRoot(string relativeOrAbsolutePath)
    {
        var combined = Path.IsPathRooted(relativeOrAbsolutePath)
            ? relativeOrAbsolutePath
            : Path.Combine(env.ContentRootPath, relativeOrAbsolutePath);
        return Path.GetFullPath(combined);
    }

    private static string? TryResolveSafePath(string rootPath, string fileName)
    {
        var normalizedRoot = Path.GetFullPath(rootPath)
            .TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar)
            + Path.DirectorySeparatorChar;
        var candidate = Path.GetFullPath(Path.Combine(normalizedRoot, fileName));
        return candidate.StartsWith(normalizedRoot, StringComparison.OrdinalIgnoreCase)
            ? candidate
            : null;
    }

    private void TryDeleteFile(string fullPath, string nationalId)
    {
        try
        {
            if (File.Exists(fullPath))
                File.Delete(fullPath);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Failed to delete profile picture file '{Path}' for person {NationalId}.", fullPath, nationalId);
        }
    }

    private static async Task CopyBoundedAsync(Stream source, Stream destination, long maxBytes, CancellationToken ct)
    {
        var buffer = new byte[81920];
        long total = 0;
        while (total < maxBytes)
        {
            var toRead = (int)Math.Min(buffer.Length, maxBytes - total);
            var read = await source.ReadAsync(buffer.AsMemory(0, toRead), ct);
            if (read == 0)
                break;

            await destination.WriteAsync(buffer.AsMemory(0, read), ct);
            total += read;
        }
    }
}
