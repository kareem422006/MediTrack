using MediTrack.Common.Api;
using MediTrack.Common.Constants;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MediTrack.Features.Statistics;

/// <summary>
/// Admin-only statistical reporting endpoints (10 managerial + 5 detailed + catalog) for the GUI reporting facility.
/// </summary>
[ApiController]
[Route("api/v1/admin/statistics")]
[Authorize(Roles = MediTrackConstants.Roles.Admin)]
public class AdminStatisticsController(
    ManagerialStatisticsService managerial,
    DetailedStatisticsService detailed) : ApiControllerBase
{
    private static readonly IReadOnlyList<StatisticsCatalogItem> CatalogItems =
    [
        new("M1", "Workforce Overview", "Managerial", "/api/v1/admin/statistics/managerial/workforce",
            "Total employees, role counts, multi-role counts, account states, employees who are patients, and unassigned employees.", "cards",
            []),
        new("M2", "Salaries & Consultation Fees", "Managerial", "/api/v1/admin/statistics/managerial/salaries",
            "Employee salary min/max/avg/sum/count overall and per role, plus doctor consultation fee bounds.", "cards",
            []),
        new("M3", "Patient Demographics & Coverage", "Managerial", "/api/v1/admin/statistics/managerial/patients",
            "Patient totals, registration source, insurance & expiry counts, allergies, active wearables, age stats, and gender breakdown.", "pie",
            []),
        new("M4", "Appointment Statistics", "Managerial", "/api/v1/admin/statistics/managerial/appointments",
            "Appointment volume, status breakdown, completion/cancellation/no-show rates, and per-doctor/patient workload.", "bar",
            ["fromDate", "toDate"]),
        new("M5", "Billing & Collections (Gross)", "Managerial", "/api/v1/admin/statistics/managerial/billing",
            "Invoice counts by status, gross billed/collected/outstanding amounts (before insurance discount), and payment turnaround days.", "cards",
            ["fromDate", "toDate"]),
        new("M6", "Inpatient Admissions & Length of Stay", "Managerial", "/api/v1/admin/statistics/managerial/admissions",
            "Admissions count, active vs discharged, ambulance arrivals, occupied beds, and discharged length-of-stay stats.", "cards",
            ["fromDate", "toDate"]),
        new("M7", "Surgery & Operating Room Usage", "Managerial", "/api/v1/admin/statistics/managerial/surgeries",
            "Surgery counts by status, cancellation rate, duration minutes min/max/avg, and OR utilization average.", "bar",
            ["fromDate", "toDate"]),
        new("M8", "Pharmacy & Diagnostic Lab Statistics", "Managerial", "/api/v1/admin/statistics/managerial/pharmacy-and-lab",
            "Prescription status/dispensed rate/quantity stats, test order status/completion/turnaround hours, and catalog price bounds.", "cards",
            ["fromDate", "toDate"]),
        new("M9", "Emergency, Clinical Alerts & Telemetry", "Managerial", "/api/v1/admin/statistics/managerial/emergency-telemetry",
            "Telemetry reading counts and vital bounds, alert severity/status & acknowledgement latency, and ambulance dispatch latency.", "cards",
            ["fromDate", "toDate"]),
        new("M10", "Hospital Facilities, Wearables & Insurance Partners", "Managerial", "/api/v1/admin/statistics/managerial/facilities",
            "Department staffing bounds, OR and wearable status breakdowns, battery levels, and insurance partner coverage stats.", "bar",
            []),
        new("D1", "Admins Created by Admin", "Detailed", "/api/v1/admin/statistics/detailed/admins-created-by-admin",
            "Admins grouped by creating admin (Admin.Created_By). Covers admins only because Doctors and Staff have no creator column.", "table",
            ["page", "pageSize", "sortBy", "sortDir", "search"]),
        new("D2", "Department Workload & Staffing", "Detailed", "/api/v1/admin/statistics/detailed/department-workload",
            "Per-department headcount, role mix, average salary, operating rooms, surgeries, appointments, and active admissions.", "table",
            ["page", "pageSize", "sortBy", "sortDir", "minEmployees", "search"]),
        new("D3", "Doctor Clinical Performance", "Detailed", "/api/v1/admin/statistics/detailed/doctor-performance",
            "Per-doctor appointment outcomes, completion rate, distinct patients, surgeries, medical records, prescriptions, and estimated revenue.", "table",
            ["page", "pageSize", "sortBy", "sortDir", "fromDate", "toDate", "deptId", "specialization", "search"]),
        new("D4", "Appointments Over Time", "Detailed", "/api/v1/admin/statistics/detailed/appointments-over-time",
            "Time-series appointment breakdown grouped by day, week (Monday start), or month.", "line",
            ["page", "pageSize", "sortBy", "sortDir", "fromDate", "toDate", "groupBy", "deptId", "doctorNationalId"]),
        new("D5", "Billing Breakdown (Gross)", "Detailed", "/api/v1/admin/statistics/detailed/billing-breakdown",
            "Gross invoice totals and collection counts grouped by insurance company (Self-pay when none), status, or issue month.", "table",
            ["page", "pageSize", "sortBy", "sortDir", "fromDate", "toDate", "groupBy", "status"])
    ];

    /// <summary>Returns the static catalog of all 15 managerial and detailed reports so the GUI can build its menu.</summary>
    [HttpGet("catalog")]
    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    public IActionResult GetCatalog() => Ok(CatalogItems);

    // ── Managerial Reports (M1 - M10) ────────────────────────────────────────

    /// <summary>M1: Returns workforce headcounts, role counts, account states, and unassigned employees.</summary>
    [HttpGet("managerial/workforce")]
    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    public async Task<IActionResult> GetWorkforce(CancellationToken ct) =>
        Map(await managerial.GetWorkforceAsync(CurrentNationalId, ct));

    /// <summary>M2: Returns salary statistics overall and per role, plus doctor consultation fee bounds.</summary>
    [HttpGet("managerial/salaries")]
    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    public async Task<IActionResult> GetSalaries(CancellationToken ct) =>
        Map(await managerial.GetSalariesAsync(CurrentNationalId, ct));

    /// <summary>M3: Returns patient demographics, registration source, insurance, allergies, wearables, and age stats.</summary>
    [HttpGet("managerial/patients")]
    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    public async Task<IActionResult> GetPatients(CancellationToken ct) =>
        Map(await managerial.GetPatientsAsync(CurrentNationalId, ct));

    /// <summary>M4: Returns appointment volume, status rates, and doctor/patient workload over an optional Appointment_date range.</summary>
    [HttpGet("managerial/appointments")]
    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    public async Task<IActionResult> GetAppointments(
        [FromQuery] DateOnly? fromDate,
        [FromQuery] DateOnly? toDate,
        CancellationToken ct) =>
        Map(await managerial.GetAppointmentsAsync(CurrentNationalId, fromDate, toDate, ct));

    /// <summary>M5: Returns gross billing totals (before insurance discount), collection stats, and payment days over Issue_date.</summary>
    [HttpGet("managerial/billing")]
    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    public async Task<IActionResult> GetBilling(
        [FromQuery] DateOnly? fromDate,
        [FromQuery] DateOnly? toDate,
        CancellationToken ct) =>
        Map(await managerial.GetBillingAsync(CurrentNationalId, fromDate, toDate, ct));

    /// <summary>M6: Returns inpatient admissions, active/discharged counts, ambulance arrivals, beds, and LOS over Admission_date.</summary>
    [HttpGet("managerial/admissions")]
    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    public async Task<IActionResult> GetAdmissions(
        [FromQuery] DateOnly? fromDate,
        [FromQuery] DateOnly? toDate,
        CancellationToken ct) =>
        Map(await managerial.GetAdmissionsAsync(CurrentNationalId, fromDate, toDate, ct));

    /// <summary>M7: Returns surgery counts, cancellation rate, duration minutes, and OR utilization over Start_datetime.</summary>
    [HttpGet("managerial/surgeries")]
    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    public async Task<IActionResult> GetSurgeries(
        [FromQuery] DateOnly? fromDate,
        [FromQuery] DateOnly? toDate,
        CancellationToken ct) =>
        Map(await managerial.GetSurgeriesAsync(CurrentNationalId, fromDate, toDate, ct));

    /// <summary>M8: Returns prescription, test order, and diagnostic catalog statistics over Record_date / Order_date.</summary>
    [HttpGet("managerial/pharmacy-and-lab")]
    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    public async Task<IActionResult> GetPharmacyAndLab(
        [FromQuery] DateOnly? fromDate,
        [FromQuery] DateOnly? toDate,
        CancellationToken ct) =>
        Map(await managerial.GetPharmacyAndLabAsync(CurrentNationalId, fromDate, toDate, ct));

    /// <summary>M9: Returns telemetry vital bounds, alert severity/status & ack latency, and dispatch latency over reading/alert dates.</summary>
    [HttpGet("managerial/emergency-telemetry")]
    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    public async Task<IActionResult> GetEmergencyTelemetry(
        [FromQuery] DateOnly? fromDate,
        [FromQuery] DateOnly? toDate,
        CancellationToken ct) =>
        Map(await managerial.GetEmergencyTelemetryAsync(CurrentNationalId, fromDate, toDate, ct));

    /// <summary>M10: Returns department staffing bounds, OR/wearable fleet statuses, and insurance partner coverage stats.</summary>
    [HttpGet("managerial/facilities")]
    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    public async Task<IActionResult> GetFacilities(CancellationToken ct) =>
        Map(await managerial.GetFacilitiesAsync(CurrentNationalId, ct));

    // ── Detailed Reports (D1 - D5 + D1 Drill-down) ───────────────────────────

    /// <summary>D1: Returns admins grouped by creating admin (Admin.Created_By; admins only).</summary>
    [HttpGet("detailed/admins-created-by-admin")]
    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    public async Task<IActionResult> GetAdminsCreatedByAdmin(
        [FromQuery] DetailedReportQuery query,
        [FromQuery] string? search,
        CancellationToken ct) =>
        Map(await detailed.GetAdminsCreatedByAdminAsync(CurrentNationalId, query, search, ct));

    /// <summary>D1 drill-down: Returns individual admins created by the specified admin (or "unknown").</summary>
    [HttpGet("detailed/admins-created-by-admin/{adminNationalId}")]
    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    public async Task<IActionResult> GetAdminsCreatedBySpecificAdmin(
        string adminNationalId,
        [FromQuery] DetailedReportQuery query,
        CancellationToken ct) =>
        Map(await detailed.GetAdminsCreatedBySpecificAdminAsync(CurrentNationalId, adminNationalId, query, ct));

    /// <summary>D2: Returns per-department staffing, ORs, surgeries, appointments, and active admissions.</summary>
    [HttpGet("detailed/department-workload")]
    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    public async Task<IActionResult> GetDepartmentWorkload(
        [FromQuery] DetailedReportQuery query,
        [FromQuery] int? minEmployees,
        [FromQuery] string? search,
        CancellationToken ct) =>
        Map(await detailed.GetDepartmentWorkloadAsync(CurrentNationalId, query, minEmployees, search, ct));

    /// <summary>D3: Returns per-doctor appointment outcomes, clinical activity, and estimated revenue.</summary>
    [HttpGet("detailed/doctor-performance")]
    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    public async Task<IActionResult> GetDoctorPerformance(
        [FromQuery] DetailedReportQuery query,
        [FromQuery] int? deptId,
        [FromQuery] string? specialization,
        [FromQuery] string? search,
        CancellationToken ct) =>
        Map(await detailed.GetDoctorPerformanceAsync(CurrentNationalId, query, deptId, specialization, search, ct));

    /// <summary>D4: Returns appointment volume and status rates grouped by day, week (Monday start), or month.</summary>
    [HttpGet("detailed/appointments-over-time")]
    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    public async Task<IActionResult> GetAppointmentsOverTime(
        [FromQuery] DetailedReportQuery query,
        [FromQuery] string? groupBy,
        [FromQuery] int? deptId,
        [FromQuery] string? doctorNationalId,
        CancellationToken ct) =>
        Map(await detailed.GetAppointmentsOverTimeAsync(CurrentNationalId, query, groupBy, deptId, doctorNationalId, ct));

    /// <summary>D5: Returns gross billing breakdown grouped by insurance company, status, or issue month.</summary>
    [HttpGet("detailed/billing-breakdown")]
    [Authorize(Roles = MediTrackConstants.Roles.Admin)]
    public async Task<IActionResult> GetBillingBreakdown(
        [FromQuery] DetailedReportQuery query,
        [FromQuery] string? groupBy,
        [FromQuery] string? status,
        CancellationToken ct) =>
        Map(await detailed.GetBillingBreakdownAsync(CurrentNationalId, query, groupBy, status, ct));
}
