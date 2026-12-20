import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { extractApiError, fetchWithAuth, unwrapApiData } from '../auth/authSession';
import {
  CURRENCY_FMT,
  type DepartmentDetailDto,
  type DepartmentSummaryDto,
  type EmployeeDirectoryItemDto,
  type PagedResponse,
} from './adminTypes';

export function AdminDepartmentsSection({
  accessToken,
  onMutated,
}: {
  accessToken: string;
  onMutated?: () => void;
}) {
  const [departments, setDepartments] = useState<DepartmentSummaryDto[]>([]);
  const [activeDoctors, setActiveDoctors] = useState<EmployeeDirectoryItemDto[]>([]);
  const [activeEmployees, setActiveEmployees] = useState<EmployeeDirectoryItemDto[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [deptMsg, setDeptMsg] = useState<string | null>(null);
  const [deptErr, setDeptErr] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Per-card appoint head state
  const [deptHeadInputs, setDeptHeadInputs] = useState<Record<number, string>>({});
  const [deptHeadDates, setDeptHeadDates] = useState<Record<number, string>>({});

  // Create modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptBuilding, setNewDeptBuilding] = useState('1');
  const [newDeptFloor, setNewDeptFloor] = useState('1');
  const [newDeptPhone, setNewDeptPhone] = useState('');
  const [newDeptHeadId, setNewDeptHeadId] = useState('');
  const [newDeptHeadDate, setNewDeptHeadDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [creating, setCreating] = useState(false);
  const [createErr, setCreateErr] = useState<string | null>(null);

  // Edit modal
  const [editTarget, setEditTarget] = useState<DepartmentSummaryDto | null>(null);
  const [editName, setEditName] = useState('');
  const [editBuilding, setEditBuilding] = useState('1');
  const [editFloor, setEditFloor] = useState('1');
  const [editPhone, setEditPhone] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editErr, setEditErr] = useState<string | null>(null);

  // Detail & Assign Employee modal
  const [detailDept, setDetailDept] = useState<DepartmentDetailDto | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailErr, setDetailErr] = useState<string | null>(null);
  const [assignEmpId, setAssignEmpId] = useState('');
  const [assigningEmp, setAssigningEmp] = useState(false);

  const triggerReload = useCallback(() => {
    setReloadTick((t) => t + 1);
    onMutated?.();
  }, [onMutated]);

  useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      setLoading(true);
      try {
        const deptUrl = search.trim()
          ? `/api/v1/departments?search=${encodeURIComponent(search.trim())}`
          : '/api/v1/departments';

        const [deptRes, docRes, empRes] = await Promise.all([
          fetchWithAuth(deptUrl, { signal: controller.signal }, accessToken),
          fetchWithAuth(
            '/api/v1/admin/employees?Role=Doctor&IsActive=true&Page=1&PageSize=100',
            { signal: controller.signal },
            accessToken,
          ),
          fetchWithAuth(
            '/api/v1/admin/employees?IsActive=true&Page=1&PageSize=100',
            { signal: controller.signal },
            accessToken,
          ),
        ]);

        if (!deptRes.ok) {
          if (!controller.signal.aborted) {
            setDeptErr(await extractApiError(deptRes, `Failed to load departments (HTTP ${deptRes.status}).`));
          }
        } else {
          const list = unwrapApiData<DepartmentSummaryDto[]>(await deptRes.json());
          if (!controller.signal.aborted) {
            setDepartments(Array.isArray(list) ? list : []);
            setDeptErr(null);
          }
        }

        if (docRes.ok && !controller.signal.aborted) {
          const docPaged = unwrapApiData<PagedResponse<EmployeeDirectoryItemDto>>(await docRes.json());
          setActiveDoctors(Array.isArray(docPaged.items) ? docPaged.items : []);
        }

        if (empRes.ok && !controller.signal.aborted) {
          const empPaged = unwrapApiData<PagedResponse<EmployeeDirectoryItemDto>>(await empRes.json());
          setActiveEmployees(Array.isArray(empPaged.items) ? empPaged.items : []);
        }
      } catch {
        if (!controller.signal.aborted) {
          setDeptErr('Connection interrupted while loading departments.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [accessToken, search, reloadTick]);

  const openDepartmentDetail = async (deptId: number) => {
    setDetailLoading(true);
    setDetailErr(null);
    setAssignEmpId('');
    try {
      const res = await fetchWithAuth(`/api/v1/departments/${deptId}`, {}, accessToken);
      if (!res.ok) {
        setDetailErr(await extractApiError(res, `Failed to load department #${deptId}.`));
        return;
      }
      const data = unwrapApiData<DepartmentDetailDto>(await res.json());
      setDetailDept(data);
    } catch {
      setDetailErr('Connection interrupted while loading department details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCreateDepartment = async (e: FormEvent) => {
    e.preventDefault();
    if (creating) return;
    setCreateErr(null);
    setDeptMsg(null);

    if (!newDeptName.trim() || !newDeptPhone.trim() || !newDeptHeadId) {
      setCreateErr('Department name, phone number, and head doctor are required.');
      return;
    }

    setCreating(true);
    try {
      const res = await fetchWithAuth(
        '/api/v1/departments',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deptName: newDeptName.trim(),
            building: newDeptBuilding.trim() === '' ? 1 : Number(newDeptBuilding),
            floor: newDeptFloor.trim() === '' ? 1 : Number(newDeptFloor),
            phoneNo: newDeptPhone.trim(),
            headNationalId: newDeptHeadId,
            ...(newDeptHeadDate ? { headStartDate: newDeptHeadDate } : {}),
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setShowCreateModal(false);
        setNewDeptName('');
        setNewDeptPhone('');
        setNewDeptHeadId('');
        setDeptMsg('Department created.');
        triggerReload();
      } else {
        setCreateErr(await extractApiError(res, 'Unable to create department.'));
      }
    } catch {
      setCreateErr('Connection interrupted.');
    } finally {
      setCreating(false);
    }
  };

  const openEditDepartment = (dept: DepartmentSummaryDto) => {
    setEditErr(null);
    setEditTarget(dept);
    setEditName(dept.deptName);
    setEditBuilding(String(dept.building));
    setEditFloor(String(dept.floor));
    setEditPhone(dept.phoneNo);
  };

  const handleEditDepartment = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget || savingEdit) return;
    setEditErr(null);
    setDeptMsg(null);

    if (!editName.trim() || !editPhone.trim()) {
      setEditErr('Department name and phone number are required.');
      return;
    }

    setSavingEdit(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/departments/${editTarget.deptId}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deptName: editName.trim(),
            building: Number(editBuilding),
            floor: Number(editFloor),
            phoneNo: editPhone.trim(),
          }),
        },
        accessToken,
      );
      if (res.ok) {
        const updated = unwrapApiData<DepartmentDetailDto>(await res.json());
        if (detailDept?.deptId === updated.deptId) {
          setDetailDept(updated);
        }
        setEditTarget(null);
        setDeptMsg(`Department "${updated.deptName}" updated.`);
        triggerReload();
      } else {
        setEditErr(await extractApiError(res, 'Unable to update department.'));
      }
    } catch {
      setEditErr('Connection interrupted.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteDepartment = async (dept: DepartmentSummaryDto) => {
    if (!window.confirm(`Delete department "${dept.deptName}" (#${dept.deptId})?`)) {
      return;
    }
    setDeptMsg(null);
    setDeptErr(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/departments/${dept.deptId}`,
        { method: 'DELETE' },
        accessToken,
      );
      if (res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        setDeptMsg(body.message || 'Department deleted.');
        if (detailDept?.deptId === dept.deptId) setDetailDept(null);
        triggerReload();
      } else {
        setDeptErr(await extractApiError(res, `Unable to delete department (HTTP ${res.status}).`));
      }
    } catch {
      setDeptErr('Connection interrupted while deleting department.');
    }
  };

  const handleAssignHead = async (dept: DepartmentSummaryDto) => {
    const headNationalId = (deptHeadInputs[dept.deptId] ?? dept.headNationalId ?? '').trim();
    const headStartDate =
      (deptHeadDates[dept.deptId] ?? '').trim() ||
      dept.headStartDate ||
      new Date().toISOString().split('T')[0];

    if (!headNationalId) {
      setDeptErr('Select a doctor before appointing a department head.');
      return;
    }

    setDeptMsg(null);
    setDeptErr(null);

    try {
      const res = await fetchWithAuth(
        `/api/v1/departments/${dept.deptId}/head`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            headNationalId,
            ...(headStartDate ? { headStartDate } : {}),
          }),
        },
        accessToken,
      );
      if (res.ok) {
        const updated = unwrapApiData<DepartmentDetailDto>(await res.json());
        setDeptMsg(
          `Department head updated for ${updated.deptName} (effective ${updated.headStartDate ?? headStartDate}).`,
        );
        if (detailDept?.deptId === dept.deptId) setDetailDept(updated);
        triggerReload();
      } else {
        setDeptErr(await extractApiError(res, `Failed to assign head (HTTP ${res.status}).`));
      }
    } catch {
      setDeptErr('Connection interrupted.');
    }
  };

  const handleAssignEmployeeToDepartment = async (e: FormEvent) => {
    e.preventDefault();
    if (!detailDept || !assignEmpId || assigningEmp) return;
    setDetailErr(null);
    setDeptMsg(null);
    setAssigningEmp(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/departments/${detailDept.deptId}/employees/${encodeURIComponent(assignEmpId)}`,
        { method: 'PUT' },
        accessToken,
      );
      if (res.ok) {
        setDeptMsg(`Employee assigned to ${detailDept.deptName}.`);
        setAssignEmpId('');
        await openDepartmentDetail(detailDept.deptId);
        triggerReload();
      } else {
        setDetailErr(await extractApiError(res, 'Unable to assign employee to department.'));
      }
    } catch {
      setDetailErr('Connection interrupted while assigning employee.');
    } finally {
      setAssigningEmp(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            aria-label="Search departments"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search department name or phone…"
            className="field-input w-64"
          />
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
          + New Department
        </button>
      </div>

      {deptMsg && (
        <p role="status" className="rounded-xl bg-[var(--surface-tint)] px-4 py-2 text-xs font-semibold text-[var(--status-success-ink)]">
          {deptMsg}
        </p>
      )}
      {deptErr && (
        <p role="alert" className="rounded-xl border border-[var(--status-error)] bg-[var(--status-error-surface)] px-4 py-2 text-xs font-semibold text-[var(--status-error)]">
          {deptErr}
        </p>
      )}

      {loading && departments.length === 0 ? (
        <p className="text-xs text-[var(--ink-muted)]">Loading departments…</p>
      ) : departments.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--ink-muted)]">
          No departments found.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {departments.map((d) => {
            const headDateVal =
              deptHeadDates[d.deptId] ?? d.headStartDate ?? new Date().toISOString().split('T')[0];

            return (
              <div
                key={d.deptId}
                className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[var(--ink-primary)]">{d.deptName}</h3>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Bldg {d.building} · Floor {d.floor} · {d.phoneNo}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-full bg-[var(--surface-tint)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-primary)]">
                      #{d.deptId}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditDepartment(d)}
                      className="rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteDepartment(d)}
                      className="rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--status-error)] hover:bg-[var(--status-error-surface)]"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 text-[11px]">
                  <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 font-semibold text-[var(--ink-primary)]">
                    Total Employees: {d.totalEmployees}
                  </span>
                  <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 text-[var(--ink-muted)]">
                    Active: {d.activeEmployees} · Doctors: {d.doctorsCount} · Staff: {d.staffCount} · ORs:{' '}
                    {d.operatingRoomsCount}
                  </span>
                </div>

                <div className="rounded-xl bg-[var(--surface-subtle)]/40 p-3 text-xs">
                  <p className="text-[var(--ink-primary)]">
                    Current Head:{' '}
                    <span className="font-semibold">{d.headName || d.headNationalId || 'None'}</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                    Leadership Start Date:{' '}
                    <span className="tabular-nums font-semibold text-[var(--ink-primary)]">
                      {d.headStartDate || 'Not set'}
                    </span>
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <select
                    aria-label={`Select head doctor for ${d.deptName}`}
                    value={deptHeadInputs[d.deptId] ?? d.headNationalId ?? ''}
                    onChange={(e) =>
                      setDeptHeadInputs((p) => ({ ...p, [d.deptId]: e.target.value }))
                    }
                    className="field-input sm:col-span-5 text-xs"
                  >
                    <option value="">Select doctor…</option>
                    {activeDoctors.map((doc) => (
                      <option key={doc.nationalId} value={doc.nationalId}>
                        {doc.fullName || doc.nationalId}
                        {doc.doctor?.specialization ? ` (${doc.doctor.specialization})` : ''}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    aria-label={`Head start date for ${d.deptName}`}
                    value={headDateVal}
                    onChange={(e) =>
                      setDeptHeadDates((p) => ({ ...p, [d.deptId]: e.target.value }))
                    }
                    className="field-input sm:col-span-4 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => void handleAssignHead(d)}
                    className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-3 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] sm:col-span-3"
                  >
                    Appoint Head
                  </button>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void openDepartmentDetail(d.deptId)}
                    className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                  >
                    View Roster &amp; Assign Employees →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Department Detail & Assign Employee Modal */}
      {(detailDept || detailLoading) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dept-detail-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => {
            setDetailDept(null);
            setDetailLoading(false);
          }}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 id="dept-detail-title" className="text-lg font-bold text-[var(--ink-primary)]">
                  {detailDept ? `${detailDept.deptName} (#${detailDept.deptId})` : 'Loading Department…'}
                </h2>
                {detailDept && (
                  <p className="text-xs text-[var(--ink-muted)]">
                    Bldg {detailDept.building} · Floor {detailDept.floor} · {detailDept.phoneNo} · Head:{' '}
                    {detailDept.headName} (since {detailDept.headStartDate || '—'})
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label="Close department details"
                onClick={() => {
                  setDetailDept(null);
                  setDetailLoading(false);
                }}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-muted)]"
              >
                ✕
              </button>
            </div>

            {detailErr && (
              <p role="alert" className="mt-3 text-xs font-semibold text-[var(--status-error)]">
                {detailErr}
              </p>
            )}

            {detailLoading && !detailDept ? (
              <p className="mt-4 text-xs text-[var(--ink-muted)]">Loading roster…</p>
            ) : detailDept ? (
              <div className="mt-4 space-y-4">
                <form
                  onSubmit={(e) => void handleAssignEmployeeToDepartment(e)}
                  className="flex flex-wrap items-end gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)]/40 p-3"
                >
                  <div className="flex-1 min-w-52">
                    <label htmlFor="dept-assign-emp" className="mb-1 block text-xs font-medium">
                      Assign / Transfer Active Employee into {detailDept.deptName}
                    </label>
                    <select
                      id="dept-assign-emp"
                      value={assignEmpId}
                      onChange={(e) => setAssignEmpId(e.target.value)}
                      className="field-input text-xs"
                    >
                      <option value="">Select employee…</option>
                      {activeEmployees.map((emp) => (
                        <option key={emp.nationalId} value={emp.nationalId}>
                          {emp.fullName} ({emp.roles.join('/')})
                          {emp.deptName ? ` — currently ${emp.deptName}` : ' — Unassigned'}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={!assignEmpId || assigningEmp}
                    className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-50"
                  >
                    {assigningEmp ? 'Assigning…' : 'Assign to Dept'}
                  </button>
                </form>

                {detailDept.employees.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--ink-muted)]">
                    No employees currently assigned to this department.
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] font-semibold text-[var(--ink-muted)]">
                        <tr>
                          <th className="px-3 py-2">Employee</th>
                          <th className="px-3 py-2">Roles</th>
                          <th className="px-3 py-2">Specialty / Job</th>
                          <th className="px-3 py-2 text-right">Salary</th>
                          <th className="px-3 py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {detailDept.employees.map((emp) => (
                          <tr key={emp.nationalId}>
                            <td className="px-3 py-2">
                              <p className="font-semibold text-[var(--ink-primary)]">
                                {emp.fullName}
                                {emp.isHeadDoctor && (
                                  <span className="ml-1.5 rounded-full bg-[var(--surface-tint)] px-2 py-0.5 text-[10px] font-bold text-[var(--brand-primary)]">
                                    Head
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-[var(--ink-muted)]">{emp.nationalId}</p>
                            </td>
                            <td className="px-3 py-2">{emp.roles.join(', ')}</td>
                            <td className="px-3 py-2 text-[var(--ink-muted)]">
                              {emp.specialization || emp.jobRole || '—'}
                            </td>
                            <td className="tabular-nums px-3 py-2 text-right font-semibold">
                              EGP {CURRENCY_FMT.format(emp.salary)}
                            </td>
                            <td className="px-3 py-2">
                              {emp.isActive ? (
                                <span className="text-[var(--status-success-ink)]">Active</span>
                              ) : (
                                <span className="text-[var(--status-error)]">Deactivated</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Create Department Modal */}
      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-dept-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="create-dept-title" className="text-lg font-bold text-[var(--ink-primary)]">
              New Department
            </h2>
            <form onSubmit={(e) => void handleCreateDepartment(e)} className="mt-4 space-y-3">
              {createErr && (
                <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
                  {createErr}
                </p>
              )}
              <input
                type="text"
                placeholder="Department name"
                value={newDeptName}
                onChange={(e) => setNewDeptName(e.target.value)}
                required
                className="field-input"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  placeholder="Building"
                  value={newDeptBuilding}
                  onChange={(e) => setNewDeptBuilding(e.target.value)}
                  required
                  className="field-input"
                />
                <input
                  type="number"
                  placeholder="Floor"
                  value={newDeptFloor}
                  onChange={(e) => setNewDeptFloor(e.target.value)}
                  required
                  className="field-input"
                />
              </div>
              <input
                type="text"
                placeholder="Department phone"
                value={newDeptPhone}
                onChange={(e) => setNewDeptPhone(e.target.value)}
                required
                className="field-input"
              />
              <select
                aria-label="Head doctor"
                value={newDeptHeadId}
                onChange={(e) => setNewDeptHeadId(e.target.value)}
                required
                className="field-input"
              >
                <option value="">Select head doctor…</option>
                {activeDoctors.map((doc) => (
                  <option key={doc.nationalId} value={doc.nationalId}>
                    {doc.fullName || doc.nationalId}
                  </option>
                ))}
              </select>
              <div>
                <label htmlFor="new-dept-head-date" className="mb-1 block text-xs font-medium">
                  Head Start Date
                </label>
                <input
                  id="new-dept-head-date"
                  type="date"
                  value={newDeptHeadDate}
                  onChange={(e) => setNewDeptHeadDate(e.target.value)}
                  className="field-input"
                />
              </div>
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
                  disabled={creating}
                  className="inline-flex min-h-9 items-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)]"
                >
                  {creating ? 'Creating…' : 'Create Department'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Department Modal */}
      {editTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-dept-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setEditTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="edit-dept-title" className="text-lg font-bold text-[var(--ink-primary)]">
              Edit Department #{editTarget.deptId}
            </h2>
            <form onSubmit={(e) => void handleEditDepartment(e)} className="mt-4 space-y-3">
              {editErr && (
                <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
                  {editErr}
                </p>
              )}
              <div>
                <label htmlFor="edit-dept-name" className="mb-1 block text-xs font-medium">
                  Department Name
                </label>
                <input
                  id="edit-dept-name"
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  className="field-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="edit-dept-bldg" className="mb-1 block text-xs font-medium">
                    Building
                  </label>
                  <input
                    id="edit-dept-bldg"
                    type="number"
                    value={editBuilding}
                    onChange={(e) => setEditBuilding(e.target.value)}
                    required
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="edit-dept-floor" className="mb-1 block text-xs font-medium">
                    Floor
                  </label>
                  <input
                    id="edit-dept-floor"
                    type="number"
                    value={editFloor}
                    onChange={(e) => setEditFloor(e.target.value)}
                    required
                    className="field-input"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="edit-dept-phone" className="mb-1 block text-xs font-medium">
                  Phone Number
                </label>
                <input
                  id="edit-dept-phone"
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  required
                  className="field-input"
                />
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
                  {savingEdit ? 'Saving…' : 'Save Department'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
