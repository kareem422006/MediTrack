using MediTrack.Common.Api;
using MediTrack.Common.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Features.Billing;

/// <summary>
/// Staff endpoints for creating, generating, adjusting, and recording payments on patient invoices.
/// </summary>
[ApiController]
[Route("api/v1/staff/invoices")]
[Authorize(Roles = MediTrackConstants.Roles.Staff)]
public class StaffBillingController(BillingService billing) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetInvoices(
        [FromQuery] string? patientNationalId,
        [FromQuery] string? status,
        CancellationToken ct = default) =>
        Map(await billing.GetInvoicesForStaffAsync(CurrentNationalId!, patientNationalId, status, ct));

    [HttpGet("{invoiceId}")]
    public async Task<IActionResult> GetInvoice(string invoiceId, CancellationToken ct) =>
        Map(await billing.GetInvoiceByIdForStaffAsync(CurrentNationalId!, invoiceId, ct));

    [HttpPost]
    public async Task<IActionResult> CreateInvoice(CreateInvoiceRequest req, CancellationToken ct) =>
        Map(await billing.CreateInvoiceAsync(CurrentNationalId!, req, ct), StatusCodes.Status201Created);

    [HttpPost("generate-insured")]
    public async Task<IActionResult> GenerateInsuredInvoice(GenerateInsuredInvoiceRequest req, CancellationToken ct) =>
        Map(await billing.GenerateInsuredInvoiceViaProcedureAsync(CurrentNationalId!, req, ct), StatusCodes.Status201Created);

    [HttpPost("{invoiceId}/apply-insurance")]
    public async Task<IActionResult> ApplyInsurance(string invoiceId, CancellationToken ct) =>
        Map(await billing.ApplyInsuranceToInvoiceAsync(CurrentNationalId!, invoiceId, ct));

    [HttpPatch("{invoiceId}/status")]
    public async Task<IActionResult> UpdateStatus(string invoiceId, UpdateInvoiceStatusRequest req, CancellationToken ct) =>
        Map(await billing.UpdateInvoiceStatusAsync(CurrentNationalId!, invoiceId, req, ct));

    [HttpPut("{invoiceId}")]
    public async Task<IActionResult> AdjustInvoice(string invoiceId, AdjustInvoiceRequest req, CancellationToken ct) =>
        Map(await billing.AdjustInvoiceAsync(CurrentNationalId!, invoiceId, req, ct));

    [HttpPost("{invoiceId}/cancel")]
    public async Task<IActionResult> CancelInvoice(string invoiceId, CancellationToken ct) =>
        Map(await billing.CancelInvoiceAsync(CurrentNationalId!, invoiceId, ct));

    [HttpPost("{invoiceId}/pay")]
    public async Task<IActionResult> RecordInPersonPayment(string invoiceId, RecordPaymentRequest req, CancellationToken ct) =>
        Map(await billing.RecordPaymentViaProcedureAsync(CurrentNationalId!, expectedPatientNationalId: null, invoiceId, req, ct));
}
