using MediTrack.Dtos;
using MediTrack.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Controllers;

[ApiController]
[Route("api/v1/staff/emergency")]
[Authorize(Roles = "Staff")]
public class StaffEmergencyController(EmergencyDispatchService emergency) : ControllerBase
{
    private string? CurrentStaffId => User.Identity?.Name;

    [HttpGet("alerts")]
    public async Task<IActionResult> MonitorAlerts(
        [FromQuery] string? severity,
        [FromQuery] bool includeResolved = false,
        CancellationToken ct = default)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await emergency.MonitorActiveAlertsAsync(CurrentStaffId, severity, includeResolved, ct));
    }

    [HttpGet("dispatches")]
    public async Task<IActionResult> GetDispatches([FromQuery] string? status, CancellationToken ct = default)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await emergency.GetDispatchesAsync(CurrentStaffId, status, ct));
    }

    [HttpPost("dispatches")]
    public async Task<IActionResult> DispatchAmbulance(DispatchAmbulanceRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(
            await emergency.DispatchAmbulanceAsync(CurrentStaffId, req, ct),
            StatusCodes.Status201Created);
    }

    [HttpPatch("dispatches/{dispatchId:long}/status")]
    public async Task<IActionResult> UpdateDispatchStatus(long dispatchId, UpdateAmbulanceDispatchRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await emergency.UpdateDispatchStatusAsync(CurrentStaffId, dispatchId, req, ct));
    }

    [HttpPost("dispatches/{dispatchId:long}/link-admission")]
    public async Task<IActionResult> LinkToAdmission(long dispatchId, LinkDispatchToAdmissionRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(
            await emergency.LinkDispatchToAdmissionAsync(CurrentStaffId, dispatchId, req, ct),
            StatusCodes.Status201Created);
    }
}
