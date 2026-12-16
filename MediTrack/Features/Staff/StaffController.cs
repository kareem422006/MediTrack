using MediTrack.Common.Api;
using MediTrack.Common.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Features.Staff;

/// <summary>
/// Staff clinical support endpoints for beds, admissions, vital signs, patient search, test orders, and prescriptions.
/// </summary>
[ApiController]
[Authorize(Roles = MediTrackConstants.Roles.Staff)]
[Route("api/v1/staff")]
public class StaffController(StaffService staffService) : ApiControllerBase
{
    [HttpGet("beds/availability")]
    public async Task<IActionResult> GetBedAvailability(
        [FromQuery] int? roomBedNo,
        [FromQuery] int fromBed = 1,
        [FromQuery] int toBed = 50,
        CancellationToken ct = default) =>
        Map(await staffService.GetBedAvailabilityAsync(CurrentNationalId, roomBedNo, fromBed, toBed, ct));

    [HttpGet("admissions")]
    public async Task<IActionResult> GetAdmissions(
        [FromQuery] bool activeOnly = true,
        CancellationToken ct = default) =>
        Map(await staffService.GetAdmissionsAsync(CurrentNationalId, activeOnly, ct));

    [HttpPatch("admissions/{admissionId}/bed")]
    public async Task<IActionResult> AssignOrTransferBed(
        string admissionId,
        AssignOrTransferBedRequest req,
        CancellationToken ct) =>
        Map(await staffService.AssignOrTransferBedAsync(CurrentNationalId, admissionId, req, ct), "Bed updated.");

    [HttpPost("vital-signs")]
    public async Task<IActionResult> RecordVitalSigns(RecordVitalSignsRequest req, CancellationToken ct) =>
        Map(await staffService.RecordVitalSignsAsync(CurrentNationalId, req, ct), StatusCodes.Status201Created);

    [HttpGet("patients")]
    public async Task<IActionResult> SearchPatients([FromQuery] string? search, CancellationToken ct) =>
        Map(await staffService.SearchPatientsAsync(CurrentNationalId, search, ct));

    [HttpGet("patients/{patientNationalId}/clinical-summary")]
    public async Task<IActionResult> GetClinicalSupportSummary(string patientNationalId, CancellationToken ct) =>
        Map(await staffService.GetClinicalSupportSummaryAsync(CurrentNationalId, patientNationalId, ct));

    [HttpGet("test-orders/pending")]
    public async Task<IActionResult> GetPendingTestOrders(
        [FromQuery] string? patientNationalId,
        CancellationToken ct) =>
        Map(await staffService.GetTestOrdersAsync(CurrentNationalId, status: null, patientNationalId, pendingPipelineOnly: true, ct));

    [HttpGet("test-orders")]
    public async Task<IActionResult> GetTestOrders(
        [FromQuery] string? status,
        [FromQuery] string? patientNationalId,
        CancellationToken ct) =>
        Map(await staffService.GetTestOrdersAsync(CurrentNationalId, status, patientNationalId, pendingPipelineOnly: false, ct));

    [HttpPatch("test-orders/{recordId}/{orderNo}/status")]
    public async Task<IActionResult> UpdateTestOrderStatus(
        string recordId,
        string orderNo,
        UpdateTestOrderStatusRequest req,
        CancellationToken ct) =>
        Map(await staffService.UpdateTestOrderStatusAsync(CurrentNationalId, recordId, orderNo, req, ct), "Test order status updated.");

    [HttpPut("test-orders/{recordId}/{orderNo}/result")]
    public async Task<IActionResult> UploadTestResult(
        string recordId,
        string orderNo,
        UploadTestResultRequest req,
        CancellationToken ct) =>
        Map(await staffService.UploadTestResultAsync(CurrentNationalId, recordId, orderNo, req, ct));

    [HttpGet("prescriptions/active")]
    public async Task<IActionResult> GetActivePrescriptions(
        [FromQuery] string? patientNationalId,
        CancellationToken ct) =>
        Map(await staffService.GetActivePrescriptionsAsync(CurrentNationalId, patientNationalId, ct));

    [HttpGet("patients/{patientNationalId}/allergies")]
    public async Task<IActionResult> GetPatientAllergies(string patientNationalId, CancellationToken ct) =>
        Map(await staffService.GetPatientAllergiesAsync(CurrentNationalId, patientNationalId, ct));

    [HttpPost("prescriptions/{recordId}/{prescriptionNo}/dispense")]
    public async Task<IActionResult> DispensePrescription(
        string recordId,
        string prescriptionNo,
        DispensePrescriptionRequest req,
        CancellationToken ct) =>
        Map(await staffService.DispensePrescriptionAsync(CurrentNationalId, recordId, prescriptionNo, req, ct));

    [HttpPatch("prescriptions/{recordId}/{prescriptionNo}/status")]
    public async Task<IActionResult> UpdatePrescriptionStatus(
        string recordId,
        string prescriptionNo,
        UpdatePrescriptionStatusRequest req,
        CancellationToken ct) =>
        Map(await staffService.UpdatePrescriptionStatusAsync(CurrentNationalId, recordId, prescriptionNo, req, ct), "Prescription status updated.");
}
