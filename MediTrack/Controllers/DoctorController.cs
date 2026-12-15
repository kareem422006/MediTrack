using MediTrack.Dtos;
using MediTrack.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace MediTrack.Controllers;

[ApiController]
[Authorize(Roles = "Doctor")]
[Route("api/v1/[controller]")]
public class DoctorController(DoctorService doctorService) : ApiControllerBase
{
    // Doctor #1
    [HttpGet("profile")]
    public async Task<IActionResult> GetProfile(CancellationToken ct) =>
        MapResult(await doctorService.GetProfileAsync(CurrentNationalId, ct));

    [HttpPut("profile/contact")]
    public async Task<IActionResult> UpdateContact(UpdateDoctorContactRequest req, CancellationToken ct) =>
        MapResult(await doctorService.UpdateContactAsync(CurrentNationalId, req, ct), "Contact information updated.");

    [HttpPut("profile/password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest req, CancellationToken ct) =>
        MapResult(await doctorService.ChangePasswordAsync(CurrentNationalId, req, ct), "Password updated.");

    // Doctor #2
    [HttpGet("department-head/overview")]
    public async Task<IActionResult> GetDepartmentHeadOverview(CancellationToken ct) =>
        MapResult(await doctorService.GetDepartmentHeadOverviewAsync(CurrentNationalId, ct));

    // Doctor #5
    [HttpGet("appointments")]
    public async Task<IActionResult> GetAppointments(
        [FromQuery] string? scope,
        [FromQuery] string? status,
        [FromQuery] DateOnly? date,
        CancellationToken ct) =>
        MapResult(await doctorService.GetAppointmentsAsync(CurrentNationalId, scope, status, date, ct));

    // Doctor #6
    [HttpPost("appointments")]
    public async Task<IActionResult> BookFollowUpAppointment(BookFollowUpAppointmentRequest req, CancellationToken ct) =>
        MapResult(await doctorService.BookFollowUpAppointmentAsync(CurrentNationalId, req, ct), StatusCodes.Status201Created);

    [HttpPut("appointments/{appointmentId:long}/reschedule")]
    public async Task<IActionResult> RescheduleAppointment(
        long appointmentId,
        RescheduleAppointmentRequest req,
        CancellationToken ct) =>
        MapResult(await doctorService.RescheduleAppointmentAsync(CurrentNationalId, appointmentId, req, ct), "Appointment rescheduled.");

    [HttpPatch("appointments/{appointmentId:long}/status")]
    public async Task<IActionResult> UpdateAppointmentStatus(
        long appointmentId,
        UpdateAppointmentStatusRequest req,
        CancellationToken ct) =>
        MapResult(await doctorService.UpdateAppointmentStatusAsync(CurrentNationalId, appointmentId, req, ct), "Appointment status updated.");

    // Doctor #7
    [HttpGet("patients")]
    public async Task<IActionResult> SearchPatients([FromQuery] string? search, CancellationToken ct) =>
        MapResult(await doctorService.SearchPatientsAsync(CurrentNationalId, search, ct));

    [HttpGet("patients/{patientNationalId}")]
    public async Task<IActionResult> GetPatientProfile(string patientNationalId, CancellationToken ct) =>
        MapResult(await doctorService.GetPatientProfileAsync(CurrentNationalId, patientNationalId, ct));

    // Doctor #8
    [HttpGet("patients/{patientNationalId}/vital-signs")]
    public async Task<IActionResult> GetPatientVitalSigns(string patientNationalId, CancellationToken ct) =>
        MapResult(await doctorService.GetPatientVitalSignsAsync(CurrentNationalId, patientNationalId, ct));

    // Doctor #10
    [HttpPost("medical-records")]
    public async Task<IActionResult> CreateMedicalRecord(CreateMedicalRecordRequest req, CancellationToken ct) =>
        MapResult(await doctorService.CreateMedicalRecordAsync(CurrentNationalId, req, ct), StatusCodes.Status201Created);

    [HttpPut("medical-records/{recordId}")]
    public async Task<IActionResult> UpdateMedicalRecord(
        string recordId,
        UpdateMedicalRecordRequest req,
        CancellationToken ct) =>
        MapResult(await doctorService.UpdateMedicalRecordAsync(CurrentNationalId, recordId, req, ct));

    // Doctor #11
    [HttpGet("diagnostic-tests")]
    public async Task<IActionResult> GetDiagnosticTests(
        [FromQuery] string? search,
        [FromQuery] string? category,
        CancellationToken ct) =>
        MapResult(await doctorService.GetDiagnosticTestsAsync(CurrentNationalId, search, category, ct));

    [HttpPost("medical-records/{recordId}/test-orders")]
    public async Task<IActionResult> CreateTestOrder(
        string recordId,
        CreateTestOrderRequest req,
        CancellationToken ct) =>
        MapResult(await doctorService.CreateTestOrderAsync(CurrentNationalId, recordId, req, ct), StatusCodes.Status201Created);

    [HttpPatch("medical-records/{recordId}/test-orders/{orderNo}/cancel")]
    public async Task<IActionResult> CancelTestOrder(
        string recordId,
        string orderNo,
        CancellationToken ct) =>
        MapResult(await doctorService.CancelTestOrderAsync(CurrentNationalId, recordId, orderNo, ct), "Test order cancelled.");

    // Doctor #12
    [HttpGet("patients/{patientNationalId}/test-results")]
    public async Task<IActionResult> GetPatientTestResults(string patientNationalId, CancellationToken ct) =>
        MapResult(await doctorService.GetPatientTestResultsAsync(CurrentNationalId, patientNationalId, ct));

    [HttpGet("medical-records/{recordId}/test-results")]
    public async Task<IActionResult> GetRecordTestResults(string recordId, CancellationToken ct) =>
        MapResult(await doctorService.GetRecordTestResultsAsync(CurrentNationalId, recordId, ct));

    // Doctor #13
    [HttpPost("medical-records/{recordId}/prescriptions")]
    public async Task<IActionResult> CreatePrescription(
        string recordId,
        CreatePrescriptionRequest req,
        CancellationToken ct) =>
        MapResult(await doctorService.CreatePrescriptionAsync(CurrentNationalId, recordId, req, ct), StatusCodes.Status201Created);

    [HttpPut("medical-records/{recordId}/prescriptions/{prescriptionNo}")]
    public async Task<IActionResult> UpdatePrescription(
        string recordId,
        string prescriptionNo,
        UpdatePrescriptionRequest req,
        CancellationToken ct) =>
        MapResult(await doctorService.UpdatePrescriptionAsync(CurrentNationalId, recordId, prescriptionNo, req, ct));

    [HttpPatch("medical-records/{recordId}/prescriptions/{prescriptionNo}/cancel")]
    public async Task<IActionResult> CancelPrescription(
        string recordId,
        string prescriptionNo,
        CancellationToken ct) =>
        MapResult(await doctorService.CancelPrescriptionAsync(CurrentNationalId, recordId, prescriptionNo, ct), "Prescription cancelled.");

    // Doctor #14 & #15
    [HttpGet("ambulance-dispatches")]
    public async Task<IActionResult> GetAmbulanceDispatches(
        [FromQuery] bool onlyUnadmitted = false,
        CancellationToken ct = default) =>
        MapResult(await doctorService.GetAmbulanceDispatchesAsync(CurrentNationalId, onlyUnadmitted, ct));

    [HttpGet("admissions")]
    public async Task<IActionResult> GetAdmissions(
        [FromQuery] bool activeOnly = false,
        CancellationToken ct = default) =>
        MapResult(await doctorService.GetAdmissionsAsync(CurrentNationalId, activeOnly, ct));

    [HttpGet("admissions/{admissionId}")]
    public async Task<IActionResult> GetAdmission(string admissionId, CancellationToken ct) =>
        MapResult(await doctorService.GetAdmissionAsync(CurrentNationalId, admissionId, ct));

    [HttpPost("admissions")]
    public async Task<IActionResult> CreateAdmission(CreateAdmissionRequest req, CancellationToken ct) =>
        MapResult(await doctorService.CreateAdmissionAsync(CurrentNationalId, req, ct), StatusCodes.Status201Created);

    [HttpPatch("admissions/{admissionId}")]
    public async Task<IActionResult> UpdateAdmission(
        string admissionId,
        UpdateAdmissionRequest req,
        CancellationToken ct) =>
        MapResult(await doctorService.UpdateAdmissionAsync(CurrentNationalId, admissionId, req, ct));

    [HttpPost("admissions/{admissionId}/discharge")]
    public async Task<IActionResult> DischargeAdmission(
        string admissionId,
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] DischargeAdmissionRequest? req,
        CancellationToken ct) =>
        MapResult(await doctorService.DischargeAdmissionAsync(CurrentNationalId, admissionId, req, ct));

    // Doctor #16 & #17
    [HttpGet("operating-rooms/available")]
    public async Task<IActionResult> GetAvailableOperatingRooms(
        [FromQuery] DateOnly surgeryDate,
        [FromQuery] TimeOnly startTime,
        [FromQuery] TimeOnly endTime,
        [FromQuery] int? deptId,
        CancellationToken ct) =>
        MapResult(await doctorService.GetAvailableOperatingRoomsAsync(CurrentNationalId, surgeryDate, startTime, endTime, deptId, ct));

    [HttpGet("surgeries")]
    public async Task<IActionResult> GetSurgeries([FromQuery] string? status, CancellationToken ct) =>
        MapResult(await doctorService.GetSurgeriesAsync(CurrentNationalId, status, ct));

    [HttpPost("surgeries")]
    public async Task<IActionResult> BookSurgery(BookSurgeryRequest req, CancellationToken ct) =>
        MapResult(await doctorService.BookSurgeryAsync(CurrentNationalId, req, ct), StatusCodes.Status201Created);

    [HttpPatch("surgeries/{surgeryId:long}/status")]
    public async Task<IActionResult> UpdateSurgeryStatus(
        long surgeryId,
        UpdateSurgeryStatusRequest req,
        CancellationToken ct) =>
        MapResult(await doctorService.UpdateSurgeryStatusAsync(CurrentNationalId, surgeryId, req, ct), "Surgery status updated.");

    [HttpPut("surgeries/{surgeryId:long}/reschedule")]
    public async Task<IActionResult> RescheduleSurgery(
        long surgeryId,
        RescheduleSurgeryRequest req,
        CancellationToken ct) =>
        MapResult(await doctorService.RescheduleSurgeryAsync(CurrentNationalId, surgeryId, req, ct));
}
