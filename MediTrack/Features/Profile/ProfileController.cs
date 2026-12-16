using MediTrack.Common.Api;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Features.Profile;

/// <summary>
/// Self-service profile endpoints for Admin and Staff employees.
/// </summary>
[ApiController]
[Route("api/v1/profile")]
[Authorize(Roles = "Admin,Staff")]
public class ProfileController(ProfileService profile) : ApiControllerBase
{
    [HttpGet("me")]
    public async Task<IActionResult> GetMyProfile(CancellationToken ct) =>
        Map(await profile.GetMyProfileAsync(CurrentNationalId, ct));

    [HttpGet("me/shifts")]
    public async Task<IActionResult> GetMyShifts(
        [FromQuery] DateOnly? fromDate,
        [FromQuery] DateOnly? toDate,
        [FromQuery] string? shiftType,
        CancellationToken ct) =>
        Map(await profile.GetMyShiftsAsync(CurrentNationalId, fromDate, toDate, shiftType, ct));

    [HttpPut("me/contact")]
    public async Task<IActionResult> UpdateMyContact(UpdateMyContactRequest req, CancellationToken ct) =>
        Map(await profile.UpdateMyContactAsync(CurrentNationalId, req, ct));

    [HttpPut("me/password")]
    public async Task<IActionResult> ChangeMyPassword(ChangeMyPasswordRequest req, CancellationToken ct) =>
        Map(await profile.ChangeMyPasswordAsync(CurrentNationalId, req, ct), "Password updated successfully.");
}
