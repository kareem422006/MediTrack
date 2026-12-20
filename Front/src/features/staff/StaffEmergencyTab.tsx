import { useEffect, useState, type FormEvent } from 'react';
import { extractApiError, fetchWithAuth, unwrapApiData } from '../auth/authSession';
import type { PublicDoctor } from '../doctors/doctorsApi';
import {
  formatDateTimeShort,
  type ClinicalAlertDto,
  type EmergencyAmbulanceDispatchDto,
} from './staffTypes';

interface StaffEmergencyTabProps {
  accessToken: string;
  doctors: PublicDoctor[];
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}

const DISPATCH_STATUSES = [
  'Dispatched',
  'EnRoute',
  'OnScene',
  'Transporting',
  'Arrived',
  'Completed',
  'Cancelled',
] as const;

export function StaffEmergencyTab({
  accessToken,
  doctors,
  onStatus,
  onError,
}: StaffEmergencyTabProps) {
  const [alerts, setAlerts] = useState<ClinicalAlertDto[]>([]);
  const [dispatches, setDispatches] = useState<EmergencyAmbulanceDispatchDto[]>([]);
  const [severityFilter, setSeverityFilter] = useState('');
  const [includeResolved, setIncludeResolved] = useState(false);
  const [dispatchStatusFilter, setDispatchStatusFilter] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [fetchedKey, setFetchedKey] = useState('');

  // Dispatch ambulance modal
  const [dispatchAlert, setDispatchAlert] = useState<ClinicalAlertDto | null>(null);
  const [vehiclePlate, setVehiclePlate] = useState('AMB-101');
  const [dispatchStatus, setDispatchStatus] = useState('Dispatched');
  const [gpsLat, setGpsLat] = useState('30.0444');
  const [gpsLon, setGpsLon] = useState('31.2357');
  const [dispatchTime, setDispatchTime] = useState('');
  const [dispatchSaving, setDispatchSaving] = useState(false);

  // Update dispatch status modal
  const [editDispatch, setEditDispatch] = useState<EmergencyAmbulanceDispatchDto | null>(null);
  const [updStatus, setUpdStatus] = useState('EnRoute');
  const [updLat, setUpdLat] = useState('');
  const [updLon, setUpdLon] = useState('');
  const [updSaving, setUpdSaving] = useState(false);

  // Link dispatch to admission modal
  const [linkDispatch, setLinkDispatch] = useState<EmergencyAmbulanceDispatchDto | null>(null);
  const [linkMode, setLinkMode] = useState<'new' | 'existing'>('new');
  const [existingAdmissionId, setExistingAdmissionId] = useState('');
  const [admittingDoctorId, setAdmittingDoctorId] = useState('');
  const [admissionReason, setAdmissionReason] = useState('');
  const [admissionBedNo, setAdmissionBedNo] = useState('');
  const [arrivalDispatchStatus, setArrivalDispatchStatus] = useState('Arrived');
  const [linkSaving, setLinkSaving] = useState(false);
  const [modalErr, setModalErr] = useState<string | null>(null);

  const requestKey = `${severityFilter}|${includeResolved}|${dispatchStatusFilter}|${reloadTick}`;
  const loading = fetchedKey !== requestKey;

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const aQs = new URLSearchParams();
        if (severityFilter) aQs.set('severity', severityFilter);
        if (includeResolved) aQs.set('includeResolved', 'true');

        const dQs = new URLSearchParams();
        if (dispatchStatusFilter) dQs.set('status', dispatchStatusFilter);

        const [aRes, dRes] = await Promise.all([
          fetchWithAuth(
            `/api/v1/staff/emergency/alerts?${aQs.toString()}`,
            { signal: controller.signal },
            accessToken,
          ),
          fetchWithAuth(
            `/api/v1/staff/emergency/dispatches?${dQs.toString()}`,
            { signal: controller.signal },
            accessToken,
          ),
        ]);

        if (aRes.ok && !controller.signal.aborted) {
          const list = unwrapApiData<ClinicalAlertDto[]>(await aRes.json());
          setAlerts(Array.isArray(list) ? list : []);
        } else if (!controller.signal.aborted) {
          onError(await extractApiError(aRes, 'Unable to load clinical alerts.'));
        }
        if (dRes.ok && !controller.signal.aborted) {
          const dList = unwrapApiData<EmergencyAmbulanceDispatchDto[]>(await dRes.json());
          setDispatches(Array.isArray(dList) ? dList : []);
        } else if (!controller.signal.aborted) {
          onError(await extractApiError(dRes, 'Unable to load ambulance dispatches.'));
        }
      } catch {
        // Ignore transient error
      } finally {
        if (!controller.signal.aborted) {
          setFetchedKey(requestKey);
        }
      }
    })();
    return () => controller.abort();
  }, [accessToken, dispatchStatusFilter, includeResolved, onError, requestKey, severityFilter]);

  const reload = () => setReloadTick((t) => t + 1);

  const handleDispatchAmbulance = async (e: FormEvent) => {
    e.preventDefault();
    if (!dispatchAlert || dispatchSaving) return;
    onError('');
    onStatus('');
    setModalErr(null);
    setDispatchSaving(true);
    try {
      const res = await fetchWithAuth(
        '/api/v1/staff/emergency/dispatches',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            alertId: dispatchAlert.alertId,
            vehiclePlate: vehiclePlate.trim(),
            dispatchTime: dispatchTime ? new Date(dispatchTime).toISOString() : null,
            dispatchStatus,
            gpsLatitude: Number(gpsLat),
            gpsLongitude: Number(gpsLon),
          }),
        },
        accessToken,
      );
      if (res.ok) {
        const created = unwrapApiData<EmergencyAmbulanceDispatchDto>(await res.json());
        onStatus(
          `Ambulance ${created.vehiclePlate} dispatched (#${created.dispatchId}) for alert ${dispatchAlert.alertId}.`,
        );
        setDispatchAlert(null);
        reload();
      } else {
        setModalErr(await extractApiError(res, 'Unable to dispatch ambulance.'));
      }
    } catch {
      setModalErr('Connection interrupted while dispatching ambulance.');
    } finally {
      setDispatchSaving(false);
    }
  };

  const handleUpdateDispatchStatus = async (e: FormEvent) => {
    e.preventDefault();
    if (!editDispatch || updSaving) return;
    onError('');
    onStatus('');
    setModalErr(null);
    setUpdSaving(true);
    try {
      const payload: Record<string, unknown> = {
        dispatchStatus: updStatus,
      };
      if (updLat.trim()) payload.gpsLatitude = Number(updLat.trim());
      if (updLon.trim()) payload.gpsLongitude = Number(updLon.trim());

      const res = await fetchWithAuth(
        `/api/v1/staff/emergency/dispatches/${editDispatch.dispatchId}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        accessToken,
      );
      if (res.ok) {
        onStatus(`Dispatch #${editDispatch.dispatchId} updated to ${updStatus}.`);
        setEditDispatch(null);
        reload();
      } else {
        setModalErr(await extractApiError(res, 'Unable to update dispatch status.'));
      }
    } catch {
      setModalErr('Connection interrupted while updating dispatch.');
    } finally {
      setUpdSaving(false);
    }
  };

  const handleLinkAdmission = async (e: FormEvent) => {
    e.preventDefault();
    if (!linkDispatch || linkSaving) return;
    onError('');
    onStatus('');
    setModalErr(null);

    if (linkMode === 'existing' && !existingAdmissionId.trim()) {
      setModalErr('Existing Admission ID is required.');
      return;
    }
    if (linkMode === 'new' && (!admittingDoctorId || !admissionReason.trim())) {
      setModalErr('Admitting doctor and admission reason are required.');
      return;
    }

    setLinkSaving(true);
    try {
      const payload =
        linkMode === 'existing'
          ? {
              existingAdmissionId: existingAdmissionId.trim(),
              roomBedNo: admissionBedNo.trim() ? Number(admissionBedNo.trim()) : null,
              dispatchStatusAfterArrival: arrivalDispatchStatus || 'Arrived',
            }
          : {
              admittingDoctorNationalId: admittingDoctorId,
              reason: admissionReason.trim(),
              roomBedNo: admissionBedNo.trim() ? Number(admissionBedNo.trim()) : null,
              admissionStatus: 'Admitted',
              dispatchStatusAfterArrival: arrivalDispatchStatus || 'Arrived',
            };

      const res = await fetchWithAuth(
        `/api/v1/staff/emergency/dispatches/${linkDispatch.dispatchId}/link-admission`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        accessToken,
      );

      if (res.ok) {
        onStatus(`Dispatch #${linkDispatch.dispatchId} linked to inpatient admission.`);
        setLinkDispatch(null);
        setExistingAdmissionId('');
        setAdmissionReason('');
        setAdmissionBedNo('');
        reload();
      } else {
        setModalErr(await extractApiError(res, 'Unable to link dispatch to admission.'));
      }
    } catch {
      setModalErr('Connection interrupted while linking admission.');
    } finally {
      setLinkSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Clinical Alerts */}
      <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[var(--ink-primary)]">
              Clinical Alerts Monitor ({alerts.length})
            </h3>
            <p className="text-xs text-[var(--ink-muted)]">
              Monitor triggered telemetry alerts and dispatch ambulance units immediately.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <select
              aria-label="Filter alerts by severity"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="field-input !min-h-9 !w-auto !py-1.5 text-xs"
            >
              <option value="">All Severities</option>
              <option value="Critical">Critical</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
            </select>
            <label className="flex items-center gap-1.5 font-medium">
              <input
                type="checkbox"
                checked={includeResolved}
                onChange={(e) => setIncludeResolved(e.target.checked)}
              />
              Include resolved/dismissed
            </label>
          </div>
        </div>

        {loading ? (
          <p className="text-xs text-[var(--ink-muted)]">Loading clinical alerts…</p>
        ) : alerts.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)]">No clinical alerts match this filter.</p>
        ) : (
          <ul className="space-y-2.5">
            {alerts.map((a) => (
              <li
                key={a.alertId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-4 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--ink-primary)]">
                      {a.alertId} — {a.patientName} ({a.patientNationalId})
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-semibold ${
                        a.severityLevel === 'Critical'
                          ? 'bg-[var(--status-error-surface)] text-[var(--status-error)]'
                          : 'bg-[var(--status-warn-surface)] text-[var(--status-warn)]'
                      }`}
                    >
                      {a.severityLevel} · {a.alertStatus}
                    </span>
                  </div>
                  <p className="text-[var(--ink-muted)]">
                    {a.alertType} · Triggered {formatDateTimeShort(a.triggeredAt)}
                  </p>
                  <p className="tabular-nums text-[var(--ink-muted)]">
                    Device #{a.teleDeviceId} · HR: {a.heartRateBpm ?? '—'} bpm · SpO2:{' '}
                    {a.spO2Percentage ?? '—'}% · ECG: {a.ecgRhythm || '—'} · Score:{' '}
                    {a.anomalyScore.toFixed(0)}
                  </p>
                  {a.ambulanceDispatch && (
                    <p className="font-semibold text-[var(--brand-primary)]">
                      Ambulance #{a.ambulanceDispatch.dispatchId} ({a.ambulanceDispatch.vehiclePlate}) —{' '}
                      {a.ambulanceDispatch.dispatchStatus}
                    </p>
                  )}
                </div>

                {!a.ambulanceDispatch && (
                  <button
                    type="button"
                    onClick={() => {
                      setDispatchAlert(a);
                      setVehiclePlate('AMB-101');
                      setDispatchStatus('Dispatched');
                      setGpsLat('30.0444');
                      setGpsLon('31.2357');
                      setDispatchTime('');
                    }}
                    className="rounded-full bg-[var(--status-error)] px-4 py-1.5 font-semibold text-white hover:opacity-90"
                  >
                    Dispatch Ambulance
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Ambulance Dispatches */}
      <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-[var(--ink-primary)]">
            Ambulance Dispatches ({dispatches.length})
          </h3>
          <select
            aria-label="Filter dispatches by status"
            value={dispatchStatusFilter}
            onChange={(e) => setDispatchStatusFilter(e.target.value)}
            className="field-input !min-h-9 !w-auto !py-1.5 text-xs"
          >
            <option value="">All Dispatch Statuses</option>
            {DISPATCH_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        {dispatches.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)]">No ambulance dispatches found.</p>
        ) : (
          <ul className="space-y-2.5">
            {dispatches.map((d) => (
              <li
                key={d.dispatchId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-4 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-[var(--ink-primary)]">
                    Dispatch #{d.dispatchId} · Unit {d.vehiclePlate} — {d.patientName} ({d.patientNationalId})
                  </p>
                  <p className="tabular-nums text-[var(--ink-muted)]">
                    Alert {d.alertId} ({d.severityLevel}) · Dispatched{' '}
                    {formatDateTimeShort(d.dispatchTime)} · GPS: {d.gpsLatitude.toFixed(4)},{' '}
                    {d.gpsLongitude.toFixed(4)}
                  </p>
                  <p className="font-semibold text-[var(--brand-primary)]">
                    Status: {d.dispatchStatus}
                    {d.linkedAdmissionId ? ` · Linked Admission: ${d.linkedAdmissionId}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditDispatch(d);
                      setUpdStatus(d.dispatchStatus);
                      setUpdLat(String(d.gpsLatitude));
                      setUpdLon(String(d.gpsLongitude));
                    }}
                    className="rounded-full border border-[var(--border-strong)] px-3.5 py-1.5 font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                  >
                    Update Status / GPS
                  </button>
                  {!d.linkedAdmissionId && (
                    <button
                      type="button"
                      onClick={() => {
                        setLinkDispatch(d);
                        setLinkMode('new');
                        setAdmittingDoctorId(doctors[0]?.nationalId ?? '');
                        setAdmissionReason(`Emergency arrival via ambulance dispatch #${d.dispatchId}`);
                        setAdmissionBedNo('');
                        setArrivalDispatchStatus('Arrived');
                      }}
                      className="rounded-full bg-[var(--brand-solid)] px-3.5 py-1.5 font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
                    >
                      Link to Admission
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Dispatch Ambulance Modal */}
      {dispatchAlert && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setDispatchAlert(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Dispatch Ambulance — {dispatchAlert.alertId}
            </h2>
            {modalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {modalErr}
              </p>
            )}
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Patient: {dispatchAlert.patientName} ({dispatchAlert.severityLevel})
            </p>
            <form onSubmit={(e) => void handleDispatchAmbulance(e)} className="mt-4 space-y-3 text-xs">
              <input
                type="text"
                required
                maxLength={10}
                value={vehiclePlate}
                onChange={(e) => setVehiclePlate(e.target.value)}
                placeholder="Vehicle Plate (e.g. AMB-101) *"
                className="field-input"
              />
              <select
                value={dispatchStatus}
                onChange={(e) => setDispatchStatus(e.target.value)}
                className="field-input"
              >
                {DISPATCH_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  required
                  step="0.0001"
                  min={-90}
                  max={90}
                  value={gpsLat}
                  onChange={(e) => setGpsLat(e.target.value)}
                  placeholder="GPS Latitude *"
                  className="field-input"
                />
                <input
                  type="number"
                  required
                  step="0.0001"
                  min={-180}
                  max={180}
                  value={gpsLon}
                  onChange={(e) => setGpsLon(e.target.value)}
                  placeholder="GPS Longitude *"
                  className="field-input"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[var(--ink-muted)]">
                  Dispatch Time (optional, defaults to now)
                </label>
                <input
                  type="datetime-local"
                  value={dispatchTime}
                  onChange={(e) => setDispatchTime(e.target.value)}
                  className="field-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDispatchAlert(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={dispatchSaving}
                  className="rounded-full bg-[var(--status-error)] px-5 py-2 font-semibold text-white disabled:opacity-60"
                >
                  {dispatchSaving ? 'Dispatching…' : 'Confirm Dispatch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Dispatch Status Modal */}
      {editDispatch && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setEditDispatch(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Update Dispatch #{editDispatch.dispatchId} ({editDispatch.vehiclePlate})
            </h2>
            {modalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {modalErr}
              </p>
            )}
            <form
              onSubmit={(e) => void handleUpdateDispatchStatus(e)}
              className="mt-4 space-y-3 text-xs"
            >
              <select
                value={updStatus}
                onChange={(e) => setUpdStatus(e.target.value)}
                className="field-input"
              >
                {DISPATCH_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  step="0.0001"
                  min={-90}
                  max={90}
                  value={updLat}
                  onChange={(e) => setUpdLat(e.target.value)}
                  placeholder="GPS Latitude"
                  className="field-input"
                />
                <input
                  type="number"
                  step="0.0001"
                  min={-180}
                  max={180}
                  value={updLon}
                  onChange={(e) => setUpdLon(e.target.value)}
                  placeholder="GPS Longitude"
                  className="field-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditDispatch(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {updSaving ? 'Updating…' : 'Update Dispatch'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Link Dispatch to Admission Modal */}
      {linkDispatch && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setLinkDispatch(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Link Arrival #{linkDispatch.dispatchId} to Admission
            </h2>
            {modalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {modalErr}
              </p>
            )}
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Patient: {linkDispatch.patientName} ({linkDispatch.patientNationalId})
            </p>
            <form onSubmit={(e) => void handleLinkAdmission(e)} className="mt-4 space-y-3 text-xs">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setLinkMode('new')}
                  className={`flex-1 rounded-full px-3 py-1.5 font-semibold ${
                    linkMode === 'new'
                      ? 'bg-[var(--brand-solid)] text-[var(--brand-solid-ink)]'
                      : 'border border-[var(--border-strong)]'
                  }`}
                >
                  Create New Admission
                </button>
                <button
                  type="button"
                  onClick={() => setLinkMode('existing')}
                  className={`flex-1 rounded-full px-3 py-1.5 font-semibold ${
                    linkMode === 'existing'
                      ? 'bg-[var(--brand-solid)] text-[var(--brand-solid-ink)]'
                      : 'border border-[var(--border-strong)]'
                  }`}
                >
                  Existing Admission
                </button>
              </div>

              {linkMode === 'existing' ? (
                <input
                  type="text"
                  required
                  value={existingAdmissionId}
                  onChange={(e) => setExistingAdmissionId(e.target.value)}
                  placeholder="Existing Admission ID (e.g. ADM-...) *"
                  className="field-input"
                />
              ) : (
                <>
                  <select
                    required
                    value={admittingDoctorId}
                    onChange={(e) => setAdmittingDoctorId(e.target.value)}
                    className="field-input"
                  >
                    <option value="">Select admitting doctor…</option>
                    {doctors.map((doc) => (
                      <option key={doc.nationalId} value={doc.nationalId}>
                        {doc.fullName} — {doc.specialization}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    value={admissionReason}
                    onChange={(e) => setAdmissionReason(e.target.value)}
                    placeholder="Admission Reason *"
                    className="field-input"
                  />
                </>
              )}

              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  min={1}
                  value={admissionBedNo}
                  onChange={(e) => setAdmissionBedNo(e.target.value)}
                  placeholder="Room/Bed # (optional)"
                  className="field-input"
                />
                <select
                  value={arrivalDispatchStatus}
                  onChange={(e) => setArrivalDispatchStatus(e.target.value)}
                  className="field-input"
                >
                  {DISPATCH_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      Dispatch → {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setLinkDispatch(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={linkSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {linkSaving ? 'Linking…' : 'Confirm Link'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
