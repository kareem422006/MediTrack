using MediTrack.Common.Api;
using MediTrack.Common.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Features.Appointments;

/// <summary>
/// Staff endpoints for booking, searching, rescheduling, checking in, and cancelling outpatient appointments.
/// </summary>
[ApiController]
[Route("api/v1/staff/appointments")]
[Authorize(Roles = MediTrackConstants.Roles.Staff)]
public class StaffAppointmentsController(StaffAppointmentService appointments) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Search([FromQuery] StaffAppointmentQuery query, CancellationToken ct) =>
        Map(await appointments.SearchAsync(CurrentNationalId, query, ct));

    [HttpGet("{appointmentId:long}")]
    public async Task<IActionResult> GetById(long appointmentId, CancellationToken ct) =>
        Map(await appointments.GetByIdAsync(CurrentNationalId, appointmentId, ct));

    [HttpPost]
    public async Task<IActionResult> Book(BookAppointmentRequest req, CancellationToken ct) =>
        Map(await appointments.BookAppointmentAsync(CurrentNationalId, req, ct), StatusCodes.Status201Created);

    [HttpPut("{appointmentId:long}/reschedule")]
    public async Task<IActionResult> Reschedule(long appointmentId, RescheduleAppointmentRequest req, CancellationToken ct) =>
        Map(await appointments.RescheduleAsync(CurrentNationalId, appointmentId, req, ct));

    [HttpPatch("{appointmentId:long}/check-in")]
    public async Task<IActionResult> CheckIn(long appointmentId, CancellationToken ct) =>
        Map(await appointments.CheckInAsync(CurrentNationalId, appointmentId, ct));

    [HttpPatch("{appointmentId:long}/cancel")]
    public async Task<IActionResult> Cancel(long appointmentId, CancellationToken ct) =>
        Map(await appointments.CancelAsync(CurrentNationalId, appointmentId, ct));
}
