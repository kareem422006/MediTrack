using MediTrack.Common.Api;
using MediTrack.Common.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Features.ProfilePictures;

/// <summary>
/// Endpoints for uploading, retrieving, and deleting user profile pictures across all authenticated roles.
/// </summary>
[ApiController]
[Route("api/v1/profile-picture")]
[Authorize(Roles = "Patient,Staff,Doctor,Admin")]
public class ProfilePicturesController(ProfilePictureService pictures) : ApiControllerBase
{
    /// <summary>
    /// Returns whether the logged-in user has a custom profile picture and the relative URL to fetch it.
    /// </summary>
    [HttpGet("me/info")]
    [Authorize(Roles = "Patient,Staff,Doctor,Admin")]
    public async Task<IActionResult> GetMyInfo(CancellationToken ct) =>
        Map(await pictures.GetInfoAsync(CurrentNationalId, ct));

    /// <summary>
    /// Serves the logged-in user's custom JPEG profile picture, or 404 when none is set (frontend renders default).
    /// </summary>
    [HttpGet("me")]
    [Authorize(Roles = "Patient,Staff,Doctor,Admin")]
    public async Task<IActionResult> GetMyPicture(CancellationToken ct) =>
        ServePicture(await pictures.GetPictureAsync(CurrentNationalId, IsEmployee(), CurrentNationalId ?? string.Empty, ct));

    /// <summary>
    /// Uploads and processes a new profile picture for the logged-in user (auto center-cropped, resized, and JPEG-compressed).
    /// </summary>
    [HttpPut("me")]
    [Authorize(Roles = "Patient,Staff,Doctor,Admin")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(MediTrackConstants.ProfilePicture.MaxUploadLimitWithOverhead)]
    [RequestFormLimits(MultipartBodyLengthLimit = MediTrackConstants.ProfilePicture.MaxUploadLimitWithOverhead)]
    public async Task<IActionResult> UploadMyPicture([FromForm] UploadProfilePictureRequest req, CancellationToken ct)
    {
        if (req.File is null)
            return BadRequest(new { message = "Profile picture file is required." });

        await using var stream = req.File.OpenReadStream();
        return Map(await pictures.SetAsync(CurrentNationalId, stream, req.File.Length, ct));
    }

    /// <summary>
    /// Deletes the logged-in user's custom profile picture (idempotent).
    /// </summary>
    [HttpDelete("me")]
    [Authorize(Roles = "Patient,Staff,Doctor,Admin")]
    public async Task<IActionResult> DeleteMyPicture(CancellationToken ct) =>
        Map(await pictures.DeleteAsync(CurrentNationalId, ct), "Profile picture deleted successfully.");

    /// <summary>
    /// Serves a target person's custom profile picture (or 404 when none is set), enforcing that patients may only view themselves or doctors.
    /// </summary>
    [HttpGet("{nationalId}")]
    [Authorize(Roles = "Patient,Staff,Doctor,Admin")]
    public async Task<IActionResult> GetByNationalId(string nationalId, CancellationToken ct) =>
        ServePicture(await pictures.GetPictureAsync(CurrentNationalId, IsEmployee(), nationalId, ct));

    private bool IsEmployee() =>
        User.IsInRole(MediTrackConstants.Roles.Staff)
        || User.IsInRole(MediTrackConstants.Roles.Doctor)
        || User.IsInRole(MediTrackConstants.Roles.Admin);

    private IActionResult ServePicture(Common.Results.ServiceResult<ProfilePictureFile> result)
    {
        if (!result.IsSuccess || result.Data is not { } file)
            return Map(result);

        Response.Headers.CacheControl = MediTrackConstants.ProfilePicture.CacheControlHeader;
        Response.Headers.ETag = file.ETag;
        Response.Headers.XContentTypeOptions = "nosniff";

        return PhysicalFile(file.PhysicalPath, file.ContentType);
    }
}
