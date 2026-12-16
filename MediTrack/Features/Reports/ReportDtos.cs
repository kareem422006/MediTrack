namespace MediTrack.Features.Reports;

public record KeyCountDto(string Key, int Count);

public record DepartmentStaffingItemDto(
    int DeptId,
    string DeptName,
    string HeadNationalId,
    string HeadName,
    int TotalEmployees,
    int ActiveEmployees,
    int AdminsCount,
    int DoctorsCount,
    int StaffCount,
    long TotalSalary,
    double AverageSalary);

public record DepartmentStaffingReportDto(
    int TotalDepartments,
    int TotalEmployees,
    int ActiveEmployees,
    int DeactivatedEmployees,
    int UnassignedEmployees,
    int TotalAdmins,
    int TotalDoctors,
    int TotalStaff,
    long TotalActivePayroll,
    IReadOnlyList<DepartmentStaffingItemDto> Departments);

public record DepartmentShiftCoverageDto(
    int? DeptId,
    string DeptName,
    int ShiftsCount,
    double TotalHours,
    int UniqueEmployeesCount);

public record ShiftTypeCoverageDto(
    string ShiftType,
    int ShiftsCount,
    double TotalHours);

public record DailyShiftCoverageDto(
    DateOnly ShiftDate,
    int ShiftsCount,
    double TotalHours,
    int UniqueEmployeesCount);

public record ShiftCoverageReportDto(
    DateOnly? FromDate,
    DateOnly? ToDate,
    int TotalShifts,
    double TotalScheduledHours,
    int UniqueEmployeesScheduled,
    IReadOnlyList<DepartmentShiftCoverageDto> ByDepartment,
    IReadOnlyList<ShiftTypeCoverageDto> ByShiftType,
    IReadOnlyList<DailyShiftCoverageDto> ByDate);

public record OperatingRoomUtilizationItemDto(
    int OrId,
    string OrName,
    string OrStatus,
    int Floor,
    int DeptId,
    string DeptName,
    int TotalSurgeries,
    int ScheduledSurgeries,
    int InProgressSurgeries,
    int CompletedSurgeries,
    int CancelledSurgeries,
    double ActiveAndCompletedHours);

public record OperatingRoomUtilizationReportDto(
    DateOnly? FromDate,
    DateOnly? ToDate,
    int TotalOperatingRooms,
    int AvailableRooms,
    int OccupiedRooms,
    int MaintenanceRooms,
    int OtherStatusRooms,
    int TotalSurgeries,
    int ScheduledSurgeries,
    int InProgressSurgeries,
    int CompletedSurgeries,
    int CancelledSurgeries,
    double TotalActiveAndCompletedSurgeryHours,
    IReadOnlyList<OperatingRoomUtilizationItemDto> Rooms);

public record WearableModelInventoryDto(
    string DeviceModel,
    int TotalCount,
    int AssignedCount,
    int LowBatteryCount);

public record LowBatteryDeviceItemDto(
    long DeviceId,
    string SerialCode,
    string DeviceModel,
    int BatteryLevel,
    string DeviceStatus,
    string? AssignedPatientNationalId);

public record WearableInventoryReportDto(
    int TotalDevices,
    int CurrentlyAssignedDevices,
    int UnassignedDevices,
    int LowBatteryDevicesCount,
    double AverageBatteryLevel,
    IReadOnlyList<KeyCountDto> ByStatus,
    IReadOnlyList<WearableModelInventoryDto> ByModel,
    IReadOnlyList<LowBatteryDeviceItemDto> LowBatteryDevices);

public record BillingGroupSummaryDto(
    string Group,
    int InvoiceCount,
    decimal Subtotal,
    decimal DiscountAmount,
    decimal NetTotal);

public record BillingTotalsReportDto(
    DateOnly? FromDate,
    DateOnly? ToDate,
    int TotalInvoices,
    int PaidInvoicesCount,
    int OutstandingInvoicesCount,
    int CancelledInvoicesCount,
    decimal GrossSubtotal,
    decimal TotalInsuranceDiscounts,
    decimal NetBilledTotal,
    decimal TotalPaidAmount,
    decimal TotalOutstandingAmount,
    decimal CancelledAmount,
    IReadOnlyList<BillingGroupSummaryDto> ByStatus,
    IReadOnlyList<BillingGroupSummaryDto> ByPaymentMethod);

public record UnresolvedAlertItemDto(
    string AlertId,
    string PatientNationalId,
    string PatientName,
    string AlertType,
    string SeverityLevel,
    string AlertStatus,
    DateTime TriggeredAt,
    DateTime? AckTime,
    string? ReviewedBy,
    string? AmbulanceDispatchStatus,
    long TeleDeviceId);

public record UnresolvedClinicalAlertsReportDto(
    int TotalUnresolvedAlerts,
    int UnacknowledgedAlertsCount,
    int AcknowledgedUnresolvedCount,
    int AlertsWithAmbulanceDispatchCount,
    IReadOnlyList<KeyCountDto> BySeverity,
    IReadOnlyList<KeyCountDto> ByStatus,
    IReadOnlyList<KeyCountDto> ByAlertType,
    IReadOnlyList<UnresolvedAlertItemDto> Alerts);

public record HospitalOperationalSummaryDto(
    DateTime GeneratedAtUtc,
    DateOnly? FromDate,
    DateOnly? ToDate,
    DepartmentStaffingReportDto DepartmentStaffing,
    ShiftCoverageReportDto ShiftCoverage,
    OperatingRoomUtilizationReportDto OperatingRoomUtilization,
    WearableInventoryReportDto WearableInventory,
    BillingTotalsReportDto BillingTotals,
    UnresolvedClinicalAlertsReportDto UnresolvedClinicalAlerts);
