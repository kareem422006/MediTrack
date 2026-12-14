using MediTrack.Common;
using MediTrack.Dtos;
using MediTrack.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Controllers;

[ApiController]
[Route("api/v1/department-head/shifts")]
[Authorize(Roles = "Doctor")]
public class DepartmentHeadShiftsController(DepartmentHeadShiftService shifts) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetShifts([FromQuery] DepartmentShiftQuery query, CancellationToken ct) =>
        Map(await shifts.GetDepartmentShiftsAsync(CurrentNationalId, query, ct));

    [HttpGet("logs")]
    public async Task<IActionResult> GetShiftLogs(
        [FromQuery] DateOnly? fromDate,
        [FromQuery] DateOnly? toDate,
        [FromQuery] string? employeeNationalId,
        CancellationToken ct) =>
        Map(await shifts.GetDepartmentShiftLogsAsync(CurrentNationalId, fromDate, toDate, employeeNationalId, ct));

    [HttpGet("{shiftId:long}")]
    public async Task<IActionResult> GetById(long shiftId, CancellationToken ct) =>
        Map(await shifts.GetShiftByIdAsync(CurrentNationalId, shiftId, ct));

    [HttpPost]
    public async Task<IActionResult> AssignShift(CreateDepartmentShiftRequest req, CancellationToken ct) =>
        Map(await shifts.AssignShiftAsync(CurrentNationalId, req, ct), StatusCodes.Status201Created);

    [HttpPut("{shiftId:long}")]
    public async Task<IActionResult> UpdateOrReassign(long shiftId, UpdateDepartmentShiftRequest req, CancellationToken ct) =>
        Map(await shifts.UpdateOrReassignShiftAsync(CurrentNationalId, shiftId, req, ct));

    [HttpDelete("{shiftId:long}")]
    public async Task<IActionResult> Cancel(long shiftId, CancellationToken ct) =>
        Map(await shifts.CancelShiftAsync(CurrentNationalId, shiftId, ct), "Scheduled shift cancelled successfully.");
}
