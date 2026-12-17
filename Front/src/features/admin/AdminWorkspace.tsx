import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { extractApiError, fetchWithAuth } from '../auth/authSession';
import { AdminStatisticsDashboard } from './AdminStatisticsDashboard';

type AdminTab = 'statistics' | 'employees' | 'departments' | 'facilities';
type CreateRole = 'Admin' | 'Doctor' | 'Staff';

interface EmployeeDoctorSummary {
  specialization?: string;
  licenseNo?: number;
  consultationFee?: number;
}

interface EmployeeItem {
  nationalId: string;
  fullName?: string;
  email?: string;
  username?: string;
  roles?: string[];
  deptName?: string | null;
  deptId?: number | null;
  doctor?: EmployeeDoctorSummary | null;
  jobRole?: string | null;
  isActive?: boolean;
  isAdmin?: boolean;
}

interface DepartmentItem {
  deptId: number;
  deptName: string;
  building: number;
  floor: number;
  phoneNo: string;
  headNationalId?: string;
  headName?: string;
  totalEmployees?: number;
  operatingRoomsCount?: number;
}

interface OperatingRoomItem {
  orId: number;
  orName: string;
  orStatus: string;
  floor: number;
  deptId?: number;
  deptName?: string;
}

export function AdminWorkspace({ accessToken }: { accessToken: string }) {
  const [tab, setTab] = useState<AdminTab>('statistics');

  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [activeDoctors, setActiveDoctors] = useState<EmployeeItem[]>([]);
  const [empSearch, setEmpSearch] = useState('');
  const [empRole, setEmpRole] = useState('');
  const [empLoading, setEmpLoading] = useState(false);
  const [empErr, setEmpErr] = useState<string | null>(null);
  const [empMsg, setEmpMsg] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createRole, setCreateRole] = useState<CreateRole>('Doctor');
  const [cNationalId, setCNationalId] = useState('');
  const [cFirstName, setCFirstName] = useState('');
  const [cLastName, setCLastName] = useState('');
  const [cUsername, setCUsername] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cPassword, setCPassword] = useState('');
  const [cGender, setCGender] = useState('Male');
  const [cBirthDate, setCBirthDate] = useState('1990-01-01');
  const [cStreet, setCStreet] = useState('');
  const [cCity, setCCity] = useState('');
  const [cGovernorate, setCGovernorate] = useState('');
  const [cHireDate, setCHireDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [cSalary, setCSalary] = useState('10000');
  const [cDeptId, setCDeptId] = useState('');
  const [cSpec, setCSpec] = useState('');
  const [cLicenseNo, setCLicenseNo] = useState('10001');
  const [cFee, setCFee] = useState('300');
  const [cJobRole, setCJobRole] = useState('Nurse');
  const [creating, setCreating] = useState(false);
  const [createErr, setCreateErr] = useState<string | null>(null);

  const [reactivateTarget, setReactivateTarget] = useState<EmployeeItem | null>(null);
  const [reactivatePassword, setReactivatePassword] = useState('');
  const [reactivating, setReactivating] = useState(false);

  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [deptHeadInputs, setDeptHeadInputs] = useState<Record<number, string>>({});
  const [deptMsg, setDeptMsg] = useState<string | null>(null);
  const [deptErr, setDeptErr] = useState<string | null>(null);
  const [showCreateDeptModal, setShowCreateDeptModal] = useState(false);
  const [newDeptName, setNewDeptName] = useState('');
  const [newDeptBuilding, setNewDeptBuilding] = useState('1');
  const [newDeptFloor, setNewDeptFloor] = useState('1');
  const [newDeptPhone, setNewDeptPhone] = useState('');
  const [newDeptHeadId, setNewDeptHeadId] = useState('');
  const [creatingDept, setCreatingDept] = useState(false);

  const [rooms, setRooms] = useState<OperatingRoomItem[]>([]);
  const [roomMsg, setRoomMsg] = useState<string | null>(null);
  const [roomErr, setRoomErr] = useState<string | null>(null);
  const [showCreateRoomModal, setShowCreateRoomModal] = useState(false);
  const [newRoomName, setNewRoomName] = useState('');
  const [newRoomFloor, setNewRoomFloor] = useState('1');
  const [newRoomDeptId, setNewRoomDeptId] = useState('');
  const [creatingRoom, setCreatingRoom] = useState(false);

  const triggerReload = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const fetchEmployees = async () => {
      const params = new URLSearchParams({ Page: '1', PageSize: '50' });
      if (empSearch.trim()) params.set('Search', empSearch.trim());
      if (empRole) params.set('Role', empRole);
      const res = await fetchWithAuth(
        `/api/v1/admin/employees?${params.toString()}`,
        { signal: controller.signal },
        accessToken,
      );
      if (!res.ok) {
        if (!controller.signal.aborted) {
          setEmpErr(await extractApiError(res, `Failed to load employees (HTTP ${res.status}).`));
        }
        return;
      }
      const data = (await res.json()) as { items?: EmployeeItem[] };
      if (!controller.signal.aborted) {
        setEmployees(Array.isArray(data.items) ? data.items : []);
        setEmpErr(null);
      }
    };

    const fetchActiveDoctors = async () => {
      const res = await fetchWithAuth(
        '/api/v1/admin/employees?Role=Doctor&IsActive=true&Page=1&PageSize=100',
        { signal: controller.signal },
        accessToken,
      );
      if (res.ok && !controller.signal.aborted) {
        const data = (await res.json()) as { items?: EmployeeItem[] };
        setActiveDoctors(Array.isArray(data.items) ? data.items : []);
      }
    };

    const fetchDepartments = async () => {
      const res = await fetchWithAuth(
        '/api/v1/departments',
        { signal: controller.signal },
        accessToken,
      );
      if (res.ok && !controller.signal.aborted) {
        const list = (await res.json()) as DepartmentItem[];
        setDepartments(Array.isArray(list) ? list : []);
      }
    };

    const fetchRooms = async () => {
      const res = await fetchWithAuth(
        '/api/v1/operating-rooms',
        { signal: controller.signal },
        accessToken,
      );
      if (res.ok && !controller.signal.aborted) {
        const list = (await res.json()) as OperatingRoomItem[];
        setRooms(Array.isArray(list) ? list : []);
      }
    };

    void (async () => {
      try {
        if (tab === 'employees') {
          setEmpLoading(true);
          await Promise.all([fetchEmployees(), fetchDepartments()]);
        } else if (tab === 'departments') {
          await Promise.all([fetchDepartments(), fetchActiveDoctors()]);
        } else if (tab === 'facilities') {
          await Promise.all([fetchRooms(), fetchDepartments()]);
        }
      } catch {
        if (!controller.signal.aborted && tab === 'employees') {
          setEmpErr('Connection interrupted while loading employees.');
        }
      } finally {
        if (!controller.signal.aborted && tab === 'employees') {
          setEmpLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [accessToken, tab, empRole, empSearch, reloadTick]);

  const handleEmployeeAction = async (
    nationalId: string,
    action: 'promote' | 'revoke' | 'deactivate',
  ) => {
    setEmpMsg(null);
    setEmpErr(null);

    const config =
      action === 'promote'
        ? { url: `/api/v1/admin/employees/${encodeURIComponent(nationalId)}/promote-admin`, method: 'PUT' }
        : action === 'revoke'
          ? { url: `/api/v1/admin/employees/${encodeURIComponent(nationalId)}/admin-role`, method: 'DELETE' }
          : { url: `/api/v1/admin/employees/${encodeURIComponent(nationalId)}/deactivate`, method: 'PATCH' };

    try {
      const res = await fetchWithAuth(config.url, { method: config.method }, accessToken);
      if (res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        setEmpMsg(body.message || 'Employee updated.');
        triggerReload();
      } else {
        setEmpErr(await extractApiError(res, `Action failed (HTTP ${res.status}).`));
      }
    } catch {
      setEmpErr('Connection interrupted.');
    }
  };

  const handleReactivateEmployee = async (e: FormEvent) => {
    e.preventDefault();
    if (!reactivateTarget || reactivating) return;
    if (reactivatePassword.length < 8) {
      setEmpErr('New password must be at least 8 characters.');
      return;
    }

    setReactivating(true);
    setEmpErr(null);
    setEmpMsg(null);

    try {
      const res = await fetchWithAuth(
        `/api/v1/admin/employees/${encodeURIComponent(reactivateTarget.nationalId)}/reactivate`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            newPassword: reactivatePassword,
            confirmEmailImmediately: true,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        setEmpMsg(body.message || 'Employee reactivated.');
        setReactivateTarget(null);
        setReactivatePassword('');
        triggerReload();
      } else {
        setEmpErr(await extractApiError(res, 'Unable to reactivate employee.'));
      }
    } catch {
      setEmpErr('Connection interrupted.');
    } finally {
      setReactivating(false);
    }
  };

  const handleTransferDepartment = async (nationalId: string, deptValue: string) => {
    setEmpMsg(null);
    setEmpErr(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/admin/employees/${encodeURIComponent(nationalId)}/department`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deptId: deptValue ? Number(deptValue) : null }),
        },
        accessToken,
      );
      if (res.ok) {
        setEmpMsg('Department assignment updated.');
        triggerReload();
      } else {
        setEmpErr(await extractApiError(res, 'Unable to update department assignment.'));
      }
    } catch {
      setEmpErr('Connection interrupted.');
    }
  };

  const handleCreateEmployee = async (e: FormEvent) => {
    e.preventDefault();
    if (creating) return;
    setCreateErr(null);

    if (!cNationalId.trim() || !cFirstName.trim() || !cLastName.trim() || !cEmail.trim() || !cPassword) {
      setCreateErr('Please fill all required fields.');
      return;
    }

    setCreating(true);
    const cleanedUsername = cUsername.trim().replace(/^@/, '');

    const endpoint =
      createRole === 'Admin'
        ? '/api/v1/admin/employees/admins'
        : createRole === 'Doctor'
          ? '/api/v1/admin/employees/doctors'
          : '/api/v1/admin/employees/staff';

    const basePayload: Record<string, unknown> = {
      nationalId: cNationalId.trim(),
      ...(cleanedUsername ? { username: cleanedUsername } : {}),
      email: cEmail.trim(),
      password: cPassword,
      firstName: cFirstName.trim(),
      lastName: cLastName.trim(),
      gender: cGender,
      birthDate: cBirthDate,
      street: cStreet.trim() || 'Main St',
      city: cCity.trim() || 'Cairo',
      governorate: cGovernorate.trim() || 'Cairo',
      hireDate: cHireDate,
      salary: Number(cSalary) || 0,
      deptId: cDeptId ? Number(cDeptId) : null,
      isPatient: false,
    };

    if (createRole === 'Doctor') {
      basePayload.specialization = cSpec.trim() || 'General Medicine';
      basePayload.licenseNo = Number(cLicenseNo) || 10001;
      basePayload.consultationFee = Number(cFee) || 0;
    } else if (createRole === 'Staff') {
      basePayload.jobRole = cJobRole.trim() || 'Nurse';
    }

    try {
      const res = await fetchWithAuth(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(basePayload),
        },
        accessToken,
      );
      if (res.ok) {
        setShowCreateModal(false);
        setEmpMsg(`${createRole} account created.`);
        setCNationalId('');
        setCFirstName('');
        setCLastName('');
        setCUsername('');
        setCEmail('');
        setCPassword('');
        triggerReload();
      } else {
        setCreateErr(await extractApiError(res, `Unable to create ${createRole} (HTTP ${res.status}).`));
      }
    } catch {
      setCreateErr('Connection interrupted.');
    } finally {
      setCreating(false);
    }
  };

  const handleCreateDepartment = async (e: FormEvent) => {
    e.preventDefault();
    if (creatingDept) return;
    setDeptErr(null);
    setDeptMsg(null);

    if (!newDeptName.trim() || !newDeptPhone.trim() || !newDeptHeadId) {
      setDeptErr('Department name, phone number, and head doctor are required.');
      return;
    }

    setCreatingDept(true);
    try {
      const res = await fetchWithAuth(
        '/api/v1/departments',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deptName: newDeptName.trim(),
            building: Number(newDeptBuilding) || 1,
            floor: Number(newDeptFloor) || 1,
            phoneNo: newDeptPhone.trim(),
            headNationalId: newDeptHeadId,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setShowCreateDeptModal(false);
        setNewDeptName('');
        setNewDeptPhone('');
        setNewDeptHeadId('');
        setDeptMsg('Department created.');
        triggerReload();
      } else {
        setDeptErr(await extractApiError(res, 'Unable to create department.'));
      }
    } catch {
      setDeptErr('Connection interrupted.');
    } finally {
      setCreatingDept(false);
    }
  };

  const handleAssignHead = async (deptId: number) => {
    const headNationalId = (deptHeadInputs[deptId] ?? '').trim();
    if (!headNationalId) return;
    setDeptMsg(null);
    setDeptErr(null);

    try {
      const res = await fetchWithAuth(
        `/api/v1/departments/${deptId}/head`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ headNationalId }),
        },
        accessToken,
      );
      if (res.ok) {
        setDeptMsg('Department head assigned.');
        triggerReload();
      } else {
        setDeptErr(await extractApiError(res, `Failed to assign head (HTTP ${res.status}).`));
      }
    } catch {
      setDeptErr('Connection interrupted.');
    }
  };

  const handleCreateRoom = async (e: FormEvent) => {
    e.preventDefault();
    if (creatingRoom) return;
    setRoomErr(null);
    setRoomMsg(null);

    if (!newRoomName.trim() || !newRoomDeptId) {
      setRoomErr('Operating room name and department are required.');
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
            floor: Number(newRoomFloor) || 1,
            orStatus: 'Available',
            deptId: Number(newRoomDeptId),
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setShowCreateRoomModal(false);
        setNewRoomName('');
        setRoomMsg('Operating room created.');
        triggerReload();
      } else {
        setRoomErr(await extractApiError(res, 'Unable to create operating room.'));
      }
    } catch {
      setRoomErr('Connection interrupted.');
    } finally {
      setCreatingRoom(false);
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3">
        {(
          [
            { id: 'statistics', label: 'Statistics & Charts' },
            { id: 'employees', label: 'Workers & Onboarding' },
            { id: 'departments', label: 'Departments & Heads' },
            { id: 'facilities', label: 'Operating Rooms' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${tab === t.id
                ? 'bg-[var(--brand-solid)] text-[var(--brand-solid-ink)]'
                : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
              }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'statistics' && <AdminStatisticsDashboard accessToken={accessToken} />}

      {tab === 'employees' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                placeholder="Search name, ID, email…"
                className="field-input w-56"
              />
              <select
                value={empRole}
                onChange={(e) => setEmpRole(e.target.value)}
                className="field-input w-36"
              >
                <option value="">All Roles</option>
                <option value="Doctor">Doctors</option>
                <option value="Staff">Staff</option>
                <option value="Admin">Admins</option>
              </select>
              <button
                type="button"
                onClick={triggerReload}
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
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
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
            >
              + Create Worker / Admin
            </button>
          </div>

          {empMsg && (
            <p role="status" className="text-xs font-semibold text-[var(--status-success-ink)]">
              {empMsg}
            </p>
          )}
          {empErr && (
            <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
              {empErr}
            </p>
          )}

          <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-card)]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-xs font-semibold text-[var(--ink-muted)]">
                <tr>
                  <th className="px-4 py-3">Worker</th>
                  <th className="px-4 py-3">Roles &amp; Specialty</th>
                  <th className="px-4 py-3">Department</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {empLoading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-xs text-[var(--ink-muted)]">
                      Loading workers…
                    </td>
                  </tr>
                ) : employees.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-xs text-[var(--ink-muted)]">
                      No workers found.
                    </td>
                  </tr>
                ) : (
                  employees.map((emp) => {
                    const isEmpAdmin = emp.isAdmin || emp.roles?.includes('Admin');
                    const subtitle = emp.doctor?.specialization || emp.jobRole || '';
                    return (
                      <tr key={emp.nationalId}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[var(--ink-primary)]">
                            {emp.fullName || emp.nationalId}
                          </p>
                          <p className="text-xs text-[var(--ink-muted)]">
                            {emp.email || emp.nationalId}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p className="font-semibold text-[var(--brand-primary)]">
                            {emp.roles?.join(', ') || 'Employee'}
                          </p>
                          {subtitle && (
                            <p className="text-[var(--ink-muted)]">{subtitle}</p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <select
                            aria-label={`Department for ${emp.fullName || emp.nationalId}`}
                            value={emp.deptId != null ? String(emp.deptId) : ''}
                            onChange={(e) =>
                              void handleTransferDepartment(emp.nationalId, e.target.value)
                            }
                            className="field-input max-w-44 py-1 text-xs"
                          >
                            <option value="">{emp.deptName ? 'Unassigned' : 'Unassigned'}</option>
                            {departments.map((d) => (
                              <option key={d.deptId} value={d.deptId}>
                                {d.deptName}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium">
                          {emp.isActive === false ? (
                            <span className="text-[var(--status-error)]">Deactivated</span>
                          ) : (
                            <span className="text-[var(--status-success-ink)]">Active</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                          {emp.isActive === false ? (
                            <button
                              type="button"
                              onClick={() => {
                                setReactivateTarget(emp);
                                setReactivatePassword('');
                              }}
                              className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                            >
                              Reactivate
                            </button>
                          ) : (
                            <>
                              {!isEmpAdmin ? (
                                <button
                                  type="button"
                                  onClick={() => void handleEmployeeAction(emp.nationalId, 'promote')}
                                  className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                                >
                                  Make Admin
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void handleEmployeeAction(emp.nationalId, 'revoke')}
                                  className="text-xs font-semibold text-[var(--status-warn)] hover:underline"
                                >
                                  Revoke Admin
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void handleEmployeeAction(emp.nationalId, 'deactivate')}
                                className="text-xs font-semibold text-[var(--status-error)] hover:underline"
                              >
                                Deactivate
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'departments' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-[var(--ink-muted)]">
              Manage hospital departments and appoint head doctors.
            </p>
            <button
              type="button"
              onClick={() => {
                setDeptErr(null);
                setShowCreateDeptModal(true);
              }}
              className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
            >
              + New Department
            </button>
          </div>
          {deptMsg && (
            <p role="status" className="text-xs font-semibold text-[var(--status-success-ink)]">
              {deptMsg}
            </p>
          )}
          {deptErr && (
            <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
              {deptErr}
            </p>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {departments.map((d) => (
              <div
                key={d.deptId}
                className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[var(--ink-primary)]">
                      {d.deptName}
                    </h3>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Bldg {d.building} · Floor {d.floor} · {d.phoneNo}
                    </p>
                  </div>
                  <span className="rounded-full bg-[var(--surface-tint)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-primary)]">
                    #{d.deptId}
                  </span>
                </div>
                <p className="text-xs text-[var(--ink-primary)]">
                  Current Head: <span className="font-semibold">{d.headName || d.headNationalId || 'None'}</span>
                </p>
                <div className="flex gap-2">
                  <select
                    value={deptHeadInputs[d.deptId] ?? ''}
                    onChange={(e) =>
                      setDeptHeadInputs((p) => ({ ...p, [d.deptId]: e.target.value }))
                    }
                    className="field-input flex-1"
                  >
                    <option value="">Select doctor to assign head…</option>
                    {activeDoctors.map((doc) => (
                      <option key={doc.nationalId} value={doc.nationalId}>
                        {doc.fullName || doc.nationalId}
                        {doc.doctor?.specialization ? ` (${doc.doctor.specialization})` : ''}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleAssignHead(d.deptId)}
                    className="inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
                  >
                    Assign Head
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'facilities' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-[var(--ink-muted)]">
              Create and update operating room operational statuses.
            </p>
            <button
              type="button"
              onClick={() => {
                setRoomErr(null);
                setShowCreateRoomModal(true);
              }}
              className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
            >
              + New Operating Room
            </button>
          </div>
          {roomMsg && (
            <p role="status" className="text-xs font-semibold text-[var(--status-success-ink)]">
              {roomMsg}
            </p>
          )}
          {roomErr && (
            <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
              {roomErr}
            </p>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rooms.map((rm) => (
              <div
                key={rm.orId}
                className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-[var(--ink-primary)]">{rm.orName}</h3>
                    {rm.deptName && (
                      <p className="text-xs text-[var(--ink-muted)]">{rm.deptName}</p>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-[var(--brand-primary)]">
                    Floor {rm.floor}
                  </span>
                </div>
                <select
                  value={rm.orStatus}
                  onChange={(e) => void handleUpdateRoomStatus(rm.orId, e.target.value)}
                  className="field-input"
                >
                  <option value="Available">Available</option>
                  <option value="Occupied">Occupied</option>
                  <option value="Maintenance">Maintenance</option>
                  <option value="Out of Service">Out of Service</option>
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {reactivateTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setReactivateTarget(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">
              Reactivate {reactivateTarget.fullName || reactivateTarget.nationalId}
            </h2>
            <form onSubmit={(e) => void handleReactivateEmployee(e)} className="mt-4 space-y-3">
              <input
                type="password"
                value={reactivatePassword}
                onChange={(e) => setReactivatePassword(e.target.value)}
                placeholder="Temporary password (8+ chars)"
                minLength={8}
                required
                className="field-input"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReactivateTarget(null)}
                  className="inline-flex min-h-9 items-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reactivating}
                  className="inline-flex min-h-9 items-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)]"
                >
                  {reactivating ? 'Reactivating…' : 'Reactivate'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCreateDeptModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowCreateDeptModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">New Department</h2>
            <form onSubmit={(e) => void handleCreateDepartment(e)} className="mt-4 space-y-3">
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
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateDeptModal(false)}
                  className="inline-flex min-h-9 items-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingDept}
                  className="inline-flex min-h-9 items-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)]"
                >
                  {creatingDept ? 'Creating…' : 'Create Department'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCreateRoomModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowCreateRoomModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">New Operating Room</h2>
            <form onSubmit={(e) => void handleCreateRoom(e)} className="mt-4 space-y-3">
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
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateRoomModal(false)}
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

      {showCreateModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-worker-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setShowCreateModal(false)}
        >
          <div
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="create-worker-title" className="text-lg font-bold text-[var(--ink-primary)]">
                Create {createRole} Account
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-muted)]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateEmployee(e)} className="mt-4 space-y-3">
              {createErr && (
                <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
                  {createErr}
                </p>
              )}
              <div className="grid grid-cols-3 gap-2">
                {(['Doctor', 'Staff', 'Admin'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setCreateRole(r)}
                    className={`min-h-9 rounded-full text-xs font-semibold ${createRole === r
                        ? 'bg-[var(--brand-solid)] text-[var(--brand-solid-ink)]'
                        : 'border border-[var(--border-subtle)] text-[var(--ink-muted)]'
                      }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="National ID (digits)"
                  value={cNationalId}
                  onChange={(e) => setCNationalId(e.target.value)}
                  className="field-input"
                  required
                />
                <input
                  type="text"
                  placeholder="Username (optional)"
                  value={cUsername}
                  onChange={(e) => setCUsername(e.target.value)}
                  className="field-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="First name"
                  value={cFirstName}
                  onChange={(e) => setCFirstName(e.target.value)}
                  className="field-input"
                  required
                />
                <input
                  type="text"
                  placeholder="Last name"
                  value={cLastName}
                  onChange={(e) => setCLastName(e.target.value)}
                  className="field-input"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="email"
                  placeholder="Email"
                  value={cEmail}
                  onChange={(e) => setCEmail(e.target.value)}
                  className="field-input"
                  required
                />
                <input
                  type="password"
                  placeholder="Password (8+ chars)"
                  value={cPassword}
                  onChange={(e) => setCPassword(e.target.value)}
                  className="field-input"
                  required
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <select value={cGender} onChange={(e) => setCGender(e.target.value)} className="field-input">
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
                <input type="date" value={cBirthDate} onChange={(e) => setCBirthDate(e.target.value)} className="field-input" required />
                <input type="date" value={cHireDate} onChange={(e) => setCHireDate(e.target.value)} className="field-input" required />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input type="text" placeholder="Street" value={cStreet} onChange={(e) => setCStreet(e.target.value)} className="field-input" />
                <input type="text" placeholder="City" value={cCity} onChange={(e) => setCCity(e.target.value)} className="field-input" />
                <input type="text" placeholder="Governorate" value={cGovernorate} onChange={(e) => setCGovernorate(e.target.value)} className="field-input" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input type="number" placeholder="Salary" value={cSalary} onChange={(e) => setCSalary(e.target.value)} className="field-input" required />
                <select value={cDeptId} onChange={(e) => setCDeptId(e.target.value)} className="field-input">
                  <option value="">No department</option>
                  {departments.map((d) => (
                    <option key={d.deptId} value={d.deptId}>
                      {d.deptName}
                    </option>
                  ))}
                </select>
              </div>
              {createRole === 'Doctor' && (
                <div className="grid grid-cols-3 gap-3">
                  <input type="text" placeholder="Specialization" value={cSpec} onChange={(e) => setCSpec(e.target.value)} className="field-input" required />
                  <input type="number" placeholder="License No" value={cLicenseNo} onChange={(e) => setCLicenseNo(e.target.value)} className="field-input" required />
                  <input type="number" placeholder="Fee (EGP)" value={cFee} onChange={(e) => setCFee(e.target.value)} className="field-input" required />
                </div>
              )}
              {createRole === 'Staff' && (
                <input type="text" placeholder="Job role (e.g. Nurse)" value={cJobRole} onChange={(e) => setCJobRole(e.target.value)} className="field-input" required />
              )}
              <button
                type="submit"
                disabled={creating}
                className="inline-flex min-h-10 w-full items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
              >
                {creating ? 'Creating…' : `Create ${createRole}`}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
