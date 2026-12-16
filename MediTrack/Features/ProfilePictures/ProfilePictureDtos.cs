using Microsoft.AspNetCore.Http;

namespace MediTrack.Features.ProfilePictures;

/// <summary>
/// Multipart form payload for uploading a new profile picture.
/// </summary>
public record UploadProfilePictureRequest(IFormFile? File);

/// <summary>
/// Metadata describing whether a person has a custom profile picture and its relative fetch URL.
/// </summary>
public record ProfilePictureInfoResponse(bool HasCustomPicture, string Url);

/// <summary>
/// Internal service result representing a resolved profile picture file on disk.
/// </summary>
public record ProfilePictureFile(string PhysicalPath, string ContentType, string ETag);
