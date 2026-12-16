using MediTrack.Common.Api;
using MediTrack.Common.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Features.Wearables;

/// <summary>
/// Staff endpoints for wearable device inventory, assignments, health checks, and telemetry streams.
/// </summary>
[ApiController]
[Route("api/v1/staff/wearables")]
[Authorize(Roles = MediTrackConstants.Roles.Staff)]
public class StaffWearablesController(WearableTelemetryService wearables) : ApiControllerBase
{
    [HttpPost]
    public async Task<IActionResult> RegisterDevice(RegisterWearableDeviceRequest req, CancellationToken ct) =>
        Map(await wearables.RegisterDeviceAsync(CurrentNationalId!, req, ct), StatusCodes.Status201Created);

    [HttpPut("{deviceId:long}")]
    public async Task<IActionResult> UpdateDevice(long deviceId, UpdateWearableDeviceRequest req, CancellationToken ct) =>
        Map(await wearables.UpdateDeviceAsync(CurrentNationalId!, deviceId, req, ct));

    [HttpPost("{deviceId:long}/assign")]
    public async Task<IActionResult> AssignDevice(long deviceId, AssignWearableDeviceRequest req, CancellationToken ct) =>
        Map(await wearables.AssignDeviceAsync(CurrentNationalId!, deviceId, req, ct), "Wearable device assigned.");

    [HttpPost("{deviceId:long}/return")]
    public async Task<IActionResult> ReturnDevice(long deviceId, ReturnWearableDeviceRequest req, CancellationToken ct) =>
        Map(await wearables.ReturnDeviceAsync(CurrentNationalId!, deviceId, req, ct), "Wearable device return processed.");

    [HttpGet("health")]
    public async Task<IActionResult> GetDeviceHealth(
        [FromQuery] string? status,
        [FromQuery] bool lowBatteryOnly = false,
        [FromQuery] int lowBatteryThreshold = 20,
        [FromQuery] bool assignedOnly = false,
        CancellationToken ct = default) =>
        Map(await wearables.GetWearableHealthAsync(
            CurrentNationalId!, status, lowBatteryOnly, lowBatteryThreshold, assignedOnly, ct));

    [HttpGet("telemetry")]
    public async Task<IActionResult> GetTelemetryStream(
        [FromQuery] long? deviceId,
        [FromQuery] string? patientNationalId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] int limit = 100,
        CancellationToken ct = default) =>
        Map(await wearables.GetIncomingTelemetryStreamAsync(
            CurrentNationalId!, deviceId, patientNationalId, from, to, limit, ct));
}

/// <summary>
/// Telemetry ingestion endpoint that invokes <c>sp_ProcessTelemetryAndEmergencyResponse</c>.
/// </summary>
[ApiController]
[Route("api/v1/telemetry")]
[Authorize(Roles = "Staff,Doctor,Admin")]
public class TelemetryController(WearableTelemetryService telemetry) : ApiControllerBase
{
    [HttpPost("process")]
    public async Task<IActionResult> ProcessTelemetry(IngestTelemetryRequest req, CancellationToken ct) =>
        Map(await telemetry.ProcessTelemetryAndEmergencyAsync(CurrentNationalId, req, ct), StatusCodes.Status201Created);
}
