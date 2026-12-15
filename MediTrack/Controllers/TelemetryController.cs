using MediTrack.Dtos;
using MediTrack.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Controllers;

[ApiController]
[Route("api/v1/telemetry")]
[Authorize(Roles = "Staff,Doctor,Admin")]
public class TelemetryController(WearableTelemetryService telemetry) : ControllerBase
{
    [HttpPost("process")]
    public async Task<IActionResult> ProcessTelemetry(IngestTelemetryRequest req, CancellationToken ct)
    {
        return this.ToActionResult(
            await telemetry.ProcessTelemetryAndEmergencyAsync(User.Identity?.Name, req, ct),
            StatusCodes.Status201Created);
    }
}
