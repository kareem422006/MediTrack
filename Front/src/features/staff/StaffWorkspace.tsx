import { useEffect, useState, type FormEvent } from 'react';
import { extractApiError, fetchWithAuth } from '../auth/authSession';
import type { PublicDoctor } from '../doctors/doctorsApi';

export interface StaffWorkspaceProps {
  accessToken: string;
}

type StaffTab = 'appointments' | 'lab' | 'pharmacy' | 'clinical' | 'billing';

interface StaffAppointmentItem {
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
  deptName?: string | null;
}

interface StaffTestOrderItem {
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
}

interface StaffActivePrescriptionItem {
  prescriptionNo: string;
  recordId: string;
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
}

interface BedAvailabilityData {
  occupiedBeds: Array<{
    roomBedNo: number;
    admissionId: string;
    patientNationalId: string;
    patientName: string;
    admissionStatus: string;
  }>;
  availableBedNumbersInRange: number[];
  admissionsAwaitingBed: Array<{
    admissionId: string;
    patientNationalId: string;
    patientName: string;
    reason: string;
  }>;
}

interface StaffInvoiceItem {
  invoiceId: string;
  invoiceStatus: string;
  issueDate: string;
  patientNationalId: string;
  patientName: string;
  companyName?: string | null;
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  paymentMethod?: string | null;
}

const TEST_ORDER_STATUSES = [
  'Pending',
  'Sample Collected',
  'In Progress',
  'Completed',
] as const;

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function StaffWorkspace({ accessToken }: StaffWorkspaceProps) {
  const [tab, setTab] = useState<StaffTab>('appointments');
  const [apptSearch, setApptSearch] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const [appointments, setAppointments] = useState<StaffAppointmentItem[]>([]);
  const [doctors, setDoctors] = useState<PublicDoctor[]>([]);
  const [testOrders, setTestOrders] = useState<StaffTestOrderItem[]>([]);
  const [prescriptions, setPrescriptions] = useState<StaffActivePrescriptionItem[]>([]);
  const [bedData, setBedData] = useState<BedAvailabilityData | null>(null);
  const [invoices, setInvoices] = useState<StaffInvoiceItem[]>([]);

  const [fetchedKey, setFetchedKey] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Book appointment modal
  const [showBookModal, setShowBookModal] = useState(false);
  const [bookPatientId, setBookPatientId] = useState('');
  const [bookDoctorId, setBookDoctorId] = useState('');
  const [bookDate, setBookDate] = useState(todayIso);
  const [bookTime, setBookTime] = useState('10:00');
  const [bookReason, setBookReason] = useState('');
  const [bookingAppt, setBookingAppt] = useState(false);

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

  // Bed assignment input per admissionId
  const [bedInputs, setBedInputs] = useState<Record<string, string>>({});

  // Generate insured invoice form
  const [genPatientId, setGenPatientId] = useState('');
  const [generatingInv, setGeneratingInv] = useState(false);

  // In-person payment method per invoiceId
  const [payMethods, setPayMethods] = useState<Record<string, string>>({});

  const requestKey = `${tab}|${apptSearch.trim()}|${refreshTick}`;
  const loading = fetchedKey !== requestKey;

  const triggerReload = () => setRefreshTick((t) => t + 1);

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
            const payload = (await apRes.json()) as { items?: StaffAppointmentItem[] };
            setAppointments(Array.isArray(payload.items) ? payload.items : []);
          }
          if (docRes.ok && !controller.signal.aborted) {
            const list = (await docRes.json()) as PublicDoctor[];
            setDoctors(Array.isArray(list) ? list : []);
          }
        } else if (tab === 'lab') {
          const res = await fetchWithAuth(
            '/api/v1/staff/test-orders/pending',
            { signal: controller.signal },
            accessToken,
          );
          if (res.ok && !controller.signal.aborted) {
            const list = (await res.json()) as StaffTestOrderItem[];
            setTestOrders(Array.isArray(list) ? list : []);
          }
        } else if (tab === 'pharmacy') {
          const res = await fetchWithAuth(
            '/api/v1/staff/prescriptions/active',
            { signal: controller.signal },
            accessToken,
          );
          if (res.ok && !controller.signal.aborted) {
            const list = (await res.json()) as StaffActivePrescriptionItem[];
            setPrescriptions(Array.isArray(list) ? list : []);
          }
        } else if (tab === 'clinical') {
          const res = await fetchWithAuth(
            '/api/v1/staff/beds/availability?fromBed=1&toBed=50',
            { signal: controller.signal },
            accessToken,
          );
          if (res.ok && !controller.signal.aborted) {
            setBedData((await res.json()) as BedAvailabilityData);
          }
        } else if (tab === 'billing') {
          const res = await fetchWithAuth(
            '/api/v1/staff/invoices',
            { signal: controller.signal },
            accessToken,
          );
          if (res.ok && !controller.signal.aborted) {
            const list = (await res.json()) as StaffInvoiceItem[];
            setInvoices(Array.isArray(list) ? list : []);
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
  }, [accessToken, apptSearch, requestKey, tab]);

  const handleBookAppointment = async (e: FormEvent) => {
    e.preventDefault();
    if (bookingAppt) return;
    setStatusMsg(null);
    setErrorMsg(null);

    if (!bookPatientId.trim() || !bookDoctorId || !bookDate || !bookTime || !bookReason.trim()) {
      setErrorMsg('All booking fields are required.');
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
        setErrorMsg(await extractApiError(res, 'Unable to book appointment.'));
      }
    } catch {
      setErrorMsg('Connection interrupted.');
    } finally {
      setBookingAppt(false);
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

    if (!resultValue.trim()) {
      setErrorMsg('Result value is required.');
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
        setErrorMsg(await extractApiError(res, 'Unable to upload lab result.'));
      }
    } catch {
      setErrorMsg('Connection interrupted.');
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

  const handleGenerateInsuredInvoice = async (e: FormEvent) => {
    e.preventDefault();
    if (generatingInv) return;
    setStatusMsg(null);
    setErrorMsg(null);
    if (!genPatientId.trim()) {
      setErrorMsg('Patient National ID is required.');
      return;
    }
    setGeneratingInv(true);
    try {
      const res = await fetchWithAuth(
        '/api/v1/staff/invoices/generate-insured',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ patientNationalId: genPatientId.trim() }),
        },
        accessToken,
      );
      if (res.ok) {
        setGenPatientId('');
        setStatusMsg('Insured invoice generated.');
        triggerReload();
      } else {
        setErrorMsg(await extractApiError(res, 'Unable to generate invoice.'));
      }
    } catch {
      setErrorMsg('Connection interrupted.');
    } finally {
      setGeneratingInv(false);
    }
  };

  const handleRecordPayment = async (invoiceId: string) => {
    setStatusMsg(null);
    setErrorMsg(null);
    const paymentMethod = payMethods[invoiceId] || 'Cash';
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/invoices/${encodeURIComponent(invoiceId)}/pay`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paymentMethod }),
        },
        accessToken,
      );
      if (res.ok) {
        setStatusMsg(`Invoice ${invoiceId} paid via ${paymentMethod}.`);
        triggerReload();
      } else {
        setErrorMsg(await extractApiError(res, 'Unable to record payment.'));
      }
    } catch {
      setErrorMsg('Connection interrupted.');
    }
  };

  const handleCancelInvoice = async (invoiceId: string) => {
    setStatusMsg(null);
    setErrorMsg(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/invoices/${encodeURIComponent(invoiceId)}/cancel`,
        { method: 'POST' },
        accessToken,
      );
      if (res.ok) {
        setStatusMsg(`Invoice ${invoiceId} cancelled.`);
        triggerReload();
      } else {
        setErrorMsg(await extractApiError(res, 'Unable to cancel invoice.'));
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
            { id: 'appointments', label: 'Appointments Desk' },
            { id: 'lab', label: 'Pending Lab Orders' },
            { id: 'pharmacy', label: 'Pharmacy Queue' },
            { id: 'clinical', label: 'Vitals & Beds' },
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

      {tab === 'lab' && (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
          <h3 className="mb-4 text-sm font-bold text-[var(--ink-primary)]">
            Pending Diagnostic Lab Orders
          </h3>
          {loading ? (
            <p className="text-sm text-[var(--ink-muted)]">Loading lab queue…</p>
          ) : testOrders.length === 0 ? (
            <p className="text-sm text-[var(--ink-muted)]">No pending lab orders.</p>
          ) : (
            <ul className="space-y-3">
              {testOrders.map((ord) => (
                <li
                  key={`${ord.recordId}-${ord.orderNo}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-4 text-xs"
                >
                  <div>
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      {ord.testName} ({ord.orderNo})
                    </p>
                    <p className="text-[var(--ink-muted)]">
                      Patient: {ord.patientName} ({ord.patientNationalId}) · Ordered by:{' '}
                      {ord.orderingDoctorName}
                    </p>
                    <p className="text-[var(--ink-muted)]">
                      Sample: {ord.sampleType} · Normal: {ord.normalRange}
                    </p>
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
                      Upload Result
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
            Active Prescriptions Ready to Dispense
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
                        {rx.medicationName} × {rx.quantity} ({rx.prescriptionNo})
                      </p>
                      <p className="text-[var(--ink-muted)]">
                        Patient: {rx.patientName} · Dr. {rx.prescribingDoctorName} · {rx.dosage} ·{' '}
                        {rx.frequency} · {rx.duration}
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
                            {bedData.availableBedNumbersInRange.slice(0, 20).map((b) => (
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
      )}

      {tab === 'billing' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => void handleGenerateInsuredInvoice(e)}
            className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]"
          >
            <input
              type="text"
              value={genPatientId}
              onChange={(e) => setGenPatientId(e.target.value)}
              placeholder="Patient National ID for auto-insured invoice…"
              className="field-input flex-1 min-w-[220px]"
            />
            <button
              type="submit"
              disabled={generatingInv}
              className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
            >
              {generatingInv ? 'Generating…' : 'Generate Insured Invoice'}
            </button>
          </form>

          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
            <h3 className="mb-4 text-sm font-bold text-[var(--ink-primary)]">Invoices</h3>
            {loading ? (
              <p className="text-sm text-[var(--ink-muted)]">Loading invoices…</p>
            ) : invoices.length === 0 ? (
              <p className="text-sm text-[var(--ink-muted)]">No invoices found.</p>
            ) : (
              <ul className="space-y-2.5">
                {invoices.map((inv) => {
                  const statusLower = inv.invoiceStatus.toLowerCase();
                  const payable = statusLower !== 'paid' && statusLower !== 'settled' && statusLower !== 'cancelled';
                  return (
                    <li
                      key={inv.invoiceId}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-4 text-xs"
                    >
                      <div>
                        <p className="text-sm font-semibold text-[var(--ink-primary)]">
                          {inv.invoiceId} — {inv.patientName} ({inv.patientNationalId})
                        </p>
                        <p className="tabular-nums text-[var(--ink-muted)]">
                          Issued {inv.issueDate.slice(0, 10)} · Total: {inv.totalAmount} EGP
                          {inv.discountAmount > 0 ? ` (Discount: ${inv.discountAmount} EGP)` : ''} ·{' '}
                          <span className="font-semibold text-[var(--brand-primary)]">
                            {inv.invoiceStatus}
                          </span>
                        </p>
                      </div>
                      {payable && (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label={`Payment method for ${inv.invoiceId}`}
                            value={payMethods[inv.invoiceId] ?? 'Cash'}
                            onChange={(e) =>
                              setPayMethods((p) => ({ ...p, [inv.invoiceId]: e.target.value }))
                            }
                            className="field-input !min-h-8 !w-auto !py-1 text-xs"
                          >
                            <option value="Cash">Cash</option>
                            <option value="Card">Card</option>
                            <option value="Insurance">Insurance</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => void handleRecordPayment(inv.invoiceId)}
                            className="rounded-full bg-[var(--brand-solid)] px-3.5 py-1.5 font-semibold text-[var(--brand-solid-ink)]"
                          >
                            Record Pay
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCancelInvoice(inv.invoiceId)}
                            className="rounded-full border border-[var(--status-error)] px-3 py-1.5 font-semibold text-[var(--status-error)]"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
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
    </div>
  );
}
