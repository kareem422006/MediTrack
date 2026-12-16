using MediTrack.Common;
using MediTrack.Dtos;
using MediTrack.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Controllers;

[ApiController]
[Route("api/v1/diagnostic-tests")]
public class DiagnosticTestsController(DiagnosticTestService tests) : ApiControllerBase
{
    [Authorize(Roles = "Admin,Doctor,Staff")]
    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] DiagnosticTestQuery query, CancellationToken ct) =>
        Map(await tests.GetAllAsync(CurrentNationalId, query, ct));

    [Authorize(Roles = "Admin,Doctor,Staff")]
    [HttpGet("{testId}")]
    public async Task<IActionResult> GetById(string testId, CancellationToken ct) =>
        Map(await tests.GetByIdAsync(CurrentNationalId, testId, ct));

    [Authorize(Roles = "Admin")]
    [HttpPost]
    public async Task<IActionResult> Create(CreateDiagnosticTestRequest req, CancellationToken ct) =>
        Map(await tests.CreateAsync(CurrentNationalId, req, ct), StatusCodes.Status201Created);

    [Authorize(Roles = "Admin")]
    [HttpPut("{testId}")]
    public async Task<IActionResult> Update(string testId, UpdateDiagnosticTestRequest req, CancellationToken ct) =>
        Map(await tests.UpdateAsync(CurrentNationalId, testId, req, ct));

    [Authorize(Roles = "Admin")]
    [HttpDelete("{testId}")]
    public async Task<IActionResult> Delete(string testId, CancellationToken ct) =>
        Map(await tests.DeleteAsync(CurrentNationalId, testId, ct), "Diagnostic test removed from catalog.");
}
