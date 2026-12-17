import { useEffect, useState, type FormEvent } from 'react';
import { extractApiError, fetchWithAuth } from '../auth/authSession';

export interface DoctorWorkspaceProps {
  accessToken: string;
}

type DoctorTab = 'appointments' | 'patients' | 'alerts' | 'inpatient';

interface DoctorAppointmentItem {
  appointmentId: number;
  appointmentDate: string;
  appointmentTime: string;
  apptStatus: string;
  reason: string;
  isUpcoming: boolean;
  patient: {
    nationalId: string;
    fullName: string;
    age: number;
    gender: string;
    bloodType?: string | null;
    phoneNumbers?: string[];
  };
}

interface PatientSearchItem {
  nationalId: string;
  fullName: string;
  age: number;
  gender: string;
  bloodType?: string | null;
  allergies?: string[];
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
}

interface ClinicalHistoryRecord {
  recordId: string;
  recordDate: string;
  diagnosis: string;
  notes?: string | null;
  symptoms: string[];
  doctorName: string;
  testOrders: Array<{
    orderNo: string;
    testName: string;
    orderStatus: string;
    resultValue?: string | null;
  }>;
  prescriptions: Array<{
    prescriptionNo: string;
    medicationName: string;
    dosage: number;
    frequency: string;
    duration: string;
    quantity: number;
    rxStatus: string;
  }>;
}

interface PatientClinicalDetail {
  nationalId: string;
  fullName: string;
  age: number;
  gender: string;
  bloodType?: string | null;
  allergies: string[];
  insuranceCompanyName?: string | null;
  medicalRecords: ClinicalHistoryRecord[];
}

interface DiagnosticTestCatalogItem {
  testId: string;
  testName: string;
  category: string;
  sampleType: string;
  normalRange: string;
  price: number;
}

interface ClinicalAlertItem {
  alertId: string;
  alertStatus: string;
  severityLevel: string;
  alertType: string;
  triggeredAt: string;
  ackTime?: string | null;
  reviewedByDoctorName?: string | null;
  patientNationalId: string;
  patientName: string;
  heartRateBpm?: number | null;
  spO2Percentage?: number | null;
  ecgRhythm?: string | null;
  anomalyScore: number;
}

interface DoctorAdmissionItem {
  admissionId: string;
  patientNationalId: string;
  patientName: string;
  admissionDate: string;
  dischargeDate?: string | null;
  lengthOfStayDays: number;
  roomBedNo?: number | null;
  admissionStatus: string;
  reason: string;
}

interface DoctorSurgeryItem {
  surgeryId: number;
  procedureName: string;
  surgeryDate: string;
  startTime: string;
  endTime: string;
  surgeryStatus: string;
  patientNationalId: string;
  patientName: string;
  orId: number;
  orName: string;
}

const APPOINTMENT_STATUSES = [
  'Scheduled',
  'Checked-In',
  'Completed',
  'Cancelled',
  'No-Show',
] as const;

const ALERT_STATUSES = [
  'Open',
  'Acknowledged',
  'UnderReview',
  'Escalated',
  'Resolved',
  'Dismissed',
] as const;

const SURGERY_STATUSES = [
  'Scheduled',
  'In Progress',
  'Completed',
  'Cancelled',
] as const;

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function DoctorWorkspace({ accessToken }: DoctorWorkspaceProps) {
  const [tab, setTab] = useState<DoctorTab>('appointments');
  const [apptScope, setApptScope] = useState<'all' | 'upcoming' | 'past'>('all');
  const [patientSearch, setPatientSearch] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const [appointments, setAppointments] = useState<DoctorAppointmentItem[]>([]);
  const [patients, setPatients] = useState<PatientSearchItem[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<PatientClinicalDetail | null>(null);
  const [loadingPatientDetail, setLoadingPatientDetail] = useState(false);
  const [testCatalog, setTestCatalog] = useState<DiagnosticTestCatalogItem[]>([]);
  const [alerts, setAlerts] = useState<ClinicalAlertItem[]>([]);
  const [admissions, setAdmissions] = useState<DoctorAdmissionItem[]>([]);
  const [surgeries, setSurgeries] = useState<DoctorSurgeryItem[]>([]);

  const [fetchedKey, setFetchedKey] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Follow-up booking modal
  const [showFollowUpModal, setShowFollowUpModal] = useState(false);
  const [fuPatientId, setFuPatientId] = useState('');
  const [fuDate, setFuDate] = useState(todayIso);
  const [fuTime, setFuTime] = useState('10:00');
  const [fuReason, setFuReason] = useState('');
  const [fuSaving, setFuSaving] = useState(false);

  // New medical record form
  const [recDiagnosis, setRecDiagnosis] = useState('');
  const [recNotes, setRecNotes] = useState('');
  const [recSymptoms, setRecSymptoms] = useState('');
  const [recSaving, setRecSaving] = useState(false);

  // Order diagnostic test for a record
  const [testOrderRecordId, setTestOrderRecordId] = useState<string | null>(null);
  const [selectedTestId, setSelectedTestId] = useState('');
  const [orderingTest, setOrderingTest] = useState(false);

  // Write prescription for a record
  const [rxRecordId, setRxRecordId] = useState<string | null>(null);
  const [rxMedName, setRxMedName] = useState('');
  const [rxDosage, setRxDosage] = useState('500');
  const [rxFrequency, setRxFrequency] = useState('Twice daily');
  const [rxDuration, setRxDuration] = useState('7 days');
  const [rxQuantity, setRxQuantity] = useState('14');
  const [rxSaving, setRxSaving] = useState(false);

  // New admission modal
  const [showAdmitModal, setShowAdmitModal] = useState(false);
  const [admitPatientId, setAdmitPatientId] = useState('');
  const [admitBedNo, setAdmitBedNo] = useState('');
  const [admitReason, setAdmitReason] = useState('');
  const [admitSaving, setAdmitSaving] = useState(false);

  const requestKey = `${tab}|${apptScope}|${patientSearch.trim()}|${refreshTick}`;
  const loading = fetchedKey !== requestKey;

  const triggerReload = () => setRefreshTick((t) => t + 1);

  useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      try {
        if (tab === 'appointments') {
          const qs = apptScope === 'all' ? '' : `?scope=${encodeURIComponent(apptScope)}`;
          const res = await fetchWithAuth(
            `/api/v1/doctor/appointments${qs}`,
            { signal: controller.signal },
            accessToken,
          );
          if (res.ok && !controller.signal.aborted) {
            const data = (await res.json()) as DoctorAppointmentItem[];
            setAppointments(Array.isArray(data) ? data : []);
          }
        } else if (tab === 'patients') {
          const qs = patientSearch.trim()
            ? `?search=${encodeURIComponent(patientSearch.trim())}`
            : '';
          const [patRes, catRes] = await Promise.all([
            fetchWithAuth(`/api/v1/doctor/patients${qs}`, { signal: controller.signal }, accessToken),
            fetchWithAuth('/api/v1/doctor/diagnostic-tests', { signal: controller.signal }, accessToken),
          ]);
          if (patRes.ok && !controller.signal.aborted) {
            const data = (await patRes.json()) as PatientSearchItem[];
            setPatients(Array.isArray(data) ? data : []);
          }
          if (catRes.ok && !controller.signal.aborted) {
            const tests = (await catRes.json()) as DiagnosticTestCatalogItem[];
            setTestCatalog(Array.isArray(tests) ? tests : []);
          }
        } else if (tab === 'alerts') {
          const res = await fetchWithAuth(
            '/api/v1/doctor/alerts',
            { signal: controller.signal },
            accessToken,
          );
          if (res.ok && !controller.signal.aborted) {
            const data = (await res.json()) as ClinicalAlertItem[];
            setAlerts(Array.isArray(data) ? data : []);
          }
        } else if (tab === 'inpatient') {
          const [admRes, surgRes] = await Promise.all([
            fetchWithAuth('/api/v1/doctor/admissions', { signal: controller.signal }, accessToken),
            fetchWithAuth('/api/v1/doctor/surgeries', { signal: controller.signal }, accessToken),
          ]);
          if (admRes.ok && !controller.signal.aborted) {
            const data = (await admRes.json()) as DoctorAdmissionItem[];
            setAdmissions(Array.isArray(data) ? data : []);
          }
          if (surgRes.ok && !controller.signal.aborted) {
            const data = (await surgRes.json()) as DoctorSurgeryItem[];
            setSurgeries(Array.isArray(data) ? data : []);
          }
        }
      } catch {
        // Keep previous data on transient error
      } finally {
        if (!controller.signal.aborted) {
          setFetchedKey(requestKey);
        }
      }
    })();

    return () => controller.abort();
  }, [accessToken, apptScope, patientSearch, requestKey, tab]);

  const loadPatientDetail = async (nationalId: string) => {
    setLoadingPatientDetail(true);
    setErrorMsg(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/doctor/patients/${encodeURIComponent(nationalId)}`,
        {},
        accessToken,
      );
      if (res.ok) {
        setSelectedPatient((await res.json()) as PatientClinicalDetail);
      } else {
        setErrorMsg(await extractApiError(res, 'Unable to load patient clinical chart.'));
      }
    } catch {
      setErrorMsg('Connection interrupted while loading patient chart.');
    } finally {
      setLoadingPatientDetail(false);
    }
  };

  const handleAppointmentStatus = async (appointmentId: number, status: string) => {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/doctor/appointments/${appointmentId}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        },
        accessToken,
      );
      if (res.ok) {
        setStatusMsg(`Appointment #${appointmentId} marked as ${status}.`);
        triggerReload();
      } else {
        setErrorMsg(await extractApiError(res, 'Unable to update appointment status.'));
      }
    } catch {
      setErrorMsg('Connection interrupted.');
    }
  };

  const handleBookFollowUp = async (e: FormEvent) => {
    e.preventDefault();
    if (fuSaving) return;
    setStatusMsg(null);
    setErrorMsg(null);

    if (!fuPatientId.trim() || !fuDate || !fuTime || !fuReason.trim()) {
      setErrorMsg('Patient National ID, date, time, and reason are required.');
      return;
    }

    setFuSaving(true);
    try {
      const normalizedTime = fuTime.length === 5 ? `${fuTime}:00` : fuTime;
      const res = await fetchWithAuth(
        '/api/v1/doctor/appointments',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patientNationalId: fuPatientId.trim(),
            appointmentDate: fuDate,
            appointmentTime: normalizedTime,
            reason: fuReason.trim(),
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setShowFollowUpModal(false);
        setFuReason('');
        setStatusMsg('Follow-up appointment booked.');
        triggerReload();
      } else {
        setErrorMsg(await extractApiError(res, 'Unable to book follow-up appointment.'));
      }
    } catch {
      setErrorMsg('Connection interrupted.');
    } finally {
      setFuSaving(false);
    }
  };

  const handleCreateMedicalRecord = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedPatient || recSaving) return;
    setStatusMsg(null);
    setErrorMsg(null);

    if (!recDiagnosis.trim()) {
      setErrorMsg('Diagnosis is required.');
      return;
    }

    const symptoms = recSymptoms
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setRecSaving(true);
    try {
      const res = await fetchWithAuth(
        '/api/v1/doctor/medical-records',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patientNationalId: selectedPatient.nationalId,
            diagnosis: recDiagnosis.trim(),
            notes: recNotes.trim() || null,
            symptoms,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setRecDiagnosis('');
        setRecNotes('');
        setRecSymptoms('');
        setStatusMsg('Medical record saved.');
        await loadPatientDetail(selectedPatient.nationalId);
      } else {
        setErrorMsg(await extractApiError(res, 'Unable to save medical record.'));
      }
    } catch {
      setErrorMsg('Connection interrupted.');
    } finally {
      setRecSaving(false);
    }
  };

  const handleOrderTest = async (e: FormEvent) => {
    e.preventDefault();
    if (!testOrderRecordId || !selectedTestId || orderingTest) return;
    setStatusMsg(null);
    setErrorMsg(null);
    setOrderingTest(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/doctor/medical-records/${encodeURIComponent(testOrderRecordId)}/test-orders`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ testId: selectedTestId }),
        },
        accessToken,
      );
      if (res.ok) {
        setTestOrderRecordId(null);
        setSelectedTestId('');
        setStatusMsg('Diagnostic test ordered.');
        if (selectedPatient) await loadPatientDetail(selectedPatient.nationalId);
      } else {
        setErrorMsg(await extractApiError(res, 'Unable to order diagnostic test.'));
      }
    } catch {
      setErrorMsg('Connection interrupted.');
    } finally {
      setOrderingTest(false);
    }
  };

  const handleCreatePrescription = async (e: FormEvent) => {
    e.preventDefault();
    if (!rxRecordId || rxSaving) return;
    setStatusMsg(null);
    setErrorMsg(null);

    const dosage = Number(rxDosage);
    const quantity = Number(rxQuantity);
    if (!rxMedName.trim() || !Number.isFinite(dosage) || dosage <= 0 || !Number.isInteger(quantity) || quantity < 1) {
      setErrorMsg('Enter valid medication name, positive dosage, and quantity.');
      return;
    }

    setRxSaving(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/doctor/medical-records/${encodeURIComponent(rxRecordId)}/prescriptions`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            medicationName: rxMedName.trim(),
            dosage,
            frequency: rxFrequency.trim() || 'Once daily',
            duration: rxDuration.trim() || '7 days',
            quantity,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setRxRecordId(null);
        setRxMedName('');
        setStatusMsg('Prescription issued.');
        if (selectedPatient) await loadPatientDetail(selectedPatient.nationalId);
      } else {
        setErrorMsg(await extractApiError(res, 'Unable to issue prescription.'));
      }
    } catch {
      setErrorMsg('Connection interrupted.');
    } finally {
      setRxSaving(false);
    }
  };

  const handleAcknowledgeAlert = async (alertId: string) => {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/doctor/alerts/${encodeURIComponent(alertId)}/acknowledge`,
        { method: 'POST' },
        accessToken,
      );
      if (res.ok) {
        setStatusMsg(`Alert ${alertId} acknowledged.`);
        triggerReload();
      } else {
        setErrorMsg(await extractApiError(res, 'Unable to acknowledge alert.'));
      }
    } catch {
      setErrorMsg('Connection interrupted.');
    }
  };

  const handleAlertStatus = async (alertId: string, alertStatus: string) => {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/doctor/alerts/${encodeURIComponent(alertId)}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ alertStatus }),
        },
        accessToken,
      );
      if (res.ok) {
        setStatusMsg(`Alert ${alertId} updated to ${alertStatus}.`);
        triggerReload();
      } else {
        setErrorMsg(await extractApiError(res, 'Unable to update alert status.'));
      }
    } catch {
      setErrorMsg('Connection interrupted.');
    }
  };

  const handleCreateAdmission = async (e: FormEvent) => {
    e.preventDefault();
    if (admitSaving) return;
    setStatusMsg(null);
    setErrorMsg(null);

    if (!admitPatientId.trim() || !admitReason.trim()) {
      setErrorMsg('Patient National ID and admission reason are required.');
      return;
    }

    const bedNum = admitBedNo.trim() ? Number(admitBedNo.trim()) : null;
    if (bedNum !== null && (!Number.isInteger(bedNum) || bedNum < 1)) {
      setErrorMsg('Room/bed number must be a positive integer.');
      return;
    }

    setAdmitSaving(true);
    try {
      const res = await fetchWithAuth(
        '/api/v1/doctor/admissions',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patientNationalId: admitPatientId.trim(),
            roomBedNo: bedNum,
            reason: admitReason.trim(),
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setShowAdmitModal(false);
        setAdmitPatientId('');
        setAdmitBedNo('');
        setAdmitReason('');
        setStatusMsg('Patient admitted.');
        triggerReload();
      } else {
        setErrorMsg(await extractApiError(res, 'Unable to create admission.'));
      }
    } catch {
      setErrorMsg('Connection interrupted.');
    } finally {
      setAdmitSaving(false);
    }
  };

  const handleDischargeAdmission = async (admissionId: string) => {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/doctor/admissions/${encodeURIComponent(admissionId)}/discharge`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        },
        accessToken,
      );
      if (res.ok) {
        setStatusMsg(`Admission ${admissionId} discharged.`);
        triggerReload();
      } else {
        setErrorMsg(await extractApiError(res, 'Unable to discharge admission.'));
      }
    } catch {
      setErrorMsg('Connection interrupted.');
    }
  };

  const handleSurgeryStatus = async (surgeryId: number, status: string) => {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/doctor/surgeries/${surgeryId}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        },
        accessToken,
      );
      if (res.ok) {
        setStatusMsg(`Surgery #${surgeryId} updated to ${status}.`);
        triggerReload();
      } else {
        setErrorMsg(await extractApiError(res, 'Unable to update surgery status.'));
      }
    } catch {
      setErrorMsg('Connection interrupted.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3">
        {(
          [
            { id: 'appointments', label: 'Appointments' },
            { id: 'patients', label: 'Patients & Records' },
            { id: 'alerts', label: 'Clinical Alerts' },
            { id: 'inpatient', label: 'Admissions & Surgeries' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              setStatusMsg(null);
              setErrorMsg(null);
              setTab(t.id);
            }}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
              tab === t.id
                ? 'bg-[var(--brand-solid)] text-[var(--brand-solid-ink)]'
                : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {statusMsg && (
        <p role="status" className="text-xs font-semibold text-[var(--status-success-ink)]">
          {statusMsg}
        </p>
      )}
      {errorMsg && (
        <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
          {errorMsg}
        </p>
      )}

      {tab === 'appointments' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {(['all', 'upcoming', 'past'] as const).map((scope) => (
                <button
                  key={scope}
                  type="button"
                  onClick={() => setApptScope(scope)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize ${
                    apptScope === scope
                      ? 'bg-[var(--surface-tint)] text-[var(--brand-primary)] ring-1 ring-[var(--brand-primary)]'
                      : 'border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]'
                  }`}
                >
                  {scope}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowFollowUpModal(true)}
              className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
            >
              + Book Follow-Up
            </button>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
            {loading ? (
              <p className="text-sm text-[var(--ink-muted)]">Loading appointments…</p>
            ) : appointments.length === 0 ? (
              <p className="text-sm text-[var(--ink-muted)]">No appointments in this view.</p>
            ) : (
              <ul className="space-y-3">
                {appointments.map((appt) => (
                  <li
                    key={appt.appointmentId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-[var(--ink-primary)]">
                        {appt.patient.fullName}{' '}
                        <span className="text-xs font-normal text-[var(--ink-muted)]">
                          ({appt.patient.nationalId} · {appt.patient.age}y · {appt.patient.gender}
                          {appt.patient.bloodType ? ` · ${appt.patient.bloodType}` : ''})
                        </span>
                      </p>
                      <p className="text-xs text-[var(--ink-muted)]">{appt.reason}</p>
                      <p className="tabular-nums text-xs font-medium text-[var(--ink-primary)]">
                        {appt.appointmentDate} · {appt.appointmentTime.slice(0, 5)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Status for appointment ${appt.appointmentId}`}
                        value={appt.apptStatus}
                        onChange={(e) =>
                          void handleAppointmentStatus(appt.appointmentId, e.target.value)
                        }
                        className="field-input !min-h-9 !w-auto !py-1.5 text-xs"
                      >
                        {APPOINTMENT_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setTab('patients');
                          void loadPatientDetail(appt.patient.nationalId);
                        }}
                        className="inline-flex min-h-9 items-center rounded-full border border-[var(--border-strong)] px-3 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                      >
                        Open Chart
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === 'patients' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <input
              type="search"
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value)}
              placeholder="Search patients by name or National ID…"
              className="field-input"
            />
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]">
              {loading ? (
                <p className="text-xs text-[var(--ink-muted)]">Searching patients…</p>
              ) : patients.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)]">No matching patients found.</p>
              ) : (
                <ul className="max-h-[30rem] space-y-2 overflow-y-auto">
                  {patients.map((p) => {
                    const active = selectedPatient?.nationalId === p.nationalId;
                    return (
                      <li key={p.nationalId}>
                        <button
                          type="button"
                          onClick={() => void loadPatientDetail(p.nationalId)}
                          className={`w-full rounded-xl border p-3 text-left transition-colors ${
                            active
                              ? 'border-[var(--brand-primary)] bg-[var(--surface-tint)]'
                              : 'border-[var(--border-subtle)] hover:bg-[var(--surface-subtle)]'
                          }`}
                        >
                          <p className="text-sm font-semibold text-[var(--ink-primary)]">
                            {p.fullName}
                          </p>
                          <p className="text-xs text-[var(--ink-muted)]">
                            {p.nationalId} · {p.age}y · {p.gender}
                            {p.bloodType ? ` · ${p.bloodType}` : ''}
                          </p>
                          {p.allergies && p.allergies.length > 0 && (
                            <p className="mt-1 text-xs font-medium text-[var(--status-error)]">
                              Allergies: {p.allergies.join(', ')}
                            </p>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          <div className="space-y-4 lg:col-span-7">
            {loadingPatientDetail ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 text-sm text-[var(--ink-muted)]">
                Loading patient chart…
              </div>
            ) : !selectedPatient ? (
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 text-sm text-[var(--ink-muted)]">
                Select a patient on the left to inspect medical records, order diagnostic tests, or
                issue prescriptions.
              </div>
            ) : (
              <>
                <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-[var(--ink-primary)]">
                        {selectedPatient.fullName}
                      </h3>
                      <p className="text-xs text-[var(--ink-muted)]">
                        ID: {selectedPatient.nationalId} · {selectedPatient.age}y ·{' '}
                        {selectedPatient.gender} · Blood: {selectedPatient.bloodType || 'Unknown'}
                        {selectedPatient.insuranceCompanyName
                          ? ` · Insurance: ${selectedPatient.insuranceCompanyName}`
                          : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setFuPatientId(selectedPatient.nationalId);
                        setShowFollowUpModal(true);
                      }}
                      className="rounded-full border border-[var(--border-strong)] px-3 py-1.5 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                    >
                      Book Follow-Up
                    </button>
                  </div>
                  {selectedPatient.allergies.length > 0 && (
                    <p className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--status-error)]">
                      Allergies: {selectedPatient.allergies.join(', ')}
                    </p>
                  )}
                </div>

                <form
                  onSubmit={(e) => void handleCreateMedicalRecord(e)}
                  className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]"
                >
                  <h4 className="text-sm font-bold text-[var(--ink-primary)]">
                    Add Medical Record
                  </h4>
                  <input
                    type="text"
                    required
                    value={recDiagnosis}
                    onChange={(e) => setRecDiagnosis(e.target.value)}
                    placeholder="Diagnosis *"
                    className="field-input"
                  />
                  <input
                    type="text"
                    value={recSymptoms}
                    onChange={(e) => setRecSymptoms(e.target.value)}
                    placeholder="Symptoms (comma-separated, e.g. Fever, Cough)"
                    className="field-input"
                  />
                  <textarea
                    rows={2}
                    value={recNotes}
                    onChange={(e) => setRecNotes(e.target.value)}
                    placeholder="Clinical notes (optional)"
                    className="field-input min-h-[64px] py-2"
                  />
                  <button
                    type="submit"
                    disabled={recSaving}
                    className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
                  >
                    {recSaving ? 'Saving…' : 'Save Medical Record'}
                  </button>
                </form>

                <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
                  <h4 className="text-sm font-bold text-[var(--ink-primary)]">
                    Medical Records ({selectedPatient.medicalRecords.length})
                  </h4>
                  {selectedPatient.medicalRecords.length === 0 ? (
                    <p className="text-xs text-[var(--ink-muted)]">No medical records yet.</p>
                  ) : (
                    <ul className="space-y-3">
                      {selectedPatient.medicalRecords.map((rec) => (
                        <li
                          key={rec.recordId}
                          className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)]/40 p-4 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <p className="font-bold text-[var(--ink-primary)]">
                              {rec.diagnosis} ({rec.recordId})
                            </p>
                            <span className="tabular-nums text-[var(--ink-muted)]">
                              {rec.recordDate.slice(0, 10)} · {rec.doctorName}
                            </span>
                          </div>
                          {rec.symptoms.length > 0 && (
                            <p className="text-[var(--ink-muted)]">
                              Symptoms: {rec.symptoms.join(', ')}
                            </p>
                          )}
                          {rec.notes && <p className="text-[var(--ink-primary)]">{rec.notes}</p>}

                          {rec.testOrders.length > 0 && (
                            <div className="pt-1">
                              <p className="font-semibold text-[var(--ink-muted)]">Lab Orders:</p>
                              <ul className="mt-1 space-y-1">
                                {rec.testOrders.map((t) => (
                                  <li key={t.orderNo}>
                                    {t.testName} — <span className="font-semibold">{t.orderStatus}</span>
                                    {t.resultValue ? ` (${t.resultValue})` : ''}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {rec.prescriptions.length > 0 && (
                            <div className="pt-1">
                              <p className="font-semibold text-[var(--ink-muted)]">Prescriptions:</p>
                              <ul className="mt-1 space-y-1">
                                {rec.prescriptions.map((rx) => (
                                  <li key={rx.prescriptionNo}>
                                    {rx.medicationName} ({rx.dosage} · {rx.frequency} · {rx.duration}) —{' '}
                                    <span className="font-semibold">{rx.rxStatus}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          <div className="flex flex-wrap gap-2 pt-2">
                            <button
                              type="button"
                              onClick={() => {
                                setTestOrderRecordId(rec.recordId);
                                setSelectedTestId(testCatalog[0]?.testId ?? '');
                              }}
                              className="rounded-full border border-[var(--border-strong)] px-3 py-1 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-card)]"
                            >
                              + Order Lab Test
                            </button>
                            <button
                              type="button"
                              onClick={() => setRxRecordId(rec.recordId)}
                              className="rounded-full border border-[var(--border-strong)] px-3 py-1 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-card)]"
                            >
                              + Write Prescription
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {tab === 'alerts' && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
          <h3 className="mb-4 text-sm font-bold text-[var(--ink-primary)]">
            Wearable & Clinical Alerts
          </h3>
          {loading ? (
            <p className="text-sm text-[var(--ink-muted)]">Loading alerts…</p>
          ) : alerts.length === 0 ? (
            <p className="text-sm text-[var(--ink-muted)]">No clinical alerts found.</p>
          ) : (
            <ul className="space-y-3">
              {alerts.map((al) => (
                <li
                  key={al.alertId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-4"
                >
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      {al.patientName}{' '}
                      <span className="rounded-full bg-[var(--status-error-surface)] px-2 py-0.5 text-xs font-semibold text-[var(--status-error)]">
                        {al.severityLevel}
                      </span>
                    </p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {al.alertType} · HR: {al.heartRateBpm ?? '—'} bpm · SpO2:{' '}
                      {al.spO2Percentage ?? '—'}% · Triggered: {al.triggeredAt.slice(0, 16).replace('T', ' ')}
                    </p>
                    {al.reviewedByDoctorName && (
                      <p className="text-xs text-[var(--ink-muted)]">
                        Reviewed by: {al.reviewedByDoctorName}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {!al.ackTime && (
                      <button
                        type="button"
                        onClick={() => void handleAcknowledgeAlert(al.alertId)}
                        className="inline-flex min-h-9 items-center rounded-full bg-[var(--brand-solid)] px-3.5 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
                      >
                        Acknowledge
                      </button>
                    )}
                    <select
                      aria-label={`Status for alert ${al.alertId}`}
                      value={al.alertStatus}
                      onChange={(e) => void handleAlertStatus(al.alertId, e.target.value)}
                      className="field-input !min-h-9 !w-auto !py-1.5 text-xs"
                    >
                      {ALERT_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'inpatient' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--ink-primary)]">Admissions</h3>
              <button
                type="button"
                onClick={() => setShowAdmitModal(true)}
                className="inline-flex min-h-9 items-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
              >
                + Admit Patient
              </button>
            </div>
            {loading ? (
              <p className="text-sm text-[var(--ink-muted)]">Loading admissions…</p>
            ) : admissions.length === 0 ? (
              <p className="text-sm text-[var(--ink-muted)]">No admissions recorded.</p>
            ) : (
              <ul className="space-y-2.5">
                {admissions.map((adm) => {
                  const isActive =
                    adm.admissionStatus.toLowerCase() === 'admitted' && !adm.dischargeDate;
                  return (
                    <li
                      key={adm.admissionId}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-4 text-xs"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[var(--ink-primary)]">
                          {adm.patientName} ({adm.admissionId})
                        </p>
                        <p className="text-[var(--ink-muted)]">
                          Bed: {adm.roomBedNo ?? 'Awaiting bed'} · Status: {adm.admissionStatus} ·
                          Admitted {adm.admissionDate.slice(0, 10)} ({adm.lengthOfStayDays}d)
                        </p>
                        <p className="text-[var(--ink-muted)]">{adm.reason}</p>
                      </div>
                      {isActive && (
                        <button
                          type="button"
                          onClick={() => void handleDischargeAdmission(adm.admissionId)}
                          className="rounded-full border border-[var(--border-strong)] px-3.5 py-1.5 font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                        >
                          Discharge
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
            <h3 className="mb-4 text-sm font-bold text-[var(--ink-primary)]">My Surgeries</h3>
            {loading ? (
              <p className="text-sm text-[var(--ink-muted)]">Loading surgeries…</p>
            ) : surgeries.length === 0 ? (
              <p className="text-sm text-[var(--ink-muted)]">No surgeries scheduled.</p>
            ) : (
              <ul className="space-y-2.5">
                {surgeries.map((s) => (
                  <li
                    key={s.surgeryId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-4 text-xs"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[var(--ink-primary)]">
                        {s.procedureName} — {s.patientName}
                      </p>
                      <p className="tabular-nums text-[var(--ink-muted)]">
                        {s.surgeryDate} · {s.startTime.slice(0, 5)}–{s.endTime.slice(0, 5)} ·{' '}
                        {s.orName}
                      </p>
                    </div>
                    <select
                      aria-label={`Status for surgery ${s.surgeryId}`}
                      value={s.surgeryStatus}
                      onChange={(e) => void handleSurgeryStatus(s.surgeryId, e.target.value)}
                      className="field-input !min-h-9 !w-auto !py-1.5 text-xs"
                    >
                      {SURGERY_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Book Follow-Up Modal */}
      {showFollowUpModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowFollowUpModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Book Follow-Up Appointment
            </h2>
            <form onSubmit={(e) => void handleBookFollowUp(e)} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={fuPatientId}
                onChange={(e) => setFuPatientId(e.target.value)}
                placeholder="Patient National ID *"
                className="field-input"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  required
                  min={todayIso()}
                  value={fuDate}
                  onChange={(e) => setFuDate(e.target.value)}
                  className="field-input"
                />
                <input
                  type="time"
                  required
                  value={fuTime}
                  onChange={(e) => setFuTime(e.target.value)}
                  className="field-input"
                />
              </div>
              <input
                type="text"
                required
                value={fuReason}
                onChange={(e) => setFuReason(e.target.value)}
                placeholder="Reason for follow-up *"
                className="field-input"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFollowUpModal(false)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={fuSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 text-xs font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {fuSaving ? 'Booking…' : 'Book Follow-Up'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Order Lab Test Modal */}
      {testOrderRecordId && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setTestOrderRecordId(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Order Diagnostic Test ({testOrderRecordId})
            </h2>
            <form onSubmit={(e) => void handleOrderTest(e)} className="mt-4 space-y-3">
              <select
                required
                value={selectedTestId}
                onChange={(e) => setSelectedTestId(e.target.value)}
                className="field-input"
              >
                <option value="">Select diagnostic test…</option>
                {testCatalog.map((t) => (
                  <option key={t.testId} value={t.testId}>
                    {t.testName} ({t.category} · {t.price} EGP)
                  </option>
                ))}
              </select>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTestOrderRecordId(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={orderingTest || !selectedTestId}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 text-xs font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {orderingTest ? 'Ordering…' : 'Place Order'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Write Prescription Modal */}
      {rxRecordId && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setRxRecordId(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Write Prescription ({rxRecordId})
            </h2>
            <form onSubmit={(e) => void handleCreatePrescription(e)} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={rxMedName}
                onChange={(e) => setRxMedName(e.target.value)}
                placeholder="Medication name *"
                className="field-input"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  step="any"
                  min={0.1}
                  required
                  value={rxDosage}
                  onChange={(e) => setRxDosage(e.target.value)}
                  placeholder="Dosage (mg) *"
                  className="field-input"
                />
                <input
                  type="number"
                  min={1}
                  required
                  value={rxQuantity}
                  onChange={(e) => setRxQuantity(e.target.value)}
                  placeholder="Quantity *"
                  className="field-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={rxFrequency}
                  onChange={(e) => setRxFrequency(e.target.value)}
                  placeholder="Frequency *"
                  className="field-input"
                />
                <input
                  type="text"
                  required
                  value={rxDuration}
                  onChange={(e) => setRxDuration(e.target.value)}
                  placeholder="Duration *"
                  className="field-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRxRecordId(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={rxSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 text-xs font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {rxSaving ? 'Issuing…' : 'Issue Prescription'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admit Patient Modal */}
      {showAdmitModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowAdmitModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">Admit Patient</h2>
            <form onSubmit={(e) => void handleCreateAdmission(e)} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={admitPatientId}
                onChange={(e) => setAdmitPatientId(e.target.value)}
                placeholder="Patient National ID *"
                className="field-input"
              />
              <input
                type="number"
                min={1}
                value={admitBedNo}
                onChange={(e) => setAdmitBedNo(e.target.value)}
                placeholder="Room/Bed No (optional)"
                className="field-input"
              />
              <input
                type="text"
                required
                value={admitReason}
                onChange={(e) => setAdmitReason(e.target.value)}
                placeholder="Reason for admission *"
                className="field-input"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdmitModal(false)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={admitSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 text-xs font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {admitSaving ? 'Admitting…' : 'Confirm Admission'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
