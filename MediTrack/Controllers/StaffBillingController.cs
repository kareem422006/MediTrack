using MediTrack.Dtos;
using MediTrack.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Controllers;

[ApiController]
[Route("api/v1/staff/invoices")]
[Authorize(Roles = "Staff")]
public class StaffBillingController(BillingService billing) : ControllerBase
{
    private string? CurrentStaffId => User.Identity?.Name;

    [HttpGet]
    public async Task<IActionResult> GetInvoices(
        [FromQuery] string? patientNationalId,
        [FromQuery] string? status,
        CancellationToken ct = default)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await billing.GetInvoicesForStaffAsync(CurrentStaffId, patientNationalId, status, ct));
    }

    [HttpGet("{invoiceId}")]
    public async Task<IActionResult> GetInvoice(string invoiceId, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await billing.GetInvoiceByIdForStaffAsync(CurrentStaffId, invoiceId, ct));
    }

    [HttpPost]
    public async Task<IActionResult> CreateInvoice(CreateInvoiceRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(
            await billing.CreateInvoiceAsync(CurrentStaffId, req, ct),
            StatusCodes.Status201Created);
    }

    [HttpPost("generate-insured")]
    public async Task<IActionResult> GenerateInsuredInvoice(GenerateInsuredInvoiceRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(
            await billing.GenerateInsuredInvoiceViaProcedureAsync(CurrentStaffId, req, ct),
            StatusCodes.Status201Created);
    }

    [HttpPost("{invoiceId}/apply-insurance")]
    public async Task<IActionResult> ApplyInsurance(string invoiceId, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await billing.ApplyInsuranceToInvoiceAsync(CurrentStaffId, invoiceId, ct));
    }

    [HttpPatch("{invoiceId}/status")]
    public async Task<IActionResult> UpdateStatus(string invoiceId, UpdateInvoiceStatusRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await billing.UpdateInvoiceStatusAsync(CurrentStaffId, invoiceId, req, ct));
    }

    [HttpPut("{invoiceId}")]
    public async Task<IActionResult> AdjustInvoice(string invoiceId, AdjustInvoiceRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await billing.AdjustInvoiceAsync(CurrentStaffId, invoiceId, req, ct));
    }

    [HttpPost("{invoiceId}/cancel")]
    public async Task<IActionResult> CancelInvoice(string invoiceId, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await billing.CancelInvoiceAsync(CurrentStaffId, invoiceId, ct));
    }

    [HttpPost("{invoiceId}/pay")]
    public async Task<IActionResult> RecordInPersonPayment(string invoiceId, RecordPaymentRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await billing.RecordPaymentViaProcedureAsync(
            CurrentStaffId, expectedPatientNationalId: null, invoiceId, req, ct));
    }
}
