using MediTrack.Common.Api;
using MediTrack.Common.Constants;
using MediTrack.Common.Dtos;
using MediTrack.Features.Appointments;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace MediTrack.Features.Doctors;

/// <summary>
/// Doctor-facing endpoints for profile, department overview, appointments, patients, medical records, tests, prescriptions, admissions, and surgeries.
/// </summary>
[ApiController]
[Authorize(Roles = MediTrackConstants.Roles.Doctor)]
[Route("api/v1/doctor")]
public class DoctorsController(
    DoctorService doctorService,
    DoctorClinicalService clinicalService) : ApiControllerBase
{
    [HttpGet("profile")]
    public async Task<IActionResult> GetProfile(CancellationToken ct) =>
        Map(await doctorService.GetProfileAsync(CurrentNationalId, ct));

    [HttpPut("profile/contact")]
    public async Task<IActionResult> UpdateContact(UpdateDoctorContactRequest req, CancellationToken ct) =>
        Map(await doctorService.UpdateContactAsync(CurrentNationalId, req, ct), "Contact information updated.");

    [HttpPut("profile/password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest req, CancellationToken ct) =>
        Map(await doctorService.ChangePasswordAsync(CurrentNationalId, req, ct), "Password updated.");

    [HttpGet("department-head/overview")]
    public async Task<IActionResult> GetDepartmentHeadOverview(CancellationToken ct) =>
        Map(await doctorService.GetDepartmentHeadOverviewAsync(CurrentNationalId, ct));

    [HttpGet("appointments")]
    public async Task<IActionResult> GetAppointments(
        [FromQuery] string? scope,
        [FromQuery] string? status,
        [FromQuery] DateOnly? date,
        CancellationToken ct) =>
        Map(await doctorService.GetAppointmentsAsync(CurrentNationalId, scope, status, date, ct));

    [HttpPost("appointments")]
    public async Task<IActionResult> BookFollowUpAppointment(BookFollowUpAppointmentRequest req, CancellationToken ct) =>
        Map(await doctorService.BookFollowUpAppointmentAsync(CurrentNationalId, req, ct), StatusCodes.Status201Created);

    [HttpPut("appointments/{appointmentId:long}/reschedule")]
    public async Task<IActionResult> RescheduleAppointment(
        long appointmentId,
        RescheduleAppointmentRequest req,
        CancellationToken ct) =>
        Map(await doctorService.RescheduleAppointmentAsync(CurrentNationalId, appointmentId, req, ct), "Appointment rescheduled.");

    [HttpPatch("appointments/{appointmentId:long}/status")]
    public async Task<IActionResult> UpdateAppointmentStatus(
        long appointmentId,
        UpdateAppointmentStatusRequest req,
        CancellationToken ct) =>
        Map(await doctorService.UpdateAppointmentStatusAsync(CurrentNationalId, appointmentId, req, ct), "Appointment status updated.");

    [HttpPost("consultations/complete")]
    public async Task<IActionResult> CompleteConsultation(
        CompleteConsultationRequest req,
        CancellationToken ct) =>
        Map(await doctorService.CompleteConsultationAsync(CurrentNationalId, req, ct), StatusCodes.Status201Created);

    [HttpGet("patients")]
    public async Task<IActionResult> SearchPatients([FromQuery] string? search, CancellationToken ct) =>
        Map(await doctorService.SearchPatientsAsync(CurrentNationalId, search, ct));

    [HttpGet("patients/{patientNationalId}")]
    public async Task<IActionResult> GetPatientProfile(string patientNationalId, CancellationToken ct) =>
        Map(await doctorService.GetPatientProfileAsync(CurrentNationalId, patientNationalId, ct));

    [HttpGet("patients/{patientNationalId}/vital-signs")]
    public async Task<IActionResult> GetPatientVitalSigns(string patientNationalId, CancellationToken ct) =>
        Map(await doctorService.GetPatientVitalSignsAsync(CurrentNationalId, patientNationalId, ct));

    [HttpPost("medical-records")]
    public async Task<IActionResult> CreateMedicalRecord(CreateMedicalRecordRequest req, CancellationToken ct) =>
        Map(await doctorService.CreateMedicalRecordAsync(CurrentNationalId, req, ct), StatusCodes.Status201Created);

    [HttpPut("medical-records/{recordId}")]
    public async Task<IActionResult> UpdateMedicalRecord(
        string recordId,
        UpdateMedicalRecordRequest req,
        CancellationToken ct) =>
        Map(await doctorService.UpdateMedicalRecordAsync(CurrentNationalId, recordId, req, ct));

    [HttpGet("diagnostic-tests")]
    public async Task<IActionResult> GetDiagnosticTests(
        [FromQuery] string? search,
        [FromQuery] string? category,
        CancellationToken ct) =>
        Map(await doctorService.GetDiagnosticTestsAsync(CurrentNationalId, search, category, ct));

    [HttpPost("medical-records/{recordId}/test-orders")]
    public async Task<IActionResult> CreateTestOrder(
        string recordId,
        CreateTestOrderRequest req,
        CancellationToken ct) =>
        Map(await doctorService.CreateTestOrderAsync(CurrentNationalId, recordId, req, ct), StatusCodes.Status201Created);

    [HttpPatch("medical-records/{recordId}/test-orders/{orderNo}/cancel")]
    public async Task<IActionResult> CancelTestOrder(
        string recordId,
        string orderNo,
        CancellationToken ct) =>
        Map(await doctorService.CancelTestOrderAsync(CurrentNationalId, recordId, orderNo, ct), "Test order cancelled.");

    [HttpGet("patients/{patientNationalId}/test-results")]
    public async Task<IActionResult> GetPatientTestResults(string patientNationalId, CancellationToken ct) =>
        Map(await doctorService.GetPatientTestResultsAsync(CurrentNationalId, patientNationalId, ct));

    [HttpGet("medical-records/{recordId}/test-results")]
    public async Task<IActionResult> GetRecordTestResults(string recordId, CancellationToken ct) =>
        Map(await doctorService.GetRecordTestResultsAsync(CurrentNationalId, recordId, ct));

    [HttpPost("medical-records/{recordId}/prescriptions")]
    public async Task<IActionResult> CreatePrescription(
        string recordId,
        CreatePrescriptionRequest req,
        CancellationToken ct) =>
        Map(await doctorService.CreatePrescriptionAsync(CurrentNationalId, recordId, req, ct), StatusCodes.Status201Created);

    [HttpPut("medical-records/{recordId}/prescriptions/{prescriptionNo}")]
    public async Task<IActionResult> UpdatePrescription(
        string recordId,
        string prescriptionNo,
        UpdatePrescriptionRequest req,
        CancellationToken ct) =>
        Map(await doctorService.UpdatePrescriptionAsync(CurrentNationalId, recordId, prescriptionNo, req, ct));

    [HttpPatch("medical-records/{recordId}/prescriptions/{prescriptionNo}/cancel")]
    public async Task<IActionResult> CancelPrescription(
        string recordId,
        string prescriptionNo,
        CancellationToken ct) =>
        Map(await doctorService.CancelPrescriptionAsync(CurrentNationalId, recordId, prescriptionNo, ct), "Prescription cancelled.");

    [HttpGet("ambulance-dispatches")]
    public async Task<IActionResult> GetAmbulanceDispatches(
        [FromQuery] bool onlyUnadmitted = false,
        CancellationToken ct = default) =>
        Map(await doctorService.GetAmbulanceDispatchesAsync(CurrentNationalId, onlyUnadmitted, ct));

    [HttpGet("admissions")]
    public async Task<IActionResult> GetAdmissions(
        [FromQuery] bool activeOnly = false,
        CancellationToken ct = default) =>
        Map(await doctorService.GetAdmissionsAsync(CurrentNationalId, activeOnly, ct));

    [HttpGet("admissions/{admissionId}")]
    public async Task<IActionResult> GetAdmission(string admissionId, CancellationToken ct) =>
        Map(await doctorService.GetAdmissionAsync(CurrentNationalId, admissionId, ct));

    [HttpPost("admissions")]
    public async Task<IActionResult> CreateAdmission(CreateAdmissionRequest req, CancellationToken ct) =>
        Map(await doctorService.CreateAdmissionAsync(CurrentNationalId, req, ct), StatusCodes.Status201Created);

    [HttpPatch("admissions/{admissionId}")]
    public async Task<IActionResult> UpdateAdmission(
        string admissionId,
        UpdateAdmissionRequest req,
        CancellationToken ct) =>
        Map(await doctorService.UpdateAdmissionAsync(CurrentNationalId, admissionId, req, ct));

    [HttpPost("admissions/{admissionId}/discharge")]
    public async Task<IActionResult> DischargeAdmission(
        string admissionId,
        [FromBody(EmptyBodyBehavior = EmptyBodyBehavior.Allow)] DischargeAdmissionRequest? req,
        CancellationToken ct) =>
        Map(await doctorService.DischargeAdmissionAsync(CurrentNationalId, admissionId, req, ct));

    [HttpGet("operating-rooms/available")]
    public async Task<IActionResult> GetAvailableOperatingRooms(
        [FromQuery] DateOnly surgeryDate,
        [FromQuery] TimeOnly startTime,
        [FromQuery] TimeOnly endTime,
        [FromQuery] int? deptId,
        CancellationToken ct) =>
        Map(await doctorService.GetAvailableOperatingRoomsAsync(CurrentNationalId, surgeryDate, startTime, endTime, deptId, ct));

    [HttpGet("surgeries")]
    public async Task<IActionResult> GetSurgeries([FromQuery] string? status, CancellationToken ct) =>
        Map(await doctorService.GetSurgeriesAsync(CurrentNationalId, status, ct));

    [HttpPost("surgeries")]
    public async Task<IActionResult> BookSurgery(BookSurgeryRequest req, CancellationToken ct) =>
        Map(await doctorService.BookSurgeryAsync(CurrentNationalId, req, ct), StatusCodes.Status201Created);

    [HttpPatch("surgeries/{surgeryId:long}/status")]
    public async Task<IActionResult> UpdateSurgeryStatus(
        long surgeryId,
        UpdateSurgeryStatusRequest req,
        CancellationToken ct) =>
        Map(await doctorService.UpdateSurgeryStatusAsync(CurrentNationalId, surgeryId, req, ct), "Surgery status updated.");

    [HttpPut("surgeries/{surgeryId:long}/reschedule")]
    public async Task<IActionResult> RescheduleSurgery(
        long surgeryId,
        RescheduleSurgeryRequest req,
        CancellationToken ct) =>
        Map(await doctorService.RescheduleSurgeryAsync(CurrentNationalId, surgeryId, req, ct));

    /// <summary>Returns monitored wearable telemetry readings for patients, optionally filtered to anomalies.</summary>
    [HttpGet("telemetry")]
    public async Task<IActionResult> GetMonitoredTelemetry(
        [FromQuery] string? patientNationalId,
        [FromQuery] long? deviceId,
        [FromQuery] bool activeOnly = true,
        [FromQuery] bool anomaliesOnly = false,
        [FromQuery] DateTime? from = null,
        [FromQuery] DateTime? to = null,
        [FromQuery] int maxReadingsPerPatient = 20,
        CancellationToken ct = default) =>
        Map(await clinicalService.GetMonitoredPatientsTelemetryAsync(
            CurrentNationalId!, patientNationalId, deviceId, activeOnly, anomaliesOnly, from, to, maxReadingsPerPatient, ct));

    /// <summary>Lists clinical alerts with optional status, severity, patient, and unacknowledged filters.</summary>
    [HttpGet("alerts")]
    public async Task<IActionResult> GetClinicalAlerts(
        [FromQuery] string? status,
        [FromQuery] string? severity,
        [FromQuery] string? patientNationalId,
        [FromQuery] bool unacknowledgedOnly = false,
        CancellationToken ct = default) =>
        Map(await clinicalService.GetClinicalAlertsAsync(
            CurrentNationalId!, status, severity, patientNationalId, unacknowledgedOnly, ct));

    /// <summary>Acknowledges a clinical alert as the reviewing doctor.</summary>
    [HttpPost("alerts/{alertId}/acknowledge")]
    public async Task<IActionResult> AcknowledgeAlert(string alertId, CancellationToken ct) =>
        Map(await clinicalService.AcknowledgeAlertAsync(CurrentNationalId!, alertId, ct));

    /// <summary>Updates a clinical alert's workflow status (e.g., Acknowledged, UnderReview, Escalated, Resolved, Dismissed).</summary>
    [HttpPatch("alerts/{alertId}/status")]
    public async Task<IActionResult> UpdateAlertStatus(
        string alertId,
        UpdateAlertStatusRequest req,
        CancellationToken ct) =>
        Map(await clinicalService.UpdateAlertStatusAsync(CurrentNationalId!, alertId, req, ct));

    /// <summary>Initiates follow-up appointment (and optional medical record) from a clinical alert.</summary>
    [HttpPost("alerts/{alertId}/follow-up")]
    public async Task<IActionResult> InitiateFollowUpCare(
        string alertId,
        InitiateFollowUpCareRequest req,
        CancellationToken ct) =>
        Map(await clinicalService.InitiateFollowUpCareAsync(CurrentNationalId!, alertId, req, ct), StatusCodes.Status201Created);

    /// <summary>Admits a patient directly from a clinical alert, linking an unlinked ambulance dispatch if available.</summary>
    [HttpPost("alerts/{alertId}/admit")]
    public async Task<IActionResult> InitiateEmergencyAdmission(
        string alertId,
        InitiateEmergencyAdmissionRequest req,
        CancellationToken ct) =>
        Map(await clinicalService.InitiateEmergencyAdmissionAsync(CurrentNationalId!, alertId, req, ct), StatusCodes.Status201Created);
}
