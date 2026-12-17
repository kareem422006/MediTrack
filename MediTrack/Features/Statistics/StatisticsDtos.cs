using System.ComponentModel.DataAnnotations;
using MediTrack.Common.Dtos;

namespace MediTrack.Features.Statistics;

/// <summary>
/// Shared catalog descriptor for an admin statistical report so the GUI can build its menu dynamically.
/// </summary>
public record StatisticsCatalogItem(
    string Id,
    string Title,
    string Type,
    string Route,
    string Description,
    string SuggestedWidget,
    IReadOnlyList<string> SupportedFilters);

/// <summary>
/// Generic name-count pair used inside managerial statistics breakdowns.
/// </summary>
public record NamedCountItem(string Name, int Count);

/// <summary>
/// Shared query parameters for detailed statistical reports (paging, sorting, and optional date range).
/// </summary>
public record DetailedReportQuery(
    [Range(1, int.MaxValue)] int Page = 1,
    [Range(1, 100)] int PageSize = 20,
    string? SortBy = null,
    string? SortDir = null,
    DateOnly? FromDate = null,
    DateOnly? ToDate = null);

/// <summary>
/// Standard envelope for detailed statistical reports, combining paged rows with full-filter totals.
/// </summary>
public record DetailedReportResponse<TRow>(
    string Title,
    string? GroupBy,
    string SortBy,
    string SortDir,
    DateTime GeneratedAtUtc,
    DateOnly? FromDate,
    DateOnly? ToDate,
    PagedResponse<TRow> Data,
    TRow? Totals);

// ── Managerial Reports (M1 - M10) ────────────────────────────────────────────

public record WorkforceStatisticsResponse(
    string Title,
    DateTime GeneratedAtUtc,
    int TotalEmployees,
    int DoctorsCount,
    int StaffCount,
    int AdminsCount,
    int MultiRoleEmployees,
    int ActiveAccounts,
    int PendingConfirmationAccounts,
    int DeactivatedAccounts,
    int EmployeesWhoArePatients,
    int EmployeesWithoutDepartment);

public record SalaryStatsGroup(
    int Count,
    decimal? MinSalary,
    decimal? MaxSalary,
    decimal? AvgSalary,
    long SumSalary);

public record ConsultationFeeStats(
    int Count,
    int? MinFee,
    int? MaxFee,
    decimal? AvgFee);

public record SalaryStatisticsResponse(
    string Title,
    DateTime GeneratedAtUtc,
    SalaryStatsGroup Overall,
    SalaryStatsGroup Doctors,
    SalaryStatsGroup Staff,
    SalaryStatsGroup Admins,
    ConsultationFeeStats ConsultationFee);

public record PatientStatisticsResponse(
    string Title,
    DateTime GeneratedAtUtc,
    int TotalPatients,
    int SelfRegisteredPatients,
    int StaffRegisteredPatients,
    int InsuredPatients,
    int UninsuredPatients,
    int ExpiredInsurancePatients,
    int PatientsWithAllergies,
    int PatientsWithActiveWearable,
    int? MinAgeYears,
    int? MaxAgeYears,
    decimal? AvgAgeYears,
    IReadOnlyList<NamedCountItem> CountsByGender);

public record AppointmentStatisticsResponse(
    string Title,
    DateTime GeneratedAtUtc,
    DateOnly? FromDate,
    DateOnly? ToDate,
    int TotalAppointments,
    IReadOnlyList<NamedCountItem> CountsByStatus,
    decimal? CompletionRatePct,
    decimal? CancellationRatePct,
    decimal? NoShowRatePct,
    int DistinctPatients,
    int DistinctDoctors,
    int? MinAppointmentsPerDoctor,
    int? MaxAppointmentsPerDoctor,
    decimal? AvgAppointmentsPerDoctor,
    decimal? AvgAppointmentsPerPatient);

public record BillingStatisticsResponse(
    string Title,
    DateTime GeneratedAtUtc,
    DateOnly? FromDate,
    DateOnly? ToDate,
    int TotalInvoices,
    IReadOnlyList<NamedCountItem> CountsByStatus,
    decimal GrossTotal,
    decimal? MinGrossPerInvoice,
    decimal? MaxGrossPerInvoice,
    decimal? AvgGrossPerInvoice,
    decimal GrossCollected,
    decimal GrossOutstanding,
    int InsuredInvoicesCount,
    int? MinDaysToPayment,
    int? MaxDaysToPayment,
    decimal? AvgDaysToPayment);

public record AdmissionStatisticsResponse(
    string Title,
    DateTime GeneratedAtUtc,
    DateOnly? FromDate,
    DateOnly? ToDate,
    int TotalAdmissions,
    int ActiveAdmissions,
    int DischargedAdmissions,
    int ViaAmbulanceCount,
    int? MinLengthOfStayDays,
    int? MaxLengthOfStayDays,
    decimal? AvgLengthOfStayDays,
    int CurrentlyOccupiedBeds,
    decimal? AvgAdmissionsPerPatient);

public record SurgeryStatisticsResponse(
    string Title,
    DateTime GeneratedAtUtc,
    DateOnly? FromDate,
    DateOnly? ToDate,
    int TotalSurgeries,
    IReadOnlyList<NamedCountItem> CountsByStatus,
    decimal? CancellationRatePct,
    int? MinDurationMinutes,
    int? MaxDurationMinutes,
    decimal? AvgDurationMinutes,
    int DistinctDoctors,
    int DistinctPatients,
    int DistinctOperatingRoomsUsed,
    decimal? AvgSurgeriesPerOperatingRoom);

public record PharmacyAndLabStatisticsResponse(
    string Title,
    DateTime GeneratedAtUtc,
    DateOnly? FromDate,
    DateOnly? ToDate,
    int TotalPrescriptions,
    IReadOnlyList<NamedCountItem> PrescriptionsByStatus,
    decimal? PrescriptionDispensedRatePct,
    int? MinPrescriptionQuantity,
    int? MaxPrescriptionQuantity,
    decimal? AvgPrescriptionQuantity,
    int TotalTestOrders,
    IReadOnlyList<NamedCountItem> TestOrdersByStatus,
    decimal? TestOrderCompletionRatePct,
    int? MinTestTurnaroundHours,
    int? MaxTestTurnaroundHours,
    decimal? AvgTestTurnaroundHours,
    int DiagnosticCatalogCount,
    decimal? MinDiagnosticTestPrice,
    decimal? MaxDiagnosticTestPrice,
    decimal? AvgDiagnosticTestPrice);

public record EmergencyTelemetryStatisticsResponse(
    string Title,
    DateTime GeneratedAtUtc,
    DateOnly? FromDate,
    DateOnly? ToDate,
    int TelemetryReadingsCount,
    int? MinHeartRateBpm,
    int? MaxHeartRateBpm,
    decimal? AvgHeartRateBpm,
    double? MinSpO2Pct,
    double? MaxSpO2Pct,
    decimal? AvgSpO2Pct,
    int TotalAlerts,
    IReadOnlyList<NamedCountItem> AlertsBySeverity,
    IReadOnlyList<NamedCountItem> AlertsByStatus,
    int OpenAlertsCount,
    int? MinAlertAckMinutes,
    int? MaxAlertAckMinutes,
    decimal? AvgAlertAckMinutes,
    int TotalDispatches,
    IReadOnlyList<NamedCountItem> DispatchesByStatus,
    decimal? AvgAlertToDispatchMinutes);

public record FacilityStatisticsResponse(
    string Title,
    DateTime GeneratedAtUtc,
    int TotalDepartments,
    int? MinEmployeesPerDepartment,
    int? MaxEmployeesPerDepartment,
    decimal? AvgEmployeesPerDepartment,
    int DepartmentsWithoutEmployees,
    IReadOnlyList<NamedCountItem> OperatingRoomsByStatus,
    IReadOnlyList<NamedCountItem> WearablesByStatus,
    int? MinWearableBatteryPct,
    int? MaxWearableBatteryPct,
    decimal? AvgWearableBatteryPct,
    int LowBatteryWearablesCount,
    int InsuranceCompaniesCount,
    decimal? MinInsuranceDiscountPct,
    decimal? MaxInsuranceDiscountPct,
    decimal? AvgInsuranceDiscountPct,
    decimal? MinInsuranceCoverageLimit,
    decimal? MaxInsuranceCoverageLimit,
    decimal? AvgInsuranceCoverageLimit,
    int MaxPatientsOnSingleInsuranceCompany);

// ── Detailed Reports (D1 - D5 + D1 Drill-down) ───────────────────────────────

public record AdminsCreatedByAdminRow(
    string? AdminNationalId,
    string AdminName,
    int AdminsCreated,
    int ActiveCreated,
    int PendingConfirmationCreated,
    int DeactivatedCreated,
    decimal? AvgSalaryOfCreated,
    int AlsoDoctorCount,
    int AlsoStaffCount);

public record CreatedAdminDetailRow(
    string NationalId,
    string FullName,
    DateOnly HireDate,
    int Salary,
    string? DeptName,
    bool AlsoDoctor,
    bool AlsoStaff,
    string AccountState);

public record DepartmentWorkloadRow(
    int DeptId,
    string DeptName,
    string HeadDoctorName,
    int Employees,
    int Doctors,
    int Staff,
    decimal? AvgSalary,
    int OperatingRooms,
    int Surgeries,
    int Appointments,
    int ActiveAdmissions);

public record DoctorPerformanceRow(
    string DoctorNationalId,
    string DoctorName,
    string Specialization,
    string? DeptName,
    int ConsultationFee,
    int Appointments,
    int Completed,
    int Cancelled,
    int NoShow,
    decimal? CompletionRatePct,
    int DistinctPatients,
    int Surgeries,
    int MedicalRecords,
    int Prescriptions,
    decimal EstimatedRevenue);

public record AppointmentsOverTimeRow(
    string Period,
    int Total,
    int Scheduled,
    int CheckedIn,
    int Completed,
    int Cancelled,
    int NoShow,
    decimal? CompletionRatePct);

public record BillingBreakdownRow(
    string GroupKey,
    int Invoices,
    int Patients,
    decimal GrossBilled,
    decimal? AvgGrossPerInvoice,
    decimal? MaxGrossInvoice,
    int PaidCount,
    int OutstandingCount,
    decimal GrossCollected,
    decimal GrossOutstanding);
