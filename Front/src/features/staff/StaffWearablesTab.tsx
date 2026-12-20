import { useEffect, useState, type FormEvent } from 'react';
import { extractApiError, fetchWithAuth, unwrapApiData } from '../auth/authSession';
import {
  formatDateTimeShort,
  todayIso,
  type ProcessTelemetryResponseDto,
  type StaffTelemetryStreamDto,
  type WearableHealthSummaryDto,
} from './staffTypes';

interface StaffWearablesTabProps {
  accessToken: string;
  onStatus: (msg: string) => void;
  onError: (msg: string) => void;
}

const DEVICE_STATUSES = ['Available', 'Assigned', 'Maintenance', 'Offline', 'Retired'] as const;
const RETURN_STATUSES = ['Available', 'Maintenance', 'Retired'] as const;

export function StaffWearablesTab({ accessToken, onStatus, onError }: StaffWearablesTabProps) {
  const [devices, setDevices] = useState<WearableHealthSummaryDto[]>([]);
  const [allDevices, setAllDevices] = useState<WearableHealthSummaryDto[]>([]);
  const [telemetry, setTelemetry] = useState<StaffTelemetryStreamDto[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [lowBatteryOnly, setLowBatteryOnly] = useState(false);
  const [assignedOnly, setAssignedOnly] = useState(false);
  const [streamDeviceFilter, setStreamDeviceFilter] = useState('');
  const [streamPatientFilter, setStreamPatientFilter] = useState('');
  const [reloadTick, setReloadTick] = useState(0);
  const [fetchedKey, setFetchedKey] = useState('');

  // Register device modal
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [regSerial, setRegSerial] = useState('');
  const [regModel, setRegModel] = useState('');
  const [regFirmware, setRegFirmware] = useState('1.0.0');
  const [regBattery, setRegBattery] = useState('100');
  const [regStatus, setRegStatus] = useState('Available');
  const [regSaving, setRegSaving] = useState(false);

  // Update device modal
  const [editDevice, setEditDevice] = useState<WearableHealthSummaryDto | null>(null);
  const [editModel, setEditModel] = useState('');
  const [editFirmware, setEditFirmware] = useState('');
  const [editBattery, setEditBattery] = useState('100');
  const [editStatus, setEditStatus] = useState('Available');
  const [editSaving, setEditSaving] = useState(false);

  // Assign device modal
  const [assignTarget, setAssignTarget] = useState<WearableHealthSummaryDto | null>(null);
  const [assignPatientId, setAssignPatientId] = useState('');
  const [assignIssuedDate, setAssignIssuedDate] = useState(todayIso);
  const [assignSaving, setAssignSaving] = useState(false);

  // Return device modal
  const [returnTarget, setReturnTarget] = useState<WearableHealthSummaryDto | null>(null);
  const [returnDate, setReturnDate] = useState(todayIso);
  const [returnStatusAfter, setReturnStatusAfter] = useState('Available');
  const [returnSaving, setReturnSaving] = useState(false);

  // Ingest telemetry form
  const [ingDeviceId, setIngDeviceId] = useState('');
  const [ingHr, setIngHr] = useState('76');
  const [ingSpo2, setIngSpo2] = useState('98');
  const [ingEcg, setIngEcg] = useState('Normal Sinus');
  const [ingBp, setIngBp] = useState('120/80');
  const [ingLat, setIngLat] = useState('30.0444');
  const [ingLon, setIngLon] = useState('31.2357');
  const [ingPlate, setIngPlate] = useState('AMB-101');
  const [ingSaving, setIngSaving] = useState(false);
  const [lastIngestResult, setLastIngestResult] = useState<ProcessTelemetryResponseDto | null>(null);
  const [modalErr, setModalErr] = useState<string | null>(null);

  const requestKey = `${statusFilter}|${lowBatteryOnly}|${assignedOnly}|${streamDeviceFilter}|${streamPatientFilter.trim()}|${reloadTick}`;
  const loading = fetchedKey !== requestKey;

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const hQs = new URLSearchParams();
        if (statusFilter) hQs.set('status', statusFilter);
        if (lowBatteryOnly) hQs.set('lowBatteryOnly', 'true');
        if (assignedOnly) hQs.set('assignedOnly', 'true');

        const tQs = new URLSearchParams({ limit: '50' });
        if (streamDeviceFilter) tQs.set('deviceId', streamDeviceFilter);
        if (streamPatientFilter.trim()) tQs.set('patientNationalId', streamPatientFilter.trim());

        const [hRes, allRes, tRes] = await Promise.all([
          fetchWithAuth(
            `/api/v1/staff/wearables/health?${hQs.toString()}`,
            { signal: controller.signal },
            accessToken,
          ),
          fetchWithAuth(
            '/api/v1/staff/wearables/health?assignedOnly=true',
            { signal: controller.signal },
            accessToken,
          ),
          fetchWithAuth(
            `/api/v1/staff/wearables/telemetry?${tQs.toString()}`,
            { signal: controller.signal },
            accessToken,
          ),
        ]);

        if (hRes.ok && !controller.signal.aborted) {
          const list = unwrapApiData<WearableHealthSummaryDto[]>(await hRes.json());
          setDevices(Array.isArray(list) ? list : []);
        } else if (!controller.signal.aborted) {
          onError(await extractApiError(hRes, 'Unable to load wearable devices.'));
        }
        if (allRes.ok && !controller.signal.aborted) {
          const allList = unwrapApiData<WearableHealthSummaryDto[]>(await allRes.json());
          setAllDevices(Array.isArray(allList) ? allList : []);
        }
        if (tRes.ok && !controller.signal.aborted) {
          const stream = unwrapApiData<StaffTelemetryStreamDto[]>(await tRes.json());
          setTelemetry(Array.isArray(stream) ? stream : []);
        } else if (!controller.signal.aborted) {
          onError(await extractApiError(tRes, 'Unable to load telemetry stream.'));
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
  }, [accessToken, assignedOnly, lowBatteryOnly, onError, requestKey, statusFilter, streamDeviceFilter, streamPatientFilter]);

  const reload = () => setReloadTick((t) => t + 1);

  const handleRegisterDevice = async (e: FormEvent) => {
    e.preventDefault();
    if (regSaving) return;
    onError('');
    onStatus('');
    setModalErr(null);
    setRegSaving(true);
    try {
      const res = await fetchWithAuth(
        '/api/v1/staff/wearables',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            serialCode: regSerial.trim(),
            deviceModel: regModel.trim(),
            firmwareVer: regFirmware.trim(),
            batteryLevel: Number(regBattery),
            deviceStatus: regStatus,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setShowRegisterModal(false);
        setRegSerial('');
        setRegModel('');
        onStatus('Wearable device registered.');
        reload();
      } else {
        setModalErr(await extractApiError(res, 'Unable to register wearable device.'));
      }
    } catch {
      setModalErr('Connection interrupted while registering wearable.');
    } finally {
      setRegSaving(false);
    }
  };

  const handleUpdateDevice = async (e: FormEvent) => {
    e.preventDefault();
    if (!editDevice || editSaving) return;
    onError('');
    onStatus('');
    setModalErr(null);
    setEditSaving(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/wearables/${editDevice.deviceId}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deviceModel: editModel.trim(),
            firmwareVer: editFirmware.trim(),
            batteryLevel: Number(editBattery),
            deviceStatus: editStatus,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setEditDevice(null);
        onStatus(`Device ${editDevice.serialCode} updated.`);
        reload();
      } else {
        setModalErr(await extractApiError(res, 'Unable to update wearable device.'));
      }
    } catch {
      setModalErr('Connection interrupted while updating wearable.');
    } finally {
      setEditSaving(false);
    }
  };

  const handleAssignDevice = async (e: FormEvent) => {
    e.preventDefault();
    if (!assignTarget || assignSaving) return;
    onError('');
    onStatus('');
    setModalErr(null);
    if (!assignPatientId.trim()) {
      setModalErr('Patient National ID is required.');
      return;
    }
    setAssignSaving(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/wearables/${assignTarget.deviceId}/assign`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patientNationalId: assignPatientId.trim(),
            issuedDate: assignIssuedDate || null,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        onStatus(`Device ${assignTarget.serialCode} assigned to ${assignPatientId.trim()}.`);
        setAssignTarget(null);
        setAssignPatientId('');
        reload();
      } else {
        setModalErr(await extractApiError(res, 'Unable to assign wearable device.'));
      }
    } catch {
      setModalErr('Connection interrupted while assigning device.');
    } finally {
      setAssignSaving(false);
    }
  };

  const handleReturnDevice = async (e: FormEvent) => {
    e.preventDefault();
    if (!returnTarget || returnSaving) return;
    onError('');
    onStatus('');
    setModalErr(null);
    setReturnSaving(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/staff/wearables/${returnTarget.deviceId}/return`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            patientNationalId: returnTarget.assignedPatientNationalId || null,
            returnedDate: returnDate || null,
            deviceStatusAfterReturn: returnStatusAfter,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        onStatus(`Return processed for device ${returnTarget.serialCode}.`);
        setReturnTarget(null);
        reload();
      } else {
        setModalErr(await extractApiError(res, 'Unable to process device return.'));
      }
    } catch {
      setModalErr('Connection interrupted while returning device.');
    } finally {
      setReturnSaving(false);
    }
  };

  const applyPreset = (preset: 'normal' | 'anomaly' | 'critical') => {
    if (preset === 'normal') {
      setIngHr('76');
      setIngSpo2('98');
      setIngEcg('Normal Sinus');
      setIngBp('120/80');
    } else if (preset === 'anomaly') {
      setIngHr('126');
      setIngSpo2('91');
      setIngEcg('AFib');
      setIngBp('145/92');
    } else {
      setIngHr('158');
      setIngSpo2('83');
      setIngEcg('VTach');
      setIngBp('85/55');
    }
  };

  const handleIngestTelemetry = async (e: FormEvent) => {
    e.preventDefault();
    if (ingSaving) return;
    onError('');
    onStatus('');

    const parsedDeviceId = Number(ingDeviceId);
    if (!Number.isInteger(parsedDeviceId) || parsedDeviceId < 1) {
      onError('Select an assigned wearable device to ingest telemetry.');
      return;
    }

    const payload: Record<string, unknown> = {
      deviceId: parsedDeviceId,
    };
    if (ingHr.trim()) payload.heartRateBpm = Number(ingHr.trim());
    if (ingSpo2.trim()) payload.spO2Percentage = Number(ingSpo2.trim());
    if (ingEcg.trim()) payload.ecgRhythm = ingEcg.trim();
    if (ingBp.trim()) payload.bloodPressure = ingBp.trim();
    if (ingLat.trim()) payload.gpsLatitude = Number(ingLat.trim());
    if (ingLon.trim()) payload.gpsLongitude = Number(ingLon.trim());
    if (ingPlate.trim()) payload.vehiclePlate = ingPlate.trim();

    setIngSaving(true);
    try {
      const res = await fetchWithAuth(
        '/api/v1/telemetry/process',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        accessToken,
      );
      if (res.ok) {
        const result = unwrapApiData<ProcessTelemetryResponseDto>(await res.json());
        setLastIngestResult(result);
        onStatus(
          result.alertRaised
            ? `Telemetry processed — ${result.severityLevel} alert (${result.alertId}) raised${result.ambulanceDispatched ? ` & ambulance ${result.vehiclePlate} dispatched` : ''}!`
            : `Telemetry processed — Normal reading (Anomaly Score: ${result.anomalyScore.toFixed(1)}).`,
        );
        reload();
      } else {
        onError(await extractApiError(res, 'Unable to process telemetry reading.'));
      }
    } catch {
      onError('Connection interrupted while ingesting telemetry.');
    } finally {
      setIngSaving(false);
    }
  };

  const assignedDevices = allDevices.filter((d) => Boolean(d.assignedPatientNationalId));

  return (
    <div className="space-y-6">
      {/* Device Inventory & Health */}
      <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-[var(--ink-primary)]">
              Wearable Device Inventory &amp; Health ({devices.length})
            </h3>
            <p className="text-xs text-[var(--ink-muted)]">
              Register, configure, assign/return devices, and monitor battery &amp; offline health.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowRegisterModal(true)}
            className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
          >
            + Register Device
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <select
            aria-label="Filter devices by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="field-input !min-h-9 !w-auto !py-1.5 text-xs"
          >
            <option value="">All Statuses</option>
            {DEVICE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-1.5 font-medium">
            <input
              type="checkbox"
              checked={lowBatteryOnly}
              onChange={(e) => setLowBatteryOnly(e.target.checked)}
            />
            Low battery only (≤ 20%)
          </label>
          <label className="flex items-center gap-1.5 font-medium">
            <input
              type="checkbox"
              checked={assignedOnly}
              onChange={(e) => setAssignedOnly(e.target.checked)}
            />
            Assigned only
          </label>
        </div>

        {loading ? (
          <p className="text-xs text-[var(--ink-muted)]">Loading wearable devices…</p>
        ) : devices.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)]">No wearable devices found.</p>
        ) : (
          <ul className="space-y-2.5">
            {devices.map((d) => (
              <li
                key={d.deviceId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-4 text-xs"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-[var(--ink-primary)]">
                    {d.deviceModel} · <span className="tabular-nums">{d.serialCode}</span>{' '}
                    <span className="text-xs font-normal text-[var(--ink-muted)]">(#{d.deviceId})</span>
                  </p>
                  <p className="tabular-nums text-[var(--ink-muted)]">
                    Status:{' '}
                    <strong className="text-[var(--brand-primary)]">{d.deviceStatus}</strong> · Battery:{' '}
                    <strong
                      className={
                        d.isLowBattery ? 'text-[var(--status-error)]' : 'text-[var(--ink-primary)]'
                      }
                    >
                      {d.batteryLevel}%{d.isLowBattery ? ' (LOW)' : ''}
                    </strong>{' '}
                    · Firmware: {d.firmwareVer}
                  </p>
                  <p className="text-[var(--ink-muted)]">
                    {d.assignedPatientNationalId
                      ? `Assigned to ${d.assignedPatientName} (${d.assignedPatientNationalId}) on ${d.issuedDate}`
                      : 'Unassigned'}{' '}
                    · Last reading: {formatDateTimeShort(d.lastReadingTime)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditDevice(d);
                      setEditModel(d.deviceModel);
                      setEditFirmware(d.firmwareVer);
                      setEditBattery(String(d.batteryLevel));
                      setEditStatus(d.deviceStatus);
                    }}
                    className="rounded-full border border-[var(--border-strong)] px-3.5 py-1.5 font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                  >
                    Edit
                  </button>
                  {d.assignedPatientNationalId ? (
                    <button
                      type="button"
                      onClick={() => {
                        setReturnTarget(d);
                        setReturnDate(todayIso());
                        setReturnStatusAfter('Available');
                      }}
                      className="rounded-full border border-[var(--status-warn)] px-3.5 py-1.5 font-semibold text-[var(--status-warn)] hover:bg-[var(--status-warn-surface)]"
                    >
                      Process Return
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setAssignTarget(d);
                        setAssignPatientId('');
                        setAssignIssuedDate(todayIso());
                      }}
                      className="rounded-full bg-[var(--brand-solid)] px-3.5 py-1.5 font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
                    >
                      Assign Patient
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Live Telemetry Ingestion + Telemetry Stream */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={(e) => void handleIngestTelemetry(e)}
          className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)] text-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[var(--ink-primary)]">
              Ingest Telemetry Reading (Live SP)
            </h3>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => applyPreset('normal')}
                className="rounded-full border border-[var(--border-strong)] px-2.5 py-1 font-semibold hover:bg-[var(--surface-subtle)]"
              >
                Normal
              </button>
              <button
                type="button"
                onClick={() => applyPreset('anomaly')}
                className="rounded-full border border-[var(--status-warn)] px-2.5 py-1 font-semibold text-[var(--status-warn)] hover:bg-[var(--status-warn-surface)]"
              >
                Anomaly
              </button>
              <button
                type="button"
                onClick={() => applyPreset('critical')}
                className="rounded-full border border-[var(--status-error)] px-2.5 py-1 font-semibold text-[var(--status-error)] hover:bg-[var(--status-error-surface)]"
              >
                Critical
              </button>
            </div>
          </div>

          <select
            required
            aria-label="Assigned device for telemetry"
            value={ingDeviceId}
            onChange={(e) => setIngDeviceId(e.target.value)}
            className="field-input"
          >
            <option value="">Select assigned wearable device…</option>
            {assignedDevices.map((d) => (
              <option key={d.deviceId} value={String(d.deviceId)}>
                #{d.deviceId} {d.serialCode} — {d.assignedPatientName} ({d.assignedPatientNationalId})
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11px] text-[var(--ink-muted)]">Heart Rate (bpm)</label>
              <input
                type="number"
                min={20}
                max={300}
                value={ingHr}
                onChange={(e) => setIngHr(e.target.value)}
                className="field-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--ink-muted)]">SpO2 (%)</label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={100}
                value={ingSpo2}
                onChange={(e) => setIngSpo2(e.target.value)}
                className="field-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--ink-muted)]">ECG Rhythm</label>
              <input
                type="text"
                value={ingEcg}
                onChange={(e) => setIngEcg(e.target.value)}
                placeholder="Normal Sinus / AFib / VTach"
                className="field-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--ink-muted)]">Blood Pressure</label>
              <input
                type="text"
                value={ingBp}
                onChange={(e) => setIngBp(e.target.value)}
                placeholder="120/80"
                className="field-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--ink-muted)]">GPS Latitude</label>
              <input
                type="number"
                step="0.0001"
                min={-90}
                max={90}
                value={ingLat}
                onChange={(e) => setIngLat(e.target.value)}
                className="field-input"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--ink-muted)]">GPS Longitude</label>
              <input
                type="number"
                step="0.0001"
                min={-180}
                max={180}
                value={ingLon}
                onChange={(e) => setIngLon(e.target.value)}
                className="field-input"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] text-[var(--ink-muted)]">
              Fallback Ambulance Plate (if critical auto-dispatch triggers)
            </label>
            <input
              type="text"
              maxLength={10}
              value={ingPlate}
              onChange={(e) => setIngPlate(e.target.value)}
              className="field-input"
            />
          </div>

          <button
            type="submit"
            disabled={ingSaving}
            className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
          >
            {ingSaving ? 'Processing Telemetry…' : 'Process Telemetry Reading'}
          </button>

          {lastIngestResult && (
            <div className="rounded-xl bg-[var(--surface-subtle)] p-3 space-y-1">
              <p className="font-bold text-[var(--ink-primary)]">
                Processed Result — Score: {lastIngestResult.anomalyScore.toFixed(1)}
              </p>
              <p className="text-[var(--ink-muted)]">
                Patient: {lastIngestResult.patientNationalId} · Alert Raised:{' '}
                <strong>{lastIngestResult.alertRaised ? `Yes (${lastIngestResult.alertId} · ${lastIngestResult.severityLevel})` : 'No'}</strong>
              </p>
              {lastIngestResult.ambulanceDispatched && (
                <p className="font-semibold text-[var(--status-error)]">
                  Auto-Dispatched Ambulance #{lastIngestResult.dispatchId} ({lastIngestResult.vehiclePlate})
                </p>
              )}
            </div>
          )}
        </form>

        {/* Telemetry Stream */}
        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)] text-xs">
          <h3 className="text-sm font-bold text-[var(--ink-primary)]">
            Incoming Telemetry Stream ({telemetry.length})
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <select
              aria-label="Filter telemetry by device"
              value={streamDeviceFilter}
              onChange={(e) => setStreamDeviceFilter(e.target.value)}
              className="field-input !min-h-9 !py-1.5 text-xs"
            >
              <option value="">All Devices</option>
              {devices.map((d) => (
                <option key={d.deviceId} value={String(d.deviceId)}>
                  {d.serialCode} ({d.deviceModel})
                </option>
              ))}
            </select>
            <input
              type="search"
              value={streamPatientFilter}
              onChange={(e) => setStreamPatientFilter(e.target.value)}
              placeholder="Filter by Patient ID…"
              className="field-input !min-h-9 !py-1.5 text-xs"
            />
          </div>

          {telemetry.length === 0 ? (
            <p className="text-[var(--ink-muted)]">No telemetry readings found.</p>
          ) : (
            <ul className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {telemetry.map((t, idx) => (
                <li
                  key={`${t.deviceId}-${t.readingTime}-${idx}`}
                  className="rounded-xl border border-[var(--border-subtle)] p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--ink-primary)]">
                      {t.serialCode} · {t.patientName ? `${t.patientName} (${t.patientNationalId})` : 'Unassigned'}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        t.severityLevel === 'Critical'
                          ? 'bg-[var(--status-error-surface)] text-[var(--status-error)]'
                          : t.severityLevel
                            ? 'bg-[var(--status-warn-surface)] text-[var(--status-warn)]'
                            : 'bg-[var(--surface-subtle)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {t.severityLevel || 'Normal'} ({t.anomalyScore.toFixed(0)})
                    </span>
                  </div>
                  <p className="tabular-nums mt-1 text-[var(--ink-muted)]">
                    {formatDateTimeShort(t.readingTime)} · HR: {t.heartRateBpm ?? '—'} bpm · SpO2:{' '}
                    {t.spO2Percentage ?? '—'}% · ECG: {t.ecgRhythm || '—'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Register Wearable Modal */}
      {showRegisterModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowRegisterModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">Register Wearable Device</h2>
            {modalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {modalErr}
              </p>
            )}
            <form onSubmit={(e) => void handleRegisterDevice(e)} className="mt-4 space-y-3 text-xs">
              <input
                type="text"
                required
                value={regSerial}
                onChange={(e) => setRegSerial(e.target.value)}
                placeholder="Serial Code (e.g. WRB-2026-009) *"
                className="field-input"
              />
              <input
                type="text"
                required
                value={regModel}
                onChange={(e) => setRegModel(e.target.value)}
                placeholder="Device Model (e.g. CardioBand Pro) *"
                className="field-input"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={regFirmware}
                  onChange={(e) => setRegFirmware(e.target.value)}
                  placeholder="Firmware Version *"
                  className="field-input"
                />
                <input
                  type="number"
                  required
                  min={0}
                  max={100}
                  value={regBattery}
                  onChange={(e) => setRegBattery(e.target.value)}
                  placeholder="Battery %"
                  className="field-input"
                />
              </div>
              <select
                value={regStatus}
                onChange={(e) => setRegStatus(e.target.value)}
                className="field-input"
              >
                {DEVICE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRegisterModal(false)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={regSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {regSaving ? 'Registering…' : 'Register'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Update Wearable Modal */}
      {editDevice && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setEditDevice(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Update Device — {editDevice.serialCode}
            </h2>
            {modalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {modalErr}
              </p>
            )}
            <form onSubmit={(e) => void handleUpdateDevice(e)} className="mt-4 space-y-3 text-xs">
              <input
                type="text"
                required
                value={editModel}
                onChange={(e) => setEditModel(e.target.value)}
                placeholder="Device Model *"
                className="field-input"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={editFirmware}
                  onChange={(e) => setEditFirmware(e.target.value)}
                  placeholder="Firmware Version *"
                  className="field-input"
                />
                <input
                  type="number"
                  required
                  min={0}
                  max={100}
                  value={editBattery}
                  onChange={(e) => setEditBattery(e.target.value)}
                  placeholder="Battery %"
                  className="field-input"
                />
              </div>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value)}
                className="field-input"
              >
                {DEVICE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditDevice(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {editSaving ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Assign Wearable Modal */}
      {assignTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setAssignTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Assign Device — {assignTarget.serialCode}
            </h2>
            {modalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {modalErr}
              </p>
            )}
            <form onSubmit={(e) => void handleAssignDevice(e)} className="mt-4 space-y-3 text-xs">
              <input
                type="text"
                required
                value={assignPatientId}
                onChange={(e) => setAssignPatientId(e.target.value)}
                placeholder="Patient National ID *"
                className="field-input"
              />
              <div>
                <label className="mb-1 block text-[11px] text-[var(--ink-muted)]">Issued Date</label>
                <input
                  type="date"
                  value={assignIssuedDate}
                  onChange={(e) => setAssignIssuedDate(e.target.value)}
                  className="field-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAssignTarget(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={assignSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {assignSaving ? 'Assigning…' : 'Assign Device'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Return Wearable Modal */}
      {returnTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setReturnTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Process Return — {returnTarget.serialCode}
            </h2>
            {modalErr && (
              <p role="alert" className="mt-2 rounded-lg bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]">
                {modalErr}
              </p>
            )}
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Assigned to: {returnTarget.assignedPatientName} ({returnTarget.assignedPatientNationalId})
            </p>
            <form onSubmit={(e) => void handleReturnDevice(e)} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block text-[11px] text-[var(--ink-muted)]">Returned Date</label>
                <input
                  type="date"
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="field-input"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[var(--ink-muted)]">
                  Device Status After Return
                </label>
                <select
                  value={returnStatusAfter}
                  onChange={(e) => setReturnStatusAfter(e.target.value)}
                  className="field-input"
                >
                  {RETURN_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setReturnTarget(null)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={returnSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {returnSaving ? 'Processing…' : 'Confirm Return'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
