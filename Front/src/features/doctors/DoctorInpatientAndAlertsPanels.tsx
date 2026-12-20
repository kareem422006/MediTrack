import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { extractApiError, fetchWithAuth, unwrapApiData } from '../auth/authSession';
import {
  normalizeTimeWithSeconds,
  todayIso,
  type AmbulanceDispatchDto,
  type ClinicalAlertItem,
  type DoctorAdmissionItem,
  type DoctorOperatingRoomDto,
  type DoctorSurgeryItem,
  type EmergencyAdmissionResultDto,
  type FollowUpCareResultDto,
} from './doctorWorkspaceTypes';

const SURGERY_STATUSES = ['Scheduled', 'In Progress', 'Completed', 'Cancelled'] as const;
const ADMISSION_STATUSES = ['Admitted', 'Under Observation', 'ICU', 'Stable'] as const;
const ALERT_STATUSES = [
  'Open',
  'Active',
  'Acknowledged',
  'UnderReview',
  'Escalated',
  'Resolved',
  'Dismissed',
] as const;

export function DoctorInpatientPanel({
  accessToken,
  admissions,
  surgeries,
  loading,
  activeOnlyAdmissions,
  onToggleActiveOnlyAdmissions,
  surgeryStatusFilter,
  onSurgeryStatusFilterChange,
  onReload,
  onStatus,
  onError,
}: {
  accessToken: string;
  admissions: DoctorAdmissionItem[];
  surgeries: DoctorSurgeryItem[];
  loading: boolean;
  activeOnlyAdmissions: boolean;
  onToggleActiveOnlyAdmissions: (next: boolean) => void;
  surgeryStatusFilter: string;
  onSurgeryStatusFilterChange: (next: string) => void;
  onReload: () => void;
  onStatus: (msg: string | null) => void;
  onError: (msg: string | null) => void;
}) {
  // Admit modal + ambulance dispatches
  const [showAdmitModal, setShowAdmitModal] = useState(false);
  const [dispatches, setDispatches] = useState<AmbulanceDispatchDto[]>([]);
  const [selectedDispatchId, setSelectedDispatchId] = useState('');
  const [admitPatientId, setAdmitPatientId] = useState('');
  const [admitBedNo, setAdmitBedNo] = useState('');
  const [admitStatus, setAdmitStatus] = useState('Admitted');
  const [admitReason, setAdmitReason] = useState('');
  const [admitSaving, setAdmitSaving] = useState(false);
  const [admitModalErr, setAdmitModalErr] = useState<string | null>(null);

  // Update / Bed transfer modal
  const [transferAdm, setTransferAdm] = useState<DoctorAdmissionItem | null>(null);
  const [transferStatus, setTransferStatus] = useState('Admitted');
  const [transferBedNo, setTransferBedNo] = useState('');
  const [transferSaving, setTransferSaving] = useState(false);
  const [transferModalErr, setTransferModalErr] = useState<string | null>(null);

  // Discharge modal
  const [dischargeAdm, setDischargeAdm] = useState<DoctorAdmissionItem | null>(null);
  const [dischargeDate, setDischargeDate] = useState(todayIso);
  const [discharging, setDischarging] = useState(false);
  const [dischargeModalErr, setDischargeModalErr] = useState<string | null>(null);

  // Book / Reschedule Surgery modal + Available OR lookup
  const [showBookSurgeryModal, setShowBookSurgeryModal] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<DoctorSurgeryItem | null>(null);
  const [surgPatientId, setSurgPatientId] = useState('');
  const [surgProcedure, setSurgProcedure] = useState('');
  const [surgDate, setSurgDate] = useState(todayIso);
  const [surgStart, setSurgStart] = useState('09:00');
  const [surgEnd, setSurgEnd] = useState('11:00');
  const [surgOrId, setSurgOrId] = useState('');
  const [availableOrs, setAvailableOrs] = useState<DoctorOperatingRoomDto[]>([]);
  const [loadingOrs, setLoadingOrs] = useState(false);
  const [orLookupErr, setOrLookupErr] = useState<string | null>(null);
  const [surgSaving, setSurgSaving] = useState(false);
  const [surgModalErr, setSurgModalErr] = useState<string | null>(null);

  const openAdmitModal = async () => {
    setSelectedDispatchId('');
    setAdmitPatientId('');
    setAdmitBedNo('');
    setAdmitStatus('Admitted');
    setAdmitReason('');
    setAdmitModalErr(null);
    setShowAdmitModal(true);
    try {
      const res = await fetchWithAuth(
        '/api/v1/doctor/ambulance-dispatches?onlyUnadmitted=true',
        {},
        accessToken,
      );
      if (res.ok) {
        const list = unwrapApiData<AmbulanceDispatchDto[]>(await res.json());
        setDispatches(Array.isArray(list) ? list : []);
      }
    } catch {
      setDispatches([]);
    }
  };

  const handleCreateAdmission = async (e: FormEvent) => {
    e.preventDefault();
    if (admitSaving) return;
    setAdmitModalErr(null);
    onStatus(null);
    onError(null);

    if (!admitPatientId.trim() || !admitReason.trim()) {
      setAdmitModalErr('Patient National ID and admission reason are required.');
      return;
    }

    const bedNum = admitBedNo.trim() ? Number(admitBedNo.trim()) : null;
    if (bedNum !== null && (!Number.isInteger(bedNum) || bedNum < 1)) {
      setAdmitModalErr('Room/bed number must be a positive integer.');
      return;
    }

    const dispatchId = selectedDispatchId ? Number(selectedDispatchId) : null;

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
            admissionStatus: admitStatus || 'Admitted',
            dispatchId,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        const created = unwrapApiData<DoctorAdmissionItem>(await res.json());
        setShowAdmitModal(false);
        onStatus(`Patient admitted (${created.admissionId}).`);
        onReload();
      } else {
        setAdmitModalErr(await extractApiError(res, 'Unable to create admission.'));
      }
    } catch {
      setAdmitModalErr('Connection interrupted while admitting patient.');
    } finally {
      setAdmitSaving(false);
    }
  };

  const openTransferModal = (adm: DoctorAdmissionItem) => {
    setTransferAdm(adm);
    setTransferStatus(adm.admissionStatus);
    setTransferBedNo(adm.roomBedNo != null ? String(adm.roomBedNo) : '');
    setTransferModalErr(null);
  };

  const handleUpdateAdmission = async (e: FormEvent) => {
    e.preventDefault();
    if (!transferAdm || transferSaving) return;
    setTransferModalErr(null);
    onStatus(null);
    onError(null);

    const bedNum = transferBedNo.trim() ? Number(transferBedNo.trim()) : null;
    if (bedNum !== null && (!Number.isInteger(bedNum) || bedNum < 1)) {
      setTransferModalErr('Room/bed number must be a positive integer.');
      return;
    }
    if (!transferStatus.trim() && bedNum === null) {
      setTransferModalErr('Provide an admission status and/or room/bed number.');
      return;
    }

    setTransferSaving(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/doctor/admissions/${encodeURIComponent(transferAdm.admissionId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            admissionStatus: transferStatus.trim() || null,
            roomBedNo: bedNum,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setTransferAdm(null);
        onStatus(`Admission ${transferAdm.admissionId} updated.`);
        onReload();
      } else {
        setTransferModalErr(await extractApiError(res, 'Unable to update admission.'));
      }
    } catch {
      setTransferModalErr('Connection interrupted.');
    } finally {
      setTransferSaving(false);
    }
  };

  const handleConfirmDischarge = async (e: FormEvent) => {
    e.preventDefault();
    if (!dischargeAdm || discharging) return;
    onStatus(null);
    onError(null);
    setDischargeModalErr(null);
    setDischarging(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/doctor/admissions/${encodeURIComponent(dischargeAdm.admissionId)}/discharge`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dischargeDate: dischargeDate || null }),
        },
        accessToken,
      );
      if (res.ok) {
        const updated = unwrapApiData<DoctorAdmissionItem>(await res.json());
        setDischargeAdm(null);
        onStatus(
          `Admission ${updated.admissionId} discharged on ${updated.dischargeDate ?? todayIso()} (${updated.lengthOfStayDays} days stay).`,
        );
        onReload();
      } else {
        setDischargeModalErr(await extractApiError(res, 'Unable to discharge admission.'));
      }
    } catch {
      setDischargeModalErr('Connection interrupted.');
    } finally {
      setDischarging(false);
    }
  };

  const lookupAvailableOrs = useCallback(
    async (dateVal: string, startVal: string, endVal: string) => {
      if (!dateVal || !startVal || !endVal || endVal <= startVal) {
        setOrLookupErr('Choose a valid date where end time is after start time.');
        setAvailableOrs([]);
        return;
      }
      setLoadingOrs(true);
      setOrLookupErr(null);
      try {
        const params = new URLSearchParams({
          surgeryDate: dateVal,
          startTime: normalizeTimeWithSeconds(startVal),
          endTime: normalizeTimeWithSeconds(endVal),
        });
        const res = await fetchWithAuth(
          `/api/v1/doctor/operating-rooms/available?${params.toString()}`,
          {},
          accessToken,
        );
        if (res.ok) {
          const list = unwrapApiData<DoctorOperatingRoomDto[]>(await res.json());
          const ors = Array.isArray(list) ? list : [];
          setAvailableOrs(ors);
          setSurgOrId((prev) => {
            if (prev && ors.some((o) => String(o.orId) === prev)) return prev;
            return ors[0] ? String(ors[0].orId) : '';
          });
        } else {
          setOrLookupErr(await extractApiError(res, 'Unable to check available ORs.'));
          setAvailableOrs([]);
        }
      } catch {
        setOrLookupErr('Connection interrupted while looking up available ORs.');
      } finally {
        setLoadingOrs(false);
      }
    },
    [accessToken],
  );

  const openBookSurgeryModal = () => {
    const d = todayIso();
    setRescheduleTarget(null);
    setSurgPatientId('');
    setSurgProcedure('');
    setSurgDate(d);
    setSurgStart('09:00');
    setSurgEnd('11:00');
    setSurgOrId('');
    setSurgModalErr(null);
    setShowBookSurgeryModal(true);
    void lookupAvailableOrs(d, '09:00', '11:00');
  };

  const openRescheduleSurgeryModal = (s: DoctorSurgeryItem) => {
    setRescheduleTarget(s);
    setSurgPatientId(s.patientNationalId);
    setSurgProcedure(s.procedureName);
    setSurgDate(s.surgeryDate);
    setSurgStart(s.startTime.slice(0, 5));
    setSurgEnd(s.endTime.slice(0, 5));
    setSurgOrId(String(s.orId));
    setSurgModalErr(null);
    setShowBookSurgeryModal(true);
    void lookupAvailableOrs(s.surgeryDate, s.startTime.slice(0, 5), s.endTime.slice(0, 5));
  };

  const handleSaveSurgery = async (e: FormEvent) => {
    e.preventDefault();
    if (surgSaving) return;
    setSurgModalErr(null);
    onStatus(null);
    onError(null);

    const parsedOrId = Number(surgOrId);
    if (!surgDate || !surgStart || !surgEnd || surgEnd <= surgStart) {
      setSurgModalErr('Valid surgery date and time window (end after start) are required.');
      return;
    }
    if (!Number.isInteger(parsedOrId) || parsedOrId < 1) {
      setSurgModalErr('Please select an available Operating Room.');
      return;
    }
    if (!rescheduleTarget && (!surgPatientId.trim() || !surgProcedure.trim())) {
      setSurgModalErr('Patient National ID and procedure name are required.');
      return;
    }

    setSurgSaving(true);
    try {
      const url = rescheduleTarget
        ? `/api/v1/doctor/surgeries/${rescheduleTarget.surgeryId}/reschedule`
        : '/api/v1/doctor/surgeries';
      const method = rescheduleTarget ? 'PUT' : 'POST';
      const body = rescheduleTarget
        ? {
            surgeryDate: surgDate,
            startTime: normalizeTimeWithSeconds(surgStart),
            endTime: normalizeTimeWithSeconds(surgEnd),
            orId: parsedOrId,
          }
        : {
            patientNationalId: surgPatientId.trim(),
            procedureName: surgProcedure.trim(),
            surgeryDate: surgDate,
            startTime: normalizeTimeWithSeconds(surgStart),
            endTime: normalizeTimeWithSeconds(surgEnd),
            orId: parsedOrId,
          };

      const res = await fetchWithAuth(
        url,
        {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
        accessToken,
      );
      if (res.ok) {
        setShowBookSurgeryModal(false);
        setRescheduleTarget(null);
        onStatus(
          rescheduleTarget
            ? `Surgery #${rescheduleTarget.surgeryId} rescheduled.`
            : 'Surgery scheduled.',
        );
        onReload();
      } else {
        setSurgModalErr(await extractApiError(res, 'Unable to save surgery.'));
      }
    } catch {
      setSurgModalErr('Connection interrupted while saving surgery.');
    } finally {
      setSurgSaving(false);
    }
  };

  const handleSurgeryStatus = async (surgeryId: number, status: string) => {
    onStatus(null);
    onError(null);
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
        onStatus(`Surgery #${surgeryId} updated to ${status}.`);
        onReload();
      } else {
        onError(await extractApiError(res, 'Unable to update surgery status.'));
      }
    } catch {
      onError('Connection interrupted.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Admissions */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-sm font-bold text-[var(--ink-primary)]">
              Admissions ({admissions.length})
            </h3>
            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)]">
              <input
                type="checkbox"
                checked={activeOnlyAdmissions}
                onChange={(e) => onToggleActiveOnlyAdmissions(e.target.checked)}
              />
              Active only
            </label>
          </div>
          <button
            type="button"
            onClick={() => void openAdmitModal()}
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
                !adm.dischargeDate &&
                adm.admissionStatus.toLowerCase() !== 'discharged' &&
                adm.admissionStatus.toLowerCase() !== 'cancelled';
              return (
                <li
                  key={adm.admissionId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-4 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      {adm.patientName}{' '}
                      <span className="font-normal text-[var(--ink-muted)]">
                        ({adm.patientNationalId} · {adm.admissionId})
                      </span>
                    </p>
                    <p className="tabular-nums text-[var(--ink-muted)]">
                      Bed: {adm.roomBedNo ?? 'Awaiting bed'} · Status:{' '}
                      <strong className="text-[var(--ink-primary)]">{adm.admissionStatus}</strong> ·
                      Admitted {adm.admissionDate.slice(0, 10)}
                      {adm.dischargeDate ? ` · Discharged ${adm.dischargeDate}` : ''} · Length of
                      stay: <strong>{adm.lengthOfStayDays}d</strong>
                      {adm.dispatchId != null ? ` · Dispatch #${adm.dispatchId}` : ''}
                    </p>
                    <p className="text-[var(--ink-primary)]">{adm.reason}</p>
                  </div>
                  {isActive && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openTransferModal(adm)}
                        className="rounded-full border border-[var(--border-strong)] px-3.5 py-1.5 font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                      >
                        Update / Transfer Bed
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDischargeAdm(adm);
                          setDischargeDate(todayIso());
                        }}
                        className="rounded-full border border-[var(--border-strong)] px-3.5 py-1.5 font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                      >
                        Discharge
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Surgeries */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-sm font-bold text-[var(--ink-primary)]">
              My Surgeries ({surgeries.length})
            </h3>
            <select
              aria-label="Filter surgeries by status"
              value={surgeryStatusFilter}
              onChange={(e) => onSurgeryStatusFilterChange(e.target.value)}
              className="field-input !min-h-8 !w-auto !py-1 text-xs"
            >
              <option value="">All statuses</option>
              {SURGERY_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={openBookSurgeryModal}
            className="inline-flex min-h-9 items-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
          >
            + Book Surgery
          </button>
        </div>

        {loading ? (
          <p className="text-sm text-[var(--ink-muted)]">Loading surgeries…</p>
        ) : surgeries.length === 0 ? (
          <p className="text-sm text-[var(--ink-muted)]">No surgeries scheduled.</p>
        ) : (
          <ul className="space-y-2.5">
            {surgeries.map((s) => {
              const canReschedule =
                s.surgeryStatus.toLowerCase() !== 'completed' &&
                s.surgeryStatus.toLowerCase() !== 'cancelled' &&
                s.surgeryStatus.toLowerCase() !== 'canceled';
              return (
                <li
                  key={s.surgeryId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-4 text-xs"
                >
                  <div>
                    <p className="text-sm font-semibold text-[var(--ink-primary)]">
                      {s.procedureName} — {s.patientName}{' '}
                      <span className="font-normal text-[var(--ink-muted)]">
                        ({s.patientNationalId})
                      </span>
                    </p>
                    <p className="tabular-nums text-[var(--ink-muted)]">
                      {s.surgeryDate} · {s.startTime.slice(0, 5)}–{s.endTime.slice(0, 5)} ·{' '}
                      {s.orName} (OR #{s.orId})
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {canReschedule && (
                      <button
                        type="button"
                        onClick={() => openRescheduleSurgeryModal(s)}
                        className="rounded-full border border-[var(--border-strong)] px-3 py-1.5 font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                      >
                        Reschedule
                      </button>
                    )}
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
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Admit Patient Modal */}
      {showAdmitModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admit-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowAdmitModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="admit-modal-title" className="text-lg font-bold text-[var(--ink-primary)]">
              Admit Patient
            </h2>
            {admitModalErr && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-[var(--status-error)] bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]"
              >
                {admitModalErr}
              </p>
            )}
            <form onSubmit={(e) => void handleCreateAdmission(e)} className="mt-4 space-y-3">
              <div>
                <label htmlFor="admit-dispatch" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                  Emergency Ambulance Dispatch (optional)
                </label>
                <select
                  id="admit-dispatch"
                  value={selectedDispatchId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedDispatchId(val);
                    const matched = dispatches.find((d) => String(d.dispatchId) === val);
                    if (matched) {
                      setAdmitPatientId(matched.patientNationalId);
                    }
                  }}
                  className="field-input"
                >
                  <option value="">None (direct inpatient admission)</option>
                  {dispatches.map((d) => (
                    <option key={d.dispatchId} value={String(d.dispatchId)}>
                      #{d.dispatchId} — {d.patientName} ({d.patientNationalId}) · {d.vehiclePlate} ({d.dispatchStatus})
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                required
                value={admitPatientId}
                onChange={(e) => setAdmitPatientId(e.target.value)}
                placeholder="Patient National ID *"
                className="field-input"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  min={1}
                  value={admitBedNo}
                  onChange={(e) => setAdmitBedNo(e.target.value)}
                  placeholder="Room/Bed No (optional)"
                  className="field-input"
                />
                <select
                  aria-label="Admission status"
                  value={admitStatus}
                  onChange={(e) => setAdmitStatus(e.target.value)}
                  className="field-input"
                >
                  {ADMISSION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                required
                maxLength={500}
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

      {/* Update Admission / Bed Transfer Modal */}
      {transferAdm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="transfer-adm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setTransferAdm(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="transfer-adm-title" className="text-lg font-bold text-[var(--ink-primary)]">
              Update / Transfer Admission ({transferAdm.admissionId})
            </h2>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Patient: {transferAdm.patientName} ({transferAdm.patientNationalId})
            </p>
            {transferModalErr && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-[var(--status-error)] bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]"
              >
                {transferModalErr}
              </p>
            )}
            <form onSubmit={(e) => void handleUpdateAdmission(e)} className="mt-4 space-y-3">
              <div>
                <label htmlFor="upd-adm-status" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                  Admission Status
                </label>
                <select
                  id="upd-adm-status"
                  value={transferStatus}
                  onChange={(e) => setTransferStatus(e.target.value)}
                  className="field-input"
                >
                  {ADMISSION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="upd-adm-bed" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                  Room / Bed Number
                </label>
                <input
                  id="upd-adm-bed"
                  type="number"
                  min={1}
                  value={transferBedNo}
                  onChange={(e) => setTransferBedNo(e.target.value)}
                  placeholder="Room/Bed No"
                  className="field-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTransferAdm(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={transferSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 text-xs font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {transferSaving ? 'Saving…' : 'Save Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Discharge Modal */}
      {dischargeAdm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="discharge-adm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setDischargeAdm(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="discharge-adm-title" className="text-lg font-bold text-[var(--ink-primary)]">
              Discharge Patient
            </h2>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              {dischargeAdm.patientName} ({dischargeAdm.admissionId}) · Admitted{' '}
              {dischargeAdm.admissionDate.slice(0, 10)}
            </p>
            {dischargeModalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {dischargeModalErr}
              </p>
            )}
            <form onSubmit={(e) => void handleConfirmDischarge(e)} className="mt-4 space-y-3">
              <div>
                <label htmlFor="discharge-date" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                  Discharge Date
                </label>
                <input
                  id="discharge-date"
                  type="date"
                  min={dischargeAdm.admissionDate.slice(0, 10)}
                  value={dischargeDate}
                  onChange={(e) => setDischargeDate(e.target.value)}
                  className="field-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDischargeAdm(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={discharging}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 text-xs font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {discharging ? 'Discharging…' : 'Confirm Discharge'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Book / Reschedule Surgery Modal */}
      {showBookSurgeryModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="surgery-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => {
            setShowBookSurgeryModal(false);
            setRescheduleTarget(null);
          }}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="surgery-modal-title" className="text-lg font-bold text-[var(--ink-primary)]">
              {rescheduleTarget
                ? `Reschedule Surgery #${rescheduleTarget.surgeryId}`
                : 'Book Surgery'}
            </h2>
            {surgModalErr && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-[var(--status-error)] bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]"
              >
                {surgModalErr}
              </p>
            )}
            <form onSubmit={(e) => void handleSaveSurgery(e)} className="mt-4 space-y-3">
              {!rescheduleTarget && (
                <>
                  <input
                    type="text"
                    required
                    value={surgPatientId}
                    onChange={(e) => setSurgPatientId(e.target.value)}
                    placeholder="Patient National ID *"
                    className="field-input"
                  />
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={surgProcedure}
                    onChange={(e) => setSurgProcedure(e.target.value)}
                    placeholder="Procedure Name (max 40 chars) *"
                    className="field-input"
                  />
                </>
              )}
              {rescheduleTarget && (
                <p className="text-xs font-medium text-[var(--ink-muted)]">
                  {rescheduleTarget.procedureName} — {rescheduleTarget.patientName}
                </p>
              )}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="surg-date" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                    Date *
                  </label>
                  <input
                    id="surg-date"
                    type="date"
                    required
                    min={todayIso()}
                    value={surgDate}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSurgDate(val);
                      if (val && surgStart && surgEnd && surgEnd > surgStart) {
                        void lookupAvailableOrs(val, surgStart, surgEnd);
                      }
                    }}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="surg-start" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                    Start *
                  </label>
                  <input
                    id="surg-start"
                    type="time"
                    required
                    value={surgStart}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSurgStart(val);
                      if (surgDate && val && surgEnd && surgEnd > val) {
                        void lookupAvailableOrs(surgDate, val, surgEnd);
                      }
                    }}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="surg-end" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                    End *
                  </label>
                  <input
                    id="surg-end"
                    type="time"
                    required
                    value={surgEnd}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSurgEnd(val);
                      if (surgDate && surgStart && val && val > surgStart) {
                        void lookupAvailableOrs(surgDate, surgStart, val);
                      }
                    }}
                    className="field-input"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--ink-muted)]">
                  Available Operating Rooms ({availableOrs.length})
                </span>
                <button
                  type="button"
                  disabled={loadingOrs}
                  onClick={() => void lookupAvailableOrs(surgDate, surgStart, surgEnd)}
                  className="rounded-full border border-[var(--border-strong)] px-3 py-1 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                >
                  {loadingOrs ? 'Checking…' : 'Check Available ORs'}
                </button>
              </div>
              {orLookupErr && (
                <p className="text-xs font-semibold text-[var(--status-error)]">{orLookupErr}</p>
              )}
              <select
                required
                aria-label="Operating Room"
                value={surgOrId}
                onChange={(e) => setSurgOrId(e.target.value)}
                className="field-input"
              >
                <option value="">Select available OR…</option>
                {availableOrs.map((o) => (
                  <option key={o.orId} value={String(o.orId)}>
                    {o.orName} (OR #{o.orId} · Floor {o.floor} · {o.deptName})
                  </option>
                ))}
              </select>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowBookSurgeryModal(false);
                    setRescheduleTarget(null);
                  }}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={surgSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 text-xs font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {surgSaving
                    ? 'Saving…'
                    : rescheduleTarget
                      ? 'Reschedule Surgery'
                      : 'Book Surgery'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function DoctorAlertsPanel({
  accessToken,
  onStatus,
  onError,
}: {
  accessToken: string;
  onStatus: (msg: string | null) => void;
  onError: (msg: string | null) => void;
}) {
  const [alerts, setAlerts] = useState<ClinicalAlertItem[]>([]);
  const [fetchedKey, setFetchedKey] = useState('');
  const [unackOnly, setUnackOnly] = useState(false);
  const [severityFilter, setSeverityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const requestKey = `${unackOnly}|${severityFilter}|${statusFilter}|${refreshTick}`;
  const loading = fetchedKey !== requestKey;

  // Follow-up care modal
  const [followUpAlert, setFollowUpAlert] = useState<ClinicalAlertItem | null>(null);
  const [fuDate, setFuDate] = useState(todayIso);
  const [fuTime, setFuTime] = useState('10:00');
  const [fuReason, setFuReason] = useState('');
  const [fuDiagnosis, setFuDiagnosis] = useState('');
  const [fuNotes, setFuNotes] = useState('');
  const [fuResolveAlert, setFuResolveAlert] = useState(true);
  const [fuSaving, setFuSaving] = useState(false);

  // Emergency admission modal
  const [admitAlert, setAdmitAlert] = useState<ClinicalAlertItem | null>(null);
  const [emReason, setEmReason] = useState('');
  const [emBedNo, setEmBedNo] = useState('');
  const [emStatus, setEmStatus] = useState('Admitted');
  const [emLinkDispatch, setEmLinkDispatch] = useState(true);
  const [emEscalateAlert, setEmEscalateAlert] = useState(true);
  const [emSaving, setEmSaving] = useState(false);
  const [alertModalErr, setAlertModalErr] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const params = new URLSearchParams();
        if (unackOnly) params.set('unacknowledgedOnly', 'true');
        if (severityFilter) params.set('severity', severityFilter);
        if (statusFilter) params.set('status', statusFilter);
        const qs = params.toString();
        const res = await fetchWithAuth(
          `/api/v1/doctor/alerts${qs ? `?${qs}` : ''}`,
          { signal: controller.signal },
          accessToken,
        );
        if (res.ok && !controller.signal.aborted) {
          const data = unwrapApiData<ClinicalAlertItem[]>(await res.json());
          setAlerts(Array.isArray(data) ? data : []);
        } else if (!controller.signal.aborted) {
          onError(await extractApiError(res, 'Unable to load clinical alerts.'));
        }
      } catch {
        if (!controller.signal.aborted) onError('Connection interrupted while loading clinical alerts.');
      } finally {
        if (!controller.signal.aborted) setFetchedKey(requestKey);
      }
    })();
    return () => controller.abort();
  }, [accessToken, onError, requestKey, severityFilter, statusFilter, unackOnly]);

  const handleAcknowledgeAlert = async (alertId: string) => {
    onStatus(null);
    onError(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/doctor/alerts/${encodeURIComponent(alertId)}/acknowledge`,
        { method: 'POST' },
        accessToken,
      );
      if (res.ok) {
        const updated = unwrapApiData<ClinicalAlertItem>(await res.json());
        onStatus(
          `Alert ${alertId} acknowledged${updated.ackTime ? ` at ${updated.ackTime.slice(0, 16).replace('T', ' ')}` : ''}.`,
        );
        setRefreshTick((t) => t + 1);
      } else {
        onError(await extractApiError(res, 'Unable to acknowledge alert.'));
      }
    } catch {
      onError('Connection interrupted.');
    }
  };

  const handleAlertStatus = async (alertId: string, alertStatus: string) => {
    onStatus(null);
    onError(null);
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
        onStatus(`Alert ${alertId} updated to ${alertStatus}.`);
        setRefreshTick((t) => t + 1);
      } else {
        onError(await extractApiError(res, 'Unable to update alert status.'));
      }
    } catch {
      onError('Connection interrupted.');
    }
  };

  const handleFollowUpSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!followUpAlert || fuSaving) return;
    onStatus(null);
    onError(null);
    setAlertModalErr(null);
    if (!fuReason.trim()) {
      setAlertModalErr('Follow-up reason is required.');
      return;
    }

    setFuSaving(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/doctor/alerts/${encodeURIComponent(followUpAlert.alertId)}/follow-up`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            appointmentDate: fuDate || null,
            appointmentTime: fuTime ? normalizeTimeWithSeconds(fuTime) : null,
            reason: fuReason.trim(),
            diagnosis: fuDiagnosis.trim() || null,
            notes: fuNotes.trim() || null,
            resolveAlert: fuResolveAlert,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        const result = unwrapApiData<FollowUpCareResultDto>(await res.json());
        setFollowUpAlert(null);
        onStatus(
          `Follow-up care initiated: Appointment #${result.appointmentId}${
            result.medicalRecordId ? `, Medical Record ${result.medicalRecordId}` : ''
          } (Alert status: ${result.alertStatus}).`,
        );
        setRefreshTick((t) => t + 1);
      } else {
        setAlertModalErr(await extractApiError(res, 'Unable to initiate follow-up care.'));
      }
    } catch {
      setAlertModalErr('Connection interrupted.');
    } finally {
      setFuSaving(false);
    }
  };

  const handleEmergencyAdmitSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!admitAlert || emSaving) return;
    onStatus(null);
    onError(null);
    setAlertModalErr(null);
    if (!emReason.trim()) {
      setAlertModalErr('Admission reason is required.');
      return;
    }
    const bedNum = emBedNo.trim() ? Number(emBedNo.trim()) : null;
    if (bedNum !== null && (!Number.isInteger(bedNum) || bedNum < 1)) {
      setAlertModalErr('Room/bed number must be a positive integer.');
      return;
    }

    setEmSaving(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/doctor/alerts/${encodeURIComponent(admitAlert.alertId)}/admit`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reason: emReason.trim(),
            roomBedNo: bedNum,
            admissionStatus: emStatus || 'Admitted',
            linkDispatchIfAvailable: emLinkDispatch,
            escalateAlert: emEscalateAlert,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        const result = unwrapApiData<EmergencyAdmissionResultDto>(await res.json());
        setAdmitAlert(null);
        onStatus(
          `Emergency admission ${result.admissionId} created (${result.admissionStatus})${
            result.dispatchId != null ? ` linked to dispatch #${result.dispatchId}` : ''
          }.`,
        );
        setRefreshTick((t) => t + 1);
      } else {
        setAlertModalErr(await extractApiError(res, 'Unable to initiate emergency admission.'));
      }
    } catch {
      setAlertModalErr('Connection interrupted.');
    } finally {
      setEmSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-primary)]">
            <input
              type="checkbox"
              checked={unackOnly}
              onChange={(e) => setUnackOnly(e.target.checked)}
            />
            Unacknowledged only
          </label>
          <select
            aria-label="Filter alerts by severity"
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="field-input !min-h-9 !w-auto !py-1 text-xs"
          >
            <option value="">All severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
          </select>
          <select
            aria-label="Filter alerts by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="field-input !min-h-9 !w-auto !py-1 text-xs"
          >
            <option value="">All statuses</option>
            {ALERT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => setRefreshTick((t) => t + 1)}
          className="rounded-full border border-[var(--border-strong)] px-3.5 py-1.5 text-xs font-semibold hover:bg-[var(--surface-subtle)]"
        >
          Refresh
        </button>
      </div>

      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
        <h3 className="mb-4 text-sm font-bold text-[var(--ink-primary)]">
          Wearable &amp; Clinical Alerts ({alerts.length})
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
                    <span className="text-xs font-normal text-[var(--ink-muted)]">
                      ({al.patientNationalId} · {al.alertId})
                    </span>{' '}
                    <span className="rounded-full bg-[var(--status-error-surface)] px-2 py-0.5 text-xs font-semibold text-[var(--status-error)]">
                      {al.severityLevel}
                    </span>
                  </p>
                  <p className="tabular-nums text-xs text-[var(--ink-muted)]">
                    {al.alertType} · HR: {al.heartRateBpm ?? '—'} bpm · SpO2:{' '}
                    {al.spO2Percentage ?? '—'}% · ECG: {al.ecgRhythm ?? '—'} · Score:{' '}
                    {al.anomalyScore.toFixed(2)} · Triggered:{' '}
                    {al.triggeredAt.slice(0, 16).replace('T', ' ')}
                  </p>
                  {al.ackTime && (
                    <p className="tabular-nums text-xs font-medium text-[var(--status-success-ink)]">
                      Acknowledged: {al.ackTime.slice(0, 16).replace('T', ' ')}
                      {al.reviewedByDoctorName ? ` by ${al.reviewedByDoctorName}` : ''}
                    </p>
                  )}
                  {al.ambulanceDispatch && (
                    <p className="text-xs text-[var(--brand-primary)]">
                      Ambulance Dispatch #{al.ambulanceDispatch.dispatchId} (
                      {al.ambulanceDispatch.vehiclePlate} · {al.ambulanceDispatch.dispatchStatus})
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
                  <button
                    type="button"
                    onClick={() => {
                      setFollowUpAlert(al);
                      setFuDate(todayIso());
                      setFuTime('10:00');
                      setFuReason(`Follow-up for ${al.alertType} alert (${al.alertId})`);
                      setFuDiagnosis('');
                      setFuNotes('');
                      setFuResolveAlert(true);
                    }}
                    className="inline-flex min-h-9 items-center rounded-full border border-[var(--border-strong)] px-3 text-xs font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                  >
                    Follow-Up Care
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdmitAlert(al);
                      setEmReason(`Emergency admission from ${al.alertType} alert (${al.alertId})`);
                      setEmBedNo('');
                      setEmStatus('Admitted');
                      setEmLinkDispatch(true);
                      setEmEscalateAlert(true);
                    }}
                    className="inline-flex min-h-9 items-center rounded-full border border-[var(--status-error)] px-3 text-xs font-semibold text-[var(--status-error)] hover:bg-[var(--status-error-surface)]"
                  >
                    Emergency Admit
                  </button>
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

      {/* Follow-Up Care Modal */}
      {followUpAlert && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="alert-followup-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setFollowUpAlert(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="alert-followup-title" className="text-lg font-bold text-[var(--ink-primary)]">
              Initiate Follow-Up Care ({followUpAlert.alertId})
            </h2>
            {alertModalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {alertModalErr}
              </p>
            )}
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Patient: {followUpAlert.patientName} ({followUpAlert.patientNationalId})
            </p>
            <form onSubmit={(e) => void handleFollowUpSubmit(e)} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  min={todayIso()}
                  value={fuDate}
                  onChange={(e) => setFuDate(e.target.value)}
                  className="field-input"
                />
                <input
                  type="time"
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
                placeholder="Appointment reason *"
                className="field-input"
              />
              <input
                type="text"
                maxLength={500}
                value={fuDiagnosis}
                onChange={(e) => setFuDiagnosis(e.target.value)}
                placeholder="Optional initial diagnosis (creates medical record)"
                className="field-input"
              />
              <textarea
                rows={2}
                maxLength={500}
                value={fuNotes}
                onChange={(e) => setFuNotes(e.target.value)}
                placeholder="Clinical notes (optional)"
                className="field-input min-h-[60px] py-2"
              />
              <label className="inline-flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)]">
                <input
                  type="checkbox"
                  checked={fuResolveAlert}
                  onChange={(e) => setFuResolveAlert(e.target.checked)}
                />
                Mark alert as Resolved
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFollowUpAlert(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={fuSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 text-xs font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {fuSaving ? 'Creating…' : 'Create Follow-Up'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Emergency Admission Modal */}
      {admitAlert && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="alert-admit-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setAdmitAlert(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="alert-admit-title" className="text-lg font-bold text-[var(--ink-primary)]">
              Initiate Emergency Admission ({admitAlert.alertId})
            </h2>
            {alertModalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {alertModalErr}
              </p>
            )}
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Patient: {admitAlert.patientName} ({admitAlert.patientNationalId})
            </p>
            <form onSubmit={(e) => void handleEmergencyAdmitSubmit(e)} className="mt-4 space-y-3">
              <input
                type="text"
                required
                maxLength={500}
                value={emReason}
                onChange={(e) => setEmReason(e.target.value)}
                placeholder="Admission reason *"
                className="field-input"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  min={1}
                  value={emBedNo}
                  onChange={(e) => setEmBedNo(e.target.value)}
                  placeholder="Room/Bed No (optional)"
                  className="field-input"
                />
                <select
                  aria-label="Emergency admission status"
                  value={emStatus}
                  onChange={(e) => setEmStatus(e.target.value)}
                  className="field-input"
                >
                  {ADMISSION_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)]">
                <input
                  type="checkbox"
                  checked={emLinkDispatch}
                  onChange={(e) => setEmLinkDispatch(e.target.checked)}
                />
                Link ambulance dispatch if available
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-[var(--ink-primary)]">
                <input
                  type="checkbox"
                  checked={emEscalateAlert}
                  onChange={(e) => setEmEscalateAlert(e.target.checked)}
                />
                Escalate alert status
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdmitAlert(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={emSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 text-xs font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {emSaving ? 'Admitting…' : 'Confirm Emergency Admission'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
