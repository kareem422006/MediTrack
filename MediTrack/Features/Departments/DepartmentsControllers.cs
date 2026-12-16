using MediTrack.Common.Api;
using MediTrack.Common.Constants;
using MediTrack.Features.Employees;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Features.Departments;

/// <summary>
/// Endpoints for viewing and administering hospital departments and their head doctors.
/// </summary>
[ApiController]
[Route("api/v1/departments")]
public class DepartmentsController(
    DepartmentService departments,
    AdminEmployeeService employees) : ApiControllerBase
{
    [Authorize(Roles = "Admin,Doctor,Staff")]
    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] string? search, CancellationToken ct) =>
        Map(await departments.GetAllAsync(CurrentNationalId, search, ct));

    [Authorize(Roles = "Admin,Doctor,Staff")]
    [HttpGet("{deptId:int}")]
    public async Task<IActionResult> GetById(int deptId, CancellationToken ct) =>
        Map(await departments.GetByIdAsync(CurrentNationalId, deptId, ct));

    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    [HttpGet("{deptId:int}/employees")]
    public async Task<IActionResult> GetEmployees(int deptId, CancellationToken ct) =>
        Map(await departments.GetEmployeesAsync(CurrentNationalId, deptId, ct));

    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    [HttpPost]
    public async Task<IActionResult> Create(CreateDepartmentRequest req, CancellationToken ct) =>
        Map(await departments.CreateAsync(CurrentNationalId, req, ct), StatusCodes.Status201Created);

    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    [HttpPut("{deptId:int}")]
    public async Task<IActionResult> Update(int deptId, UpdateDepartmentRequest req, CancellationToken ct) =>
        Map(await departments.UpdateAsync(CurrentNationalId, deptId, req, ct));

    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    [HttpPut("{deptId:int}/head")]
    public async Task<IActionResult> AppointHeadDoctor(int deptId, AppointDepartmentHeadRequest req, CancellationToken ct) =>
        Map(await departments.AppointHeadDoctorAsync(CurrentNationalId, deptId, req, ct));

    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    [HttpPut("{deptId:int}/employees/{nationalId}")]
    public async Task<IActionResult> AssignEmployee(int deptId, string nationalId, CancellationToken ct) =>
        Map(await employees.AssignOrTransferDepartmentAsync(CurrentNationalId, nationalId, deptId, ct));

    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    [HttpDelete("{deptId:int}")]
    public async Task<IActionResult> Delete(int deptId, CancellationToken ct) =>
        Map(await departments.DeleteAsync(CurrentNationalId, deptId, ct), "Department deleted successfully.");
}

/// <summary>
/// Department head endpoints for assigning, updating, cancelling, and reviewing employee shifts.
/// </summary>
[ApiController]
[Route("api/v1/department-head/shifts")]
[Authorize(Roles = MediTrackConstants.Roles.Doctor)]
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
