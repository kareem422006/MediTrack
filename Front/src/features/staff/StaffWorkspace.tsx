import { useEffect, useState, type FormEvent } from 'react';
import { extractApiError, fetchWithAuth, unwrapApiData } from '../auth/authSession';
import type { PublicDoctor } from '../doctors/doctorsApi';
import { StaffBillingTab } from './StaffBillingTab';
import { StaffEmergencyTab } from './StaffEmergencyTab';
import { StaffPatientsTab } from './StaffPatientsTab';
import { StaffProfilePanel } from './StaffProfilePanel';
import { StaffWearablesTab } from './StaffWearablesTab';
import {
  formatDateTimeShort,
  todayIso,
  type AdmissionDto,
  type BedAvailabilityData,
  type StaffActivePrescriptionItem,
  type StaffAppointmentItem,
  type StaffTab,
  type StaffTestOrderItem,
} from './staffTypes';

export interface StaffWorkspaceProps {
  accessToken: string;
}

const TEST_ORDER_STATUSES = [
  'Pending',
  'Sample Collected',
  'In Progress',
  'Completed',
  'Cancelled',
] as const;

const RX_EDITABLE_STATUSES = ['Active', 'Ready', 'On Hold'] as const;

export function StaffWorkspace({ accessToken }: StaffWorkspaceProps) {
  const [tab, setTab] = useState<StaffTab>('appointments');
  const [apptSearch, setApptSearch] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const [appointments, setAppointments] = useState<StaffAppointmentItem[]>([]);
  const [doctors, setDoctors] = useState<PublicDoctor[]>([]);
  const [testOrders, setTestOrders] = useState<StaffTestOrderItem[]>([]);
  const [prescriptions, setPrescriptions] = useState<StaffActivePrescriptionItem[]>([]);
  const [bedData, setBedData] = useState<BedAvailabilityData | null>(null);
  const [admissions, setAdmissions] = useState<AdmissionDto[]>([]);
  const [activeAdmissionsOnly, setActiveAdmissionsOnly] = useState(true);

  // Lab filters (Staff 13)
  const [labMode, setLabMode] = useState<'pending' | 'all'>('pending');
  const [labStatusFilter, setLabStatusFilter] = useState('');
  const [labPatientFilter, setLabPatientFilter] = useState('');

  const [fetchedKey, setFetchedKey] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modalErr, setModalErr] = useState<string | null>(null);

  // Book appointment modal
  const [showBookModal, setShowBookModal] = useState(false);
  const [bookPatientId, setBookPatientId] = useState('');
  const [bookDoctorId, setBookDoctorId] = useState('');
  const [bookDate, setBookDate] = useState(todayIso);
  const [bookTime, setBookTime] = useState('10:00');
  const [bookReason, setBookReason] = useState('');
  const [bookingAppt, setBookingAppt] = useState(false);

  // Reschedule appointment modal (Staff 6)
  const [reschedTarget, setReschedTarget] = useState<StaffAppointmentItem | null>(null);
  const [reschedDate, setReschedDate] = useState('');
  const [reschedTime, setReschedTime] = useState('');
  const [reschedDoctorId, setReschedDoctorId] = useState('');
  const [reschedReason, setReschedReason] = useState('');
  const [reschedSaving, setReschedSaving] = useState(false);

  // Upload test result modal
  const [resultTarget, setResultTarget] = useState<StaffTestOrderItem | null>(null);
  const [resultValue, setResultValue] = useState('');
  const [resultNotes, setResultNotes] = useState('');
  const [uploadingResult, setUploadingResult] = useState(false);

  // Allergy verification per prescription key
  const [allergyChecks, setAllergyChecks] = useState<Record<string, boolean>>({});

  // Vital signs form
  const [vsPatientId, setVsPatientId] = useState('');
  const [vsBp, setVsBp] = useState('');
  const [vsHr, setVsHr] = useState('');
  const [vsSpo2, setVsSpo2] = useState('');
  const [vsTemp, setVsTemp] = useState('');
  const [vsWeight, setVsWeight] = useState('');
  const [vsSaving, setVsSaving] = useState(false);

  // Bed assignment input per awaiting admissionId
  const [bedInputs, setBedInputs] = useState<Record<string, string>>({});

  // Transfer bed modal (Staff 7)
  const [transferTarget, setTransferTarget] = useState<AdmissionDto | null>(null);
  const [transferBedNo, setTransferBedNo] = useState('');
  const [transferSaving, setTransferSaving] = useState(false);

  const requestKey = `${tab}|${apptSearch.trim()}|${labMode}|${labStatusFilter}|${labPatientFilter.trim()}|${activeAdmissionsOnly}|${refreshTick}`;
  const loading = fetchedKey !== requestKey;

  const triggerReload = () => setRefreshTick((t) => t + 1);
  const setStatus = (msg: string) => setStatusMsg(msg ? msg : null);
  const setError = (msg: string) => setErrorMsg(msg ? msg : null);

  useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      try {
        if (tab === 'appointments') {
          const qs = new URLSearchParams({ pageSize: '50' });
          if (apptSearch.trim()) qs.set('search', apptSearch.trim());
          const [apRes, docRes] = await Promise.all([
            fetchWithAuth(
              `/api/v1/staff/appointments?${qs.toString()}`,
              { signal: controller.signal },
              accessToken,
            ),
            fetch('/api/v1/public/doctors', { signal: controller.signal }),
          ]);
          if (apRes.ok && !controller.signal.aborted) {
            const payload = unwrapApiData<{ items?: StaffAppointmentItem[] }>(await apRes.json());
            setAppointments(Array.isArray(payload.items) ? payload.items : []);
          } else if (!controller.signal.aborted) {
            setErrorMsg(await extractApiError(apRes, 'Unable to load appointments.'));
          }
          if (docRes.ok && !controller.signal.aborted) {
            const list = unwrapApiData<PublicDoctor[]>(await docRes.json());
            setDoctors(Array.isArray(list) ? list : []);
          }
        } else if (tab === 'emergency') {
          if (doctors.length === 0) {
            const docRes = await fetch('/api/v1/public/doctors', { signal: controller.signal });
            if (docRes.ok && !controller.signal.aborted) {
              const list = unwrapApiData<PublicDoctor[]>(await docRes.json());
              setDoctors(Array.isArray(list) ? list : []);
            }
          }
        } else if (tab === 'lab') {
          const qs = new URLSearchParams();
          if (labPatientFilter.trim()) qs.set('patientNationalId', labPatientFilter.trim());
          if (labMode === 'all' && labStatusFilter) qs.set('status', labStatusFilter);
          const suffix = qs.toString() ? `?${qs.toString()}` : '';
          const endpoint =
            labMode === 'pending'
              ? `/api/v1/staff/test-orders/pending${suffix}`
              : `/api/v1/staff/test-orders${suffix}`;
          const res = await fetchWithAuth(
            endpoint,
            { signal: controller.signal },
            accessToken,
          );
          if (res.ok && !controller.signal.aborted) {
            const list = unwrapApiData<StaffTestOrderItem[]>(await res.json());
            setTestOrders(Array.isArray(list) ? list : []);
          } else if (!controller.signal.aborted) {
            setErrorMsg(await extractApiError(res, 'Unable to load lab orders.'));
          }
        } else if (tab === 'pharmacy') {
          const res = await fetchWithAuth(
            '/api/v1/staff/prescriptions/active',
            { signal: controller.signal },
            accessToken,
          );
          if (res.ok && !controller.signal.aborted) {
            const list = unwrapApiData<StaffActivePrescriptionItem[]>(await res.json());
            setPrescriptions(Array.isArray(list) ? list : []);
          } else if (!controller.signal.aborted) {
            setErrorMsg(await extractApiError(res, 'Unable to load active prescriptions.'));
          }
        } else if (tab === 'clinical') {
          const [bedRes, admRes] = await Promise.all([
            fetchWithAuth(
              '/api/v1/staff/beds/availability?fromBed=1&toBed=50',
              { signal: controller.signal },
              accessToken,
            ),
            fetchWithAuth(
              `/api/v1/staff/admissions?activeOnly=${String(activeAdmissionsOnly)}`,
              { signal: controller.signal },
              accessToken,
            ),
          ]);
          if (bedRes.ok && !controller.signal.aborted) {
            setBedData(unwrapApiData<BedAvailabilityData>(await bedRes.json()));
          } else if (!controller.signal.aborted) {
            setErrorMsg(await extractApiError(bedRes, 'Unable to load bed availability.'));
          }
          if (admRes.ok && !controller.signal.aborted) {
            const admList = unwrapApiData<AdmissionDto[]>(await admRes.json());
            setAdmissions(Array.isArray(admList) ? admList : []);
          } else if (!controller.signal.aborted) {
            setErrorMsg(await extractApiError(admRes, 'Unable to load admissions.'));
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
    activeAdmissionsOnly,
    apptSearch,
    doctors.length,
    labMode,
    labPatientFilter,
    labStatusFilter,
    requestKey,
    tab,
  ]);

  const handleBookAppointment = async (e: FormEvent) => {
    e.preventDefault();
    if (bookingAppt) return;
    setStatusMsg(null);
    setErrorMsg(null);
    setModalErr(null);

    if (!bookPatientId.trim() || !bookDoctorId || !bookDate || !bookTime || !bookReason.trim()) {
      setModalErr('All booking fields are required.');
      return;
    }

    setBookingAppt(true);
    try {
      const normalizedTime = bookTime.length === 5 ? `${bookTime}:00` : bookTime;
      const res = await fetchWithAuth(
        '/api/v1/staff/appointments',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patientNationalId: bookPatientId.trim(),
            doctorNationalId: bookDoctorId,
            appointmentDate: bookDate,
            appointmentTime: normalizedTime,
            reason: bookReason.trim(),
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setShowBookModal(false);
        setBookPatientId('');
        setBookReason('');
        setStatusMsg('Appointment booked.');
        triggerReload();
      } else {
        setModalErr(await extractApiError(res, 'Unable to book appointment.'));
      }
    } catch {
      setModalErr('Connection interrupted.');
    } finally {
      setBookingAppt(false);
    }
  };

  const handleRescheduleAppointment = async (e: FormEvent) => {
    e.preventDefault();
    if (!reschedTarget || reschedSaving) return;
    setStatusMsg(null);
    setErrorMsg(null);
    setModalErr(null);

    if (!reschedDate || !reschedTime) {
      setModalErr('New appointment date and time are required.');
      return;
    }

    setReschedSaving(true);
    try {
      const normalizedTime = reschedTime.length === 5 ? `${reschedTime}:00` : reschedTime;
      const res = await fetchWithAuth(
        `/api/v1/staff/appointments/${reschedTarget.appointmentId}/reschedule`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            appointmentDate: reschedDate,
            appointmentTime: normalizedTime,
            doctorNationalId: reschedDoctorId || null,
            reason: reschedReason.trim() || null,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setStatusMsg(`Appointment #${reschedTarget.appointmentId} rescheduled.`);
        setReschedTarget(null);
        triggerReload();
      } else {
        setModalErr(await extractApiError(res, 'Unable to reschedule appointment.'));
      }
    } catch {
      setModalErr('Connection interrupted.');
    } finally {
      setReschedSaving(false);
    }
  };

  const handleAppointmentAction = async (appointmentId: number, action: 'check-in' | 'cancel') => {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/appointments/${appointmentId}/${action}`,
        { method: 'PATCH' },
        accessToken,
      );
      if (res.ok) {
        setStatusMsg(
          action === 'check-in'
            ? `Appointment #${appointmentId} checked in.`
            : `Appointment #${appointmentId} cancelled.`,
        );
        triggerReload();
      } else {
        setErrorMsg(await extractApiError(res, `Unable to ${action} appointment.`));
      }
    } catch {
      setErrorMsg('Connection interrupted.');
    }
  };

  const handleOrderStatus = async (recordId: string, orderNo: string, orderStatus: string) => {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/test-orders/${encodeURIComponent(recordId)}/${encodeURIComponent(orderNo)}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orderStatus }),
        },
        accessToken,
      );
      if (res.ok) {
        setStatusMsg(`Order ${orderNo} updated to ${orderStatus}.`);
        triggerReload();
      } else {
        setErrorMsg(await extractApiError(res, 'Unable to update lab order status.'));
      }
    } catch {
      setErrorMsg('Connection interrupted.');
    }
  };

  const handleUploadResult = async (e: FormEvent) => {
    e.preventDefault();
    if (!resultTarget || uploadingResult) return;
    setStatusMsg(null);
    setErrorMsg(null);
    setModalErr(null);

    if (!resultValue.trim()) {
      setModalErr('Result value is required.');
      return;
    }

    setUploadingResult(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/test-orders/${encodeURIComponent(resultTarget.recordId)}/${encodeURIComponent(resultTarget.orderNo)}/result`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            resultValue: resultValue.trim(),
            resultNotes: resultNotes.trim() || null,
            orderStatus: 'Completed',
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setResultTarget(null);
        setResultValue('');
        setResultNotes('');
        setStatusMsg('Lab result uploaded and marked completed.');
        triggerReload();
      } else {
        setModalErr(await extractApiError(res, 'Unable to upload lab result.'));
      }
    } catch {
      setModalErr('Connection interrupted.');
    } finally {
      setUploadingResult(false);
    }
  };

  const handleDispense = async (rx: StaffActivePrescriptionItem) => {
    const key = `${rx.recordId}:${rx.prescriptionNo}`;
    if (!allergyChecks[key]) {
      setErrorMsg('Please confirm allergy verification before dispensing.');
      return;
    }
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/prescriptions/${encodeURIComponent(rx.recordId)}/${encodeURIComponent(rx.prescriptionNo)}/dispense`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ allergiesVerified: true }),
        },
        accessToken,
      );
      if (res.ok) {
        setStatusMsg(`Prescription ${rx.prescriptionNo} dispensed.`);
        triggerReload();
      } else {
        setErrorMsg(await extractApiError(res, 'Unable to dispense prescription.'));
      }
    } catch {
      setErrorMsg('Connection interrupted.');
    }
  };

  const handlePrescriptionStatus = async (rx: StaffActivePrescriptionItem, rxStatus: string) => {
    const key = `${rx.recordId}:${rx.prescriptionNo}`;
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/prescriptions/${encodeURIComponent(rx.recordId)}/${encodeURIComponent(rx.prescriptionNo)}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rxStatus,
            allergiesVerified: Boolean(allergyChecks[key]),
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setStatusMsg(`Prescription ${rx.prescriptionNo} updated to ${rxStatus}.`);
        triggerReload();
      } else {
        setErrorMsg(await extractApiError(res, 'Unable to update prescription status.'));
      }
    } catch {
      setErrorMsg('Connection interrupted.');
    }
  };

  const handleRecordVitals = async (e: FormEvent) => {
    e.preventDefault();
    if (vsSaving) return;
    setStatusMsg(null);
    setErrorMsg(null);

    if (!vsPatientId.trim()) {
      setErrorMsg('Patient National ID is required.');
      return;
    }

    const payload: Record<string, unknown> = {
      patientNationalId: vsPatientId.trim(),
    };
    if (vsBp.trim()) payload.bloodPressure = vsBp.trim();
    if (vsHr.trim()) payload.heartRate = Number(vsHr.trim());
    if (vsSpo2.trim()) payload.oxygenSaturation = Number(vsSpo2.trim());
    if (vsTemp.trim()) payload.temperature = Number(vsTemp.trim());
    if (vsWeight.trim()) payload.weight = Number(vsWeight.trim());

    if (Object.keys(payload).length === 1) {
      setErrorMsg('Enter at least one vital sign measurement.');
      return;
    }

    setVsSaving(true);
    try {
      const res = await fetchWithAuth(
        '/api/v1/staff/vital-signs',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        accessToken,
      );
      if (res.ok) {
        setVsBp('');
        setVsHr('');
        setVsSpo2('');
        setVsTemp('');
        setVsWeight('');
        setStatusMsg(`Vital signs recorded for ${vsPatientId.trim()}.`);
      } else {
        setErrorMsg(await extractApiError(res, 'Unable to record vital signs.'));
      }
    } catch {
      setErrorMsg('Connection interrupted.');
    } finally {
      setVsSaving(false);
    }
  };

  const handleAssignBed = async (admissionId: string) => {
    const rawBed = bedInputs[admissionId]?.trim() ?? '';
    const roomBedNo = Number(rawBed);
    if (!Number.isInteger(roomBedNo) || roomBedNo < 1) {
      setErrorMsg('Select or enter a valid bed number.');
      return;
    }
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/admissions/${encodeURIComponent(admissionId)}/bed`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomBedNo }),
        },
        accessToken,
      );
      if (res.ok) {
        setStatusMsg(`Assigned bed #${roomBedNo} to admission ${admissionId}.`);
        triggerReload();
      } else {
        setErrorMsg(await extractApiError(res, 'Unable to assign bed.'));
      }
    } catch {
      setErrorMsg('Connection interrupted.');
    }
  };

  const handleTransferBed = async (e: FormEvent) => {
    e.preventDefault();
    if (!transferTarget || transferSaving) return;
    const roomBedNo = Number(transferBedNo);
    if (!Number.isInteger(roomBedNo) || roomBedNo < 1) {
      setErrorMsg('Enter a valid destination bed number (>= 1).');
      return;
    }
    setStatusMsg(null);
    setErrorMsg(null);
    setTransferSaving(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/admissions/${encodeURIComponent(transferTarget.admissionId)}/bed`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomBedNo }),
        },
        accessToken,
      );
      if (res.ok) {
        setStatusMsg(`Admission ${transferTarget.admissionId} moved to bed #${roomBedNo}.`);
        setTransferTarget(null);
        setTransferBedNo('');
        triggerReload();
      } else {
        setModalErr(await extractApiError(res, 'Unable to transfer bed.'));
      }
    } catch {
      setModalErr('Connection interrupted.');
    } finally {
      setTransferSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <StaffProfilePanel accessToken={accessToken} />

      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3">
        {(
          [
            { id: 'appointments', label: 'Appointments Desk' },
            { id: 'patients', label: 'Patient Registry' },
            { id: 'clinical', label: 'Vitals, Beds & Admissions' },
            { id: 'lab', label: 'Lab Orders' },
            { id: 'pharmacy', label: 'Pharmacy Queue' },
            { id: 'wearables', label: 'Wearables & Telemetry' },
            { id: 'emergency', label: 'Emergency & Dispatch' },
            { id: 'billing', label: 'Billing & Invoices' },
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
            <input
              type="search"
              value={apptSearch}
              onChange={(e) => setApptSearch(e.target.value)}
              placeholder="Search patient, doctor, or reason…"
              className="field-input max-w-sm"
            />
            <button
              type="button"
              onClick={() => {
                setBookDoctorId(doctors[0]?.nationalId ?? '');
                setShowBookModal(true);
              }}
              className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
            >
              + Book Appointment
            </button>
          </div>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
            {loading ? (
              <p className="text-sm text-[var(--ink-muted)]">Loading appointments…</p>
            ) : appointments.length === 0 ? (
              <p className="text-sm text-[var(--ink-muted)]">No appointments found.</p>
            ) : (
              <ul className="space-y-2.5">
                {appointments.map((appt) => {
                  const statusLower = appt.apptStatus.toLowerCase();
                  const canCheckIn = statusLower === 'scheduled';
                  const canReschedule = statusLower === 'scheduled';
                  const canCancel = statusLower === 'scheduled' || statusLower === 'checked-in';
                  return (
                    <li
                      key={appt.appointmentId}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-4 text-xs"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[var(--ink-primary)]">
                          {appt.patientName} → {appt.doctorName}
                        </p>
                        <p className="text-[var(--ink-muted)]">
                          {appt.doctorSpecialization}
                          {appt.deptName ? ` · ${appt.deptName}` : ''} · {appt.reason}
                        </p>
                        <p className="tabular-nums mt-0.5 font-medium text-[var(--ink-primary)]">
                          {appt.appointmentDate} · {appt.appointmentTime.slice(0, 5)} ·{' '}
                          <span className="text-[var(--brand-primary)]">{appt.apptStatus}</span>
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {canCheckIn && (
                          <button
                            type="button"
                            onClick={() => void handleAppointmentAction(appt.appointmentId, 'check-in')}
                            className="rounded-full bg-[var(--brand-solid)] px-3.5 py-1.5 font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
                          >
                            Check In
                          </button>
                        )}
                        {canReschedule && (
                          <button
                            type="button"
                            onClick={() => {
                              setReschedTarget(appt);
                              setReschedDate(appt.appointmentDate);
                              setReschedTime(appt.appointmentTime.slice(0, 5));
                              setReschedDoctorId(appt.doctorNationalId);
                              setReschedReason(appt.reason);
                            }}
                            className="rounded-full border border-[var(--border-strong)] px-3.5 py-1.5 font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                          >
                            Reschedule
                          </button>
                        )}
                        {canCancel && (
                          <button
                            type="button"
                            onClick={() => void handleAppointmentAction(appt.appointmentId, 'cancel')}
                            className="rounded-full border border-[var(--status-error)] px-3.5 py-1.5 font-semibold text-[var(--status-error)] hover:bg-[var(--status-error-surface)]"
                          >
                            Cancel
                          </button>
                        )}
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
        <StaffPatientsTab
          accessToken={accessToken}
          onStatus={setStatus}
          onError={setError}
        />
      )}

      {tab === 'lab' && (
        <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-bold text-[var(--ink-primary)]">
              Diagnostic Lab Orders ({testOrders.length})
            </h3>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setLabMode('pending')}
                className={`rounded-full px-3.5 py-1.5 font-semibold ${
                  labMode === 'pending'
                    ? 'bg-[var(--brand-solid)] text-[var(--brand-solid-ink)]'
                    : 'border border-[var(--border-strong)]'
                }`}
              >
                Pending Pipeline
              </button>
              <button
                type="button"
                onClick={() => setLabMode('all')}
                className={`rounded-full px-3.5 py-1.5 font-semibold ${
                  labMode === 'all'
                    ? 'bg-[var(--brand-solid)] text-[var(--brand-solid-ink)]'
                    : 'border border-[var(--border-strong)]'
                }`}
              >
                All / Filter by Status
              </button>
              {labMode === 'all' && (
                <select
                  aria-label="Filter lab orders by status"
                  value={labStatusFilter}
                  onChange={(e) => setLabStatusFilter(e.target.value)}
                  className="field-input !min-h-9 !w-auto !py-1.5 text-xs"
                >
                  <option value="">All Statuses</option>
                  {TEST_ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              )}
              <input
                type="search"
                value={labPatientFilter}
                onChange={(e) => setLabPatientFilter(e.target.value)}
                placeholder="Filter by Patient ID…"
                className="field-input !min-h-9 !w-44 !py-1.5 text-xs"
              />
            </div>
          </div>

          {loading ? (
            <p className="text-sm text-[var(--ink-muted)]">Loading lab queue…</p>
          ) : testOrders.length === 0 ? (
            <p className="text-sm text-[var(--ink-muted)]">No lab orders match this filter.</p>
          ) : (
            <ul className="space-y-3">
              {testOrders.map((ord) => (
                <li
                  key={`${ord.recordId}-${ord.orderNo}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-4 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      {ord.testName} ({ord.orderNo}) ·{' '}
                      <span className="text-xs font-semibold text-[var(--brand-primary)]">
                        {ord.orderStatus}
                      </span>
                    </p>
                    <p className="text-[var(--ink-muted)]">
                      Patient: {ord.patientName} ({ord.patientNationalId}) · Ordered by:{' '}
                      {ord.orderingDoctorName}
                    </p>
                    <p className="text-[var(--ink-muted)]">
                      Sample: {ord.sampleType} · Normal: {ord.normalRange}
                    </p>
                    {ord.resultValue && (
                      <p className="font-medium text-[var(--ink-primary)]">
                        Result: {ord.resultValue}
                        {ord.resultNotes ? ` — ${ord.resultNotes}` : ''}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Status for order ${ord.orderNo}`}
                      value={ord.orderStatus}
                      onChange={(e) =>
                        void handleOrderStatus(ord.recordId, ord.orderNo, e.target.value)
                      }
                      className="field-input !min-h-9 !w-auto !py-1.5 text-xs"
                    >
                      {TEST_ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setResultTarget(ord);
                        setResultValue(ord.resultValue ?? '');
                        setResultNotes(ord.resultNotes ?? '');
                      }}
                      className="rounded-full bg-[var(--brand-solid)] px-3.5 py-1.5 font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
                    >
                      {ord.resultValue ? 'Edit Result' : 'Upload Result'}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === 'pharmacy' && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
          <h3 className="mb-4 text-sm font-bold text-[var(--ink-primary)]">
            Active Prescriptions Queue ({prescriptions.length})
          </h3>
          {loading ? (
            <p className="text-sm text-[var(--ink-muted)]">Loading pharmacy queue…</p>
          ) : prescriptions.length === 0 ? (
            <p className="text-sm text-[var(--ink-muted)]">No active prescriptions in queue.</p>
          ) : (
            <ul className="space-y-3">
              {prescriptions.map((rx) => {
                const key = `${rx.recordId}:${rx.prescriptionNo}`;
                return (
                  <li
                    key={key}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-4 text-xs"
                  >
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-[var(--ink-primary)]">
                        {rx.medicationName} × {rx.quantity} ({rx.prescriptionNo}) ·{' '}
                        <span className="text-xs font-semibold text-[var(--brand-primary)]">
                          {rx.rxStatus}
                        </span>
                      </p>
                      <p className="text-[var(--ink-muted)]">
                        Patient: {rx.patientName} ({rx.patientNationalId}) · Dr. {rx.prescribingDoctorName} ·{' '}
                        {rx.dosage} · {rx.frequency} · {rx.duration}
                      </p>
                      <p
                        className={
                          rx.patientAllergies.length > 0
                            ? 'font-semibold text-[var(--status-error)]'
                            : 'text-[var(--ink-muted)]'
                        }
                      >
                        Allergies:{' '}
                        {rx.patientAllergies.length > 0
                          ? rx.patientAllergies.join(', ')
                          : 'None recorded'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <select
                        aria-label={`Prescription status for ${rx.prescriptionNo}`}
                        value={rx.rxStatus}
                        onChange={(e) => void handlePrescriptionStatus(rx, e.target.value)}
                        className="field-input !min-h-9 !w-auto !py-1.5 text-xs"
                      >
                        {RX_EDITABLE_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <label className="flex items-center gap-1.5 text-xs font-medium">
                        <input
                          type="checkbox"
                          checked={Boolean(allergyChecks[key])}
                          onChange={(e) =>
                            setAllergyChecks((prev) => ({ ...prev, [key]: e.target.checked }))
                          }
                        />
                        Allergies verified
                      </label>
                      <button
                        type="button"
                        onClick={() => void handleDispense(rx)}
                        className="rounded-full bg-[var(--brand-solid)] px-4 py-1.5 font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
                      >
                        Dispense
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {tab === 'clinical' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <form
              onSubmit={(e) => void handleRecordVitals(e)}
              className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]"
            >
              <h3 className="text-sm font-bold text-[var(--ink-primary)]">Record Vital Signs</h3>
              <input
                type="text"
                required
                value={vsPatientId}
                onChange={(e) => setVsPatientId(e.target.value)}
                placeholder="Patient National ID *"
                className="field-input"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={vsBp}
                  onChange={(e) => setVsBp(e.target.value)}
                  placeholder="Blood Pressure (e.g. 120/80)"
                  className="field-input"
                />
                <input
                  type="number"
                  min={20}
                  max={300}
                  value={vsHr}
                  onChange={(e) => setVsHr(e.target.value)}
                  placeholder="Heart Rate (bpm)"
                  className="field-input"
                />
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  max={100}
                  value={vsSpo2}
                  onChange={(e) => setVsSpo2(e.target.value)}
                  placeholder="SpO2 (%)"
                  className="field-input"
                />
                <input
                  type="number"
                  step="0.1"
                  min={25}
                  max={46}
                  value={vsTemp}
                  onChange={(e) => setVsTemp(e.target.value)}
                  placeholder="Temp (°C)"
                  className="field-input"
                />
                <input
                  type="number"
                  step="0.1"
                  min={0.1}
                  max={500}
                  value={vsWeight}
                  onChange={(e) => setVsWeight(e.target.value)}
                  placeholder="Weight (kg)"
                  className="field-input"
                />
              </div>
              <button
                type="submit"
                disabled={vsSaving}
                className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
              >
                {vsSaving ? 'Saving…' : 'Save Vital Signs'}
              </button>
            </form>

            <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
              <h3 className="text-sm font-bold text-[var(--ink-primary)]">
                Bed Availability (Beds 1–50)
              </h3>
              {loading || !bedData ? (
                <p className="text-xs text-[var(--ink-muted)]">Loading bed status…</p>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3 text-center">
                    <div className="rounded-xl bg-[var(--surface-subtle)] p-3">
                      <p className="text-xs text-[var(--ink-muted)]">Available</p>
                      <p className="tabular-nums text-2xl font-bold text-[var(--brand-primary)]">
                        {bedData.availableBedNumbersInRange.length}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[var(--surface-subtle)] p-3">
                      <p className="text-xs text-[var(--ink-muted)]">Occupied</p>
                      <p className="tabular-nums text-2xl font-bold text-[var(--ink-primary)]">
                        {bedData.occupiedBeds.length}
                      </p>
                    </div>
                  </div>

                  {bedData.admissionsAwaitingBed.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-[var(--ink-muted)]">
                        Admissions Awaiting Bed Assignment
                      </p>
                      {bedData.admissionsAwaitingBed.map((adm) => (
                        <div
                          key={adm.admissionId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-3 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-[var(--ink-primary)]">
                              {adm.patientName} ({adm.admissionId})
                            </p>
                            <p className="text-[var(--ink-muted)]">{adm.reason}</p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <select
                              value={bedInputs[adm.admissionId] ?? ''}
                              onChange={(e) =>
                                setBedInputs((p) => ({ ...p, [adm.admissionId]: e.target.value }))
                              }
                              className="field-input !min-h-8 !w-24 !py-1 text-xs"
                            >
                              <option value="">Bed #</option>
                              {bedData.availableBedNumbersInRange.slice(0, 30).map((b) => (
                                <option key={b} value={String(b)}>
                                  Bed {b}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => void handleAssignBed(adm.admissionId)}
                              className="rounded-full bg-[var(--brand-solid)] px-3 py-1 font-semibold text-[var(--brand-solid-ink)]"
                            >
                              Assign
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {bedData.occupiedBeds.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-semibold text-[var(--ink-muted)]">Occupied Beds</p>
                      <ul className="max-h-48 space-y-1.5 overflow-y-auto text-xs">
                        {bedData.occupiedBeds.map((bed) => (
                          <li
                            key={bed.admissionId}
                            className="flex justify-between rounded-lg bg-[var(--surface-subtle)] px-3 py-2"
                          >
                            <span className="font-semibold">Bed #{bed.roomBedNo}</span>
                            <span>
                              {bed.patientName} ({bed.admissionId})
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Admissions List + Bed Transfer (Staff 7) */}
          <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[var(--ink-primary)]">
                Inpatient Admissions ({admissions.length})
              </h3>
              <label className="flex items-center gap-1.5 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={activeAdmissionsOnly}
                  onChange={(e) => setActiveAdmissionsOnly(e.target.checked)}
                />
                Active admissions only
              </label>
            </div>

            {loading ? (
              <p className="text-xs text-[var(--ink-muted)]">Loading admissions…</p>
            ) : admissions.length === 0 ? (
              <p className="text-xs text-[var(--ink-muted)]">No admissions found.</p>
            ) : (
              <ul className="space-y-2.5">
                {admissions.map((adm) => {
                  const statusLower = adm.admissionStatus.toLowerCase();
                  const canTransfer =
                    !adm.dischargeDate &&
                    statusLower !== 'discharged' &&
                    statusLower !== 'cancelled';

                  return (
                    <li
                      key={adm.admissionId}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-4 text-xs"
                    >
                      <div className="space-y-0.5">
                        <p className="text-sm font-semibold text-[var(--ink-primary)]">
                          {adm.admissionId} — {adm.patientName} ({adm.patientNationalId})
                        </p>
                        <p className="text-[var(--ink-muted)]">
                          Admitting Dr: {adm.admittingDoctorName} · Reason: {adm.reason}
                        </p>
                        <p className="tabular-nums text-[var(--ink-muted)]">
                          Admitted {formatDateTimeShort(adm.admissionDate)} ({adm.lengthOfStayDays}{' '}
                          days) · Status:{' '}
                          <strong className="text-[var(--brand-primary)]">
                            {adm.admissionStatus}
                          </strong>{' '}
                          · Bed:{' '}
                          <strong className="text-[var(--ink-primary)]">
                            {adm.roomBedNo ? `#${adm.roomBedNo}` : 'Unassigned'}
                          </strong>
                        </p>
                      </div>
                      {canTransfer && (
                        <button
                          type="button"
                          onClick={() => {
                            setTransferTarget(adm);
                            setTransferBedNo(
                              bedData?.availableBedNumbersInRange[0]
                                ? String(bedData.availableBedNumbersInRange[0])
                                : adm.roomBedNo
                                  ? String(adm.roomBedNo)
                                  : '1',
                            );
                          }}
                          className="rounded-full border border-[var(--brand-primary)] px-3.5 py-1.5 font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                        >
                          {adm.roomBedNo ? 'Transfer Bed' : 'Assign Bed'}
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === 'wearables' && (
        <StaffWearablesTab
          accessToken={accessToken}
          onStatus={setStatus}
          onError={setError}
        />
      )}

      {tab === 'emergency' && (
        <StaffEmergencyTab
          accessToken={accessToken}
          doctors={doctors}
          onStatus={setStatus}
          onError={setError}
        />
      )}

      {tab === 'billing' && (
        <StaffBillingTab
          accessToken={accessToken}
          onStatus={setStatus}
          onError={setError}
        />
      )}

      {/* Book Appointment Modal */}
      {showBookModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowBookModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Book Outpatient Appointment
            </h2>
            {modalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {modalErr}
              </p>
            )}
            <form onSubmit={(e) => void handleBookAppointment(e)} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={bookPatientId}
                onChange={(e) => setBookPatientId(e.target.value)}
                placeholder="Patient National ID *"
                className="field-input"
              />
              <select
                required
                value={bookDoctorId}
                onChange={(e) => setBookDoctorId(e.target.value)}
                className="field-input"
              >
                <option value="">Select doctor…</option>
                {doctors.map((d) => (
                  <option key={d.nationalId} value={d.nationalId}>
                    {d.fullName} — {d.specialization}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  required
                  min={todayIso()}
                  value={bookDate}
                  onChange={(e) => setBookDate(e.target.value)}
                  className="field-input"
                />
                <input
                  type="time"
                  required
                  value={bookTime}
                  onChange={(e) => setBookTime(e.target.value)}
                  className="field-input"
                />
              </div>
              <input
                type="text"
                required
                value={bookReason}
                onChange={(e) => setBookReason(e.target.value)}
                placeholder="Reason for visit *"
                className="field-input"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBookModal(false)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bookingAppt}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 text-xs font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {bookingAppt ? 'Booking…' : 'Confirm Booking'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reschedule Appointment Modal (Staff 6) */}
      {reschedTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setReschedTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Reschedule Appointment #{reschedTarget.appointmentId}
            </h2>
            {modalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {modalErr}
              </p>
            )}
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Patient: {reschedTarget.patientName} ({reschedTarget.patientNationalId})
            </p>
            <form onSubmit={(e) => void handleRescheduleAppointment(e)} className="mt-4 space-y-3">
              <select
                value={reschedDoctorId}
                onChange={(e) => setReschedDoctorId(e.target.value)}
                className="field-input"
              >
                <option value="">Keep current doctor ({reschedTarget.doctorName})</option>
                {doctors.map((d) => (
                  <option key={d.nationalId} value={d.nationalId}>
                    {d.fullName} — {d.specialization}
                  </option>
                ))}
              </select>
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
                value={reschedReason}
                onChange={(e) => setReschedReason(e.target.value)}
                placeholder="Reason for visit"
                className="field-input"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReschedTarget(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reschedSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 text-xs font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {reschedSaving ? 'Rescheduling…' : 'Save Schedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload Lab Result Modal */}
      {resultTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setResultTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Upload Lab Result — {resultTarget.testName}
            </h2>
            {modalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {modalErr}
              </p>
            )}
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Normal range: {resultTarget.normalRange}
            </p>
            <form onSubmit={(e) => void handleUploadResult(e)} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={resultValue}
                onChange={(e) => setResultValue(e.target.value)}
                placeholder="Result value *"
                className="field-input"
              />
              <textarea
                rows={2}
                value={resultNotes}
                onChange={(e) => setResultNotes(e.target.value)}
                placeholder="Result notes (optional)"
                className="field-input min-h-[64px] py-2"
              />
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResultTarget(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingResult}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 text-xs font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {uploadingResult ? 'Uploading…' : 'Save & Complete'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Transfer Bed Modal (Staff 7) */}
      {transferTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setTransferTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              {transferTarget.roomBedNo ? 'Transfer Bed' : 'Assign Bed'} — {transferTarget.admissionId}
            </h2>
            {modalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {modalErr}
              </p>
            )}
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Patient: {transferTarget.patientName} · Current Bed:{' '}
              {transferTarget.roomBedNo ? `#${transferTarget.roomBedNo}` : 'Unassigned'}
            </p>
            <form onSubmit={(e) => void handleTransferBed(e)} className="mt-4 space-y-3 text-xs">
              {bedData && bedData.availableBedNumbersInRange.length > 0 && (
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ink-muted)]">
                    Quick-pick Available Bed
                  </label>
                  <select
                    value={transferBedNo}
                    onChange={(e) => setTransferBedNo(e.target.value)}
                    className="field-input"
                  >
                    <option value="">Select available bed…</option>
                    {bedData.availableBedNumbersInRange.map((b) => (
                      <option key={b} value={String(b)}>
                        Bed #{b}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="mb-1 block text-[11px] text-[var(--ink-muted)]">
                  Target Room/Bed Number *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={transferBedNo}
                  onChange={(e) => setTransferBedNo(e.target.value)}
                  placeholder="Bed #"
                  className="field-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTransferTarget(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={transferSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {transferSaving ? 'Updating…' : 'Confirm Bed Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
