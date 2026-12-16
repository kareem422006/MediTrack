using MediTrack.Common.Api;
using MediTrack.Common.Constants;
using MediTrack.Common.Dtos;
using MediTrack.Features.Appointments;
using MediTrack.Features.Billing;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Features.Patients;

/// <summary>
/// Patient clinical self-service endpoints (doctors, appointments, records, vitals, tests, prescriptions).
/// </summary>
[ApiController]
[Authorize(Roles = MediTrackConstants.Roles.Patient)]
[Route("api/v1/patient")]
public class PatientsController(PatientService patientService) : ApiControllerBase
{
    [HttpGet("doctors")]
    public async Task<IActionResult> SearchDoctors(
        [FromQuery] string? specialization,
        [FromQuery] int? deptId,
        [FromQuery] string? departmentName,
        [FromQuery] int? minFee,
        [FromQuery] int? maxFee,
        [FromQuery] string? search,
        CancellationToken ct) =>
        Map(await patientService.SearchDoctorsAsync(
            CurrentNationalId, specialization, deptId, departmentName, minFee, maxFee, search, ct));

    [HttpPost("appointments")]
    public async Task<IActionResult> BookAppointment(BookOutpatientAppointmentRequest req, CancellationToken ct) =>
        Map(await patientService.BookAppointmentAsync(CurrentNationalId, req, ct), StatusCodes.Status201Created);

    [HttpGet("appointments")]
    public async Task<IActionResult> GetAppointments(
        [FromQuery] string? scope,
        [FromQuery] string? status,
        CancellationToken ct) =>
        Map(await patientService.GetAppointmentsAsync(CurrentNationalId, scope, status, ct));

    [HttpPut("appointments/{appointmentId:long}/reschedule")]
    public async Task<IActionResult> RescheduleAppointment(
        long appointmentId,
        RescheduleAppointmentRequest req,
        CancellationToken ct) =>
        Map(await patientService.RescheduleAppointmentAsync(CurrentNationalId, appointmentId, req, ct), "Appointment rescheduled.");

    [HttpPatch("appointments/{appointmentId:long}/cancel")]
    public async Task<IActionResult> CancelAppointment(long appointmentId, CancellationToken ct) =>
        Map(await patientService.CancelAppointmentAsync(CurrentNationalId, appointmentId, ct), "Appointment cancelled.");

    [HttpGet("medical-records")]
    public async Task<IActionResult> GetMedicalRecords(CancellationToken ct) =>
        Map(await patientService.GetMedicalRecordsAsync(CurrentNationalId, ct));

    [HttpGet("vital-signs")]
    public async Task<IActionResult> GetVitalSigns(CancellationToken ct) =>
        Map(await patientService.GetVitalSignsAsync(CurrentNationalId, ct));

    [HttpGet("test-orders")]
    public async Task<IActionResult> GetTestOrders([FromQuery] string? status, CancellationToken ct) =>
        Map(await patientService.GetTestOrdersAsync(CurrentNationalId, status, ct));

    [HttpGet("prescriptions")]
    public async Task<IActionResult> GetPrescriptions([FromQuery] string? status, CancellationToken ct) =>
        Map(await patientService.GetPrescriptionsAsync(CurrentNationalId, status, ct));
}

/// <summary>
/// Patient portal endpoints for profile, emergency contact, insurance, admissions, surgeries, wearables, alerts, and invoices.
/// </summary>
[ApiController]
[Route("api/v1/patient")]
[Authorize(Roles = MediTrackConstants.Roles.Patient)]
public class PatientPortalController(PatientPortalService portal, BillingService billing) : ApiControllerBase
{
    [HttpGet("profile/contact")]
    public async Task<IActionResult> GetContactProfile(CancellationToken ct) =>
        Map(await portal.GetContactProfileAsync(CurrentNationalId!, ct));

    [HttpPut("profile/contact")]
    public async Task<IActionResult> UpdateContactProfile(UpdatePatientContactRequest req, CancellationToken ct) =>
        Map(await portal.UpdateContactProfileAsync(CurrentNationalId!, req, ct));

    [HttpPost("profile/change-password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest req, CancellationToken ct) =>
        Map(await portal.ChangePasswordAsync(CurrentNationalId!, req, ct), "Password updated successfully.");

    [HttpGet("profile/medical-info")]
    public async Task<IActionResult> GetMedicalInfo(CancellationToken ct) =>
        Map(await portal.GetMedicalInfoAsync(CurrentNationalId!, ct));

    [HttpPut("profile/emergency-contact")]
    public async Task<IActionResult> UpdateEmergencyContact(UpdateEmergencyContactRequest req, CancellationToken ct) =>
        Map(await portal.UpdateEmergencyContactAsync(CurrentNationalId!, req, ct));

    [HttpGet("insurance")]
    public async Task<IActionResult> GetInsurance(CancellationToken ct) =>
        Map(await portal.GetInsuranceInfoAsync(CurrentNationalId!, ct));

    [HttpGet("admissions")]
    public async Task<IActionResult> GetAdmissions(CancellationToken ct) =>
        Map(await portal.GetAdmissionsAsync(CurrentNationalId!, ct));

    [HttpGet("surgeries")]
    public async Task<IActionResult> GetSurgeries(CancellationToken ct) =>
        Map(await portal.GetSurgeriesAsync(CurrentNationalId!, ct));

    [HttpGet("wearable")]
    public async Task<IActionResult> GetWearableAndTelemetry(
        [FromQuery] bool includeHistory = false,
        [FromQuery] DateTime? from = null,
        [FromQuery] DateTime? to = null,
        [FromQuery] int limit = 100,
        CancellationToken ct = default) =>
        Map(await portal.GetWearableAndTelemetryAsync(CurrentNationalId!, includeHistory, from, to, limit, ct));

    [HttpGet("alerts")]
    public async Task<IActionResult> GetAlerts(CancellationToken ct) =>
        Map(await portal.GetAlertsAndDispatchesAsync(CurrentNationalId!, ct));

    [HttpGet("invoices")]
    public async Task<IActionResult> GetInvoices(CancellationToken ct) =>
        Map(await billing.GetInvoicesForPatientAsync(CurrentNationalId!, ct));

    [HttpGet("invoices/{invoiceId}")]
    public async Task<IActionResult> GetInvoice(string invoiceId, CancellationToken ct) =>
        Map(await billing.GetInvoiceByIdForPatientAsync(CurrentNationalId!, invoiceId, ct));

    [HttpPost("invoices/{invoiceId}/pay")]
    public async Task<IActionResult> PayInvoice(string invoiceId, RecordPaymentRequest req, CancellationToken ct) =>
        Map(await billing.RecordPaymentViaProcedureAsync(
            staffNationalId: null, expectedPatientNationalId: CurrentNationalId!, invoiceId, req, ct));
}

/// <summary>
/// Staff endpoints for registering, linking, viewing, and updating patient records and insurance.
/// </summary>
[ApiController]
[Route("api/v1/staff/patients")]
[Authorize(Roles = MediTrackConstants.Roles.Staff)]
public class StaffPatientsController(StaffPatientService patients) : ApiControllerBase
{
    [HttpPost]
    public async Task<IActionResult> RegisterPatient(StaffRegisterPatientRequest req, CancellationToken ct) =>
        Map(await patients.RegisterNewPatientAsync(CurrentNationalId!, req, ct), StatusCodes.Status201Created);

    [HttpPost("link-employee")]
    public async Task<IActionResult> LinkEmployeeAsPatient(LinkEmployeeAsPatientRequest req, CancellationToken ct) =>
        Map(await patients.LinkEmployeeAsPatientAsync(CurrentNationalId!, req, ct), StatusCodes.Status201Created);

    [HttpGet("insurance-companies")]
    public async Task<IActionResult> GetInsuranceCompanies(CancellationToken ct) =>
        Map(await patients.GetInsuranceCompaniesAsync(CurrentNationalId!, ct));

    [HttpGet("{nationalId}")]
    public async Task<IActionResult> GetPatient(string nationalId, CancellationToken ct) =>
        Map(await patients.GetPatientByIdAsync(CurrentNationalId!, nationalId, ct));

    [HttpPut("{nationalId}")]
    public async Task<IActionResult> UpdatePatient(string nationalId, StaffUpdatePatientRequest req, CancellationToken ct) =>
        Map(await patients.UpdatePatientAsync(CurrentNationalId!, nationalId, req, ct));

    [HttpPut("{nationalId}/insurance")]
    public async Task<IActionResult> UpdatePatientInsurance(string nationalId, UpdatePatientInsuranceRequest req, CancellationToken ct) =>
        Map(await patients.UpdatePatientInsuranceAsync(CurrentNationalId!, nationalId, req, ct));
}
