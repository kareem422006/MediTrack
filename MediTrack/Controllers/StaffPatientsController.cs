using MediTrack.Dtos;
using MediTrack.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Controllers;

[ApiController]
[Route("api/v1/staff/patients")]
[Authorize(Roles = "Staff")]
public class StaffPatientsController(StaffPatientService patients) : ControllerBase
{
    private string? CurrentStaffId => User.Identity?.Name;

    [HttpPost]
    public async Task<IActionResult> RegisterPatient(StaffRegisterPatientRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(
            await patients.RegisterNewPatientAsync(CurrentStaffId, req, ct),
            StatusCodes.Status201Created);
    }

    [HttpPost("link-employee")]
    public async Task<IActionResult> LinkEmployeeAsPatient(LinkEmployeeAsPatientRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(
            await patients.LinkEmployeeAsPatientAsync(CurrentStaffId, req, ct),
            StatusCodes.Status201Created);
    }

    [HttpGet("insurance-companies")]
    public async Task<IActionResult> GetInsuranceCompanies(CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await patients.GetInsuranceCompaniesAsync(CurrentStaffId, ct));
    }

    [HttpGet("{nationalId}")]
    public async Task<IActionResult> GetPatient(string nationalId, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await patients.GetPatientByIdAsync(CurrentStaffId, nationalId, ct));
    }

    [HttpPut("{nationalId}")]
    public async Task<IActionResult> UpdatePatient(string nationalId, StaffUpdatePatientRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await patients.UpdatePatientAsync(CurrentStaffId, nationalId, req, ct));
    }

    [HttpPut("{nationalId}/insurance")]
    public async Task<IActionResult> UpdatePatientInsurance(string nationalId, UpdatePatientInsuranceRequest req, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(CurrentStaffId))
            return Unauthorized(new { message = "Invalid credentials." });

        return this.ToActionResult(await patients.UpdatePatientInsuranceAsync(CurrentStaffId, nationalId, req, ct));
    }
}
