using MediTrack.Dtos;
using MediTrack.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Controllers;

[ApiController]
[Route("api/v1/patient")]
[Authorize(Roles = "Patient")]
public class PatientPortalController(PatientPortalService portal, BillingService billing) : ControllerBase
{
    private string? CurrentPatientId => User.Identity?.Name;

    [HttpGet("profile/contact")]
    public async Task<IActionResult> GetContactProfile(CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentPatientId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await portal.GetContactProfileAsync(CurrentPatientId, ct));
    }

    [HttpPut("profile/contact")]
    public async Task<IActionResult> UpdateContactProfile(UpdatePatientContactRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentPatientId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await portal.UpdateContactProfileAsync(CurrentPatientId, req, ct));
    }

    [HttpPost("profile/change-password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentPatientId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(
            await portal.ChangePasswordAsync(CurrentPatientId, req, ct),
            "Password updated successfully.");
    }

    [HttpGet("profile/medical-info")]
    public async Task<IActionResult> GetMedicalInfo(CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentPatientId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await portal.GetMedicalInfoAsync(CurrentPatientId, ct));
    }

    [HttpPut("profile/emergency-contact")]
    public async Task<IActionResult> UpdateEmergencyContact(UpdateEmergencyContactRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentPatientId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await portal.UpdateEmergencyContactAsync(CurrentPatientId, req, ct));
    }

    [HttpGet("insurance")]
    public async Task<IActionResult> GetInsurance(CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentPatientId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await portal.GetInsuranceInfoAsync(CurrentPatientId, ct));
    }

    [HttpGet("admissions")]
    public async Task<IActionResult> GetAdmissions(CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentPatientId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await portal.GetAdmissionsAsync(CurrentPatientId, ct));
    }

    [HttpGet("surgeries")]
    public async Task<IActionResult> GetSurgeries(CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentPatientId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await portal.GetSurgeriesAsync(CurrentPatientId, ct));
    }

    [HttpGet("wearable")]
    public async Task<IActionResult> GetWearableAndTelemetry(
        [FromQuery] bool includeHistory = false,
        [FromQuery] DateTime? from = null,
        [FromQuery] DateTime? to = null,
        [FromQuery] int limit = 100,
        CancellationToken ct = default)
    {
        if (string.IsNullOrEmpty(CurrentPatientId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await portal.GetWearableAndTelemetryAsync(
            CurrentPatientId, includeHistory, from, to, limit, ct));
    }

    [HttpGet("alerts")]
    public async Task<IActionResult> GetAlerts(CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentPatientId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await portal.GetAlertsAndDispatchesAsync(CurrentPatientId, ct));
    }

    [HttpGet("invoices")]
    public async Task<IActionResult> GetInvoices(CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentPatientId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await billing.GetInvoicesForPatientAsync(CurrentPatientId, ct));
    }

    [HttpGet("invoices/{invoiceId}")]
    public async Task<IActionResult> GetInvoice(string invoiceId, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentPatientId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await billing.GetInvoiceByIdForPatientAsync(CurrentPatientId, invoiceId, ct));
    }

    [HttpPost("invoices/{invoiceId}/pay")]
    public async Task<IActionResult> PayInvoice(string invoiceId, RecordPaymentRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentPatientId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await billing.RecordPaymentViaProcedureAsync(
            staffNationalId: null, expectedPatientNationalId: CurrentPatientId, invoiceId, req, ct));
    }
}
