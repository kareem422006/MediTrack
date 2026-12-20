export type StaffTab =
  | 'appointments'
  | 'patients'
  | 'clinical'
  | 'lab'
  | 'pharmacy'
  | 'wearables'
  | 'emergency'
  | 'billing';

export interface AssignedDepartmentDto {
  deptId: number;
  deptName: string;
  building: number;
  floor: number;
  phoneNo: string;
  headNationalId: string;
  headName: string;
  headStartDate?: string | null;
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

export interface StaffAppointmentItem {
  appointmentId: number;
  appointmentDate: string;
  appointmentTime: string;
  apptStatus: string;
  reason: string;
  patientNationalId: string;
  patientName: string;
  doctorNationalId: string;
  doctorName: string;
  doctorSpecialization: string;
  deptId?: number | null;
  deptName?: string | null;
  consultationFee?: number;
}

export interface PatientSearchItemDto {
  nationalId: string;
  fullName: string;
  age: number;
  gender: string;
  bloodType?: string | null;
  allergies: string[];
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyRelationship?: string | null;
}

export interface PatientDetailDto {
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
  isEmployee: boolean;
  bloodType?: string | null;
  allergies: string[];
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyRelationship?: string | null;
  registeredByStaffId?: string | null;
  registrationDate?: string | null;
  companyId?: string | null;
  companyName?: string | null;
  policyNo?: string | null;
  expiryDate?: string | null;
  discountPercentage?: number | null;
  coverageLimit?: number | null;
}

export interface StaffInsuranceCompanyDto {
  companyId: string;
  companyName: string;
  policyType: string;
  discountPercentage: number;
  coverageLimit: number;
  phoneNo: string;
  email: string;
  address: string;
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

export interface StaffMedicalRecordSummaryDto {
  recordId: string;
  recordDate: string;
  lastUpdated?: string | null;
  diagnosis: string;
  notes?: string | null;
  symptoms: string[];
  doctorNationalId: string;
  doctorName: string;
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

export interface StaffPrescriptionSummaryDto {
  prescriptionNo: string;
  recordId: string;
  recordDate: string;
  medicationName: string;
  dosage: number;
  frequency: string;
  duration: string;
  quantity: number;
  rxStatus: string;
  dispensedBy?: string | null;
  dispensedDate?: string | null;
  prescribingDoctorName: string;
}

export interface StaffClinicalSupportSummaryResponse {
  nationalId: string;
  fullName: string;
  age: number;
  gender: string;
  bloodType?: string | null;
  allergies: string[];
  vitalSigns: VitalSignsHistoryResponse;
  medicalRecords: StaffMedicalRecordSummaryDto[];
  testOrders: TestOrderResultDto[];
  prescriptions: StaffPrescriptionSummaryDto[];
}

export interface StaffTestOrderItem {
  orderNo: string;
  recordId: string;
  patientNationalId: string;
  patientName: string;
  testId: string;
  testName: string;
  category: string;
  sampleType: string;
  normalRange: string;
  orderStatus: string;
  orderDate: string;
  orderingDoctorName: string;
  resultValue?: string | null;
  resultNotes?: string | null;
  resultUploadDate?: string | null;
  performedBy?: string | null;
}

export interface StaffActivePrescriptionItem {
  prescriptionNo: string;
  recordId: string;
  recordDate?: string;
  patientNationalId: string;
  patientName: string;
  patientAllergies: string[];
  prescribingDoctorName: string;
  medicationName: string;
  dosage: number;
  frequency: string;
  duration: string;
  quantity: number;
  rxStatus: string;
  dispensedBy?: string | null;
  dispensedDate?: string | null;
}

export interface BedAvailabilityData {
  occupiedBeds: Array<{
    roomBedNo: number;
    admissionId: string;
    patientNationalId: string;
    patientName: string;
    admissionStatus: string;
    admissionDate?: string;
  }>;
  availableBedNumbersInRange: number[];
  admissionsAwaitingBed: Array<{
    admissionId: string;
    patientNationalId: string;
    patientName: string;
    admissionStatus?: string;
    admissionDate?: string;
    reason: string;
  }>;
}

export interface AdmissionDto {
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

export interface WearableHealthSummaryDto {
  deviceId: number;
  serialCode: string;
  deviceModel: string;
  batteryLevel: number;
  isLowBattery: boolean;
  firmwareVer: string;
  deviceStatus: string;
  configuredByStaffId: string;
  assignedPatientNationalId?: string | null;
  assignedPatientName?: string | null;
  issuedDate?: string | null;
  lastReadingTime?: string | null;
}

export interface StaffTelemetryStreamDto {
  deviceId: number;
  serialCode: string;
  deviceModel: string;
  deviceStatus: string;
  batteryLevel: number;
  patientNationalId?: string | null;
  patientName?: string | null;
  readingTime: string;
  heartRateBpm?: number | null;
  spO2Percentage?: number | null;
  ecgRhythm?: string | null;
  anomalyScore: number;
  severityLevel?: string | null;
}

export interface ProcessTelemetryResponseDto {
  deviceId: number;
  patientNationalId: string;
  readingTime: string;
  anomalyScore: number;
  alertRaised: boolean;
  alertId?: string | null;
  severityLevel?: string | null;
  alertType?: string | null;
  ambulanceDispatched: boolean;
  dispatchId?: number | null;
  vehiclePlate?: string | null;
}

export interface AlertDispatchSummaryDto {
  dispatchId: number;
  vehiclePlate: string;
  dispatchTime: string;
  dispatchStatus: string;
  gpsLatitude: number;
  gpsLongitude: number;
}

export interface ClinicalAlertDto {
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

export interface EmergencyAmbulanceDispatchDto {
  dispatchId: number;
  vehiclePlate: string;
  dispatchTime: string;
  dispatchStatus: string;
  gpsLatitude: number;
  gpsLongitude: number;
  alertId: string;
  alertStatus: string;
  severityLevel: string;
  patientNationalId: string;
  patientName: string;
  dispatchedByStaffId: string;
  linkedAdmissionId?: string | null;
}

export interface InvoiceLineItemDto {
  lineNo: number;
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface StaffInvoiceItem {
  invoiceId: string;
  invoiceStatus: string;
  issueDate: string;
  patientNationalId: string;
  patientName: string;
  createdByStaffId?: string;
  companyId?: string | null;
  companyName?: string | null;
  discountPercentage?: number | null;
  coverageLimit?: number | null;
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  paymentMethod?: string | null;
  paymentDate?: string | null;
  lineItems?: InvoiceLineItemDto[];
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateTimeShort(iso?: string | null): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}
