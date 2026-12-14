using MediTrack.Dtos;
using MediTrack.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Controllers;

[ApiController]
[Route("api/v1/staff/wearables")]
[Authorize(Roles = "Staff")]
public class StaffWearablesController(WearableTelemetryService wearables) : ControllerBase
{
    private string? CurrentStaffId => User.Identity?.Name;

    [HttpPost]
    public async Task<IActionResult> RegisterDevice(RegisterWearableDeviceRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(
            await wearables.RegisterDeviceAsync(CurrentStaffId, req, ct),
            StatusCodes.Status201Created);
    }

    [HttpPut("{deviceId:long}")]
    public async Task<IActionResult> UpdateDevice(long deviceId, UpdateWearableDeviceRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await wearables.UpdateDeviceAsync(CurrentStaffId, deviceId, req, ct));
    }

    [HttpPost("{deviceId:long}/assign")]
    public async Task<IActionResult> AssignDevice(long deviceId, AssignWearableDeviceRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(
            await wearables.AssignDeviceAsync(CurrentStaffId, deviceId, req, ct),
            "Wearable device assigned.");
    }

    [HttpPost("{deviceId:long}/return")]
    public async Task<IActionResult> ReturnDevice(long deviceId, ReturnWearableDeviceRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(
            await wearables.ReturnDeviceAsync(CurrentStaffId, deviceId, req, ct),
            "Wearable device return processed.");
    }

    [HttpGet("health")]
    public async Task<IActionResult> GetDeviceHealth(
        [FromQuery] string? status,
        [FromQuery] bool lowBatteryOnly = false,
        [FromQuery] int lowBatteryThreshold = 20,
        [FromQuery] bool assignedOnly = false,
        CancellationToken ct = default)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await wearables.GetWearableHealthAsync(
            CurrentStaffId, status, lowBatteryOnly, lowBatteryThreshold, assignedOnly, ct));
    }

    [HttpGet("telemetry")]
    public async Task<IActionResult> GetTelemetryStream(
        [FromQuery] long? deviceId,
        [FromQuery] string? patientNationalId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] int limit = 100,
        CancellationToken ct = default)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await wearables.GetIncomingTelemetryStreamAsync(
            CurrentStaffId, deviceId, patientNationalId, from, to, limit, ct));
    }
}
