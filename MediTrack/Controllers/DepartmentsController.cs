using MediTrack.Common;
using MediTrack.Dtos;
using MediTrack.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Controllers;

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

    [Authorize(Roles = "Admin")]
    [HttpGet("{deptId:int}/employees")]
    public async Task<IActionResult> GetEmployees(int deptId, CancellationToken ct) =>
        Map(await departments.GetEmployeesAsync(CurrentNationalId, deptId, ct));

    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<IActionResult> Create(CreateDepartmentRequest req, CancellationToken ct) =>
        Map(await departments.CreateAsync(CurrentNationalId, req, ct), StatusCodes.Status201Created);

    [Authorize(Roles = "Admin")]
    [HttpPut("{deptId:int}")]
    public async Task<IActionResult> Update(int deptId, UpdateDepartmentRequest req, CancellationToken ct) =>
        Map(await departments.UpdateAsync(CurrentNationalId, deptId, req, ct));

    [Authorize(Roles = "Admin")]
    [HttpPut("{deptId:int}/head")]
    public async Task<IActionResult> AppointHeadDoctor(int deptId, AppointDepartmentHeadRequest req, CancellationToken ct) =>
        Map(await departments.AppointHeadDoctorAsync(CurrentNationalId, deptId, req, ct));

    [Authorize(Roles = "Admin")]
    [HttpPut("{deptId:int}/employees/{nationalId}")]
    public async Task<IActionResult> AssignEmployee(int deptId, string nationalId, CancellationToken ct) =>
        Map(await employees.AssignOrTransferDepartmentAsync(CurrentNationalId, nationalId, deptId, ct));

    [Authorize(Roles = "Admin")]
    [HttpDelete("{deptId:int}")]
    public async Task<IActionResult> Delete(int deptId, CancellationToken ct) =>
        Map(await departments.DeleteAsync(CurrentNationalId, deptId, ct), "Department deleted successfully.");
}
