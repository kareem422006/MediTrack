export interface PagedResponse<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages?: number;
}

export interface AssignedDepartmentDto {
  deptId: number;
  deptName: string;
  building: number;
  floor: number;
  phoneNo: string;
  headNationalId: string;
  headName: string;
  headStartDate: string | null;
}

export interface DoctorProfileSummaryDto {
  specialization: string;
  licenseNo: number;
  consultationFee: number;
}

export interface EmployeeShiftItemDto {
  shiftId: number;
  startDatetime: string;
  endDatetime: string;
  shiftDate: string;
  startTime: string;
  endTime: string;
  shiftType: string;
  durationHours: number;
}

export interface EmployeeOwnProfileDto {
  nationalId: string;
  username?: string | null;
  email?: string | null;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  fullName: string;
  gender: string;
  birthDate: string;
  street: string;
  city: string;
  governorate: string;
  phoneNumbers: string[];
  hireDate: string;
  salary: number;
  yearsOfService: number;
  roles: string[];
  isAdmin: boolean;
  createdByAdminId?: string | null;
  jobRole?: string | null;
  doctor?: DoctorProfileSummaryDto | null;
  department?: AssignedDepartmentDto | null;
  headOfDepartmentId?: number | null;
  totalShiftsCount: number;
  totalScheduledHours: number;
  shifts: EmployeeShiftItemDto[];
}

export interface MyShiftsResponseDto {
  employeeNationalId: string;
  totalShifts: number;
  totalHours: number;
  shifts: EmployeeShiftItemDto[];
}

export interface EmployeeDirectoryItemDto {
  nationalId: string;
  username?: string | null;
  email?: string | null;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  fullName: string;
  gender: string;
  phoneNumbers: string[];
  hireDate: string;
  salary: number;
  yearsOfService: number;
  deptId?: number | null;
  deptName?: string | null;
  roles: string[];
  isAdmin: boolean;
  createdByAdminId?: string | null;
  isDepartmentHead: boolean;
  headOfDeptId?: number | null;
  isActive: boolean;
  emailConfirmed: boolean;
  doctor?: DoctorProfileSummaryDto | null;
  jobRole?: string | null;
  createdByNationalId?: string | null;
  createdByName?: string | null;
}

export interface EmployeeDetailDto {
  nationalId: string;
  username?: string | null;
  email?: string | null;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  fullName: string;
  gender: string;
  birthDate: string;
  street: string;
  city: string;
  governorate: string;
  phoneNumbers: string[];
  hireDate: string;
  salary: number;
  yearsOfService: number;
  deptId?: number | null;
  deptName?: string | null;
  roles: string[];
  isAdmin: boolean;
  createdByAdminId?: string | null;
  isDepartmentHead: boolean;
  headOfDeptId?: number | null;
  isPatient: boolean;
  isActive: boolean;
  emailConfirmed: boolean;
  doctor?: DoctorProfileSummaryDto | null;
  jobRole?: string | null;
  shiftsCount: number;
  createdByNationalId?: string | null;
  createdByName?: string | null;
}

export interface DepartmentSummaryDto {
  deptId: number;
  deptName: string;
  building: number;
  floor: number;
  phoneNo: string;
  headNationalId: string;
  headName: string;
  headStartDate?: string | null;
  totalEmployees: number;
  activeEmployees: number;
  adminsCount: number;
  doctorsCount: number;
  staffCount: number;
  operatingRoomsCount: number;
}

export interface DepartmentEmployeeItemDto {
  nationalId: string;
  fullName: string;
  email?: string | null;
  roles: string[];
  isHeadDoctor: boolean;
  isActive: boolean;
  specialization?: string | null;
  jobRole?: string | null;
  hireDate: string;
  salary: number;
}

export interface DepartmentDetailDto extends DepartmentSummaryDto {
  employees: DepartmentEmployeeItemDto[];
}

export interface OperatingRoomDto {
  orId: number;
  orName: string;
  orStatus: string;
  floor: number;
  deptId: number;
  deptName: string;
  scheduledSurgeriesCount: number;
}

export interface DiagnosticTestDto {
  testId: string;
  testName: string;
  category: string;
  sampleType: string;
  price: number;
  normalRange: string;
  totalOrdersCount: number;
}

export interface InsuranceCompanyDto {
  companyId: string;
  companyName: string;
  address: string;
  email: string;
  phoneNo: string;
  policyType: string;
  discountPercentage: number;
  coverageLimit: number;
  enrolledPatientsCount: number;
  invoicesCount: number;
}

export interface KeyCountDto {
  key: string;
  count: number;
}

export interface DepartmentStaffingItemDto {
  deptId: number;
  deptName: string;
  headNationalId: string;
  headName: string;
  totalEmployees: number;
  activeEmployees: number;
  adminsCount: number;
  doctorsCount: number;
  staffCount: number;
  totalSalary: number;
  averageSalary: number;
}

export interface DepartmentStaffingReportDto {
  totalDepartments: number;
  totalEmployees: number;
  activeEmployees: number;
  deactivatedEmployees: number;
  unassignedEmployees: number;
  totalAdmins: number;
  totalDoctors: number;
  totalStaff: number;
  totalActivePayroll: number;
  departments: DepartmentStaffingItemDto[];
}

export interface DepartmentShiftCoverageDto {
  deptId?: number | null;
  deptName: string;
  shiftsCount: number;
  totalHours: number;
  uniqueEmployeesCount: number;
}

export interface ShiftTypeCoverageDto {
  shiftType: string;
  shiftsCount: number;
  totalHours: number;
}

export interface DailyShiftCoverageDto {
  shiftDate: string;
  shiftsCount: number;
  totalHours: number;
  uniqueEmployeesCount: number;
}

export interface ShiftCoverageReportDto {
  fromDate?: string | null;
  toDate?: string | null;
  totalShifts: number;
  totalScheduledHours: number;
  uniqueEmployeesScheduled: number;
  byDepartment: DepartmentShiftCoverageDto[];
  byShiftType: ShiftTypeCoverageDto[];
  byDate: DailyShiftCoverageDto[];
}

export interface OperatingRoomUtilizationItemDto {
  orId: number;
  orName: string;
  orStatus: string;
  floor: number;
  deptId: number;
  deptName: string;
  totalSurgeries: number;
  scheduledSurgeries: number;
  inProgressSurgeries: number;
  completedSurgeries: number;
  cancelledSurgeries: number;
  activeAndCompletedHours: number;
}

export interface OperatingRoomUtilizationReportDto {
  fromDate?: string | null;
  toDate?: string | null;
  totalOperatingRooms: number;
  availableRooms: number;
  occupiedRooms: number;
  maintenanceRooms: number;
  otherStatusRooms: number;
  totalSurgeries: number;
  scheduledSurgeries: number;
  inProgressSurgeries: number;
  completedSurgeries: number;
  cancelledSurgeries: number;
  totalActiveAndCompletedSurgeryHours: number;
  rooms: OperatingRoomUtilizationItemDto[];
}

export interface WearableModelInventoryDto {
  deviceModel: string;
  totalCount: number;
  assignedCount: number;
  lowBatteryCount: number;
}

export interface LowBatteryDeviceItemDto {
  deviceId: number;
  serialCode: string;
  deviceModel: string;
  batteryLevel: number;
  deviceStatus: string;
  assignedPatientNationalId?: string | null;
}

export interface WearableInventoryReportDto {
  totalDevices: number;
  currentlyAssignedDevices: number;
  unassignedDevices: number;
  lowBatteryDevicesCount: number;
  averageBatteryLevel: number;
  byStatus: KeyCountDto[];
  byModel: WearableModelInventoryDto[];
  lowBatteryDevices: LowBatteryDeviceItemDto[];
}

export interface BillingGroupSummaryDto {
  group: string;
  invoiceCount: number;
  subtotal: number;
  discountAmount: number;
  netTotal: number;
}

export interface BillingTotalsReportDto {
  fromDate?: string | null;
  toDate?: string | null;
  totalInvoices: number;
  paidInvoicesCount: number;
  outstandingInvoicesCount: number;
  cancelledInvoicesCount: number;
  grossSubtotal: number;
  totalInsuranceDiscounts: number;
  netBilledTotal: number;
  totalPaidAmount: number;
  totalOutstandingAmount: number;
  cancelledAmount: number;
  byStatus: BillingGroupSummaryDto[];
  byPaymentMethod: BillingGroupSummaryDto[];
}

export interface UnresolvedAlertItemDto {
  alertId: string;
  patientNationalId: string;
  patientName: string;
  alertType: string;
  severityLevel: string;
  alertStatus: string;
  triggeredAt: string;
  ackTime?: string | null;
  reviewedBy?: string | null;
  ambulanceDispatchStatus?: string | null;
  teleDeviceId: number;
}

export interface UnresolvedClinicalAlertsReportDto {
  totalUnresolvedAlerts: number;
  unacknowledgedAlertsCount: number;
  acknowledgedUnresolvedCount: number;
  alertsWithAmbulanceDispatchCount: number;
  bySeverity: KeyCountDto[];
  byStatus: KeyCountDto[];
  byAlertType: KeyCountDto[];
  alerts: UnresolvedAlertItemDto[];
}

export interface HospitalOperationalSummaryDto {
  generatedAtUtc: string;
  fromDate?: string | null;
  toDate?: string | null;
  departmentStaffing: DepartmentStaffingReportDto;
  shiftCoverage: ShiftCoverageReportDto;
  operatingRoomUtilization: OperatingRoomUtilizationReportDto;
  wearableInventory: WearableInventoryReportDto;
  billingTotals: BillingTotalsReportDto;
  unresolvedClinicalAlerts: UnresolvedClinicalAlertsReportDto;
}

export const CURRENCY_FMT = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
});
