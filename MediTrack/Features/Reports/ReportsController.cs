using MediTrack.Common.Api;
using MediTrack.Common.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Features.Reports;

/// <summary>
/// Admin-only endpoints for hospital operational reports.
/// </summary>
[ApiController]
[Route("api/v1/reports")]
[Authorize(Roles = MediTrackConstants.Roles.Admin)]
public class ReportsController(OperationalReportService reports) : ApiControllerBase
{
    [HttpGet("operational-summary")]
    public async Task<IActionResult> GetOperationalSummary(
        [FromQuery] DateOnly? fromDate,
        [FromQuery] DateOnly? toDate,
        CancellationToken ct) =>
        Map(await reports.GetOperationalSummaryAsync(CurrentNationalId, fromDate, toDate, ct));

    [HttpGet("department-staffing")]
    public async Task<IActionResult> GetDepartmentStaffing(CancellationToken ct) =>
        Map(await reports.GetDepartmentStaffingAsync(CurrentNationalId, ct));

    [HttpGet("shift-coverage")]
    public async Task<IActionResult> GetShiftCoverage(
        [FromQuery] DateOnly? fromDate,
        [FromQuery] DateOnly? toDate,
        CancellationToken ct) =>
        Map(await reports.GetShiftCoverageAsync(CurrentNationalId, fromDate, toDate, ct));

    [HttpGet("operating-room-utilization")]
    public async Task<IActionResult> GetOperatingRoomUtilization(
        [FromQuery] DateOnly? fromDate,
        [FromQuery] DateOnly? toDate,
        CancellationToken ct) =>
        Map(await reports.GetOperatingRoomUtilizationAsync(CurrentNationalId, fromDate, toDate, ct));

    [HttpGet("wearable-inventory")]
    public async Task<IActionResult> GetWearableInventory(CancellationToken ct) =>
        Map(await reports.GetWearableInventoryAsync(CurrentNationalId, ct));

    [HttpGet("billing-totals")]
    public async Task<IActionResult> GetBillingTotals(
        [FromQuery] DateOnly? fromDate,
        [FromQuery] DateOnly? toDate,
        CancellationToken ct) =>
        Map(await reports.GetBillingTotalsAsync(CurrentNationalId, fromDate, toDate, ct));

    [HttpGet("unresolved-alerts")]
    public async Task<IActionResult> GetUnresolvedAlerts(CancellationToken ct) =>
        Map(await reports.GetUnresolvedAlertsAsync(CurrentNationalId, ct));
}
