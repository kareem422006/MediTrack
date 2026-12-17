using MediTrack.Common.Api;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Features.Public;

/// <summary>
/// Anonymous read-only endpoints for the unregistered home page (doctors, departments, and specialties).
/// </summary>
[ApiController]
[AllowAnonymous]
[Route("api/v1/public")]
public class PublicController(PublicCatalogService catalog) : ApiControllerBase
{
    /// <summary>
    /// Publicly lists active doctors with optional specialization, department, fee range, and search filters.
    /// </summary>
    [HttpGet("doctors")]
    public async Task<IActionResult> GetDoctors(
        [FromQuery] string? specialization,
        [FromQuery] int? deptId,
        [FromQuery] string? departmentName,
        [FromQuery] int? minFee,
        [FromQuery] int? maxFee,
        [FromQuery] string? search,
        CancellationToken ct) =>
        Map(await catalog.GetDoctorsAsync(specialization, deptId, departmentName, minFee, maxFee, search, ct));

    /// <summary>
    /// Publicly lists hospital departments with optional search filtering.
    /// </summary>
    [HttpGet("departments")]
    public async Task<IActionResult> GetDepartments(
        [FromQuery] string? search,
        CancellationToken ct) =>
        Map(await catalog.GetDepartmentsAsync(search, ct));

    /// <summary>
    /// Publicly lists distinct medical specialties and active doctor counts.
    /// </summary>
    [HttpGet("specialties")]
    public async Task<IActionResult> GetSpecialties(CancellationToken ct) =>
        Map(await catalog.GetSpecialtiesAsync(ct));
}
