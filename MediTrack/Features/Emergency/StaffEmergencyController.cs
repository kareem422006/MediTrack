using MediTrack.Common.Api;
using MediTrack.Common.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Features.Emergency;

/// <summary>
/// Staff endpoints for monitoring clinical alerts and managing ambulance dispatches.
/// </summary>
[ApiController]
[Route("api/v1/staff/emergency")]
[Authorize(Roles = MediTrackConstants.Roles.Staff)]
public class StaffEmergencyController(EmergencyDispatchService emergency) : ApiControllerBase
{
    [HttpGet("alerts")]
    public async Task<IActionResult> MonitorAlerts(
        [FromQuery] string? severity,
        [FromQuery] bool includeResolved = false,
        CancellationToken ct = default) =>
        Map(await emergency.MonitorActiveAlertsAsync(CurrentNationalId!, severity, includeResolved, ct));

    [HttpGet("dispatches")]
    public async Task<IActionResult> GetDispatches([FromQuery] string? status, CancellationToken ct = default) =>
        Map(await emergency.GetDispatchesAsync(CurrentNationalId!, status, ct));

    [HttpPost("dispatches")]
    public async Task<IActionResult> DispatchAmbulance(DispatchAmbulanceRequest req, CancellationToken ct) =>
        Map(await emergency.DispatchAmbulanceAsync(CurrentNationalId!, req, ct), StatusCodes.Status201Created);

    [HttpPatch("dispatches/{dispatchId:long}/status")]
    public async Task<IActionResult> UpdateDispatchStatus(long dispatchId, UpdateAmbulanceDispatchRequest req, CancellationToken ct) =>
        Map(await emergency.UpdateDispatchStatusAsync(CurrentNationalId!, dispatchId, req, ct));

    [HttpPost("dispatches/{dispatchId:long}/link-admission")]
    public async Task<IActionResult> LinkToAdmission(long dispatchId, LinkDispatchToAdmissionRequest req, CancellationToken ct) =>
        Map(await emergency.LinkDispatchToAdmissionAsync(CurrentNationalId!, dispatchId, req, ct), StatusCodes.Status201Created);
}
