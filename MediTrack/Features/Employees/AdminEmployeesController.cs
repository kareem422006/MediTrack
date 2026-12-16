using MediTrack.Common.Api;
using MediTrack.Common.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Features.Employees;

/// <summary>
/// Admin-only endpoints for employee directory, onboarding, updates, department transfers, and account status.
/// </summary>
[ApiController]
[Route("api/v1/admin/employees")]
[Authorize(Roles = MediTrackConstants.Roles.Admin)]
public class AdminEmployeesController(AdminEmployeeService employees) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> SearchDirectory([FromQuery] EmployeeDirectoryQuery query, CancellationToken ct) =>
        Map(await employees.SearchDirectoryAsync(CurrentNationalId, query, ct));

    [HttpGet("{nationalId}")]
    public async Task<IActionResult> GetByNationalId(string nationalId, CancellationToken ct) =>
        Map(await employees.GetByNationalIdAsync(CurrentNationalId, nationalId, ct));

    [HttpPost("admins")]
    public async Task<IActionResult> CreateAdmin(CreateAdminAccountRequest req, CancellationToken ct) =>
        Map(await employees.CreateAdminAccountAsync(CurrentNationalId, req, RequestDevice, ct), StatusCodes.Status201Created);

    [HttpPost("doctors")]
    public async Task<IActionResult> CreateDoctor(CreateDoctorAccountRequest req, CancellationToken ct) =>
        Map(await employees.CreateDoctorAccountAsync(CurrentNationalId, req, RequestDevice, ct), StatusCodes.Status201Created);

    [HttpPost("staff")]
    public async Task<IActionResult> CreateStaff(CreateStaffAccountRequest req, CancellationToken ct) =>
        Map(await employees.CreateStaffAccountAsync(CurrentNationalId, req, RequestDevice, ct), StatusCodes.Status201Created);

    [HttpPut("{nationalId}")]
    public async Task<IActionResult> UpdateEmployee(string nationalId, UpdateEmployeeRequest req, CancellationToken ct) =>
        Map(await employees.UpdateEmployeeAsync(CurrentNationalId, nationalId, req, ct));

    [HttpPut("{nationalId}/department")]
    public async Task<IActionResult> AssignOrTransferDepartment(
        string nationalId,
        AssignEmployeeDepartmentRequest req,
        CancellationToken ct) =>
        Map(await employees.AssignOrTransferDepartmentAsync(CurrentNationalId, nationalId, req.DeptId, ct));

    [HttpPut("{nationalId}/promote-admin")]
    public async Task<IActionResult> PromoteToAdmin(string nationalId, CancellationToken ct) =>
        Map(await employees.PromoteToAdminAsync(CurrentNationalId, nationalId, ct), "Employee promoted to admin.");

    [HttpDelete("{nationalId}/admin-role")]
    public async Task<IActionResult> RevokeAdminRole(string nationalId, CancellationToken ct) =>
        Map(await employees.RevokeAdminRoleAsync(CurrentNationalId, nationalId, ct), "Admin role revoked.");

    [HttpPatch("{nationalId}/deactivate")]
    public async Task<IActionResult> Deactivate(string nationalId, CancellationToken ct) =>
        Map(await employees.DeactivateEmployeeAsync(CurrentNationalId, nationalId, ct), "Employee account deactivated.");

    [HttpPatch("{nationalId}/reactivate")]
    public async Task<IActionResult> Reactivate(
        string nationalId,
        ReactivateEmployeeRequest req,
        CancellationToken ct) =>
        Map(await employees.ReactivateEmployeeAsync(CurrentNationalId, nationalId, req, ct), "Employee account reactivated.");
}
