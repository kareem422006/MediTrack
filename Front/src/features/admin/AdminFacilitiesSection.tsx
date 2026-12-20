import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { extractApiError, fetchWithAuth, unwrapApiData } from '../auth/authSession';
import type { DepartmentSummaryDto, OperatingRoomDto } from './adminTypes';

const OR_STATUSES = ['Available', 'Occupied', 'Maintenance', 'Out of Service'] as const;

export function AdminFacilitiesSection({
  accessToken,
  departments,
  onMutated,
}: {
  accessToken: string;
  departments: DepartmentSummaryDto[];
  onMutated?: () => void;
}) {
  const [rooms, setRooms] = useState<OperatingRoomDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [filterDeptId, setFilterDeptId] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [roomMsg, setRoomMsg] = useState<string | null>(null);
  const [roomErr, setRoomErr] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Create modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomFloor, setNewRoomFloor] = useState('1');
  const [newRoomDeptId, setNewRoomDeptId] = useState('');
  const [newRoomStatus, setNewRoomStatus] = useState('Available');
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [createErr, setCreateErr] = useState<string | null>(null);

  // Edit modal
  const [editTarget, setEditTarget] = useState<OperatingRoomDto | null>(null);
  const [editName, setEditName] = useState('');
  const [editFloor, setEditFloor] = useState('1');
  const [editDeptId, setEditDeptId] = useState('');
  const [editStatus, setEditStatus] = useState('Available');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editErr, setEditErr] = useState<string | null>(null);

  const triggerReload = useCallback(() => {
    setReloadTick((t) => t + 1);
    onMutated?.();
  }, [onMutated]);

  useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        if (filterDeptId) params.set('deptId', filterDeptId);
        if (filterStatus) params.set('status', filterStatus);
        const qs = params.toString();
        const url = qs ? `/api/v1/operating-rooms?${qs}` : '/api/v1/operating-rooms';

        const res = await fetchWithAuth(url, { signal: controller.signal }, accessToken);
        if (!res.ok) {
          if (!controller.signal.aborted) {
            setRoomErr(await extractApiError(res, `Failed to load operating rooms (HTTP ${res.status}).`));
          }
          return;
        }
        const list = unwrapApiData<OperatingRoomDto[]>(await res.json());
        if (!controller.signal.aborted) {
          setRooms(Array.isArray(list) ? list : []);
          setRoomErr(null);
        }
      } catch {
        if (!controller.signal.aborted) {
          setRoomErr('Connection interrupted while loading operating rooms.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [accessToken, search, filterDeptId, filterStatus, reloadTick]);

  const handleCreateRoom = async (e: FormEvent) => {
    e.preventDefault();
    if (creatingRoom) return;
    setCreateErr(null);
    setRoomMsg(null);

    if (!newRoomName.trim() || !newRoomDeptId) {
      setCreateErr('Operating room name and department are required.');
      return;
    }

    setCreatingRoom(true);
    try {
      const res = await fetchWithAuth(
        '/api/v1/operating-rooms',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orName: newRoomName.trim(),
            floor: newRoomFloor.trim() === '' ? 1 : Number(newRoomFloor),
            orStatus: newRoomStatus,
            deptId: Number(newRoomDeptId),
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setShowCreateModal(false);
        setNewRoomName('');
        setNewRoomStatus('Available');
        setRoomMsg('Operating room created.');
        triggerReload();
      } else {
        setCreateErr(await extractApiError(res, 'Unable to create operating room.'));
      }
    } catch {
      setCreateErr('Connection interrupted.');
    } finally {
      setCreatingRoom(false);
    }
  };

  const openEditModal = (rm: OperatingRoomDto) => {
    setEditErr(null);
    setEditTarget(rm);
    setEditName(rm.orName);
    setEditFloor(String(rm.floor));
    setEditDeptId(String(rm.deptId));
    setEditStatus(rm.orStatus);
  };

  const handleEditRoom = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget || savingEdit) return;
    setEditErr(null);
    setRoomMsg(null);

    if (!editName.trim() || !editDeptId) {
      setEditErr('Room name and department are required.');
      return;
    }

    setSavingEdit(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/operating-rooms/${editTarget.orId}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orName: editName.trim(),
            floor: Number(editFloor),
            orStatus: editStatus,
            deptId: Number(editDeptId),
          }),
        },
        accessToken,
      );
      if (res.ok) {
        const updated = unwrapApiData<OperatingRoomDto>(await res.json());
        setEditTarget(null);
        setRoomMsg(`Operating room "${updated.orName}" updated.`);
        triggerReload();
      } else {
        setEditErr(await extractApiError(res, 'Unable to update operating room.'));
      }
    } catch {
      setEditErr('Connection interrupted.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleUpdateRoomStatus = async (orId: number, orStatus: string) => {
    setRoomMsg(null);
    setRoomErr(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/operating-rooms/${orId}/status`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ orStatus }),
        },
        accessToken,
      );
      if (res.ok) {
        setRoomMsg('Operating room status updated.');
        triggerReload();
      } else {
        setRoomErr(await extractApiError(res, 'Unable to update operating room status.'));
      }
    } catch {
      setRoomErr('Connection interrupted.');
    }
  };

  const handleDeleteRoom = async (rm: OperatingRoomDto) => {
    if (!window.confirm(`Delete operating room "${rm.orName}" (#${rm.orId})?`)) {
      return;
    }
    setRoomMsg(null);
    setRoomErr(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/operating-rooms/${rm.orId}`,
        { method: 'DELETE' },
        accessToken,
      );
      if (res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        setRoomMsg(body.message || 'Operating room deleted.');
        triggerReload();
      } else {
        setRoomErr(await extractApiError(res, `Unable to delete operating room (HTTP ${res.status}).`));
      }
    } catch {
      setRoomErr('Connection interrupted while deleting operating room.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            aria-label="Search operating rooms"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search room or department…"
            className="field-input w-52"
          />
          <select
            aria-label="Filter rooms by department"
            value={filterDeptId}
            onChange={(e) => setFilterDeptId(e.target.value)}
            className="field-input w-40"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.deptId} value={d.deptId}>
                {d.deptName}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter rooms by status"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="field-input w-36"
          >
            <option value="">All Statuses</option>
            {OR_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={triggerReload}
            className="inline-flex min-h-10 items-center justify-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
          >
            Refresh
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setCreateErr(null);
            setShowCreateModal(true);
          }}
          className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
        >
          + New Operating Room
        </button>
      </div>

      {roomMsg && (
        <p role="status" className="rounded-xl bg-[var(--surface-tint)] px-4 py-2 text-xs font-semibold text-[var(--status-success-ink)]">
          {roomMsg}
        </p>
      )}
      {roomErr && (
        <p role="alert" className="rounded-xl border border-[var(--status-error)] bg-[var(--status-error-surface)] px-4 py-2 text-xs font-semibold text-[var(--status-error)]">
          {roomErr}
        </p>
      )}

      {loading && rooms.length === 0 ? (
        <p className="text-xs text-[var(--ink-muted)]">Loading operating rooms…</p>
      ) : rooms.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--ink-muted)]">
          No operating rooms match the current filters.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((rm) => (
            <div
              key={rm.orId}
              className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[var(--ink-primary)]">{rm.orName}</h3>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {rm.deptName} · Floor {rm.floor}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(rm)}
                    className="rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteRoom(rm)}
                    className="rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--status-error)] hover:bg-[var(--status-error-surface)]"
                  >
                    Delete
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-[var(--ink-muted)]">
                Active Scheduled Surgeries:{' '}
                <span className="tabular-nums font-semibold text-[var(--ink-primary)]">
                  {rm.scheduledSurgeriesCount}
                </span>
              </p>

              <select
                aria-label={`Status for ${rm.orName}`}
                value={rm.orStatus}
                onChange={(e) => void handleUpdateRoomStatus(rm.orId, e.target.value)}
                className="field-input text-xs"
              >
                {OR_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}

      {/* Create Room Modal */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-or-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="create-or-title" className="text-lg font-bold text-[var(--ink-primary)]">
              New Operating Room
            </h2>
            <form onSubmit={(e) => void handleCreateRoom(e)} className="mt-4 space-y-3">
              {createErr && (
                <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
                  {createErr}
                </p>
              )}
              <input
                type="text"
                placeholder="Room name (e.g. Cardio OR-2)"
                value={newRoomName}
                onChange={(e) => setNewRoomName(e.target.value)}
                required
                className="field-input"
              />
              <input
                type="number"
                placeholder="Floor"
                value={newRoomFloor}
                onChange={(e) => setNewRoomFloor(e.target.value)}
                required
                className="field-input"
              />
              <select
                aria-label="Department"
                value={newRoomDeptId}
                onChange={(e) => setNewRoomDeptId(e.target.value)}
                required
                className="field-input"
              >
                <option value="">Select department…</option>
                {departments.map((d) => (
                  <option key={d.deptId} value={d.deptId}>
                    {d.deptName}
                  </option>
                ))}
              </select>
              <select
                aria-label="Initial status"
                value={newRoomStatus}
                onChange={(e) => setNewRoomStatus(e.target.value)}
                className="field-input"
              >
                {OR_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="inline-flex min-h-9 items-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingRoom}
                  className="inline-flex min-h-9 items-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)]"
                >
                  {creatingRoom ? 'Creating…' : 'Create Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Room Modal */}
      {editTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-or-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setEditTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="edit-or-title" className="text-lg font-bold text-[var(--ink-primary)]">
              Edit Operating Room #{editTarget.orId}
            </h2>
            <form onSubmit={(e) => void handleEditRoom(e)} className="mt-4 space-y-3">
              {editErr && (
                <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
                  {editErr}
                </p>
              )}
              <div>
                <label htmlFor="edit-or-name" className="mb-1 block text-xs font-medium">
                  Room Name
                </label>
                <input
                  id="edit-or-name"
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  className="field-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-or-floor" className="mb-1 block text-xs font-medium">
                    Floor
                  </label>
                  <input
                    id="edit-or-floor"
                    type="number"
                    value={editFloor}
                    onChange={(e) => setEditFloor(e.target.value)}
                    required
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="edit-or-status" className="mb-1 block text-xs font-medium">
                    Status
                  </label>
                  <select
                    id="edit-or-status"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    className="field-input"
                  >
                    {OR_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="edit-or-dept" className="mb-1 block text-xs font-medium">
                  Assigned Department
                </label>
                <select
                  id="edit-or-dept"
                  value={editDeptId}
                  onChange={(e) => setEditDeptId(e.target.value)}
                  required
                  className="field-input"
                >
                  <option value="">Select department…</option>
                  {departments.map((d) => (
                    <option key={d.deptId} value={d.deptId}>
                      {d.deptName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditTarget(null)}
                  className="inline-flex min-h-9 items-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex min-h-9 items-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)]"
                >
                  {savingEdit ? 'Saving…' : 'Save Operating Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
