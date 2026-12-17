import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AdminStatisticsDashboard } from './AdminStatisticsDashboard';

type AdminTab = 'statistics' | 'employees' | 'departments' | 'facilities';
type CreateRole = 'Admin' | 'Doctor' | 'Staff';

interface EmployeeItem {
  nationalId: string;
  fullName?: string;
  email?: string;
  username?: string;
  roles?: string[];
  departmentName?: string;
  deptId?: number | null;
  specialization?: string;
  jobRole?: string;
  isActive?: boolean;
}

interface DepartmentItem {
  deptId: number;
  deptName: string;
  building: number;
  floor: number;
  phoneNo: string;
  headNationalId?: string;
  headName?: string;
}

interface OperatingRoomItem {
  orId: number;
  orName: string;
  orStatus: string;
  floor: number;
  deptName?: string;
}

export function AdminWorkspace({ accessToken }: { accessToken: string }) {
  const [tab, setTab] = useState<AdminTab>('statistics');

  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [empSearch, setEmpSearch] = useState('');
  const [empRole, setEmpRole] = useState('');
  const [empLoading, setEmpLoading] = useState(false);
  const [empErr, setEmpErr] = useState<string | null>(null);
  const [empMsg, setEmpMsg] = useState<string | null>(null);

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

  const [departments, setDepartments] = useState<DepartmentItem[]>([]);
  const [deptHeadInputs, setDeptHeadInputs] = useState<Record<number, string>>({});
  const [deptMsg, setDeptMsg] = useState<string | null>(null);
  const [deptErr, setDeptErr] = useState<string | null>(null);

  const [rooms, setRooms] = useState<OperatingRoomItem[]>([]);

  const loadEmployees = useCallback(async () => {
    setEmpLoading(true);
    setEmpErr(null);
    const params = new URLSearchParams({ Page: '1', PageSize: '50' });
    if (empSearch.trim()) params.set('Search', empSearch.trim());
    if (empRole) params.set('Role', empRole);

    try {
      const res = await fetch(`/api/v1/admin/employees?${params.toString()}`, {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
      });
      if (!res.ok) {
        setEmpErr(`Failed to load employees (HTTP ${res.status}).`);
        return;
      }
      const data = (await res.json()) as { items?: EmployeeItem[] };
      setEmployees(Array.isArray(data.items) ? data.items : []);
    } catch {
      setEmpErr('Connection interrupted while loading employees.');
    } finally {
      setEmpLoading(false);
    }
  }, [accessToken, empRole, empSearch]);

  const loadDepartments = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/departments', {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
      });
      if (res.ok) {
        const list = (await res.json()) as DepartmentItem[];
        setDepartments(Array.isArray(list) ? list : []);
      }
    } catch {
      // Ignore transient error
    }
  }, [accessToken]);

  const loadRooms = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/operating-rooms', {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
      });
      if (res.ok) {
        const list = (await res.json()) as OperatingRoomItem[];
        setRooms(Array.isArray(list) ? list : []);
      }
    } catch {
      // Ignore transient error
    }
  }, [accessToken]);

  useEffect(() => {
    if (tab === 'employees') {
      void loadEmployees();
      void loadDepartments();
    } else if (tab === 'departments') {
      void loadDepartments();
      void loadEmployees();
    } else if (tab === 'facilities') {
      void loadRooms();
    }
  }, [tab, loadEmployees, loadDepartments, loadRooms]);

  const handleEmployeeAction = async (
    nationalId: string,
    action: 'promote' | 'revoke' | 'deactivate',
  ) => {
    setEmpMsg(null);
    setEmpErr(null);

    const config =
      action === 'promote'
        ? { url: `/api/v1/admin/employees/${nationalId}/promote-admin`, method: 'PUT' }
        : action === 'revoke'
          ? { url: `/api/v1/admin/employees/${nationalId}/admin-role`, method: 'DELETE' }
          : { url: `/api/v1/admin/employees/${nationalId}/deactivate`, method: 'PATCH' };

    try {
      const res = await fetch(config.url, {
        method: config.method,
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
      });
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      if (res.ok) {
        setEmpMsg(body.message || 'Employee updated.');
        void loadEmployees();
      } else {
        setEmpErr(body.message || `Action failed (HTTP ${res.status}).`);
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
      basePayload.jobRole = cJobRole.trim() || 'Staff';
    }

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify(basePayload),
      });
      if (res.ok) {
        setShowCreateModal(false);
        setEmpMsg(`${createRole} account created.`);
        setCNationalId('');
        setCFirstName('');
        setCLastName('');
        setCUsername('');
        setCEmail('');
        setCPassword('');
        void loadEmployees();
      } else {
        const err = (await res.json().catch(() => ({}))) as { message?: string; detail?: string };
        setCreateErr(err.message || err.detail || `Unable to create ${createRole} (HTTP ${res.status}).`);
      }
    } catch {
      setCreateErr('Connection interrupted.');
    } finally {
      setCreating(false);
    }
  };

  const handleAssignHead = async (deptId: number) => {
    const headNationalId = (deptHeadInputs[deptId] ?? '').trim();
    if (!headNationalId) return;
    setDeptMsg(null);
    setDeptErr(null);

    try {
      const res = await fetch(`/api/v1/departments/${deptId}/head`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ headNationalId }),
      });
      const body = (await res.json().catch(() => ({}))) as { message?: string };
      if (res.ok) {
        setDeptMsg('Department head assigned.');
        void loadDepartments();
      } else {
        setDeptErr(body.message || `Failed to assign head (HTTP ${res.status}).`);
      }
    } catch {
      setDeptErr('Connection interrupted.');
    }
  };

  const handleUpdateRoomStatus = async (orId: number, orStatus: string) => {
    try {
      const res = await fetch(`/api/v1/operating-rooms/${orId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ orStatus }),
      });
      if (res.ok) void loadRooms();
    } catch {
      // Ignore transient error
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
                onClick={() => void loadEmployees()}
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
              >
                Filter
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
                  <th className="px-4 py-3">Roles</th>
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
                    const isEmpAdmin = emp.roles?.includes('Admin');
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
                        <td className="px-4 py-3 text-xs font-semibold text-[var(--brand-primary)]">
                          {emp.roles?.join(', ') || emp.specialization || emp.jobRole || 'Employee'}
                        </td>
                        <td className="px-4 py-3 text-xs text-[var(--ink-muted)]">
                          {emp.departmentName || 'Unassigned'}
                        </td>
                        <td className="px-4 py-3 text-xs">
                          {emp.isActive === false ? 'Deactivated' : 'Active'}
                        </td>
                        <td className="px-4 py-3 text-right space-x-2">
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
                    {employees
                      .filter((emp) => emp.roles?.includes('Doctor') || emp.specialization)
                      .map((doc) => (
                        <option key={doc.nationalId} value={doc.nationalId}>
                          {doc.fullName || doc.nationalId}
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((rm) => (
            <div
              key={rm.orId}
              className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[var(--ink-primary)]">{rm.orName}</h3>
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
