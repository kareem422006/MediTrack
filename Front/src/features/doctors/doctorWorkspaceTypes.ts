export type DoctorTab =
  | 'appointments'
  | 'patients'
  | 'telemetry'
  | 'alerts'
  | 'inpatient'
  | 'department-head'
  | 'profile';

export interface DoctorDepartmentDto {
  deptId: number;
  deptName: string;
  building: number;
  floor: number;
  phoneNo: string;
  isHead: boolean;
  headStartDate?: string | null;
}

export interface ShiftDto {
  shiftId: number;
  shiftDate: string;
  startTime: string;
  endTime: string;
  shiftType: string;
}

export interface DoctorProfileResponse {
  nationalId: string;
  username?: string | null;
  email?: string | null;
  firstName: string;
  middleName?: string | null;
  lastName: string;
  gender: string;
  birthDate: string;
  street: string;
  city: string;
  governorate: string;
  phoneNumbers: string[];
  licenseNo: number;
  specialization: string;
  consultationFee: number;
  hireDate: string;
  department?: DoctorDepartmentDto | null;
  shifts: ShiftDto[];
}

export interface DepartmentPersonnelDto {
  nationalId: string;
  fullName: string;
  email?: string | null;
  role: string;
  specialization?: string | null;
  jobRole?: string | null;
  hireDate: string;
  shiftCount: number;
}

export interface DoctorOperatingRoomDto {
  orId: number;
  orName: string;
  orStatus: string;
  floor: number;
  deptId: number;
  deptName: string;
}

export interface DepartmentWorkloadSummaryDto {
  totalPersonnel: number;
  totalDoctors: number;
  totalStaff: number;
  totalOperatingRooms: number;
  availableOperatingRooms: number;
  totalAppointments: number;
  scheduledAppointments: number;
  completedAppointments: number;
  activeAdmissions: number;
  totalSurgeries: number;
  scheduledSurgeries: number;
  inProgressSurgeries: number;
  completedSurgeries: number;
  totalShifts: number;
}

export interface DepartmentHeadOverviewResponse {
  deptId: number;
  deptName: string;
  building: number;
  floor: number;
  phoneNo: string;
  headStartDate?: string | null;
  personnel: DepartmentPersonnelDto[];
  operatingRooms: DoctorOperatingRoomDto[];
  workloadSummary: DepartmentWorkloadSummaryDto;
}

export interface DepartmentShiftDto {
  shiftId: number;
  startDatetime: string;
  endDatetime: string;
  shiftDate: string;
  startTime: string;
  endTime: string;
  durationHours: number;
  shiftType: string;
  employeeNationalId: string;
  employeeName: string;
  employeeRoles: string[];
  deptId?: number | null;
  deptName?: string | null;
}

export interface PagedResponse<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ShiftTypeHoursDto {
  shiftType: string;
  shiftsCount: number;
  hoursWorked: number;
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

export interface EmployeeShiftLogDto {
  employeeNationalId: string;
  employeeName: string;
  roles: string[];
  isActive: boolean;
  shiftsCount: number;
  totalHoursWorked: number;
  byShiftType: ShiftTypeHoursDto[];
  shifts: EmployeeShiftItemDto[];
}

export interface DepartmentShiftLogsReportDto {
  deptId: number;
  deptName: string;
  fromDate?: string | null;
  toDate?: string | null;
  employeesCount: number;
  totalShifts: number;
  totalHoursWorked: number;
  employees: EmployeeShiftLogDto[];
}

export interface AppointmentPatientDto {
  nationalId: string;
  fullName: string;
  age: number;
  gender: string;
  bloodType?: string | null;
  phoneNumbers?: string[];
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyRelationship?: string | null;
}

export interface DoctorAppointmentItem {
  appointmentId: number;
  appointmentDate: string;
  appointmentTime: string;
  apptStatus: string;
  reason: string;
  isUpcoming: boolean;
  patient: AppointmentPatientDto;
}

export interface PatientSearchItem {
  nationalId: string;
  fullName: string;
  age: number;
  gender: string;
  bloodType?: string | null;
  allergies?: string[];
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyRelationship?: string | null;
}

export interface TestOrderResultDto {
  orderNo: string;
  recordId: string;
  testId: string;
  testName: string;
  category: string;
  sampleType: string;
  normalRange: string;
  orderStatus: string;
  orderDate: string;
  resultValue?: string | null;
  resultNotes?: string | null;
  resultUploadDate?: string | null;
  performedBy?: string | null;
  performedByName?: string | null;
}

export interface DoctorPrescriptionDto {
  prescriptionNo: string;
  recordId: string;
  medicationName: string;
  dosage: number;
  frequency: string;
  duration: string;
  quantity: number;
  rxStatus: string;
  dispensedBy?: string | null;
  dispensedDate?: string | null;
}

export interface ClinicalHistoryRecordDto {
  recordId: string;
  recordDate: string;
  lastUpdated?: string | null;
  diagnosis: string;
  notes?: string | null;
  symptoms: string[];
  doctorNationalId: string;
  doctorName: string;
  testOrders: TestOrderResultDto[];
  prescriptions: DoctorPrescriptionDto[];
}

export interface ClinicalHistoryAdmissionDto {
  admissionId: string;
  admissionDate: string;
  dischargeDate?: string | null;
  lengthOfStayDays: number;
  admissionStatus: string;
  reason: string;
  roomBedNo?: number | null;
  admittingDoctor: string;
  admittingDoctorName: string;
}

export interface ClinicalHistorySurgeryDto {
  surgeryId: number;
  procedureName: string;
  surgeryDate: string;
  startTime: string;
  endTime: string;
  surgeryStatus: string;
  orId: number;
  orName: string;
  doctorNationalId: string;
  doctorName: string;
}

export interface ClinicalHistoryAppointmentDto {
  appointmentId: number;
  appointmentDate: string;
  appointmentTime: string;
  apptStatus: string;
  reason: string;
  doctorNationalId: string;
  doctorName: string;
}

export interface PatientClinicalDetail {
  nationalId: string;
  fullName: string;
  birthDate: string;
  age: number;
  gender: string;
  bloodType?: string | null;
  email?: string | null;
  street: string;
  city: string;
  governorate: string;
  phoneNumbers: string[];
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyRelationship?: string | null;
  allergies: string[];
  insuranceCompanyName?: string | null;
  policyNo?: string | null;
  insuranceExpiryDate?: string | null;
  medicalRecords: ClinicalHistoryRecordDto[];
  admissions: ClinicalHistoryAdmissionDto[];
  surgeries: ClinicalHistorySurgeryDto[];
  appointments: ClinicalHistoryAppointmentDto[];
}

export interface VitalSignDto {
  recordedAt: string;
  source: string;
  bloodPressure?: string | null;
  oxygenSaturation?: number | null;
  temperature?: number | null;
  weight?: number | null;
  heartRate?: number | null;
  recordedByNationalId?: string | null;
  recordedByName?: string | null;
  teleDeviceId?: number | null;
  teleReadingTime?: string | null;
  deviceModel?: string | null;
  telemetryHeartRateBpm?: number | null;
  telemetrySpO2Percentage?: number | null;
  telemetryEcgRhythm?: string | null;
}

export interface TelemetryReadingDto {
  deviceId: number;
  deviceModel: string;
  serialCode: string;
  readingTime: string;
  heartRateBpm?: number | null;
  spO2Percentage?: number | null;
  ecgRhythm?: string | null;
}

export interface VitalSignsHistoryResponse {
  patientNationalId: string;
  vitalSigns: VitalSignDto[];
  unlinkedTelemetryReadings: TelemetryReadingDto[];
}

export interface DoctorTelemetryReadingDto {
  deviceId: number;
  serialCode: string;
  deviceModel: string;
  readingTime: string;
  heartRateBpm?: number | null;
  spO2Percentage?: number | null;
  ecgRhythm?: string | null;
  anomalyScore: number;
  severityLevel?: string | null;
}

export interface MonitoredPatientTelemetryDto {
  patientNationalId: string;
  patientName: string;
  deviceId: number;
  serialCode: string;
  deviceModel: string;
  deviceStatus: string;
  batteryLevel: number;
  issuedDate: string;
  returnedDate?: string | null;
  readings: DoctorTelemetryReadingDto[];
}

export interface DiagnosticTestCatalogItem {
  testId: string;
  testName: string;
  category: string;
  sampleType: string;
  normalRange: string;
  price: number;
}

export interface AlertDispatchSummaryDto {
  dispatchId: number;
  vehiclePlate: string;
  dispatchTime: string;
  dispatchStatus: string;
  gpsLatitude: number;
  gpsLongitude: number;
}

export interface ClinicalAlertItem {
  alertId: string;
  alertStatus: string;
  severityLevel: string;
  alertType: string;
  triggeredAt: string;
  ackTime?: string | null;
  reviewedByDoctorNationalId?: string | null;
  reviewedByDoctorName?: string | null;
  patientNationalId: string;
  patientName: string;
  teleDeviceId: number;
  teleReadingTime: string;
  heartRateBpm?: number | null;
  spO2Percentage?: number | null;
  ecgRhythm?: string | null;
  anomalyScore: number;
  ambulanceDispatch?: AlertDispatchSummaryDto | null;
}

export interface FollowUpCareResultDto {
  alertId: string;
  alertStatus: string;
  appointmentId: number;
  medicalRecordId?: string | null;
}

export interface EmergencyAdmissionResultDto {
  alertId: string;
  alertStatus: string;
  admissionId: string;
  admissionStatus: string;
  admissionDate: string;
  roomBedNo?: number | null;
  dispatchId?: number | null;
}

export interface AmbulanceDispatchDto {
  dispatchId: number;
  alertId: string;
  patientNationalId: string;
  patientName: string;
  vehiclePlate: string;
  dispatchTime: string;
  dispatchStatus: string;
  gpsLatitude: number;
  gpsLongitude: number;
  dispatchedBy: string;
  isAdmitted: boolean;
}

export interface DoctorAdmissionItem {
  admissionId: string;
  patientNationalId: string;
  patientName: string;
  admittingDoctorNationalId: string;
  admittingDoctorName: string;
  admissionDate: string;
  dischargeDate?: string | null;
  lengthOfStayDays: number;
  roomBedNo?: number | null;
  admissionStatus: string;
  reason: string;
  dispatchId?: number | null;
}

export interface DoctorSurgeryItem {
  surgeryId: number;
  procedureName: string;
  surgeryDate: string;
  startTime: string;
  endTime: string;
  surgeryStatus: string;
  patientNationalId: string;
  patientName: string;
  doctorNationalId: string;
  doctorName: string;
  orId: number;
  orName: string;
}

export interface CompleteConsultationResponse {
  appointmentId: number;
  apptStatus: string;
  medicalRecord?: {
    recordId: string;
    diagnosis?: string;
    recordDate?: string;
  } | null;
  testOrders?: TestOrderResultDto[];
  prescriptions?: DoctorPrescriptionDto[];
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function normalizeTimeWithSeconds(t: string): string {
  const trimmed = t.trim();
  return trimmed.length === 5 ? `${trimmed}:00` : trimmed;
}
