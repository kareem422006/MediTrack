using MediTrack.Common.Api;
using MediTrack.Common.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Features.Insurance;

/// <summary>
/// Endpoints for viewing and administering partner insurance companies.
/// </summary>
[ApiController]
[Route("api/v1/insurance-companies")]
public class InsuranceCompaniesController(InsuranceCompanyService companies) : ApiControllerBase
{
    [Authorize(Roles = "Admin,Staff")]
    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] InsuranceCompanyQuery query, CancellationToken ct) =>
        Map(await companies.GetAllAsync(CurrentNationalId, query, ct));

    [Authorize(Roles = "Admin,Staff")]
    [HttpGet("{companyId}")]
    public async Task<IActionResult> GetById(string companyId, CancellationToken ct) =>
        Map(await companies.GetByIdAsync(CurrentNationalId, companyId, ct));

    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    [HttpPost]
    public async Task<IActionResult> Create(CreateInsuranceCompanyRequest req, CancellationToken ct) =>
        Map(await companies.CreateAsync(CurrentNationalId, req, ct), StatusCodes.Status201Created);

    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    [HttpPut("{companyId}")]
    public async Task<IActionResult> Update(string companyId, UpdateInsuranceCompanyRequest req, CancellationToken ct) =>
        Map(await companies.UpdateAsync(CurrentNationalId, companyId, req, ct));

    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    [HttpDelete("{companyId}")]
    public async Task<IActionResult> Delete(string companyId, CancellationToken ct) =>
        Map(await companies.DeleteAsync(CurrentNationalId, companyId, ct), "Insurance company deleted successfully.");
}
