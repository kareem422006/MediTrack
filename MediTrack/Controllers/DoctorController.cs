using MediTrack.Dtos;
using MediTrack.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Controllers;

[ApiController]
[Route("api/v1/doctor")]
[Authorize(Roles = "Doctor")]
public class DoctorController(DoctorClinicalService clinical) : ControllerBase
{
    private string? CurrentDoctorId => User.Identity?.Name;

    [HttpGet("telemetry")]
    public async Task<IActionResult> GetMonitoredPatientsTelemetry(
        [FromQuery] string? patientNationalId,
        [FromQuery] long? deviceId,
        [FromQuery] bool activeOnly = true,
        [FromQuery] bool anomaliesOnly = false,
        [FromQuery] DateTime? from = null,
        [FromQuery] DateTime? to = null,
        [FromQuery] int maxReadingsPerPatient = 100,
        CancellationToken ct = default)
    {
        if (string.IsNullOrEmpty(CurrentDoctorId))
            return Unauthorized(new { message = "Invalid credentials." });

        var result = await clinical.GetMonitoredPatientsTelemetryAsync(
            CurrentDoctorId, patientNationalId, deviceId, activeOnly, anomaliesOnly, from, to, maxReadingsPerPatient, ct);
        return this.ToActionResult(result);
    }

    [HttpGet("alerts")]
    public async Task<IActionResult> GetClinicalAlerts(
        [FromQuery] string? status,
        [FromQuery] string? severity,
        [FromQuery] string? patientNationalId,
        [FromQuery] bool unacknowledgedOnly = false,
        CancellationToken ct = default)
    {
        if (string.IsNullOrEmpty(CurrentDoctorId))
            return Unauthorized(new { message = "Invalid credentials." });

        var result = await clinical.GetClinicalAlertsAsync(
            CurrentDoctorId, status, severity, patientNationalId, unacknowledgedOnly, ct);
        return this.ToActionResult(result);
    }

    [HttpPost("alerts/{alertId}/acknowledge")]
    public async Task<IActionResult> AcknowledgeAlert(string alertId, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentDoctorId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await clinical.AcknowledgeAlertAsync(CurrentDoctorId, alertId, ct));
    }

    [HttpPatch("alerts/{alertId}/status")]
    public async Task<IActionResult> UpdateAlertStatus(string alertId, UpdateAlertStatusRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentDoctorId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await clinical.UpdateAlertStatusAsync(CurrentDoctorId, alertId, req, ct));
    }

    [HttpPost("alerts/{alertId}/follow-up")]
    public async Task<IActionResult> InitiateFollowUpCare(string alertId, InitiateFollowUpCareRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentDoctorId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(
            await clinical.InitiateFollowUpCareAsync(CurrentDoctorId, alertId, req, ct),
            StatusCodes.Status201Created);
    }

    [HttpPost("alerts/{alertId}/emergency-admission")]
    public async Task<IActionResult> InitiateEmergencyAdmission(string alertId, InitiateEmergencyAdmissionRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentDoctorId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(
            await clinical.InitiateEmergencyAdmissionAsync(CurrentDoctorId, alertId, req, ct),
            StatusCodes.Status201Created);
    }
}
