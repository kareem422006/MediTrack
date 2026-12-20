import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { PasswordChecklist } from '../../components/forms/PasswordChecklist';
import { PasswordToggleButton } from '../../components/forms/PasswordToggleButton';
import {
  evaluatePasswordRules,
  isValidEgyptianPhone,
} from '../../components/forms/passwordRules';
import { DoctorProfileModal } from '../doctors/DoctorProfileModal';
import { useDoctorPhoto } from '../doctors/useDoctorPhoto';
import type { PublicDoctor } from '../doctors/doctorsApi';
import { formatSafeStat } from '../stats/formatSafeStat';
import {
  extractApiError,
  fetchWithAuth,
  switchAccountMode,
  unwrapApiData,
  type AuthSession,
} from '../auth/authSession';

const AdminWorkspace = lazy(() =>
  import('../admin/AdminWorkspace').then((m) => ({ default: m.AdminWorkspace })),
);
const DoctorWorkspace = lazy(() =>
  import('../doctors/DoctorWorkspace').then((m) => ({ default: m.DoctorWorkspace })),
);
const StaffWorkspace = lazy(() =>
  import('../staff/StaffWorkspace').then((m) => ({ default: m.StaffWorkspace })),
);

export interface DashboardPageProps {
  session: AuthSession;
  avatarUrl: string | null;
  uploadingAvatar: boolean;
  avatarError: string | null;
  onUploadAvatar: (file: File) => Promise<void>;
  onDeleteAvatar: () => Promise<void>;
  onSignOut: () => void;
  onBrowseDoctors: () => void;
}

type PatientTab =
  | 'appointments'
  | 'records'
  | 'vitals'
  | 'labs'
  | 'prescriptions'
  | 'admissions'
  | 'surgeries'
  | 'wearable'
  | 'invoices'
  | 'alerts';
type EmployeeWorkspaceId = 'admin' | 'doctor' | 'staff';

interface ContactProfile {
  fullName?: string;
  firstName?: string;
  middleName?: string | null;
  lastName?: string;
  username?: string;
  email?: string;
  street?: string;
  city?: string;
  governorate?: string;
  phoneNumbers?: string[];
}

interface EmployeeDepartmentDto {
  deptId: number;
  deptName: string;
  building: number;
  floor: number;
  phoneNo: string;
  headNationalId?: string;
  headName?: string;
  isHead?: boolean;
  headStartDate?: string | null;
}

interface EmployeeShiftItem {
  shiftId: number;
  shiftDate: string;
  startTime: string;
  endTime: string;
  shiftType: string;
  durationHours?: number;
}

interface EmployeeProfileData extends ContactProfile {
  nationalId?: string;
  hireDate?: string;
  salary?: number;
  yearsOfService?: number;
  roles?: string[];
  isAdmin?: boolean;
  jobRole?: string | null;
  doctor?: {
    specialization: string;
    licenseNo: number;
    consultationFee: number;
  } | null;
  specialization?: string;
  licenseNo?: number;
  consultationFee?: number;
  department?: EmployeeDepartmentDto | null;
  headOfDepartmentId?: number | null;
  totalShiftsCount?: number;
  totalScheduledHours?: number;
  shifts?: EmployeeShiftItem[];
}

interface MyShiftsData {
  employeeNationalId?: string;
  totalShifts: number;
  totalHours: number;
  shifts: EmployeeShiftItem[];
}

interface PatientMedicalInfo {
  bloodType?: string | null;
  allergies: string[];
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyRelationship?: string | null;
}

interface PatientInsuranceInfo {
  hasInsurance: boolean;
  companyId?: string | null;
  companyName?: string | null;
  policyType?: string | null;
  phoneNo?: string | null;
  email?: string | null;
  address?: string | null;
  policyNo?: string | null;
  expiryDate?: string | null;
  isExpired: boolean;
  discountPercentage?: number | null;
  coverageLimit?: number | null;
}

interface PatientVitalSignItem {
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

interface PatientUnlinkedTelemetryItem {
  deviceId: number;
  deviceModel: string;
  serialCode: string;
  readingTime: string;
  heartRateBpm?: number | null;
  spO2Percentage?: number | null;
  ecgRhythm?: string | null;
}

interface PatientAdmissionItem {
  admissionId: string;
  roomBedNo?: number | null;
  admissionDate: string;
  dischargeDate?: string | null;
  lengthOfStayDays: number;
  reason: string;
  admissionStatus: string;
  admittingDoctorNationalId: string;
  admittingDoctorName: string;
  dispatchId?: number | null;
}

interface PatientSurgeryItem {
  surgeryId: number;
  procedureName: string;
  startDatetime: string;
  endDatetime: string;
  operatingRoomId: number;
  operatingRoomName: string;
  floor: number;
  departmentName: string;
  surgeryStatus: string;
  doctorNationalId: string;
  doctorName: string;
}

interface PatientWearableTelemetryItem {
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

interface PatientWearableAssignment {
  deviceId: number;
  deviceModel: string;
  serialCode: string;
  batteryLevel: number;
  deviceStatus: string;
  firmwareVer: string;
  issuedDate: string;
  returnedDate?: string | null;
  telemetryReadings: PatientWearableTelemetryItem[];
}

interface AlertDispatchSummary {
  dispatchId: number;
  vehiclePlate: string;
  dispatchTime: string;
  dispatchStatus: string;
  gpsLatitude: number;
  gpsLongitude: number;
}

interface PatientAlertItem {
  alertId: string;
  alertType: string;
  severityLevel: string;
  alertStatus: string;
  triggeredAt: string;
  ackTime?: string | null;
  reviewedByDoctorName?: string | null;
  teleDeviceId: number;
  teleReadingTime: string;
  heartRateBpm?: number | null;
  spO2Percentage?: number | null;
  ecgRhythm?: string | null;
  anomalyScore: number;
  ambulanceDispatch?: AlertDispatchSummary | null;
}

interface InvoiceLineItem {
  lineNo?: number;
  description?: string;
  itemName?: string;
  quantity?: number;
  unitPrice?: number;
  lineTotal?: number;
}

interface PatientInvoiceItem {
  invoiceId: string;
  invoiceStatus: string;
  issueDate: string;
  patientNationalId?: string;
  patientName?: string;
  companyId?: string | null;
  companyName?: string | null;
  discountPercentage?: number | null;
  coverageLimit?: number | null;
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  paymentMethod?: string | null;
  paymentDate?: string | null;
  lineItems?: InvoiceLineItem[];
}

interface PatientSummary {
  appointments: Array<Record<string, unknown>>;
  records: Array<Record<string, unknown>>;
  vitals: PatientVitalSignItem[];
  unlinkedTelemetry: PatientUnlinkedTelemetryItem[];
  labs: Array<Record<string, unknown>>;
  prescriptions: Array<Record<string, unknown>>;
  admissions: PatientAdmissionItem[];
  surgeries: PatientSurgeryItem[];
  wearables: PatientWearableAssignment[];
  invoices: PatientInvoiceItem[];
  alerts: PatientAlertItem[];
}

const PAYMENT_METHODS = ['Card', 'Cash', 'Bank Transfer', 'Insurance'] as const;

function formatDateOnly(val?: string | null): string {
  if (!val) return '—';
  return val.slice(0, 10);
}

function formatTimeOnly(val?: string | null): string {
  if (!val) return '—';
  const tIndex = val.indexOf('T');
  if (tIndex !== -1) return val.slice(tIndex + 1, tIndex + 6);
  return val.slice(0, 5);
}

function formatDateTimeShort(val?: string | null): string {
  if (!val) return '—';
  if (val.includes('T')) {
    return `${val.slice(0, 10)} ${formatTimeOnly(val)}`;
  }
  return val.slice(0, 16);
}

function computeYearsFromHireDate(hireDate?: string | null): number | null {
  if (!hireDate) return null;
  const parsed = new Date(hireDate);
  if (Number.isNaN(parsed.getTime())) return null;
  const now = new Date();
  let years = now.getUTCFullYear() - parsed.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - parsed.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < parsed.getUTCDate())) {
    years -= 1;
  }
  return Math.max(0, years);
}

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getProfileCacheKey(nationalId: string): string {
  return `meditrack:profile_cache:v1:${nationalId || 'me'}`;
}

function readCachedProfile(nationalId: string): ContactProfile {
  try {
    const raw = window.localStorage.getItem(getProfileCacheKey(nationalId));
    if (!raw) return {};
    return JSON.parse(raw) as ContactProfile;
  } catch {
    return {};
  }
}

function writeCachedProfile(nationalId: string, profile: ContactProfile): void {
  try {
    window.localStorage.setItem(getProfileCacheKey(nationalId), JSON.stringify(profile));
  } catch {
    // Ignore storage errors
  }
}

function getAppointmentStatus(appt: Record<string, unknown>): string {
  return String(appt.apptStatus ?? appt.status ?? 'Scheduled');
}

function AppointmentDoctorAvatar({
  doctorNationalId,
  doctorName,
  publicDoctors,
  session,
}: {
  doctorNationalId: string;
  doctorName: string;
  publicDoctors: PublicDoctor[];
  session: AuthSession;
}) {
  const matched = publicDoctors.find((d) => d.nationalId === doctorNationalId);
  const photoSrc = useDoctorPhoto(
    doctorNationalId || undefined,
    Boolean(matched?.hasCustomPicture),
    matched?.photoUrl,
    session,
  );
  return (
    <img
      src={photoSrc ?? '/default-doctor.svg'}
      alt={doctorName}
      className="h-12 w-12 rounded-full border border-[var(--border-subtle)] object-cover"
    />
  );
}

export function DashboardPage({
  session,
  avatarUrl,
  uploadingAvatar,
  avatarError,
  onUploadAvatar,
  onDeleteAvatar,
  onSignOut,
  onBrowseDoctors,
}: DashboardPageProps) {
  const isPatient = session.loginAs === 'Patient';
  const hasAdminRole = !isPatient && session.roles.includes('Admin');
  const hasDoctorRole = !isPatient && session.roles.includes('Doctor');
  const hasStaffRole = !isPatient && session.roles.includes('Staff');
  const useProfileMeEndpoint = hasAdminRole || hasStaffRole;
  const isDoctorOnly = !isPatient && hasDoctorRole && !useProfileMeEndpoint;

  const availableWorkspaces: EmployeeWorkspaceId[] = [
    ...(hasAdminRole ? (['admin'] as const) : []),
    ...(hasDoctorRole ? (['doctor'] as const) : []),
    ...(hasStaffRole ? (['staff'] as const) : []),
  ];
  const [selectedWorkspace, setSelectedWorkspace] = useState<EmployeeWorkspaceId>(
    () => availableWorkspaces[0] ?? 'admin',
  );
  const effectiveWorkspace: EmployeeWorkspaceId | null = availableWorkspaces.includes(
    selectedWorkspace,
  )
    ? selectedWorkspace
    : (availableWorkspaces[0] ?? null);

  const [switchingMode, setSwitchingMode] = useState(false);
  const [modeSwitchErr, setModeSwitchErr] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<PatientTab>('appointments');
  const [patientSummary, setPatientSummary] = useState<PatientSummary | null>(null);
  const [patientMedicalInfo, setPatientMedicalInfo] = useState<PatientMedicalInfo | null>(null);
  const [patientInsurance, setPatientInsurance] = useState<PatientInsuranceInfo | null>(null);
  const [employeeProfile, setEmployeeProfile] = useState<EmployeeProfileData | null>(null);
  const [employeeShifts, setEmployeeShifts] = useState<MyShiftsData | null>(null);
  const [showAllShifts, setShowAllShifts] = useState(false);
  const [patientReloadTick, setPatientReloadTick] = useState(0);
  const [loading, setLoading] = useState(true);

  const [publicDoctors, setPublicDoctors] = useState<PublicDoctor[]>([]);
  const [selectedDoctor, setSelectedDoctor] = useState<PublicDoctor | null>(null);
  const [selectedAppointment, setSelectedAppointment] = useState<Record<string, unknown> | null>(
    null,
  );
  const [cancellingAppt, setCancellingAppt] = useState(false);
  const [apptActionErr, setApptActionErr] = useState<string | null>(null);
  const [apptSuccessMsg, setApptSuccessMsg] = useState<string | null>(null);

  // Reschedule appointment modal state
  const [rescheduleAppt, setRescheduleAppt] = useState<Record<string, unknown> | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('09:00');
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [reschedulingAppt, setReschedulingAppt] = useState(false);
  const [rescheduleErr, setRescheduleErr] = useState<string | null>(null);

  // Emergency contact modal state
  const [showEmergencyModal, setShowEmergencyModal] = useState(false);
  const [ecName, setEcName] = useState('');
  const [ecPhone, setEcPhone] = useState('');
  const [ecRelationship, setEcRelationship] = useState('');
  const [ecSaving, setEcSaving] = useState(false);
  const [ecErr, setEcErr] = useState<string | null>(null);
  const [ecMsg, setEcMsg] = useState<string | null>(null);

  const [selectedPrescription, setSelectedPrescription] = useState<Record<string, unknown> | null>(
    null,
  );
  const [selectedInvoice, setSelectedInvoice] = useState<PatientInvoiceItem | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<string>('Card');
  const [payingInvoice, setPayingInvoice] = useState(false);
  const [invoicePayMsg, setInvoicePayMsg] = useState<string | null>(null);
  const [invoicePayErr, setInvoicePayErr] = useState<string | null>(null);

  const [showEditModal, setShowEditModal] = useState(false);
  const [profile, setProfile] = useState<ContactProfile>(() =>
    readCachedProfile(session.nationalId),
  );
  const [firstName, setFirstName] = useState(() => profile.firstName ?? '');
  const [lastName, setLastName] = useState(() => profile.lastName ?? '');
  const [username, setUsername] = useState(() =>
    profile.username ? `@${profile.username.replace(/^@/, '')}` : '',
  );
  const [email, setEmail] = useState(() => profile.email ?? '');
  const [street, setStreet] = useState(() => profile.street ?? '');
  const [city, setCity] = useState(() => profile.city ?? '');
  const [governorate, setGovernorate] = useState(() => profile.governorate ?? '');
  const [phonesText, setPhonesText] = useState(() =>
    Array.isArray(profile.phoneNumbers) ? profile.phoneNumbers.join(', ') : '',
  );

  const [fieldErrors, setFieldErrors] = useState<{
    username?: string;
    email?: string;
    street?: string;
    city?: string;
    governorate?: string;
    phone?: string;
    form?: string;
  }>({});
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurPwd, setShowCurPwd] = useState(false);
  const [showNewPwds, setShowNewPwds] = useState(false);
  const [pwdErrors, setPwdErrors] = useState<{
    current?: string;
    next?: string;
    confirm?: string;
    form?: string;
  }>({});
  const [pwdSubmitted, setPwdSubmitted] = useState(false);
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshPatientData = useCallback(() => {
    setPatientReloadTick((t) => t + 1);
  }, []);

  const openEditModal = () => {
    setFirstName(profile.firstName ?? '');
    setLastName(profile.lastName ?? '');
    setUsername(profile.username ? `@${profile.username.replace(/^@/, '')}` : '');
    setEmail(profile.email ?? '');
    setStreet(profile.street ?? '');
    setCity(profile.city ?? '');
    setGovernorate(profile.governorate ?? '');
    setPhonesText(Array.isArray(profile.phoneNumbers) ? profile.phoneNumbers.join(', ') : '');
    setProfileMsg(null);
    setFieldErrors({});
    setPwdMsg(null);
    setPwdErrors({});
    setPwdSubmitted(false);
    setShowPasswordForm(false);
    setShowEditModal(true);
  };

  const openEmergencyModal = () => {
    setEcName(patientMedicalInfo?.emergencyContactName ?? '');
    setEcPhone(patientMedicalInfo?.emergencyContactPhone ?? '');
    setEcRelationship(patientMedicalInfo?.emergencyRelationship ?? '');
    setEcErr(null);
    setShowEmergencyModal(true);
  };

  const openRescheduleModal = (appt: Record<string, unknown>) => {
    setSelectedAppointment(null);
    setRescheduleAppt(appt);
    setRescheduleDate(String(appt.appointmentDate ?? todayIso()));
    const rawTime = String(appt.appointmentTime ?? '09:00');
    setRescheduleTime(rawTime.slice(0, 5) || '09:00');
    setRescheduleReason(String(appt.reason ?? ''));
    setRescheduleErr(null);
  };

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await onUploadAvatar(file);
  };

  const handleSwitchMode = async () => {
    if (switchingMode) return;
    setSwitchingMode(true);
    setModeSwitchErr(null);
    const targetMode = isPatient ? 'Employee' : 'Patient';
    const result = await switchAccountMode(targetMode);
    setSwitchingMode(false);
    if (!result.ok) {
      setModeSwitchErr(result.message);
    }
  };

  useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      try {
        const profileEndpoint = isPatient
          ? '/api/v1/patient/profile/contact'
          : isDoctorOnly
            ? '/api/v1/doctor/profile'
            : '/api/v1/profile/me';

        const shiftsPromise =
          !isPatient && !isDoctorOnly
            ? fetchWithAuth(
                '/api/v1/profile/me/shifts',
                { signal: controller.signal },
                session.accessToken,
              )
            : Promise.resolve(null);

        const [profileRes, shiftsRes] = await Promise.all([
          fetchWithAuth(profileEndpoint, { signal: controller.signal }, session.accessToken),
          shiftsPromise,
        ]);

        if (profileRes.ok && !controller.signal.aborted) {
          const p = unwrapApiData<EmployeeProfileData>(await profileRes.json());
          setProfile(p);
          writeCachedProfile(session.nationalId, p);
          setFirstName(p.firstName ?? '');
          setLastName(p.lastName ?? '');
          setUsername(p.username ? `@${p.username.replace(/^@/, '')}` : '');
          setEmail(p.email ?? '');
          setStreet(p.street ?? '');
          setCity(p.city ?? '');
          setGovernorate(p.governorate ?? '');
          setPhonesText(Array.isArray(p.phoneNumbers) ? p.phoneNumbers.join(', ') : '');

          if (!isPatient) {
            setEmployeeProfile(p);
            if (isDoctorOnly) {
              const docShifts = Array.isArray(p.shifts) ? p.shifts : [];
              setEmployeeShifts({
                totalShifts: docShifts.length,
                totalHours: 0,
                shifts: docShifts,
              });
            }
          }
        }

        if (shiftsRes && shiftsRes.ok && !controller.signal.aborted) {
          const s = unwrapApiData<MyShiftsData>(await shiftsRes.json());
          setEmployeeShifts(s);
        }

        if (isPatient) {
          const [
            medRes,
            insRes,
            apRes,
            recRes,
            vitRes,
            labRes,
            rxRes,
            admRes,
            surgRes,
            wearRes,
            invRes,
            alRes,
            docRes,
          ] = await Promise.all([
            fetchWithAuth('/api/v1/patient/profile/medical-info', { signal: controller.signal }, session.accessToken),
            fetchWithAuth('/api/v1/patient/insurance', { signal: controller.signal }, session.accessToken),
            fetchWithAuth('/api/v1/patient/appointments', { signal: controller.signal }, session.accessToken),
            fetchWithAuth('/api/v1/patient/medical-records', { signal: controller.signal }, session.accessToken),
            fetchWithAuth('/api/v1/patient/vital-signs', { signal: controller.signal }, session.accessToken),
            fetchWithAuth('/api/v1/patient/test-orders', { signal: controller.signal }, session.accessToken),
            fetchWithAuth('/api/v1/patient/prescriptions', { signal: controller.signal }, session.accessToken),
            fetchWithAuth('/api/v1/patient/admissions', { signal: controller.signal }, session.accessToken),
            fetchWithAuth('/api/v1/patient/surgeries', { signal: controller.signal }, session.accessToken),
            fetchWithAuth('/api/v1/patient/wearable', { signal: controller.signal }, session.accessToken),
            fetchWithAuth('/api/v1/patient/invoices', { signal: controller.signal }, session.accessToken),
            fetchWithAuth('/api/v1/patient/alerts', { signal: controller.signal }, session.accessToken),
            fetch('/api/v1/public/doctors', { signal: controller.signal }),
          ]);

          const medInfo = medRes.ok
            ? unwrapApiData<PatientMedicalInfo>(await medRes.json())
            : null;
          const insInfo = insRes.ok
            ? unwrapApiData<PatientInsuranceInfo>(await insRes.json())
            : null;
          const ap = apRes.ok
            ? unwrapApiData<Array<Record<string, unknown>>>(await apRes.json())
            : [];
          const rec = recRes.ok
            ? unwrapApiData<Array<Record<string, unknown>>>(await recRes.json())
            : [];
          const vitRaw = vitRes.ok
            ? unwrapApiData<{
                vitalSigns?: PatientVitalSignItem[];
                unlinkedTelemetryReadings?: PatientUnlinkedTelemetryItem[];
              }>(await vitRes.json())
            : null;
          const lab = labRes.ok
            ? unwrapApiData<Array<Record<string, unknown>>>(await labRes.json())
            : [];
          const rx = rxRes.ok
            ? unwrapApiData<Array<Record<string, unknown>>>(await rxRes.json())
            : [];
          const adm = admRes.ok
            ? unwrapApiData<PatientAdmissionItem[]>(await admRes.json())
            : [];
          const surg = surgRes.ok
            ? unwrapApiData<PatientSurgeryItem[]>(await surgRes.json())
            : [];
          const wear = wearRes.ok
            ? unwrapApiData<PatientWearableAssignment[]>(await wearRes.json())
            : [];
          const inv = invRes.ok
            ? unwrapApiData<PatientInvoiceItem[]>(await invRes.json())
            : [];
          const al = alRes.ok
            ? unwrapApiData<PatientAlertItem[]>(await alRes.json())
            : [];
          const docs = docRes.ok ? ((await docRes.json()) as PublicDoctor[]) : [];

          if (!controller.signal.aborted) {
            setPatientMedicalInfo(medInfo);
            setPatientInsurance(insInfo);
            setPatientSummary({
              appointments: Array.isArray(ap) ? ap : [],
              records: Array.isArray(rec) ? rec : [],
              vitals: Array.isArray(vitRaw?.vitalSigns) ? vitRaw.vitalSigns : [],
              unlinkedTelemetry: Array.isArray(vitRaw?.unlinkedTelemetryReadings)
                ? vitRaw.unlinkedTelemetryReadings
                : [],
              labs: Array.isArray(lab) ? lab : [],
              prescriptions: Array.isArray(rx) ? rx : [],
              admissions: Array.isArray(adm) ? adm : [],
              surgeries: Array.isArray(surg) ? surg : [],
              wearables: Array.isArray(wear) ? wear : [],
              invoices: Array.isArray(inv) ? inv : [],
              alerts: Array.isArray(al) ? al : [],
            });
            setPublicDoctors(Array.isArray(docs) ? docs : []);
          }
        }
      } catch {
        // Keep cached fallback
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [isDoctorOnly, isPatient, patientReloadTick, session.accessToken, session.nationalId]);

  const openDoctorFromAppointment = (appt: Record<string, unknown>) => {
    const docId = String(appt.doctorNationalId ?? '');
    const docName = String(appt.doctorName ?? 'Specialist');
    const found =
      publicDoctors.find((d) => d.nationalId === docId) ||
      publicDoctors.find((d) => d.fullName.toLowerCase() === docName.toLowerCase());

    setSelectedAppointment(null);
    setSelectedDoctor(
      found ?? {
        nationalId: docId || 'doctor',
        fullName: docName,
        specialization: String(appt.specialization ?? 'Specialist'),
        consultationFee: typeof appt.consultationFee === 'number' ? appt.consultationFee : 0,
        deptId: null,
        deptName: typeof appt.deptName === 'string' ? appt.deptName : null,
        building: null,
        floor: null,
        departmentPhone: null,
        hasCustomPicture: false,
      },
    );
  };

  const handleCancelPatientAppointment = async (appointmentId: number) => {
    if (cancellingAppt) return;
    setCancellingAppt(true);
    setApptActionErr(null);
    setApptSuccessMsg(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/patient/appointments/${appointmentId}/cancel`,
        { method: 'PATCH' },
        session.accessToken,
      );
      if (res.ok) {
        setSelectedAppointment(null);
        setApptSuccessMsg('Appointment cancelled.');
        refreshPatientData();
      } else {
        setApptActionErr(await extractApiError(res, 'Unable to cancel appointment.'));
      }
    } catch {
      setApptActionErr('Connection interrupted. Please try again.');
    } finally {
      setCancellingAppt(false);
    }
  };

  const handleRescheduleAppointment = async (e: FormEvent) => {
    e.preventDefault();
    if (!rescheduleAppt?.appointmentId || reschedulingAppt) return;

    if (!rescheduleDate || !rescheduleTime) {
      setRescheduleErr('Please choose both a new date and time.');
      return;
    }

    setReschedulingAppt(true);
    setRescheduleErr(null);
    setApptSuccessMsg(null);

    const normalizedTime =
      rescheduleTime.length === 5 ? `${rescheduleTime}:00` : rescheduleTime;
    const trimmedReason = rescheduleReason.trim();

    try {
      const res = await fetchWithAuth(
        `/api/v1/patient/appointments/${String(rescheduleAppt.appointmentId)}/reschedule`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            appointmentDate: rescheduleDate,
            appointmentTime: normalizedTime,
            ...(trimmedReason ? { reason: trimmedReason } : {}),
          }),
        },
        session.accessToken,
      );
      if (res.ok) {
        setRescheduleAppt(null);
        setApptSuccessMsg('Appointment rescheduled.');
        refreshPatientData();
      } else {
        setRescheduleErr(await extractApiError(res, 'Unable to reschedule appointment.'));
      }
    } catch {
      setRescheduleErr('Connection interrupted. Please try again.');
    } finally {
      setReschedulingAppt(false);
    }
  };

  const handleSaveEmergencyContact = async (e: FormEvent) => {
    e.preventDefault();
    if (ecSaving) return;

    const name = ecName.trim();
    const phone = ecPhone.trim();
    const relationship = ecRelationship.trim();

    if (!name || !phone || !relationship) {
      setEcErr('All emergency contact fields are required.');
      return;
    }
    if (name.length > 50 || phone.length > 20 || relationship.length > 20) {
      setEcErr('Check field lengths (name max 50, phone & relationship max 20 characters).');
      return;
    }

    setEcSaving(true);
    setEcErr(null);
    setEcMsg(null);

    try {
      const res = await fetchWithAuth(
        '/api/v1/patient/profile/emergency-contact',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            emergencyContactName: name,
            emergencyContactPhone: phone,
            emergencyRelationship: relationship,
          }),
        },
        session.accessToken,
      );
      if (res.ok) {
        const updated = unwrapApiData<PatientMedicalInfo>(await res.json());
        setPatientMedicalInfo(updated);
        setShowEmergencyModal(false);
        setEcMsg('Emergency contact updated.');
      } else {
        setEcErr(await extractApiError(res, 'Unable to update emergency contact.'));
      }
    } catch {
      setEcErr('Connection interrupted. Please try again.');
    } finally {
      setEcSaving(false);
    }
  };

  const openInvoiceDetail = async (inv: PatientInvoiceItem) => {
    setInvoicePayMsg(null);
    setInvoicePayErr(null);
    setPaymentMethod('Card');
    setSelectedInvoice(inv);

    const invId = inv.invoiceId;
    if (!invId) return;
    try {
      const res = await fetchWithAuth(
        `/api/v1/patient/invoices/${encodeURIComponent(String(invId))}`,
        {},
        session.accessToken,
      );
      if (res.ok) {
        const detailed = unwrapApiData<PatientInvoiceItem>(await res.json());
        setSelectedInvoice(detailed);
      }
    } catch {
      // Keep summary invoice data
    }
  };

  const handlePayInvoice = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedInvoice?.invoiceId || payingInvoice) return;
    if (!paymentMethod.trim()) {
      setInvoicePayErr('Please select a payment method.');
      return;
    }
    setPayingInvoice(true);
    setInvoicePayMsg(null);
    setInvoicePayErr(null);

    try {
      const res = await fetchWithAuth(
        `/api/v1/patient/invoices/${encodeURIComponent(String(selectedInvoice.invoiceId))}/pay`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paymentMethod }),
        },
        session.accessToken,
      );
      if (res.ok) {
        const updated = unwrapApiData<PatientInvoiceItem>(await res.json());
        setSelectedInvoice(updated);
        setPatientSummary((prev) =>
          prev
            ? {
                ...prev,
                invoices: prev.invoices.map((i) =>
                  i.invoiceId === updated.invoiceId ? updated : i,
                ),
              }
            : prev,
        );
        setInvoicePayMsg(
          `Invoice settled via ${updated.paymentMethod ?? paymentMethod}.`,
        );
      } else {
        setInvoicePayErr(await extractApiError(res, 'Unable to process payment.'));
      }
    } catch {
      setInvoicePayErr('Connection interrupted. Please try again.');
    } finally {
      setPayingInvoice(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (profileSaving) return;
    setProfileMsg(null);
    const nextErrors: {
      username?: string;
      email?: string;
      street?: string;
      city?: string;
      governorate?: string;
      phone?: string;
      form?: string;
    } = {};

    const trimmedEmail = email.trim();
    if (isDoctorOnly && !trimmedEmail) {
      nextErrors.email = 'Email is required';
    } else if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address';
    }

    const rawUsername = username.trim();
    const cleanedUsername = rawUsername.replace(/^@/, '');
    if (useProfileMeEndpoint && rawUsername) {
      if (!rawUsername.startsWith('@')) {
        nextErrors.username = 'Username must start with @';
      } else if (!/^[A-Za-z0-9_.]{3,30}$/.test(cleanedUsername)) {
        nextErrors.username = '3–30 characters: letters, numbers, _ or .';
      }
    }

    const trimmedStreet = street.trim();
    const trimmedCity = city.trim();
    const trimmedGov = governorate.trim();
    if (isDoctorOnly && !trimmedStreet) nextErrors.street = 'Street address is required';
    else if (trimmedStreet.length > 150) nextErrors.street = 'Maximum 150 characters';

    if (isDoctorOnly && !trimmedCity) nextErrors.city = 'City is required';
    else if (trimmedCity.length > 80) nextErrors.city = 'Maximum 80 characters';

    if (isDoctorOnly && !trimmedGov) nextErrors.governorate = 'Governorate is required';
    else if (trimmedGov.length > 40) nextErrors.governorate = 'Maximum 40 characters';

    const rawPhones = phonesText
      .split(',')
      .map((s) => s.replace(/\s+/g, ''))
      .filter(Boolean);

    for (const phone of rawPhones) {
      if (!isValidEgyptianPhone(phone)) {
        nextErrors.phone = 'Invalid phone number';
        break;
      }
    }

    if (Object.values(nextErrors).some(Boolean)) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setProfileSaving(true);

    const endpoint = isPatient
      ? '/api/v1/patient/profile/contact'
      : isDoctorOnly
        ? '/api/v1/doctor/profile/contact'
        : '/api/v1/profile/me/contact';

    const payload: Record<string, unknown> = isDoctorOnly
      ? {
          email: trimmedEmail,
          street: trimmedStreet,
          city: trimmedCity,
          governorate: trimmedGov,
          phoneNumbers: rawPhones,
        }
      : {
          ...(trimmedEmail ? { email: trimmedEmail } : {}),
          ...(useProfileMeEndpoint && cleanedUsername ? { username: cleanedUsername } : {}),
          ...(trimmedStreet ? { street: trimmedStreet } : {}),
          ...(trimmedCity ? { city: trimmedCity } : {}),
          ...(trimmedGov ? { governorate: trimmedGov } : {}),
          phoneNumbers: rawPhones,
        };

    try {
      const res = await fetchWithAuth(
        endpoint,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        session.accessToken,
      );

      if (res.ok) {
        const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
        const returnedProfile =
          body && typeof body === 'object' && ('nationalId' in body || 'email' in body)
            ? unwrapApiData<ContactProfile>(body)
            : null;

        const updated: ContactProfile = returnedProfile
          ? { ...profile, ...returnedProfile }
          : {
              ...profile,
              ...(trimmedEmail ? { email: trimmedEmail } : {}),
              ...(useProfileMeEndpoint && cleanedUsername ? { username: cleanedUsername } : {}),
              ...(trimmedStreet ? { street: trimmedStreet } : {}),
              ...(trimmedCity ? { city: trimmedCity } : {}),
              ...(trimmedGov ? { governorate: trimmedGov } : {}),
              phoneNumbers: rawPhones,
            };

        setProfile(updated);
        if (!isPatient && returnedProfile) {
          setEmployeeProfile((prev) => ({ ...(prev ?? {}), ...returnedProfile }));
        }
        writeCachedProfile(session.nationalId, updated);
        setProfileMsg('Profile saved.');
        return;
      }

      const errorText = await extractApiError(res, 'Unable to update profile.');
      const lower = errorText.toLowerCase();
      if (res.status === 409 || lower.includes('username') || lower.includes('email')) {
        setFieldErrors({
          username: lower.includes('username') ? errorText : undefined,
          email: lower.includes('email') ? errorText : undefined,
          form: !lower.includes('username') && !lower.includes('email') ? errorText : undefined,
        });
      } else {
        setFieldErrors({ form: errorText });
      }
    } catch {
      setFieldErrors({ form: 'Connection interrupted. Please try again.' });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (pwdSaving) return;
    setPwdSubmitted(true);
    setPwdMsg(null);

    const nextErrs: {
      current?: string;
      next?: string;
      confirm?: string;
      form?: string;
    } = {};

    const rulesMet = evaluatePasswordRules(newPassword).allMet;
    const matchMet = newPassword.length > 0 && newPassword === confirmPassword;

    if (!currentPassword) {
      nextErrs.current = 'Current password is required';
    }
    if (!rulesMet) {
      nextErrs.next = 'Complete all password requirements below';
    }
    if (!matchMet) {
      nextErrs.confirm = 'Passwords do not match';
    }

    if (nextErrs.current || nextErrs.next || nextErrs.confirm) {
      setPwdErrors(nextErrs);
      return;
    }

    setPwdErrors({});
    setPwdSaving(true);

    const endpoint = isPatient
      ? '/api/v1/patient/profile/change-password'
      : isDoctorOnly
        ? '/api/v1/doctor/profile/password'
        : '/api/v1/profile/me/password';

    const method = isPatient ? 'POST' : 'PUT';

    try {
      const res = await fetchWithAuth(
        endpoint,
        {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            currentPassword,
            newPassword,
            confirmNewPassword: confirmPassword,
          }),
        },
        session.accessToken,
      );
      if (res.ok) {
        setPwdMsg('Password updated.');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setPwdSubmitted(false);
        setShowPasswordForm(false);
      } else {
        const message = await extractApiError(res, 'Current password is incorrect');
        if (message.toLowerCase().includes('current')) {
          setPwdErrors({ current: message });
        } else {
          setPwdErrors({ form: message });
        }
      }
    } catch {
      setPwdErrors({ form: 'Connection interrupted. Please try again.' });
    } finally {
      setPwdSaving(false);
    }
  };

  const displayName =
    profile.fullName ||
    [profile.firstName, profile.middleName, profile.lastName].filter(Boolean).join(' ') ||
    (isPatient
      ? 'Patient'
      : hasAdminRole
        ? 'Administrator'
        : hasDoctorRole
          ? 'Doctor'
          : 'Staff');

  const displaySubtitle =
    profile.email ||
    (profile.username ? `@${profile.username.replace(/^@/, '')}` : session.nationalId || '');

  const contactAddress = [profile.street, profile.city, profile.governorate]
    .filter((v) => Boolean(v && v.trim()))
    .join(', ');
  const contactPhones = Array.isArray(profile.phoneNumbers)
    ? profile.phoneNumbers.filter(Boolean)
    : [];

  const empSpecialization =
    employeeProfile?.doctor?.specialization ?? employeeProfile?.specialization ?? null;
  const empLicenseNo =
    employeeProfile?.doctor?.licenseNo ?? employeeProfile?.licenseNo ?? null;
  const empConsultationFee =
    employeeProfile?.doctor?.consultationFee ?? employeeProfile?.consultationFee ?? null;
  const empYearsOfService =
    employeeProfile?.yearsOfService ??
    computeYearsFromHireDate(employeeProfile?.hireDate);
  const empShiftsList = employeeShifts?.shifts ?? employeeProfile?.shifts ?? [];
  const empTotalShifts =
    employeeShifts?.totalShifts ??
    employeeProfile?.totalShiftsCount ??
    empShiftsList.length;
  const empTotalHours =
    employeeShifts?.totalHours ?? employeeProfile?.totalScheduledHours ?? null;
  const visibleShifts = showAllShifts ? empShiftsList : empShiftsList.slice(0, 6);

  const workspaceLabels: Record<EmployeeWorkspaceId, string> = {
    admin: 'Admin Workspace',
    doctor: 'Doctor Workspace',
    staff: 'Staff Workspace',
  };

  return (
    <section data-testid="dashboard-page" className="mx-auto max-w-5xl space-y-8 py-4">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
        <div className="flex items-center gap-4">
          <div className="group relative h-16 w-16 shrink-0">
            <img
              src={avatarUrl ?? (hasDoctorRole ? '/default-doctor.svg' : '/default-user.svg')}
              alt="Profile avatar"
              className="h-16 w-16 rounded-full border border-[var(--border-subtle)] object-cover shadow-xs"
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              aria-label="Upload profile picture"
              onChange={(e) => void handleAvatarUpload(e)}
            />
            <button
              type="button"
              disabled={uploadingAvatar || !avatarUrl}
              onClick={() => void onDeleteAvatar()}
              aria-label="Delete profile picture"
              title="Delete picture"
              className="absolute -bottom-1 -left-1 z-10 inline-flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--status-error)] opacity-60 shadow-sm transition-all group-hover:opacity-100 hover:scale-105 hover:bg-[var(--status-error-surface)] focus-visible:opacity-100 disabled:pointer-events-none disabled:opacity-0"
            >
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 6h18" />
                <path d="M8 6V4h8v2" />
                <path d="M19 6l-1 14H6L5 6" />
              </svg>
            </button>
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Edit profile picture"
              title="Upload picture"
              className="absolute -right-1 -bottom-1 z-10 inline-flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)] opacity-60 shadow-sm transition-all group-hover:opacity-100 hover:scale-105 hover:bg-[var(--surface-subtle)] focus-visible:opacity-100 disabled:opacity-40"
            >
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
              </svg>
            </button>
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-[var(--ink-primary)]">{displayName}</h1>
              <button
                type="button"
                onClick={openEditModal}
                aria-label="Edit profile information"
                className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--border-subtle)] px-2.5 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
              >
                Edit
              </button>
            </div>
            <p className="mt-0.5 text-sm text-[var(--ink-muted)]">{displaySubtitle}</p>
            {(contactPhones.length > 0 || contactAddress) && (
              <p className="mt-1 text-xs text-[var(--ink-muted)]">
                {contactPhones.length > 0 ? contactPhones.join(' · ') : ''}
                {contactPhones.length > 0 && contactAddress ? ' — ' : ''}
                {contactAddress}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {isPatient && (
            <button
              type="button"
              onClick={onBrowseDoctors}
              className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
            >
              Find a Doctor
            </button>
          )}
          <button
            type="button"
            disabled={switchingMode}
            onClick={() => void handleSwitchMode()}
            className="inline-flex min-h-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)] disabled:opacity-60"
          >
            {switchingMode
              ? 'Switching…'
              : isPatient
                ? 'Switch to Employee Mode'
                : 'Switch to Patient Mode'}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex min-h-10 items-center justify-center rounded-full border border-[var(--border-strong)] px-5 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
          >
            Sign out
          </button>
        </div>
      </div>

      {avatarError && (
        <p
          role="alert"
          className="rounded-xl border border-[var(--status-error)] bg-[var(--status-error-surface)] px-4 py-2.5 text-xs font-medium text-[var(--status-error)]"
        >
          {avatarError}
        </p>
      )}

      {modeSwitchErr && (
        <p
          role="alert"
          className="rounded-xl border border-[var(--status-error)] bg-[var(--status-error-surface)] px-4 py-2.5 text-xs font-medium text-[var(--status-error)]"
        >
          {modeSwitchErr}
        </p>
      )}

      {!isPatient && employeeProfile && (
        <div
          data-testid="employee-profile-panel"
          className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-[var(--ink-primary)]">
                Employee Profile &amp; Shifts
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Department assignment, employment details, and scheduled shifts
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(employeeProfile.roles?.length
                ? employeeProfile.roles
                : session.roles.filter((r) => r !== 'Employee')
              ).map((role) => (
                <span
                  key={role}
                  className="rounded-full bg-[var(--surface-tint)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-primary)]"
                >
                  {role}
                </span>
              ))}
              {(employeeProfile.department?.isHead ||
                employeeProfile.headOfDepartmentId != null) && (
                <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-primary)]">
                  Department Head
                </span>
              )}
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-3 rounded-xl bg-[var(--surface-subtle)] p-4 text-sm sm:grid-cols-3 lg:grid-cols-5">
            <div>
              <dt className="text-xs text-[var(--ink-muted)]">Assigned Department</dt>
              <dd className="font-semibold text-[var(--ink-primary)]">
                {employeeProfile.department ? employeeProfile.department.deptName : 'Unassigned'}
              </dd>
              {employeeProfile.department && (
                <dd className="text-xs text-[var(--ink-muted)]">
                  Bldg {employeeProfile.department.building}, Fl {employeeProfile.department.floor}
                  {employeeProfile.department.headName
                    ? ` · Head: ${employeeProfile.department.headName}`
                    : ''}
                </dd>
              )}
            </div>

            {employeeProfile.jobRole && (
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Job Role</dt>
                <dd className="font-semibold text-[var(--ink-primary)]">
                  {employeeProfile.jobRole}
                </dd>
              </div>
            )}

            {empSpecialization && (
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Specialization</dt>
                <dd className="font-semibold text-[var(--ink-primary)]">{empSpecialization}</dd>
                {empLicenseNo != null && (
                  <dd className="tabular-nums text-xs text-[var(--ink-muted)]">
                    License #{empLicenseNo}
                    {empConsultationFee != null ? ` · Fee: ${empConsultationFee} EGP` : ''}
                  </dd>
                )}
              </div>
            )}

            <div>
              <dt className="text-xs text-[var(--ink-muted)]">Hire Date</dt>
              <dd className="tabular-nums font-semibold text-[var(--ink-primary)]">
                {formatDateOnly(employeeProfile.hireDate)}
              </dd>
            </div>

            <div>
              <dt className="text-xs text-[var(--ink-muted)]">Years of Service</dt>
              <dd className="tabular-nums font-semibold text-[var(--ink-primary)]">
                {empYearsOfService != null
                  ? `${empYearsOfService} yr${empYearsOfService === 1 ? '' : 's'}`
                  : '—'}
              </dd>
            </div>

            {employeeProfile.salary != null && (
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Salary</dt>
                <dd className="tabular-nums font-semibold text-[var(--ink-primary)]">
                  {employeeProfile.salary.toLocaleString()} EGP
                </dd>
              </div>
            )}
          </dl>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                Working Shifts ({empTotalShifts}
                {empTotalHours != null && empTotalHours > 0 ? ` · ${empTotalHours} hrs` : ''})
              </h3>
              {empShiftsList.length > 6 && (
                <button
                  type="button"
                  onClick={() => setShowAllShifts((v) => !v)}
                  className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                >
                  {showAllShifts ? 'Show fewer' : `View all ${empShiftsList.length} shifts`}
                </button>
              )}
            </div>
            {empShiftsList.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)]">No working shifts scheduled.</p>
            ) : (
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {visibleShifts.map((shift) => (
                  <li
                    key={shift.shiftId}
                    className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="tabular-nums font-semibold text-[var(--ink-primary)]">
                        {formatDateOnly(shift.shiftDate)}
                      </p>
                      <p className="tabular-nums text-[var(--ink-muted)]">
                        {formatTimeOnly(shift.startTime)} – {formatTimeOnly(shift.endTime)}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="rounded-full bg-[var(--surface-subtle)] px-2 py-0.5 font-semibold text-[var(--brand-primary)]">
                        {shift.shiftType}
                      </span>
                      {shift.durationHours != null && (
                        <p className="tabular-nums mt-0.5 text-[var(--ink-muted)]">
                          {shift.durationHours}h
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {!isPatient && availableWorkspaces.length > 1 && (
        <div
          role="tablist"
          aria-label="Employee role workspaces"
          className="flex flex-wrap gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)] p-1.5"
        >
          {availableWorkspaces.map((ws) => (
            <button
              key={ws}
              type="button"
              role="tab"
              aria-selected={effectiveWorkspace === ws}
              onClick={() => setSelectedWorkspace(ws)}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
                effectiveWorkspace === ws
                  ? 'bg-[var(--surface-card)] text-[var(--brand-primary)] shadow-xs'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {workspaceLabels[ws]}
            </button>
          ))}
        </div>
      )}

      {!isPatient && effectiveWorkspace && (
        <Suspense
          fallback={
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 text-sm text-[var(--ink-muted)]">
              Loading workspace…
            </div>
          }
        >
          {effectiveWorkspace === 'admin' && (
            <AdminWorkspace accessToken={session.accessToken} />
          )}
          {effectiveWorkspace === 'doctor' && (
            <DoctorWorkspace accessToken={session.accessToken} />
          )}
          {effectiveWorkspace === 'staff' && (
            <StaffWorkspace accessToken={session.accessToken} />
          )}
        </Suspense>
      )}

      {isPatient && (
        <div className="space-y-6">
          {/* Patient Medical Info & Emergency Contact + Linked Insurance */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div
              data-testid="patient-medical-info-card"
              className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-[var(--ink-primary)]">
                    Medical Info &amp; Emergency Contact
                  </h2>
                  <button
                    type="button"
                    onClick={openEmergencyModal}
                    className="inline-flex h-8 items-center rounded-full border border-[var(--border-subtle)] px-3 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                  >
                    Edit Emergency Contact
                  </button>
                </div>

                {ecMsg && (
                  <p
                    role="status"
                    className="mt-2 text-xs font-semibold text-[var(--status-success-ink)]"
                  >
                    {ecMsg}
                  </p>
                )}

                <dl className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-[var(--surface-subtle)] p-3.5 text-xs">
                  <div>
                    <dt className="text-[var(--ink-muted)]">Blood Type</dt>
                    <dd className="mt-0.5 font-bold text-[var(--ink-primary)]">
                      {patientMedicalInfo?.bloodType || 'Not recorded'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--ink-muted)]">Allergies</dt>
                    <dd className="mt-0.5 font-semibold text-[var(--ink-primary)]">
                      {patientMedicalInfo?.allergies?.length
                        ? patientMedicalInfo.allergies.join(', ')
                        : 'None recorded'}
                    </dd>
                  </div>
                  <div className="col-span-2 border-t border-[var(--border-subtle)] pt-2">
                    <dt className="text-[var(--ink-muted)]">Emergency Contact</dt>
                    {patientMedicalInfo?.emergencyContactName ? (
                      <dd className="mt-0.5 font-semibold text-[var(--ink-primary)]">
                        {patientMedicalInfo.emergencyContactName}
                        {patientMedicalInfo.emergencyRelationship
                          ? ` (${patientMedicalInfo.emergencyRelationship})`
                          : ''}
                        {patientMedicalInfo.emergencyContactPhone
                          ? ` · ${patientMedicalInfo.emergencyContactPhone}`
                          : ''}
                      </dd>
                    ) : (
                      <dd className="mt-0.5 text-[var(--ink-muted)]">
                        No emergency contact configured.
                      </dd>
                    )}
                  </div>
                </dl>
              </div>
            </div>

            <div
              data-testid="patient-insurance-card"
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-[var(--ink-primary)]">
                  Linked Insurance
                </h2>
                {patientInsurance?.hasInsurance && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      patientInsurance.isExpired
                        ? 'bg-[var(--status-error-surface)] text-[var(--status-error)]'
                        : 'bg-[var(--surface-tint)] text-[var(--status-success-ink)]'
                    }`}
                  >
                    {patientInsurance.isExpired ? 'Expired' : 'Active'}
                  </span>
                )}
              </div>

              {!patientInsurance?.hasInsurance ? (
                <div className="mt-3 rounded-xl bg-[var(--surface-subtle)] p-4 text-xs text-[var(--ink-muted)]">
                  No insurance policy linked to your account. Contact hospital registration staff
                  to link coverage.
                </div>
              ) : (
                <dl className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-[var(--surface-subtle)] p-3.5 text-xs">
                  <div>
                    <dt className="text-[var(--ink-muted)]">Company</dt>
                    <dd className="mt-0.5 font-bold text-[var(--ink-primary)]">
                      {patientInsurance.companyName || '—'}
                    </dd>
                    {patientInsurance.policyType && (
                      <dd className="text-[var(--ink-muted)]">{patientInsurance.policyType}</dd>
                    )}
                  </div>
                  <div>
                    <dt className="text-[var(--ink-muted)]">Policy No</dt>
                    <dd className="tabular-nums mt-0.5 font-semibold text-[var(--ink-primary)]">
                      {patientInsurance.policyNo || '—'}
                    </dd>
                    <dd className="tabular-nums text-[var(--ink-muted)]">
                      Exp: {formatDateOnly(patientInsurance.expiryDate)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[var(--ink-muted)]">Discount &amp; Coverage</dt>
                    <dd className="tabular-nums mt-0.5 font-semibold text-[var(--ink-primary)]">
                      {patientInsurance.discountPercentage != null
                        ? `${patientInsurance.discountPercentage}% discount`
                        : '—'}
                    </dd>
                    {patientInsurance.coverageLimit != null && (
                      <dd className="tabular-nums text-[var(--ink-muted)]">
                        Limit: {patientInsurance.coverageLimit.toLocaleString()} EGP
                      </dd>
                    )}
                  </div>
                  <div>
                    <dt className="text-[var(--ink-muted)]">Insurer Contact</dt>
                    <dd className="mt-0.5 font-medium text-[var(--ink-primary)]">
                      {patientInsurance.phoneNo || patientInsurance.email || '—'}
                    </dd>
                    {patientInsurance.address && (
                      <dd className="truncate text-[var(--ink-muted)]">
                        {patientInsurance.address}
                      </dd>
                    )}
                  </div>
                </dl>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {(
              [
                {
                  id: 'appointments',
                  label: 'Appointments',
                  val: patientSummary?.appointments.length,
                },
                {
                  id: 'records',
                  label: 'Medical Records',
                  val: patientSummary?.records.length,
                },
                {
                  id: 'vitals',
                  label: 'Vital Signs',
                  val: patientSummary?.vitals.length,
                },
                {
                  id: 'labs',
                  label: 'Lab Results',
                  val: patientSummary?.labs.length,
                },
                {
                  id: 'prescriptions',
                  label: 'Prescriptions',
                  val: patientSummary?.prescriptions.length,
                },
                {
                  id: 'admissions',
                  label: 'Admissions',
                  val: patientSummary?.admissions.length,
                },
                {
                  id: 'surgeries',
                  label: 'Surgeries',
                  val: patientSummary?.surgeries.length,
                },
                {
                  id: 'wearable',
                  label: 'Wearable',
                  val: patientSummary?.wearables.length,
                },
                {
                  id: 'invoices',
                  label: 'Invoices',
                  val: patientSummary?.invoices.length,
                },
                {
                  id: 'alerts',
                  label: 'Health Alerts',
                  val: patientSummary?.alerts.length,
                },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`rounded-2xl border p-4 text-left shadow-[var(--shadow-card)] transition-all hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)] ${
                    active
                      ? 'border-[var(--brand-primary)] bg-[var(--surface-tint)]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <p className="text-xs font-semibold text-[var(--ink-muted)]">{tab.label}</p>
                  <p className="tabular-nums mt-2 text-2xl font-bold text-[var(--ink-primary)]">
                    {loading ? '…' : formatSafeStat(tab.val, 'integer').display}
                  </p>
                </button>
              );
            })}
          </div>

          {activeTab === 'appointments' && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
              <h2 className="text-base font-bold text-[var(--ink-primary)]">Appointments</h2>
              {apptSuccessMsg && (
                <p
                  role="status"
                  className="mt-3 rounded-xl bg-[var(--surface-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--status-success-ink)]"
                >
                  {apptSuccessMsg}
                </p>
              )}
              {!patientSummary?.appointments.length ? (
                <p className="mt-3 text-sm text-[var(--ink-muted)]">
                  No appointments scheduled yet.
                </p>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {patientSummary.appointments.map((appt, idx) => (
                    <li key={String(appt.appointmentId ?? idx)}>
                      <button
                        type="button"
                        onClick={() => {
                          setApptActionErr(null);
                          setSelectedAppointment(appt);
                        }}
                        className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 text-left text-sm transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]/50"
                      >
                        <div>
                          <p className="font-semibold text-[var(--ink-primary)]">
                            {String(appt.doctorName ?? 'Specialist')}
                          </p>
                          <p className="text-xs text-[var(--ink-muted)]">
                            {String(appt.reason ?? 'Outpatient consultation')}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="tabular-nums font-medium text-[var(--ink-primary)]">
                            {String(appt.appointmentDate ?? '')} ·{' '}
                            {String(appt.appointmentTime ?? '').slice(0, 5)}
                          </p>
                          <span className="text-xs font-semibold text-[var(--brand-primary)]">
                            {getAppointmentStatus(appt)} →
                          </span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'records' && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
              <h2 className="text-base font-bold text-[var(--ink-primary)]">Medical Records</h2>
              {!patientSummary?.records.length ? (
                <p className="mt-3 text-sm text-[var(--ink-muted)]">No medical records found.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {patientSummary.records.map((rec, idx) => (
                    <li
                      key={String(rec.recordId ?? idx)}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 text-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-[var(--ink-primary)]">
                          {String(rec.diagnosis ?? 'Clinical Visit')}
                        </p>
                        <span className="tabular-nums text-xs text-[var(--ink-muted)]">
                          {String(rec.recordDate ?? '').slice(0, 10)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--ink-muted)]">
                        Dr. {String(rec.attendingDoctorName ?? 'Specialist')}
                        {rec.attendingDoctorSpecialization
                          ? ` · ${String(rec.attendingDoctorSpecialization)}`
                          : ''}
                      </p>
                      {Array.isArray(rec.symptoms) && rec.symptoms.length > 0 && (
                        <p className="mt-1 text-xs text-[var(--ink-muted)]">
                          Symptoms: {(rec.symptoms as string[]).join(', ')}
                        </p>
                      )}
                      {rec.notes != null && String(rec.notes).trim() !== '' && (
                        <p className="mt-1.5 text-xs text-[var(--ink-primary)]">
                          {String(rec.notes)}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'vitals' && (
            <div className="space-y-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
              <h2 className="text-base font-bold text-[var(--ink-primary)]">Vital Signs</h2>
              {!patientSummary?.vitals.length && !patientSummary?.unlinkedTelemetry.length ? (
                <p className="text-sm text-[var(--ink-muted)]">No vital sign readings recorded.</p>
              ) : (
                <>
                  {patientSummary.vitals.length > 0 && (
                    <ul className="space-y-3">
                      {patientSummary.vitals.map((v, idx) => {
                        const hr = v.heartRate ?? v.telemetryHeartRateBpm;
                        const spo2 = v.oxygenSaturation ?? v.telemetrySpO2Percentage;
                        const isTelemetry =
                          v.source.toLowerCase() !== 'staff' || v.teleDeviceId != null;
                        return (
                          <li
                            key={`${v.recordedAt}-${idx}`}
                            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 text-sm"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                    isTelemetry
                                      ? 'bg-[var(--surface-tint)] text-[var(--brand-primary)]'
                                      : 'bg-[var(--surface-subtle)] text-[var(--ink-primary)]'
                                  }`}
                                >
                                  {isTelemetry ? 'Telemetry' : 'Staff'}
                                </span>
                                {v.recordedByName && (
                                  <span className="text-xs text-[var(--ink-muted)]">
                                    Recorded by {v.recordedByName}
                                  </span>
                                )}
                                {v.deviceModel && (
                                  <span className="text-xs text-[var(--ink-muted)]">
                                    Device: {v.deviceModel}
                                  </span>
                                )}
                              </div>
                              <span className="tabular-nums text-xs text-[var(--ink-muted)]">
                                {formatDateTimeShort(v.recordedAt)}
                              </span>
                            </div>
                            <dl className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
                              <div>
                                <dt className="text-[var(--ink-muted)]">Blood Pressure</dt>
                                <dd className="tabular-nums font-semibold text-[var(--ink-primary)]">
                                  {v.bloodPressure || '—'}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[var(--ink-muted)]">SpO2</dt>
                                <dd className="tabular-nums font-semibold text-[var(--ink-primary)]">
                                  {spo2 != null ? `${spo2}%` : '—'}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[var(--ink-muted)]">Temperature</dt>
                                <dd className="tabular-nums font-semibold text-[var(--ink-primary)]">
                                  {v.temperature != null ? `${v.temperature} °C` : '—'}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[var(--ink-muted)]">Weight</dt>
                                <dd className="tabular-nums font-semibold text-[var(--ink-primary)]">
                                  {v.weight != null ? `${v.weight} kg` : '—'}
                                </dd>
                              </div>
                              <div>
                                <dt className="text-[var(--ink-muted)]">Heart Rate</dt>
                                <dd className="tabular-nums font-semibold text-[var(--ink-primary)]">
                                  {hr != null ? `${hr} bpm` : '—'}
                                </dd>
                              </div>
                            </dl>
                            {v.telemetryEcgRhythm && (
                              <p className="mt-2 text-xs text-[var(--ink-muted)]">
                                ECG Rhythm: {v.telemetryEcgRhythm}
                              </p>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {patientSummary.unlinkedTelemetry.length > 0 && (
                    <div className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                        Wearable Telemetry Readings
                      </h3>
                      <ul className="space-y-2">
                        {patientSummary.unlinkedTelemetry.map((t, idx) => (
                          <li
                            key={`${t.deviceId}-${t.readingTime}-${idx}`}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)]/40 px-4 py-3 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-[var(--ink-primary)]">
                                {t.deviceModel} ({t.serialCode})
                              </p>
                              <p className="text-[var(--ink-muted)]">
                                {t.heartRateBpm != null ? `HR: ${t.heartRateBpm} bpm` : ''}
                                {t.spO2Percentage != null ? ` · SpO2: ${t.spO2Percentage}%` : ''}
                                {t.ecgRhythm ? ` · ECG: ${t.ecgRhythm}` : ''}
                              </p>
                            </div>
                            <span className="tabular-nums text-[var(--ink-muted)]">
                              {formatDateTimeShort(t.readingTime)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {activeTab === 'labs' && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
              <h2 className="text-base font-bold text-[var(--ink-primary)]">
                Diagnostic Lab Results
              </h2>
              {!patientSummary?.labs.length ? (
                <p className="mt-3 text-sm text-[var(--ink-muted)]">No lab orders found.</p>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {patientSummary.labs.map((lab, idx) => (
                    <li
                      key={`${String(lab.recordId ?? '')}-${String(lab.orderNo ?? idx)}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-[var(--ink-primary)]">
                          {String(lab.testName ?? 'Diagnostic Test')}
                        </p>
                        <p className="text-xs text-[var(--ink-muted)]">
                          {String(lab.category ?? '')} · Ordered by{' '}
                          {String(lab.orderingDoctorName ?? 'Doctor')} · Normal:{' '}
                          {String(lab.normalRange ?? '—')}
                        </p>
                        {lab.resultValue != null && String(lab.resultValue).trim() !== '' && (
                          <p className="mt-1 text-xs font-semibold text-[var(--ink-primary)]">
                            Result: {String(lab.resultValue)}
                            {lab.resultNotes ? ` — ${String(lab.resultNotes)}` : ''}
                          </p>
                        )}
                      </div>
                      <span className="text-xs font-semibold text-[var(--brand-primary)]">
                        {String(lab.orderStatus ?? 'Pending')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'prescriptions' && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
              <h2 className="text-base font-bold text-[var(--ink-primary)]">Prescriptions</h2>
              {!patientSummary?.prescriptions.length ? (
                <p className="mt-3 text-sm text-[var(--ink-muted)]">No prescriptions found.</p>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {patientSummary.prescriptions.map((rx, idx) => (
                    <li key={String(rx.prescriptionNo ?? idx)}>
                      <button
                        type="button"
                        onClick={() => setSelectedPrescription(rx)}
                        className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 text-left text-sm transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]/50"
                      >
                        <div>
                          <p className="font-semibold text-[var(--ink-primary)]">
                            {String(rx.medicationName ?? 'Medication')}
                          </p>
                          <p className="text-xs text-[var(--ink-muted)]">
                            Dosage: {String(rx.dosage ?? '—')} · {String(rx.frequency ?? '')} ·{' '}
                            {String(rx.duration ?? '')} · Qty: {String(rx.quantity ?? '—')}
                          </p>
                          {rx.dispensedDate != null && (
                            <p className="tabular-nums mt-0.5 text-xs text-[var(--ink-muted)]">
                              Dispensed: {formatDateOnly(String(rx.dispensedDate))}
                              {rx.dispensedByName ? ` by ${String(rx.dispensedByName)}` : ''}
                            </p>
                          )}
                        </div>
                        <span className="text-xs font-semibold text-[var(--brand-primary)]">
                          {String(rx.rxStatus ?? 'Active')} →
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'admissions' && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
              <h2 className="text-base font-bold text-[var(--ink-primary)]">
                Inpatient Admissions
              </h2>
              {!patientSummary?.admissions.length ? (
                <p className="mt-3 text-sm text-[var(--ink-muted)]">No admissions recorded.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {patientSummary.admissions.map((adm) => (
                    <li
                      key={adm.admissionId}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 text-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-[var(--ink-primary)]">
                          {adm.reason || `Admission #${adm.admissionId}`}
                        </p>
                        <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-primary)]">
                          {adm.admissionStatus}
                        </span>
                      </div>
                      <dl className="mt-2.5 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                        <div>
                          <dt className="text-[var(--ink-muted)]">Room / Bed</dt>
                          <dd className="tabular-nums font-semibold text-[var(--ink-primary)]">
                            {adm.roomBedNo != null ? `Bed #${adm.roomBedNo}` : 'Unassigned'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[var(--ink-muted)]">Admission Date</dt>
                          <dd className="tabular-nums font-semibold text-[var(--ink-primary)]">
                            {formatDateTimeShort(adm.admissionDate)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[var(--ink-muted)]">Discharge Date</dt>
                          <dd className="tabular-nums font-semibold text-[var(--ink-primary)]">
                            {adm.dischargeDate
                              ? formatDateTimeShort(adm.dischargeDate)
                              : 'Still admitted'}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[var(--ink-muted)]">Length of Stay</dt>
                          <dd className="tabular-nums font-semibold text-[var(--ink-primary)]">
                            {adm.lengthOfStayDays} day{adm.lengthOfStayDays === 1 ? '' : 's'}
                          </dd>
                        </div>
                      </dl>
                      <p className="mt-2 text-xs text-[var(--ink-muted)]">
                        Admitting Doctor: Dr. {adm.admittingDoctorName}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'surgeries' && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
              <h2 className="text-base font-bold text-[var(--ink-primary)]">Surgeries</h2>
              {!patientSummary?.surgeries.length ? (
                <p className="mt-3 text-sm text-[var(--ink-muted)]">No surgeries scheduled.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {patientSummary.surgeries.map((s) => (
                    <li
                      key={s.surgeryId}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 text-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-[var(--ink-primary)]">
                          {s.procedureName}
                        </p>
                        <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-primary)]">
                          {s.surgeryStatus}
                        </span>
                      </div>
                      <dl className="mt-2.5 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                        <div>
                          <dt className="text-[var(--ink-muted)]">Surgery Date</dt>
                          <dd className="tabular-nums font-semibold text-[var(--ink-primary)]">
                            {formatDateOnly(s.startDatetime)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[var(--ink-muted)]">Time Window</dt>
                          <dd className="tabular-nums font-semibold text-[var(--ink-primary)]">
                            {formatTimeOnly(s.startDatetime)} – {formatTimeOnly(s.endDatetime)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[var(--ink-muted)]">Operating Room</dt>
                          <dd className="font-semibold text-[var(--ink-primary)]">
                            {s.operatingRoomName} (Fl {s.floor})
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[var(--ink-muted)]">Surgeon</dt>
                          <dd className="font-semibold text-[var(--ink-primary)]">
                            Dr. {s.doctorName}
                          </dd>
                        </div>
                      </dl>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'wearable' && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
              <h2 className="text-base font-bold text-[var(--ink-primary)]">
                Wearable Device &amp; Telemetry
              </h2>
              {!patientSummary?.wearables.length ? (
                <p className="mt-3 text-sm text-[var(--ink-muted)]">
                  No wearable device currently assigned to your account.
                </p>
              ) : (
                <div className="mt-4 space-y-5">
                  {patientSummary.wearables.map((w) => (
                    <div
                      key={`${w.deviceId}-${w.issuedDate}`}
                      className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[var(--ink-primary)]">
                            {w.deviceModel}
                          </p>
                          <p className="tabular-nums text-xs text-[var(--ink-muted)]">
                            Serial: {w.serialCode} · Firmware: {w.firmwareVer}
                          </p>
                        </div>
                        <span className="rounded-full bg-[var(--surface-tint)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-primary)]">
                          {w.deviceStatus}
                        </span>
                      </div>

                      <dl className="grid grid-cols-2 gap-2 rounded-lg bg-[var(--surface-subtle)] p-3 text-xs sm:grid-cols-3">
                        <div>
                          <dt className="text-[var(--ink-muted)]">Battery Level</dt>
                          <dd className="tabular-nums font-semibold text-[var(--ink-primary)]">
                            {w.batteryLevel}%
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[var(--ink-muted)]">Issued Date</dt>
                          <dd className="tabular-nums font-semibold text-[var(--ink-primary)]">
                            {formatDateOnly(w.issuedDate)}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[var(--ink-muted)]">Returned Date</dt>
                          <dd className="tabular-nums font-semibold text-[var(--ink-primary)]">
                            {w.returnedDate ? formatDateOnly(w.returnedDate) : 'Active'}
                          </dd>
                        </div>
                      </dl>

                      <div>
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                          Streamed Telemetry Readings ({w.telemetryReadings.length})
                        </h3>
                        {!w.telemetryReadings.length ? (
                          <p className="mt-1.5 text-xs text-[var(--ink-muted)]">
                            No telemetry readings streamed yet.
                          </p>
                        ) : (
                          <ul className="mt-2 space-y-2">
                            {w.telemetryReadings.map((r, rIdx) => (
                              <li
                                key={`${r.readingTime}-${rIdx}`}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-xs"
                              >
                                <div className="space-y-0.5">
                                  <p className="tabular-nums font-semibold text-[var(--ink-primary)]">
                                    {r.heartRateBpm != null ? `HR: ${r.heartRateBpm} bpm` : 'HR: —'}{' '}
                                    · {r.spO2Percentage != null ? `SpO2: ${r.spO2Percentage}%` : 'SpO2: —'}
                                    {r.ecgRhythm ? ` · ECG: ${r.ecgRhythm}` : ''}
                                  </p>
                                  <p className="tabular-nums text-[var(--ink-muted)]">
                                    Anomaly Score: {r.anomalyScore}
                                    {r.severityLevel ? ` · ${r.severityLevel}` : ''}
                                  </p>
                                </div>
                                <span className="tabular-nums text-[var(--ink-muted)]">
                                  {formatDateTimeShort(r.readingTime)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'invoices' && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
              <h2 className="text-base font-bold text-[var(--ink-primary)]">Invoices</h2>
              {!patientSummary?.invoices.length ? (
                <p className="mt-3 text-sm text-[var(--ink-muted)]">No invoices found.</p>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {patientSummary.invoices.map((inv, idx) => (
                    <li key={String(inv.invoiceId ?? idx)}>
                      <button
                        type="button"
                        onClick={() => void openInvoiceDetail(inv)}
                        className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 text-left text-sm transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-subtle)]/50"
                      >
                        <div>
                          <p className="font-semibold text-[var(--ink-primary)]">
                            Invoice #{String(inv.invoiceId ?? idx + 1)}
                          </p>
                          <p className="tabular-nums text-xs text-[var(--ink-muted)]">
                            Issued: {formatDateOnly(inv.issueDate)}
                            {inv.companyName ? ` · Insurance: ${inv.companyName}` : ''}
                          </p>
                          {inv.paymentMethod && (
                            <p className="tabular-nums text-xs text-[var(--status-success-ink)]">
                              Paid via {inv.paymentMethod}
                              {inv.paymentDate ? ` on ${formatDateOnly(inv.paymentDate)}` : ''}
                            </p>
                          )}
                        </div>
                        <span className="tabular-nums text-xs font-semibold text-[var(--brand-primary)]">
                          {String(inv.totalAmount ?? inv.subtotal ?? '')} EGP ·{' '}
                          {String(inv.invoiceStatus ?? '')} →
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {activeTab === 'alerts' && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]">
              <h2 className="text-base font-bold text-[var(--ink-primary)]">Health Alerts</h2>
              {!patientSummary?.alerts.length ? (
                <p className="mt-3 text-sm text-[var(--ink-muted)]">No active health alerts.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {patientSummary.alerts.map((al, idx) => (
                    <li
                      key={String(al.alertId ?? idx)}
                      className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 text-sm shadow-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-[var(--ink-primary)]">
                          {String(al.alertType ?? 'Alert')} ({String(al.severityLevel ?? '')})
                        </p>
                        <div className="flex items-center gap-2 text-xs">
                          <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 font-semibold text-[var(--brand-primary)]">
                            {String(al.alertStatus ?? '')}
                          </span>
                          <span className="tabular-nums text-[var(--ink-muted)]">
                            {formatDateTimeShort(al.triggeredAt)}
                          </span>
                        </div>
                      </div>
                      <p className="tabular-nums text-xs text-[var(--ink-muted)]">
                        {al.heartRateBpm != null ? `HR: ${String(al.heartRateBpm)} bpm` : ''}
                        {al.spO2Percentage != null
                          ? `${al.heartRateBpm != null ? ' · ' : ''}SpO2: ${String(al.spO2Percentage)}%`
                          : ''}
                        {al.ecgRhythm ? ` · ECG: ${al.ecgRhythm}` : ''}
                        {` · Anomaly Score: ${al.anomalyScore}`}
                      </p>
                      {al.reviewedByDoctorName && (
                        <p className="text-xs text-[var(--ink-muted)]">
                          Reviewed by Dr. {al.reviewedByDoctorName}
                          {al.ackTime ? ` at ${formatDateTimeShort(al.ackTime)}` : ''}
                        </p>
                      )}
                      {al.ambulanceDispatch && (
                        <div className="rounded-lg border border-[var(--status-warn)]/40 bg-[var(--status-warn-surface)] p-3 text-xs">
                          <p className="font-bold text-[var(--ink-primary)]">
                            Ambulance Dispatch #{al.ambulanceDispatch.dispatchId}
                          </p>
                          <dl className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                            <div>
                              <dt className="text-[var(--ink-muted)]">Vehicle Plate</dt>
                              <dd className="tabular-nums font-semibold text-[var(--ink-primary)]">
                                {al.ambulanceDispatch.vehiclePlate}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[var(--ink-muted)]">Dispatch Status</dt>
                              <dd className="font-semibold text-[var(--ink-primary)]">
                                {al.ambulanceDispatch.dispatchStatus}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[var(--ink-muted)]">Dispatch Time</dt>
                              <dd className="tabular-nums font-semibold text-[var(--ink-primary)]">
                                {formatDateTimeShort(al.ambulanceDispatch.dispatchTime)}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[var(--ink-muted)]">GPS Coordinates</dt>
                              <dd className="tabular-nums font-semibold text-[var(--ink-primary)]">
                                {al.ambulanceDispatch.gpsLatitude.toFixed(5)},{' '}
                                {al.ambulanceDispatch.gpsLongitude.toFixed(5)}
                              </dd>
                            </div>
                          </dl>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* Appointment Detail Modal */}
      {selectedAppointment && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="appt-detail-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setSelectedAppointment(null)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="appt-detail-title" className="text-lg font-bold text-[var(--ink-primary)]">
                Appointment Details
              </h2>
              <button
                type="button"
                onClick={() => setSelectedAppointment(null)}
                aria-label="Close appointment details"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]"
              >
                ✕
              </button>
            </div>

            <button
              type="button"
              onClick={() => openDoctorFromAppointment(selectedAppointment)}
              className="mt-4 flex w-full items-center gap-3 rounded-xl border border-transparent bg-[var(--surface-subtle)] p-3.5 text-left transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-tint)]/60"
            >
              <AppointmentDoctorAvatar
                doctorNationalId={String(selectedAppointment.doctorNationalId ?? '')}
                doctorName={String(selectedAppointment.doctorName ?? 'Doctor')}
                publicDoctors={publicDoctors}
                session={session}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-[var(--ink-primary)]">
                  {String(selectedAppointment.doctorName ?? 'Specialist')}
                </p>
                {selectedAppointment.specialization != null && (
                  <p className="truncate text-xs text-[var(--ink-muted)]">
                    {String(selectedAppointment.specialization)}
                  </p>
                )}
              </div>
            </button>

            <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[var(--surface-subtle)] p-4 text-sm">
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Date</dt>
                <dd className="tabular-nums font-semibold">
                  {String(selectedAppointment.appointmentDate ?? '')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Time</dt>
                <dd className="tabular-nums font-semibold">
                  {String(selectedAppointment.appointmentTime ?? '').slice(0, 5)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Status</dt>
                <dd className="font-semibold text-[var(--brand-primary)]">
                  {getAppointmentStatus(selectedAppointment)}
                </dd>
              </div>
              <div className="col-span-2">
                <dt className="text-xs text-[var(--ink-muted)]">Reason</dt>
                <dd className="font-medium">
                  {String(selectedAppointment.reason ?? 'Outpatient consultation')}
                </dd>
              </div>
            </dl>

            {apptActionErr && (
              <p role="alert" className="mt-3 text-xs font-semibold text-[var(--status-error)]">
                {apptActionErr}
              </p>
            )}

            {selectedAppointment.appointmentId != null &&
              getAppointmentStatus(selectedAppointment).toLowerCase() === 'scheduled' &&
              selectedAppointment.isUpcoming !== false && (
                <div className="mt-4 flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => openRescheduleModal(selectedAppointment)}
                    className="inline-flex min-h-9 items-center justify-center rounded-full border border-[var(--brand-primary)] px-4 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                  >
                    Reschedule
                  </button>
                  <button
                    type="button"
                    disabled={cancellingAppt}
                    onClick={() =>
                      void handleCancelPatientAppointment(Number(selectedAppointment.appointmentId))
                    }
                    className="inline-flex min-h-9 items-center justify-center rounded-full border border-[var(--status-error)] px-4 text-xs font-semibold text-[var(--status-error)] hover:bg-[var(--status-error-surface)] disabled:opacity-60"
                  >
                    {cancellingAppt ? 'Cancelling…' : 'Cancel Appointment'}
                  </button>
                </div>
              )}
          </div>
        </div>
      )}

      {/* Reschedule Appointment Modal */}
      {rescheduleAppt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reschedule-appt-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setRescheduleAppt(null)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="reschedule-appt-title" className="text-lg font-bold text-[var(--ink-primary)]">
                Reschedule Appointment
              </h2>
              <button
                type="button"
                onClick={() => setRescheduleAppt(null)}
                aria-label="Close reschedule appointment modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]"
              >
                ✕
              </button>
            </div>

            <p className="mt-2 text-xs text-[var(--ink-muted)]">
              With {String(rescheduleAppt.doctorName ?? 'Specialist')}
            </p>

            <form
              noValidate
              onSubmit={(e) => void handleRescheduleAppointment(e)}
              className="mt-4 space-y-3"
            >
              {rescheduleErr && (
                <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
                  {rescheduleErr}
                </p>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="resched-date" className="mb-1 block text-xs font-medium">
                    New Date
                  </label>
                  <input
                    id="resched-date"
                    type="date"
                    min={todayIso()}
                    value={rescheduleDate}
                    onChange={(e) => setRescheduleDate(e.target.value)}
                    className="field-input tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="resched-time" className="mb-1 block text-xs font-medium">
                    New Time
                  </label>
                  <input
                    id="resched-time"
                    type="time"
                    value={rescheduleTime}
                    onChange={(e) => setRescheduleTime(e.target.value)}
                    className="field-input tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="resched-reason" className="mb-1 block text-xs font-medium">
                  Reason (optional)
                </label>
                <input
                  id="resched-reason"
                  type="text"
                  maxLength={250}
                  value={rescheduleReason}
                  onChange={(e) => setRescheduleReason(e.target.value)}
                  placeholder="Reason for visit"
                  className="field-input"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRescheduleAppt(null)}
                  className="inline-flex min-h-10 items-center justify-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reschedulingAppt}
                  className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
                >
                  {reschedulingAppt ? 'Rescheduling…' : 'Confirm Reschedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Emergency Contact Modal */}
      {showEmergencyModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="emergency-contact-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setShowEmergencyModal(false)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="emergency-contact-modal-title"
                className="text-lg font-bold text-[var(--ink-primary)]"
              >
                Update Emergency Contact
              </h2>
              <button
                type="button"
                onClick={() => setShowEmergencyModal(false)}
                aria-label="Close emergency contact modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]"
              >
                ✕
              </button>
            </div>

            <form
              noValidate
              onSubmit={(e) => void handleSaveEmergencyContact(e)}
              className="mt-4 space-y-3"
            >
              {ecErr && (
                <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
                  {ecErr}
                </p>
              )}

              <div>
                <label htmlFor="ec-name" className="mb-1 block text-xs font-medium">
                  Contact Name
                </label>
                <input
                  id="ec-name"
                  type="text"
                  maxLength={50}
                  value={ecName}
                  onChange={(e) => setEcName(e.target.value)}
                  placeholder="Full name"
                  className="field-input"
                />
              </div>

              <div>
                <label htmlFor="ec-phone" className="mb-1 block text-xs font-medium">
                  Contact Phone
                </label>
                <input
                  id="ec-phone"
                  type="tel"
                  maxLength={20}
                  value={ecPhone}
                  onChange={(e) => setEcPhone(e.target.value)}
                  placeholder="01012345678"
                  className="field-input"
                />
              </div>

              <div>
                <label htmlFor="ec-rel" className="mb-1 block text-xs font-medium">
                  Relationship
                </label>
                <input
                  id="ec-rel"
                  type="text"
                  maxLength={20}
                  value={ecRelationship}
                  onChange={(e) => setEcRelationship(e.target.value)}
                  placeholder="e.g. Spouse, Parent, Sibling"
                  className="field-input"
                />
              </div>

              <button
                type="submit"
                disabled={ecSaving}
                className="mt-2 inline-flex min-h-10 w-full items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
              >
                {ecSaving ? 'Saving…' : 'Save Emergency Contact'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Prescription Detail Modal */}
      {selectedPrescription && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rx-detail-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setSelectedPrescription(null)}
        >
          <div
            className="w-full max-w-md rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="rx-detail-title" className="text-lg font-bold text-[var(--ink-primary)]">
                {String(selectedPrescription.medicationName ?? 'Prescription Details')}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedPrescription(null)}
                aria-label="Close prescription details"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]"
              >
                ✕
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[var(--surface-subtle)] p-4 text-sm">
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Dosage</dt>
                <dd className="font-semibold">{String(selectedPrescription.dosage ?? '—')}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Frequency</dt>
                <dd className="font-semibold">{String(selectedPrescription.frequency ?? '—')}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Duration</dt>
                <dd className="font-semibold">{String(selectedPrescription.duration ?? '—')}</dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Quantity</dt>
                <dd className="tabular-nums font-semibold">
                  {String(selectedPrescription.quantity ?? '—')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Status</dt>
                <dd className="font-semibold text-[var(--brand-primary)]">
                  {String(selectedPrescription.rxStatus ?? 'Active')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Dispensed Date</dt>
                <dd className="tabular-nums font-semibold">
                  {selectedPrescription.dispensedDate
                    ? formatDateOnly(String(selectedPrescription.dispensedDate))
                    : 'Not yet dispensed'}
                </dd>
              </div>
              {(selectedPrescription.dispensedByName ?? selectedPrescription.dispensedBy) !=
                null && (
                <div>
                  <dt className="text-xs text-[var(--ink-muted)]">Dispensed by</dt>
                  <dd className="font-semibold">
                    {String(
                      selectedPrescription.dispensedByName ?? selectedPrescription.dispensedBy,
                    )}
                  </dd>
                </div>
              )}
              {(selectedPrescription.prescribingDoctorName ?? selectedPrescription.doctorName) !=
                null && (
                <div>
                  <dt className="text-xs text-[var(--ink-muted)]">Prescribed by</dt>
                  <dd className="font-semibold">
                    {String(
                      selectedPrescription.prescribingDoctorName ?? selectedPrescription.doctorName,
                    )}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      )}

      {/* Invoice Detail & Pay Modal */}
      {selectedInvoice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="inv-detail-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setSelectedInvoice(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="inv-detail-title" className="text-lg font-bold text-[var(--ink-primary)]">
                Invoice #{String(selectedInvoice.invoiceId ?? '')}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                aria-label="Close invoice details"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]"
              >
                ✕
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[var(--surface-subtle)] p-4 text-sm">
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Status</dt>
                <dd className="font-semibold text-[var(--brand-primary)]">
                  {String(selectedInvoice.invoiceStatus ?? 'Pending')}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Issue date</dt>
                <dd className="tabular-nums font-semibold">
                  {formatDateOnly(selectedInvoice.issueDate)}
                </dd>
              </div>
              {selectedInvoice.paymentMethod && (
                <div>
                  <dt className="text-xs text-[var(--ink-muted)]">Payment Method</dt>
                  <dd className="font-semibold text-[var(--status-success-ink)]">
                    {selectedInvoice.paymentMethod}
                  </dd>
                </div>
              )}
              {selectedInvoice.paymentDate && (
                <div>
                  <dt className="text-xs text-[var(--ink-muted)]">Payment Date</dt>
                  <dd className="tabular-nums font-semibold text-[var(--status-success-ink)]">
                    {formatDateTimeShort(selectedInvoice.paymentDate)}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">Subtotal</dt>
                <dd className="tabular-nums font-semibold">
                  {String(selectedInvoice.subtotal ?? '0')} EGP
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--ink-muted)]">
                  Insurance Discount
                  {selectedInvoice.companyName ? ` (${selectedInvoice.companyName})` : ''}
                </dt>
                <dd className="tabular-nums font-semibold">
                  {String(selectedInvoice.discountAmount ?? '0')} EGP
                  {selectedInvoice.discountPercentage != null
                    ? ` (${selectedInvoice.discountPercentage}%)`
                    : ''}
                </dd>
              </div>
              <div className="col-span-2 border-t border-[var(--border-subtle)] pt-2">
                <dt className="text-xs text-[var(--ink-muted)]">Total Amount</dt>
                <dd className="tabular-nums text-lg font-bold text-[var(--ink-primary)]">
                  {String(selectedInvoice.totalAmount ?? selectedInvoice.subtotal ?? '0')} EGP
                </dd>
              </div>
            </dl>

            {Array.isArray(selectedInvoice.lineItems) && selectedInvoice.lineItems.length > 0 && (
              <div className="mt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Line Items
                </h3>
                <ul className="mt-2 divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] px-3 text-sm">
                  {selectedInvoice.lineItems.map((item, idx) => (
                    <li key={item.lineNo ?? idx} className="flex justify-between gap-2 py-2">
                      <span>
                        {String(item.description ?? item.itemName ?? 'Service')} ×{' '}
                        {String(item.quantity ?? 1)}
                        {item.unitPrice != null ? ` @ ${item.unitPrice} EGP` : ''}
                      </span>
                      <span className="tabular-nums font-semibold">
                        {String(item.lineTotal ?? item.unitPrice ?? 0)} EGP
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {invoicePayMsg && (
              <p
                role="status"
                className="mt-4 text-xs font-semibold text-[var(--status-success-ink)]"
              >
                {invoicePayMsg}
              </p>
            )}
            {invoicePayErr && (
              <p role="alert" className="mt-4 text-xs font-semibold text-[var(--status-error)]">
                {invoicePayErr}
              </p>
            )}

            {!['paid', 'settled', 'cancelled'].includes(
              String(selectedInvoice.invoiceStatus ?? '').toLowerCase(),
            ) && (
              <form
                onSubmit={(e) => void handlePayInvoice(e)}
                className="mt-5 space-y-3 border-t border-[var(--border-subtle)] pt-4"
              >
                <div>
                  <label htmlFor="invoice-payment-method" className="mb-1 block text-xs font-medium">
                    Payment Method
                  </label>
                  <select
                    id="invoice-payment-method"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="field-input"
                  >
                    {PAYMENT_METHODS.map((method) => (
                      <option key={method} value={method}>
                        {method}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={payingInvoice}
                  className="inline-flex min-h-10 w-full items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
                >
                  {payingInvoice ? 'Processing…' : 'Pay Invoice'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      <DoctorProfileModal
        doctor={selectedDoctor}
        session={session}
        onClose={() => setSelectedDoctor(null)}
        onRequireLogin={() => {}}
        onAppointmentChanged={refreshPatientData}
      />

      {showEditModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-profile-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setShowEditModal(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="edit-profile-modal-title"
                className="text-lg font-bold text-[var(--ink-primary)]"
              >
                Edit Profile
              </h2>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                aria-label="Close edit profile modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]"
              >
                ✕
              </button>
            </div>

            <form
              noValidate
              onSubmit={(e) => void handleSaveProfile(e)}
              className="mt-4 space-y-3"
            >
              {profileMsg && (
                <p
                  role="status"
                  className="text-xs font-semibold text-[var(--status-success-ink)]"
                >
                  {profileMsg}
                </p>
              )}
              {fieldErrors.form && (
                <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
                  {fieldErrors.form}
                </p>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="prof-national-id" className="mb-1 block text-xs font-medium">
                    National ID
                  </label>
                  <input
                    id="prof-national-id"
                    type="text"
                    value={session.nationalId || ''}
                    disabled
                    readOnly
                    className="field-input cursor-not-allowed bg-[var(--surface-subtle)] opacity-65"
                  />
                </div>
                <div>
                  <label htmlFor="prof-email" className="mb-1 block text-xs font-medium">
                    Email
                  </label>
                  <input
                    id="prof-email"
                    type="email"
                    value={email}
                    placeholder="name@example.com"
                    aria-invalid={fieldErrors.email ? 'true' : 'false'}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) {
                        setFieldErrors((prev) => ({ ...prev, email: undefined }));
                      }
                    }}
                    className="field-input"
                  />
                  {fieldErrors.email && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prof-first" className="mb-1 block text-xs font-medium">
                    First name
                  </label>
                  <input
                    id="prof-first"
                    type="text"
                    value={firstName}
                    disabled
                    readOnly
                    className="field-input cursor-not-allowed bg-[var(--surface-subtle)] opacity-65"
                  />
                </div>
                <div>
                  <label htmlFor="prof-last" className="mb-1 block text-xs font-medium">
                    Last name
                  </label>
                  <input
                    id="prof-last"
                    type="text"
                    value={lastName}
                    disabled
                    readOnly
                    className="field-input cursor-not-allowed bg-[var(--surface-subtle)] opacity-65"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="prof-username" className="mb-1 block text-xs font-medium">
                  Username
                </label>
                <input
                  id="prof-username"
                  type="text"
                  value={username}
                  disabled={!useProfileMeEndpoint}
                  readOnly={!useProfileMeEndpoint}
                  placeholder="@username"
                  aria-invalid={fieldErrors.username ? 'true' : 'false'}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (fieldErrors.username) {
                      setFieldErrors((prev) => ({ ...prev, username: undefined }));
                    }
                  }}
                  className={
                    useProfileMeEndpoint
                      ? 'field-input'
                      : 'field-input cursor-not-allowed bg-[var(--surface-subtle)] opacity-65'
                  }
                />
                {fieldErrors.username && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                    {fieldErrors.username}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="prof-street" className="mb-1 block text-xs font-medium">
                  Street address
                </label>
                <input
                  id="prof-street"
                  type="text"
                  maxLength={150}
                  value={street}
                  placeholder="Street address"
                  aria-invalid={fieldErrors.street ? 'true' : 'false'}
                  onChange={(e) => {
                    setStreet(e.target.value);
                    if (fieldErrors.street) {
                      setFieldErrors((prev) => ({ ...prev, street: undefined }));
                    }
                  }}
                  className="field-input"
                />
                {fieldErrors.street && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                    {fieldErrors.street}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="prof-city" className="mb-1 block text-xs font-medium">
                    City
                  </label>
                  <input
                    id="prof-city"
                    type="text"
                    maxLength={80}
                    value={city}
                    placeholder="City"
                    aria-invalid={fieldErrors.city ? 'true' : 'false'}
                    onChange={(e) => {
                      setCity(e.target.value);
                      if (fieldErrors.city) {
                        setFieldErrors((prev) => ({ ...prev, city: undefined }));
                      }
                    }}
                    className="field-input"
                  />
                  {fieldErrors.city && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                      {fieldErrors.city}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="prof-gov" className="mb-1 block text-xs font-medium">
                    Governorate
                  </label>
                  <input
                    id="prof-gov"
                    type="text"
                    maxLength={40}
                    value={governorate}
                    placeholder="Governorate"
                    aria-invalid={fieldErrors.governorate ? 'true' : 'false'}
                    onChange={(e) => {
                      setGovernorate(e.target.value);
                      if (fieldErrors.governorate) {
                        setFieldErrors((prev) => ({ ...prev, governorate: undefined }));
                      }
                    }}
                    className="field-input"
                  />
                  {fieldErrors.governorate && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                      {fieldErrors.governorate}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="prof-phone" className="mb-1 block text-xs font-medium">
                  Phone numbers
                </label>
                <input
                  id="prof-phone"
                  type="text"
                  value={phonesText}
                  placeholder="01012345678, +201112345678"
                  aria-invalid={fieldErrors.phone ? 'true' : 'false'}
                  onChange={(e) => {
                    setPhonesText(e.target.value);
                    if (fieldErrors.phone) {
                      setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                    }
                  }}
                  className="field-input"
                />
                {fieldErrors.phone && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                    {fieldErrors.phone}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowPasswordForm((v) => {
                      const next = !v;
                      if (!next) {
                        setCurrentPassword('');
                        setNewPassword('');
                        setConfirmPassword('');
                        setPwdSubmitted(false);
                      }
                      return next;
                    });
                    setPwdErrors({});
                    setPwdMsg(null);
                  }}
                  className="inline-flex min-h-9 items-center justify-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                >
                  {showPasswordForm ? 'Hide Password' : 'Change Password'}
                </button>
                <button
                  type="submit"
                  disabled={profileSaving}
                  className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
                >
                  {profileSaving ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>

            {pwdMsg && (
              <p
                role="status"
                className="mt-3 text-xs font-semibold text-[var(--status-success-ink)]"
              >
                {pwdMsg}
              </p>
            )}

            {showPasswordForm && (
              <form
                noValidate
                onSubmit={(e) => void handleChangePassword(e)}
                className="mt-5 space-y-3 border-t border-[var(--border-subtle)] pt-4"
              >
                <h3 className="text-sm font-bold text-[var(--ink-primary)]">Change Password</h3>
                {pwdErrors.form && (
                  <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
                    {pwdErrors.form}
                  </p>
                )}
                <div>
                  <label htmlFor="pwd-cur" className="mb-1 block text-xs font-medium">
                    Current password
                  </label>
                  <div className="relative">
                    <input
                      id="pwd-cur"
                      type={showCurPwd ? 'text' : 'password'}
                      value={currentPassword}
                      aria-invalid={pwdErrors.current ? 'true' : 'false'}
                      onChange={(e) => {
                        setCurrentPassword(e.target.value);
                        if (pwdErrors.current) {
                          setPwdErrors((prev) => ({ ...prev, current: undefined }));
                        }
                      }}
                      className="field-input pr-10"
                    />
                    <PasswordToggleButton
                      visible={showCurPwd}
                      onToggle={() => setShowCurPwd((v) => !v)}
                    />
                  </div>
                  {pwdErrors.current && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                      {pwdErrors.current}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="pwd-new" className="mb-1 block text-xs font-medium">
                    New password
                  </label>
                  <div className="relative">
                    <input
                      id="pwd-new"
                      type={showNewPwds ? 'text' : 'password'}
                      value={newPassword}
                      aria-invalid={pwdErrors.next ? 'true' : 'false'}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (pwdErrors.next) {
                          setPwdErrors((prev) => ({ ...prev, next: undefined }));
                        }
                      }}
                      className="field-input pr-10"
                    />
                    <PasswordToggleButton
                      visible={showNewPwds}
                      onToggle={() => setShowNewPwds((v) => !v)}
                    />
                  </div>
                  {pwdErrors.next && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                      {pwdErrors.next}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="pwd-confirm" className="mb-1 block text-xs font-medium">
                    Confirm new password
                  </label>
                  <input
                    id="pwd-confirm"
                    type={showNewPwds ? 'text' : 'password'}
                    value={confirmPassword}
                    aria-invalid={pwdErrors.confirm ? 'true' : 'false'}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (pwdErrors.confirm) {
                        setPwdErrors((prev) => ({ ...prev, confirm: undefined }));
                      }
                    }}
                    className="field-input"
                  />
                  <PasswordChecklist
                    password={newPassword}
                    confirmPassword={confirmPassword}
                    showError={pwdSubmitted}
                  />
                  {pwdErrors.confirm && pwdErrors.confirm.trim() && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                      {pwdErrors.confirm}
                    </p>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={pwdSaving}
                  className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
                >
                  {pwdSaving ? 'Updating…' : 'Update Password'}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
