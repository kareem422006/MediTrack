import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { extractApiError, fetchWithAuth, unwrapApiData } from '../auth/authSession';
import {
  DoctorAlertsPanel,
  DoctorInpatientPanel,
} from './DoctorInpatientAndAlertsPanels';
import {
  DoctorPatientsPanel,
  DoctorTelemetryPanel,
} from './DoctorPatientsAndTelemetryPanels';
import {
  DepartmentHeadPanel,
  DoctorProfilePanel,
} from './DoctorProfileAndHeadPanels';
import {
  normalizeTimeWithSeconds,
  todayIso,
  type CompleteConsultationResponse,
  type DiagnosticTestCatalogItem,
  type DoctorAdmissionItem,
  type DoctorAppointmentItem,
  type DoctorSurgeryItem,
  type DoctorTab,
  type PatientClinicalDetail,
  type PatientSearchItem,
  type TestOrderResultDto,
  type VitalSignsHistoryResponse,
} from './doctorWorkspaceTypes';

export interface DoctorWorkspaceProps {
  accessToken: string;
}

const APPOINTMENT_STATUSES = [
  'Scheduled',
  'Checked-In',
  'Completed',
  'Cancelled',
  'No-Show',
] as const;

const CONSULT_RX_STATUSES = ['Active', 'Ready', 'On Hold'] as const;

interface ConsultationTestOrderDraft {
  testId: string;
  orderDate: string;
}

interface ConsultationPrescriptionDraft {
  medicationName: string;
  dosage: string;
  frequency: string;
  duration: string;
  quantity: string;
  rxStatus: string;
}

export function DoctorWorkspace({ accessToken }: DoctorWorkspaceProps) {
  const [tab, setTab] = useState<DoctorTab>('appointments');
  const [apptScope, setApptScope] = useState<'all' | 'upcoming' | 'past'>('all');
  const [patientSearch, setPatientSearch] = useState('');
  const [telemetryPatientFilter, setTelemetryPatientFilter] = useState('');
  const [activeOnlyAdmissions, setActiveOnlyAdmissions] = useState(false);
  const [surgeryStatusFilter, setSurgeryStatusFilter] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const [appointments, setAppointments] = useState<DoctorAppointmentItem[]>([]);
  const [patients, setPatients] = useState<PatientSearchItem[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<PatientClinicalDetail | null>(null);
  const [vitalSignsData, setVitalSignsData] = useState<VitalSignsHistoryResponse | null>(null);
  const [patientTestResults, setPatientTestResults] = useState<TestOrderResultDto[]>([]);
  const [loadingPatientDetail, setLoadingPatientDetail] = useState(false);
  const [testCatalog, setTestCatalog] = useState<DiagnosticTestCatalogItem[]>([]);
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
  const [fuModalErr, setFuModalErr] = useState<string | null>(null);

  // Reschedule appointment modal
  const [rescheduleAppt, setRescheduleAppt] = useState<DoctorAppointmentItem | null>(null);
  const [reschedDate, setReschedDate] = useState(todayIso);
  const [reschedTime, setReschedTime] = useState('10:00');
  const [reschedReason, setReschedReason] = useState('');
  const [reschedSaving, setReschedSaving] = useState(false);
  const [reschedModalErr, setReschedModalErr] = useState<string | null>(null);

  // Complete consultation modal (Complex SP #2)
  const [consultAppt, setConsultAppt] = useState<DoctorAppointmentItem | null>(null);
  const [consultRecordDate, setConsultRecordDate] = useState('');
  const [consultDiagnosis, setConsultDiagnosis] = useState('');
  const [consultSymptoms, setConsultSymptoms] = useState('');
  const [consultNotes, setConsultNotes] = useState('');
  const [consultTestOrders, setConsultTestOrders] = useState<ConsultationTestOrderDraft[]>([]);
  const [consultPrescriptions, setConsultPrescriptions] = useState<ConsultationPrescriptionDraft[]>(
    [],
  );
  const [consultSaving, setConsultSaving] = useState(false);
  const [consultModalErr, setConsultModalErr] = useState<string | null>(null);

  const requestKey = `${tab}|${apptScope}|${patientSearch.trim()}|${activeOnlyAdmissions}|${surgeryStatusFilter}|${refreshTick}`;
  const loading =
    (tab === 'appointments' || tab === 'patients' || tab === 'inpatient') &&
    fetchedKey !== requestKey;

  const triggerReload = useCallback(() => setRefreshTick((t) => t + 1), []);

  useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      try {
        if (tab === 'appointments') {
          const qs = apptScope === 'all' ? '' : `?scope=${encodeURIComponent(apptScope)}`;
          const [apptRes, catRes] = await Promise.all([
            fetchWithAuth(
              `/api/v1/doctor/appointments${qs}`,
              { signal: controller.signal },
              accessToken,
            ),
            testCatalog.length === 0
              ? fetchWithAuth(
                  '/api/v1/doctor/diagnostic-tests',
                  { signal: controller.signal },
                  accessToken,
                )
              : Promise.resolve(null),
          ]);
          if (apptRes.ok && !controller.signal.aborted) {
            const data = unwrapApiData<DoctorAppointmentItem[]>(await apptRes.json());
            setAppointments(Array.isArray(data) ? data : []);
          } else if (!controller.signal.aborted) {
            setErrorMsg(await extractApiError(apptRes, 'Unable to load appointments.'));
          }
          if (catRes && catRes.ok && !controller.signal.aborted) {
            const tests = unwrapApiData<DiagnosticTestCatalogItem[]>(await catRes.json());
            setTestCatalog(Array.isArray(tests) ? tests : []);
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
            const data = unwrapApiData<PatientSearchItem[]>(await patRes.json());
            setPatients(Array.isArray(data) ? data : []);
          } else if (!controller.signal.aborted) {
            setErrorMsg(await extractApiError(patRes, 'Unable to load patients.'));
          }
          if (catRes.ok && !controller.signal.aborted) {
            const tests = unwrapApiData<DiagnosticTestCatalogItem[]>(await catRes.json());
            setTestCatalog(Array.isArray(tests) ? tests : []);
          }
        } else if (tab === 'inpatient') {
          const admQs = activeOnlyAdmissions ? '?activeOnly=true' : '';
          const surgQs = surgeryStatusFilter
            ? `?status=${encodeURIComponent(surgeryStatusFilter)}`
            : '';
          const [admRes, surgRes] = await Promise.all([
            fetchWithAuth(
              `/api/v1/doctor/admissions${admQs}`,
              { signal: controller.signal },
              accessToken,
            ),
            fetchWithAuth(
              `/api/v1/doctor/surgeries${surgQs}`,
              { signal: controller.signal },
              accessToken,
            ),
          ]);
          if (admRes.ok && !controller.signal.aborted) {
            const data = unwrapApiData<DoctorAdmissionItem[]>(await admRes.json());
            setAdmissions(Array.isArray(data) ? data : []);
          } else if (!controller.signal.aborted) {
            setErrorMsg(await extractApiError(admRes, 'Unable to load admissions.'));
          }
          if (surgRes.ok && !controller.signal.aborted) {
            const data = unwrapApiData<DoctorSurgeryItem[]>(await surgRes.json());
            setSurgeries(Array.isArray(data) ? data : []);
          } else if (!controller.signal.aborted) {
            setErrorMsg(await extractApiError(surgRes, 'Unable to load surgeries.'));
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
  }, [
    accessToken,
    activeOnlyAdmissions,
    apptScope,
    patientSearch,
    requestKey,
    surgeryStatusFilter,
    tab,
    testCatalog.length,
  ]);

  const loadPatientDetail = useCallback(
    async (nationalId: string) => {
      setLoadingPatientDetail(true);
      setErrorMsg(null);
      try {
        const encoded = encodeURIComponent(nationalId);
        const [profileRes, vitalsRes, resultsRes] = await Promise.all([
          fetchWithAuth(`/api/v1/doctor/patients/${encoded}`, {}, accessToken),
          fetchWithAuth(`/api/v1/doctor/patients/${encoded}/vital-signs`, {}, accessToken),
          fetchWithAuth(`/api/v1/doctor/patients/${encoded}/test-results`, {}, accessToken),
        ]);
        if (profileRes.ok) {
          setSelectedPatient(unwrapApiData<PatientClinicalDetail>(await profileRes.json()));
        } else {
          setErrorMsg(await extractApiError(profileRes, 'Unable to load patient clinical chart.'));
        }
        if (vitalsRes.ok) {
          setVitalSignsData(unwrapApiData<VitalSignsHistoryResponse>(await vitalsRes.json()));
        } else {
          setVitalSignsData(null);
        }
        if (resultsRes.ok) {
          const results = unwrapApiData<TestOrderResultDto[]>(await resultsRes.json());
          setPatientTestResults(Array.isArray(results) ? results : []);
        } else {
          setPatientTestResults([]);
        }
      } catch {
        setErrorMsg('Connection interrupted while loading patient chart.');
      } finally {
        setLoadingPatientDetail(false);
      }
    },
    [accessToken],
  );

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
    setFuModalErr(null);
    setStatusMsg(null);
    setErrorMsg(null);

    if (!fuPatientId.trim() || !fuDate || !fuTime || !fuReason.trim()) {
      setFuModalErr('Patient National ID, date, time, and reason are required.');
      return;
    }

    setFuSaving(true);
    try {
      const res = await fetchWithAuth(
        '/api/v1/doctor/appointments',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patientNationalId: fuPatientId.trim(),
            appointmentDate: fuDate,
            appointmentTime: normalizeTimeWithSeconds(fuTime),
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
        setFuModalErr(await extractApiError(res, 'Unable to book follow-up appointment.'));
      }
    } catch {
      setFuModalErr('Connection interrupted.');
    } finally {
      setFuSaving(false);
    }
  };

  const openRescheduleModal = (appt: DoctorAppointmentItem) => {
    setRescheduleAppt(appt);
    setReschedDate(appt.appointmentDate >= todayIso() ? appt.appointmentDate : todayIso());
    setReschedTime(appt.appointmentTime.slice(0, 5));
    setReschedReason(appt.reason);
    setReschedModalErr(null);
  };

  const handleRescheduleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!rescheduleAppt || reschedSaving) return;
    setReschedModalErr(null);
    setStatusMsg(null);
    setErrorMsg(null);

    if (!reschedDate || !reschedTime) {
      setReschedModalErr('New appointment date and time are required.');
      return;
    }

    setReschedSaving(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/doctor/appointments/${rescheduleAppt.appointmentId}/reschedule`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            appointmentDate: reschedDate,
            appointmentTime: normalizeTimeWithSeconds(reschedTime),
            reason: reschedReason.trim() || null,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setStatusMsg(`Appointment #${rescheduleAppt.appointmentId} rescheduled.`);
        setRescheduleAppt(null);
        triggerReload();
      } else {
        setReschedModalErr(await extractApiError(res, 'Unable to reschedule appointment.'));
      }
    } catch {
      setReschedModalErr('Connection interrupted while rescheduling.');
    } finally {
      setReschedSaving(false);
    }
  };

  const openConsultModal = async (appt: DoctorAppointmentItem) => {
    setConsultAppt(appt);
    setConsultRecordDate('');
    setConsultDiagnosis('');
    setConsultSymptoms('');
    setConsultNotes('');
    setConsultTestOrders([]);
    setConsultPrescriptions([]);
    setConsultModalErr(null);
    if (testCatalog.length === 0) {
      try {
        const res = await fetchWithAuth('/api/v1/doctor/diagnostic-tests', {}, accessToken);
        if (res.ok) {
          const tests = unwrapApiData<DiagnosticTestCatalogItem[]>(await res.json());
          setTestCatalog(Array.isArray(tests) ? tests : []);
        }
      } catch {
        // Ignore catalog pre-fetch failure
      }
    }
  };

  const handleCompleteConsultation = async (e: FormEvent) => {
    e.preventDefault();
    if (!consultAppt || consultSaving) return;
    setConsultModalErr(null);
    setStatusMsg(null);
    setErrorMsg(null);

    if (!consultDiagnosis.trim()) {
      setConsultModalErr('Diagnosis is required to complete the consultation.');
      return;
    }

    for (const order of consultTestOrders) {
      if (!order.testId.trim()) {
        setConsultModalErr('Select a diagnostic test for every test order row or remove empty rows.');
        return;
      }
    }

    const parsedPrescriptions: Array<{
      medicationName: string;
      dosage: number;
      frequency: string;
      duration: string;
      quantity: number;
      rxStatus?: string;
    }> = [];

    for (const rx of consultPrescriptions) {
      const dosage = Number(rx.dosage);
      const quantity = Number(rx.quantity);
      if (
        !rx.medicationName.trim() ||
        !Number.isFinite(dosage) ||
        dosage <= 0 ||
        !rx.frequency.trim() ||
        !rx.duration.trim() ||
        !Number.isInteger(quantity) ||
        quantity < 1
      ) {
        setConsultModalErr(
          'Every prescription requires medication name, positive dosage, frequency, duration, and quantity >= 1.',
        );
        return;
      }
      parsedPrescriptions.push({
        medicationName: rx.medicationName.trim(),
        dosage,
        frequency: rx.frequency.trim(),
        duration: rx.duration.trim(),
        quantity,
        rxStatus: rx.rxStatus || 'Active',
      });
    }

    const symptoms = consultSymptoms
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      appointmentId: consultAppt.appointmentId,
      ...(consultRecordDate ? { recordDate: consultRecordDate } : {}),
      diagnosis: consultDiagnosis.trim(),
      notes: consultNotes.trim() || null,
      symptoms,
      testOrders: consultTestOrders.map((t) => ({
        testId: t.testId,
        ...(t.orderDate ? { orderDate: t.orderDate } : {}),
      })),
      prescriptions: parsedPrescriptions,
    };

    setConsultSaving(true);
    try {
      const res = await fetchWithAuth(
        '/api/v1/doctor/consultations/complete',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        accessToken,
      );
      if (res.ok) {
        const result = unwrapApiData<CompleteConsultationResponse>(await res.json());
        const recId = result.medicalRecord?.recordId;
        const testsCount = result.testOrders?.length ?? consultTestOrders.length;
        const rxCount = result.prescriptions?.length ?? parsedPrescriptions.length;
        setStatusMsg(
          `Consultation completed for Appointment #${result.appointmentId ?? consultAppt.appointmentId} (${result.apptStatus ?? 'Completed'})${
            recId ? ` · Record ${recId}` : ''
          } · ${testsCount} test order(s) · ${rxCount} prescription(s).`,
        );
        setConsultAppt(null);
        triggerReload();
      } else {
        setConsultModalErr(await extractApiError(res, 'Unable to complete consultation.'));
      }
    } catch {
      setConsultModalErr('Connection interrupted while completing consultation.');
    } finally {
      setConsultSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3">
        {(
          [
            { id: 'appointments', label: 'Appointments' },
            { id: 'patients', label: 'Patients & Records' },
            { id: 'telemetry', label: 'Wearable Telemetry' },
            { id: 'alerts', label: 'Clinical Alerts' },
            { id: 'inpatient', label: 'Admissions & Surgeries' },
            { id: 'department-head', label: 'Department Head' },
            { id: 'profile', label: 'My Profile & Shifts' },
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
              onClick={() => {
                setFuModalErr(null);
                setShowFollowUpModal(true);
              }}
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
                {appointments.map((appt) => {
                  const statusLower = appt.apptStatus.toLowerCase();
                  const isTerminal =
                    statusLower === 'completed' ||
                    statusLower === 'cancelled' ||
                    statusLower === 'canceled' ||
                    statusLower === 'no-show';
                  return (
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
                          {appt.patient.phoneNumbers && appt.patient.phoneNumbers.length > 0
                            ? ` · Tel: ${appt.patient.phoneNumbers.join(', ')}`
                            : ''}
                          {appt.patient.emergencyContactName
                            ? ` · ICE: ${appt.patient.emergencyContactName} (${appt.patient.emergencyContactPhone ?? ''})`
                            : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {!isTerminal && (
                          <button
                            type="button"
                            onClick={() => void openConsultModal(appt)}
                            className="inline-flex min-h-9 items-center rounded-full bg-[var(--brand-solid)] px-3.5 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
                          >
                            Complete Consultation
                          </button>
                        )}
                        {statusLower !== 'completed' &&
                          statusLower !== 'cancelled' &&
                          statusLower !== 'canceled' && (
                            <button
                              type="button"
                              onClick={() => openRescheduleModal(appt)}
                              className="inline-flex min-h-9 items-center rounded-full border border-[var(--border-strong)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                            >
                              Reschedule
                            </button>
                          )}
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
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === 'patients' && (
        <DoctorPatientsPanel
          accessToken={accessToken}
          patients={patients}
          loadingPatients={loading}
          patientSearch={patientSearch}
          onSearchChange={setPatientSearch}
          selectedPatient={selectedPatient}
          loadingPatientDetail={loadingPatientDetail}
          vitalSignsData={vitalSignsData}
          patientTestResults={patientTestResults}
          testCatalog={testCatalog}
          onSelectPatient={loadPatientDetail}
          onReloadPatient={async () => {
            if (selectedPatient) await loadPatientDetail(selectedPatient.nationalId);
          }}
          onOpenFollowUp={(pid) => {
            setFuPatientId(pid);
            setFuModalErr(null);
            setShowFollowUpModal(true);
          }}
          onViewTelemetryForPatient={(pid) => {
            setTelemetryPatientFilter(pid);
            setTab('telemetry');
          }}
          onStatus={setStatusMsg}
          onError={setErrorMsg}
        />
      )}

      {tab === 'telemetry' && (
        <DoctorTelemetryPanel
          key={telemetryPatientFilter}
          accessToken={accessToken}
          initialPatientFilter={telemetryPatientFilter}
          onError={setErrorMsg}
        />
      )}

      {tab === 'alerts' && (
        <DoctorAlertsPanel
          accessToken={accessToken}
          onStatus={setStatusMsg}
          onError={setErrorMsg}
        />
      )}

      {tab === 'inpatient' && (
        <DoctorInpatientPanel
          accessToken={accessToken}
          admissions={admissions}
          surgeries={surgeries}
          loading={loading}
          activeOnlyAdmissions={activeOnlyAdmissions}
          onToggleActiveOnlyAdmissions={setActiveOnlyAdmissions}
          surgeryStatusFilter={surgeryStatusFilter}
          onSurgeryStatusFilterChange={setSurgeryStatusFilter}
          onReload={triggerReload}
          onStatus={setStatusMsg}
          onError={setErrorMsg}
        />
      )}

      {tab === 'department-head' && (
        <DepartmentHeadPanel
          accessToken={accessToken}
          onStatus={setStatusMsg}
          onError={setErrorMsg}
        />
      )}

      {tab === 'profile' && <DoctorProfilePanel accessToken={accessToken} />}

      {/* Book Follow-Up Modal */}
      {showFollowUpModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="fu-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowFollowUpModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="fu-modal-title" className="text-lg font-bold text-[var(--ink-primary)]">
              Book Follow-Up Appointment
            </h2>
            {fuModalErr && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-[var(--status-error)] bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]"
              >
                {fuModalErr}
              </p>
            )}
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
                maxLength={250}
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

      {/* Reschedule Appointment Modal */}
      {rescheduleAppt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="resched-appt-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setRescheduleAppt(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="resched-appt-title" className="text-lg font-bold text-[var(--ink-primary)]">
              Reschedule Appointment #{rescheduleAppt.appointmentId}
            </h2>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Patient: {rescheduleAppt.patient.fullName} ({rescheduleAppt.patient.nationalId})
            </p>
            {reschedModalErr && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-[var(--status-error)] bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]"
              >
                {reschedModalErr}
              </p>
            )}
            <form onSubmit={(e) => void handleRescheduleSubmit(e)} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  required
                  min={todayIso()}
                  value={reschedDate}
                  onChange={(e) => setReschedDate(e.target.value)}
                  className="field-input"
                />
                <input
                  type="time"
                  required
                  value={reschedTime}
                  onChange={(e) => setReschedTime(e.target.value)}
                  className="field-input"
                />
              </div>
              <input
                type="text"
                maxLength={250}
                value={reschedReason}
                onChange={(e) => setReschedReason(e.target.value)}
                placeholder="Reason (optional)"
                className="field-input"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRescheduleAppt(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reschedSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 text-xs font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {reschedSaving ? 'Rescheduling…' : 'Confirm Reschedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Complete Consultation Modal (Complex SP #2) */}
      {consultAppt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="consult-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setConsultAppt(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="consult-modal-title" className="text-lg font-bold text-[var(--ink-primary)]">
              Complete Consultation — Appointment #{consultAppt.appointmentId}
            </h2>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              {consultAppt.patient.fullName} ({consultAppt.patient.nationalId}) ·{' '}
              {consultAppt.appointmentDate} {consultAppt.appointmentTime.slice(0, 5)} ·{' '}
              {consultAppt.reason}
            </p>
            {consultModalErr && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-[var(--status-error)] bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]"
              >
                {consultModalErr}
              </p>
            )}
            <form onSubmit={(e) => void handleCompleteConsultation(e)} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="consult-diag" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                    Diagnosis *
                  </label>
                  <input
                    id="consult-diag"
                    type="text"
                    required
                    maxLength={500}
                    value={consultDiagnosis}
                    onChange={(e) => setConsultDiagnosis(e.target.value)}
                    placeholder="Primary diagnosis *"
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="consult-date" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                    Record Date (optional)
                  </label>
                  <input
                    id="consult-date"
                    type="datetime-local"
                    value={consultRecordDate}
                    onChange={(e) => setConsultRecordDate(e.target.value)}
                    className="field-input"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="consult-symptoms" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                  Symptoms (comma-separated)
                </label>
                <input
                  id="consult-symptoms"
                  type="text"
                  value={consultSymptoms}
                  onChange={(e) => setConsultSymptoms(e.target.value)}
                  placeholder="e.g. Chest pain, Shortness of breath"
                  className="field-input"
                />
              </div>

              <div>
                <label htmlFor="consult-notes" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                  Clinical Notes (optional)
                </label>
                <textarea
                  id="consult-notes"
                  rows={2}
                  maxLength={500}
                  value={consultNotes}
                  onChange={(e) => setConsultNotes(e.target.value)}
                  placeholder="Assessment & follow-up plan…"
                  className="field-input min-h-[64px] py-2"
                />
              </div>

              {/* Diagnostic Test Orders */}
              <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)]/40 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--ink-primary)]">
                    Diagnostic Test Orders ({consultTestOrders.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setConsultTestOrders((prev) => [
                        ...prev,
                        { testId: testCatalog[0]?.testId ?? '', orderDate: '' },
                      ])
                    }
                    className="rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 py-1 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                  >
                    + Add Test Order
                  </button>
                </div>
                {consultTestOrders.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                    <select
                      aria-label={`Test order ${idx + 1}`}
                      value={item.testId}
                      onChange={(e) =>
                        setConsultTestOrders((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, testId: e.target.value } : row,
                          ),
                        )
                      }
                      className="field-input !min-h-9 text-xs sm:col-span-7"
                    >
                      <option value="">Select diagnostic test…</option>
                      {testCatalog.map((t) => (
                        <option key={t.testId} value={t.testId}>
                          {t.testName} ({t.category} · {t.price} EGP)
                        </option>
                      ))}
                    </select>
                    <input
                      type="datetime-local"
                      aria-label={`Test order ${idx + 1} date`}
                      value={item.orderDate}
                      onChange={(e) =>
                        setConsultTestOrders((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, orderDate: e.target.value } : row,
                          ),
                        )
                      }
                      className="field-input !min-h-9 text-xs sm:col-span-4"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setConsultTestOrders((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="rounded-lg border border-[var(--status-error)] px-2 py-1 text-xs font-semibold text-[var(--status-error)] sm:col-span-1"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>

              {/* Prescriptions */}
              <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)]/40 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--ink-primary)]">
                    Prescriptions ({consultPrescriptions.length})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setConsultPrescriptions((prev) => [
                        ...prev,
                        {
                          medicationName: '',
                          dosage: '500',
                          frequency: 'Twice daily',
                          duration: '7 days',
                          quantity: '14',
                          rxStatus: 'Active',
                        },
                      ])
                    }
                    className="rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 py-1 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                  >
                    + Add Prescription
                  </button>
                </div>
                {consultPrescriptions.map((rx, idx) => (
                  <div
                    key={idx}
                    className="space-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3"
                  >
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                      <input
                        type="text"
                        required
                        maxLength={50}
                        placeholder="Medication name *"
                        value={rx.medicationName}
                        onChange={(e) =>
                          setConsultPrescriptions((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, medicationName: e.target.value } : row,
                            ),
                          )
                        }
                        className="field-input !min-h-9 text-xs sm:col-span-5"
                      />
                      <input
                        type="number"
                        step="any"
                        min={0.1}
                        required
                        placeholder="Dosage (mg)"
                        value={rx.dosage}
                        onChange={(e) =>
                          setConsultPrescriptions((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, dosage: e.target.value } : row,
                            ),
                          )
                        }
                        className="field-input !min-h-9 text-xs sm:col-span-3"
                      />
                      <input
                        type="number"
                        min={1}
                        required
                        placeholder="Qty"
                        value={rx.quantity}
                        onChange={(e) =>
                          setConsultPrescriptions((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, quantity: e.target.value } : row,
                            ),
                          )
                        }
                        className="field-input !min-h-9 text-xs sm:col-span-3"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setConsultPrescriptions((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="rounded-lg border border-[var(--status-error)] px-2 py-1 text-xs font-semibold text-[var(--status-error)] sm:col-span-1"
                      >
                        ✕
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <input
                        type="text"
                        required
                        maxLength={50}
                        placeholder="Frequency *"
                        value={rx.frequency}
                        onChange={(e) =>
                          setConsultPrescriptions((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, frequency: e.target.value } : row,
                            ),
                          )
                        }
                        className="field-input !min-h-9 text-xs"
                      />
                      <input
                        type="text"
                        required
                        maxLength={50}
                        placeholder="Duration *"
                        value={rx.duration}
                        onChange={(e) =>
                          setConsultPrescriptions((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, duration: e.target.value } : row,
                            ),
                          )
                        }
                        className="field-input !min-h-9 text-xs"
                      />
                      <select
                        aria-label={`Prescription ${idx + 1} status`}
                        value={rx.rxStatus}
                        onChange={(e) =>
                          setConsultPrescriptions((prev) =>
                            prev.map((row, i) =>
                              i === idx ? { ...row, rxStatus: e.target.value } : row,
                            ),
                          )
                        }
                        className="field-input !min-h-9 text-xs"
                      >
                        {CONSULT_RX_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConsultAppt(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={consultSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 text-xs font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {consultSaving ? 'Completing…' : 'Complete Consultation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
