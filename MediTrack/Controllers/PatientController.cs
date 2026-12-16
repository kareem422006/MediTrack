using MediTrack.Dtos;
using MediTrack.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Controllers;

[ApiController]
[Authorize(Roles = "Patient")]
[Route("api/v1/[controller]")]
public class PatientController(PatientService patientService) : ApiControllerBase
{
    // Patient #4
    [HttpGet("doctors")]
    public async Task<IActionResult> SearchDoctors(
        [FromQuery] string? specialization,
        [FromQuery] int? deptId,
        [FromQuery] string? departmentName,
        [FromQuery] int? minFee,
        [FromQuery] int? maxFee,
        [FromQuery] string? search,
        CancellationToken ct) =>
        MapResult(await patientService.SearchDoctorsAsync(
            CurrentNationalId, specialization, deptId, departmentName, minFee, maxFee, search, ct));

    [HttpPost("appointments")]
    public async Task<IActionResult> BookAppointment(BookOutpatientAppointmentRequest req, CancellationToken ct) =>
        MapResult(await patientService.BookAppointmentAsync(CurrentNationalId, req, ct), StatusCodes.Status201Created);

    // Patient #5
    [HttpGet("appointments")]
    public async Task<IActionResult> GetAppointments(
        [FromQuery] string? scope,
        [FromQuery] string? status,
        CancellationToken ct) =>
        MapResult(await patientService.GetAppointmentsAsync(CurrentNationalId, scope, status, ct));

    [HttpPut("appointments/{appointmentId:long}/reschedule")]
    public async Task<IActionResult> RescheduleAppointment(
        long appointmentId,
        RescheduleAppointmentRequest req,
        CancellationToken ct) =>
        MapResult(await patientService.RescheduleAppointmentAsync(CurrentNationalId, appointmentId, req, ct), "Appointment rescheduled.");

    [HttpPatch("appointments/{appointmentId:long}/cancel")]
    public async Task<IActionResult> CancelAppointment(long appointmentId, CancellationToken ct) =>
        MapResult(await patientService.CancelAppointmentAsync(CurrentNationalId, appointmentId, ct), "Appointment cancelled.");

    // Patient #6
    [HttpGet("medical-records")]
    public async Task<IActionResult> GetMedicalRecords(CancellationToken ct) =>
        MapResult(await patientService.GetMedicalRecordsAsync(CurrentNationalId, ct));

    // Patient #7
    [HttpGet("vital-signs")]
    public async Task<IActionResult> GetVitalSigns(CancellationToken ct) =>
        MapResult(await patientService.GetVitalSignsAsync(CurrentNationalId, ct));

    // Patient #8
    [HttpGet("test-orders")]
    public async Task<IActionResult> GetTestOrders([FromQuery] string? status, CancellationToken ct) =>
        MapResult(await patientService.GetTestOrdersAsync(CurrentNationalId, status, ct));

    // Patient #9
    [HttpGet("prescriptions")]
    public async Task<IActionResult> GetPrescriptions([FromQuery] string? status, CancellationToken ct) =>
        MapResult(await patientService.GetPrescriptionsAsync(CurrentNationalId, status, ct));
}
