import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { extractApiError, fetchWithAuth, unwrapApiData } from '../auth/authSession';
import {
  CURRENCY_FMT,
  type DepartmentSummaryDto,
  type EmployeeDetailDto,
  type EmployeeDirectoryItemDto,
  type PagedResponse,
} from './adminTypes';

type CreateRole = 'Admin' | 'Doctor' | 'Staff';

function parsePhones(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function AdminEmployeesSection({
  accessToken,
  departments,
  onMutated,
}: {
  accessToken: string;
  departments: DepartmentSummaryDto[];
  onMutated?: () => void;
}) {
  const [employees, setEmployees] = useState<EmployeeDirectoryItemDto[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [empSearch, setEmpSearch] = useState('');
  const [empRole, setEmpRole] = useState('');
  const [empActiveFilter, setEmpActiveFilter] = useState('');
  const [empDeptFilter, setEmpDeptFilter] = useState('');
  const [empLoading, setEmpLoading] = useState(false);
  const [empErr, setEmpErr] = useState<string | null>(null);
  const [empMsg, setEmpMsg] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Detail modal
  const [detailTargetId, setDetailTargetId] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<EmployeeDetailDto | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailErr, setDetailErr] = useState<string | null>(null);

  // Create modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createRole, setCreateRole] = useState<CreateRole>('Doctor');
  const [cNationalId, setCNationalId] = useState('');
  const [cFirstName, setCFirstName] = useState('');
  const [cMiddleName, setCMiddleName] = useState('');
  const [cLastName, setCLastName] = useState('');
  const [cUsername, setCUsername] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cPassword, setCPassword] = useState('');
  const [cGender, setCGender] = useState('Male');
  const [cBirthDate, setCBirthDate] = useState('1990-01-01');
  const [cStreet, setCStreet] = useState('');
  const [cCity, setCCity] = useState('');
  const [cGovernorate, setCGovernorate] = useState('');
  const [cPhones, setCPhones] = useState('');
  const [cHireDate, setCHireDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [cSalary, setCSalary] = useState('10000');
  const [cDeptId, setCDeptId] = useState('');
  const [cSpec, setCSpec] = useState('');
  const [cLicenseNo, setCLicenseNo] = useState('10001');
  const [cFee, setCFee] = useState('300');
  const [cJobRole, setCJobRole] = useState('Nurse');
  const [creating, setCreating] = useState(false);
  const [createErr, setCreateErr] = useState<string | null>(null);

  // Edit modal
  const [editTarget, setEditTarget] = useState<EmployeeDetailDto | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [eFirstName, setEFirstName] = useState('');
  const [eMiddleName, setEMiddleName] = useState('');
  const [eLastName, setELastName] = useState('');
  const [eUsername, setEUsername] = useState('');
  const [eEmail, setEEmail] = useState('');
  const [eStreet, setEStreet] = useState('');
  const [eCity, setECity] = useState('');
  const [eGovernorate, setEGovernorate] = useState('');
  const [ePhones, setEPhones] = useState('');
  const [eHireDate, setEHireDate] = useState('');
  const [eSalary, setESalary] = useState('');
  const [eJobRole, setEJobRole] = useState('');
  const [eSpec, setESpec] = useState('');
  const [eLicenseNo, setELicenseNo] = useState('');
  const [eFee, setEFee] = useState('');
  const [editing, setEditing] = useState(false);
  const [editErr, setEditErr] = useState<string | null>(null);

  // Reactivate modal
  const [reactivateTarget, setReactivateTarget] = useState<EmployeeDirectoryItemDto | null>(null);
  const [reactivatePassword, setReactivatePassword] = useState('');
  const [reactivateConfirmEmail, setReactivateConfirmEmail] = useState(true);
  const [reactivating, setReactivating] = useState(false);
  const [reactivateErr, setReactivateErr] = useState<string | null>(null);

  const triggerReload = useCallback(() => {
    setReloadTick((t) => t + 1);
    onMutated?.();
  }, [onMutated]);

  useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      setEmpLoading(true);
      try {
        const params = new URLSearchParams({
          Page: String(page),
          PageSize: String(pageSize),
        });
        if (empSearch.trim()) params.set('Search', empSearch.trim());
        if (empRole) params.set('Role', empRole);
        if (empActiveFilter) params.set('IsActive', empActiveFilter);
        if (empDeptFilter) params.set('DeptId', empDeptFilter);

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
        const data = unwrapApiData<PagedResponse<EmployeeDirectoryItemDto>>(await res.json());
        if (!controller.signal.aborted) {
          setEmployees(Array.isArray(data.items) ? data.items : []);
          setTotalCount(typeof data.totalCount === 'number' ? data.totalCount : 0);
          setEmpErr(null);
        }
      } catch {
        if (!controller.signal.aborted) {
          setEmpErr('Connection interrupted while loading employees.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setEmpLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [accessToken, page, empSearch, empRole, empActiveFilter, empDeptFilter, reloadTick]);

  const openDetailModal = async (nationalId: string) => {
    setDetailTargetId(nationalId);
    setDetailData(null);
    setDetailErr(null);
    setDetailLoading(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/admin/employees/${encodeURIComponent(nationalId)}`,
        {},
        accessToken,
      );
      if (!res.ok) {
        setDetailErr(await extractApiError(res, `Failed to load employee details (HTTP ${res.status}).`));
        return;
      }
      const detail = unwrapApiData<EmployeeDetailDto>(await res.json());
      setDetailData(detail);
    } catch {
      setDetailErr('Connection interrupted while loading employee details.');
    } finally {
      setDetailLoading(false);
    }
  };

  const openEditModal = async (nationalId: string) => {
    setEditErr(null);
    setEditLoading(true);
    setEditTarget(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/admin/employees/${encodeURIComponent(nationalId)}`,
        {},
        accessToken,
      );
      if (!res.ok) {
        setEmpErr(await extractApiError(res, `Unable to load employee for editing (HTTP ${res.status}).`));
        return;
      }
      const detail = unwrapApiData<EmployeeDetailDto>(await res.json());
      setEditTarget(detail);
      setEFirstName(detail.firstName ?? '');
      setEMiddleName(detail.middleName ?? '');
      setELastName(detail.lastName ?? '');
      setEUsername(detail.username ?? '');
      setEEmail(detail.email ?? '');
      setEStreet(detail.street ?? '');
      setECity(detail.city ?? '');
      setEGovernorate(detail.governorate ?? '');
      setEPhones(Array.isArray(detail.phoneNumbers) ? detail.phoneNumbers.join(', ') : '');
      setEHireDate(detail.hireDate ?? '');
      setESalary(String(detail.salary ?? 0));
      setEJobRole(detail.jobRole ?? '');
      setESpec(detail.doctor?.specialization ?? '');
      setELicenseNo(detail.doctor?.licenseNo != null ? String(detail.doctor.licenseNo) : '');
      setEFee(detail.doctor?.consultationFee != null ? String(detail.doctor.consultationFee) : '');
    } catch {
      setEmpErr('Connection interrupted while loading employee for editing.');
    } finally {
      setEditLoading(false);
    }
  };

  const handleEditEmployee = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget || editing) return;
    setEditErr(null);

    if (!eFirstName.trim() || !eLastName.trim() || !eStreet.trim() || !eCity.trim() || !eGovernorate.trim()) {
      setEditErr('First name, last name, street, city, and governorate are required.');
      return;
    }

    const isDoc = Boolean(editTarget.doctor) || editTarget.roles.includes('Doctor');
    const isStaff = editTarget.jobRole != null || editTarget.roles.includes('Staff');

    if (isDoc && !eSpec.trim()) {
      setEditErr('Specialization is required for doctors.');
      return;
    }
    if (isStaff && !eJobRole.trim()) {
      setEditErr('Job role is required for staff employees.');
      return;
    }

    const salaryNum = Number(eSalary);
    if (!Number.isFinite(salaryNum) || salaryNum < 0) {
      setEditErr('Salary must be a non-negative number.');
      return;
    }

    const payload: Record<string, unknown> = {
      firstName: eFirstName.trim(),
      middleName: eMiddleName.trim(),
      lastName: eLastName.trim(),
      street: eStreet.trim(),
      city: eCity.trim(),
      governorate: eGovernorate.trim(),
      phoneNumbers: parsePhones(ePhones),
      salary: Math.round(salaryNum),
    };

    if (eEmail.trim()) payload.email = eEmail.trim();
    const cleanedUser = eUsername.trim().replace(/^@/, '');
    if (cleanedUser) payload.username = cleanedUser;
    if (eHireDate) payload.hireDate = eHireDate;

    if (isStaff) {
      payload.jobRole = eJobRole.trim();
    }
    if (isDoc) {
      payload.specialization = eSpec.trim();
      const lic = Number(eLicenseNo);
      if (!Number.isFinite(lic) || lic < 1) {
        setEditErr('License number must be a positive integer.');
        return;
      }
      payload.licenseNo = Math.round(lic);
      const fee = Number(eFee);
      if (!Number.isFinite(fee) || fee < 0) {
        setEditErr('Consultation fee must be 0 or greater.');
        return;
      }
      payload.consultationFee = Math.round(fee);
    }

    setEditing(true);
    try {
      const res = await fetchWithAuth(
        `/api/v1/admin/employees/${encodeURIComponent(editTarget.nationalId)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        accessToken,
      );
      if (res.ok) {
        const updated = unwrapApiData<EmployeeDetailDto>(await res.json());
        if (detailTargetId === updated.nationalId) {
          setDetailData(updated);
        }
        setEditTarget(null);
        setEmpMsg(`Updated record for ${updated.fullName || updated.nationalId}.`);
        triggerReload();
      } else {
        setEditErr(await extractApiError(res, `Unable to update employee (HTTP ${res.status}).`));
      }
    } catch {
      setEditErr('Connection interrupted while updating employee.');
    } finally {
      setEditing(false);
    }
  };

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
        if (detailTargetId === nationalId) {
          void openDetailModal(nationalId);
        }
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
    setReactivateErr(null);

    if (reactivatePassword.length < 8) {
      setReactivateErr('New password must be at least 8 characters.');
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
            confirmEmailImmediately: reactivateConfirmEmail,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        setEmpMsg(body.message || 'Employee reactivated.');
        const targetId = reactivateTarget.nationalId;
        setReactivateTarget(null);
        setReactivatePassword('');
        triggerReload();
        if (detailTargetId === targetId) {
          void openDetailModal(targetId);
        }
      } else {
        setReactivateErr(await extractApiError(res, 'Unable to reactivate employee.'));
      }
    } catch {
      setReactivateErr('Connection interrupted.');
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
        const body = (await res.json().catch(() => ({}))) as { message?: string };
        setEmpMsg(body.message || 'Department assignment updated.');
        triggerReload();
        if (detailTargetId === nationalId) {
          void openDetailModal(nationalId);
        }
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

    if (
      !cNationalId.trim() ||
      !cFirstName.trim() ||
      !cLastName.trim() ||
      !cEmail.trim() ||
      !cPassword ||
      !cStreet.trim() ||
      !cCity.trim() ||
      !cGovernorate.trim()
    ) {
      setCreateErr('Please fill all required personal and address fields.');
      return;
    }

    if (!/^\d+$/.test(cNationalId.trim())) {
      setCreateErr('National ID must contain digits only.');
      return;
    }
    if (cPassword.length < 8) {
      setCreateErr('Password must be at least 8 characters.');
      return;
    }

    setCreating(true);
    const cleanedUsername = cUsername.trim().replace(/^@/, '');
    const parsedPhones = parsePhones(cPhones);

    const endpoint =
      createRole === 'Admin'
        ? '/api/v1/admin/employees/admins'
        : createRole === 'Doctor'
          ? '/api/v1/admin/employees/doctors'
          : '/api/v1/admin/employees/staff';

    const parsedSalary = Number(cSalary);
    if (!cSalary.trim() || !Number.isFinite(parsedSalary) || parsedSalary < 0) {
      setCreateErr('Enter a valid non-negative salary.');
      setCreating(false);
      return;
    }

    const basePayload: Record<string, unknown> = {
      nationalId: cNationalId.trim(),
      ...(cleanedUsername ? { username: cleanedUsername } : {}),
      email: cEmail.trim(),
      password: cPassword,
      firstName: cFirstName.trim(),
      ...(cMiddleName.trim() ? { middleName: cMiddleName.trim() } : {}),
      lastName: cLastName.trim(),
      gender: cGender,
      birthDate: cBirthDate,
      street: cStreet.trim(),
      city: cCity.trim(),
      governorate: cGovernorate.trim(),
      ...(parsedPhones.length > 0 ? { phoneNumbers: parsedPhones } : {}),
      hireDate: cHireDate,
      salary: parsedSalary,
      deptId: cDeptId ? Number(cDeptId) : null,
      isPatient: false,
    };

    if (createRole === 'Doctor') {
      const parsedLicense = Number(cLicenseNo);
      const parsedFee = Number(cFee);
      if (!cSpec.trim()) {
        setCreateErr('Doctor specialization is required.');
        setCreating(false);
        return;
      }
      if (!cLicenseNo.trim() || !Number.isInteger(parsedLicense) || parsedLicense <= 0) {
        setCreateErr('Enter a valid positive integer medical license number.');
        setCreating(false);
        return;
      }
      if (!cFee.trim() || !Number.isFinite(parsedFee) || parsedFee < 0) {
        setCreateErr('Enter a valid non-negative consultation fee.');
        setCreating(false);
        return;
      }
      basePayload.specialization = cSpec.trim();
      basePayload.licenseNo = parsedLicense;
      basePayload.consultationFee = parsedFee;
    } else if (createRole === 'Staff') {
      if (!cJobRole.trim()) {
        setCreateErr('Staff job role is required.');
        setCreating(false);
        return;
      }
      basePayload.jobRole = cJobRole.trim();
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
        setCMiddleName('');
        setCLastName('');
        setCUsername('');
        setCEmail('');
        setCPassword('');
        setCPhones('');
        setCSpec('');
        setCLicenseNo('');
        setCFee('');
        setCJobRole('');
        setCSalary('');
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

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            aria-label="Search workers"
            value={empSearch}
            onChange={(e) => {
              setPage(1);
              setEmpSearch(e.target.value);
            }}
            placeholder="Search name, ID, email…"
            className="field-input w-52"
          />
          <select
            aria-label="Filter by role"
            value={empRole}
            onChange={(e) => {
              setPage(1);
              setEmpRole(e.target.value);
            }}
            className="field-input w-32"
          >
            <option value="">All Roles</option>
            <option value="Admin">Admin</option>
            <option value="Doctor">Doctor</option>
            <option value="Staff">Staff</option>
          </select>
          <select
            aria-label="Filter by status"
            value={empActiveFilter}
            onChange={(e) => {
              setPage(1);
              setEmpActiveFilter(e.target.value);
            }}
            className="field-input w-32"
          >
            <option value="">All Statuses</option>
            <option value="true">Active</option>
            <option value="false">Deactivated</option>
          </select>
          <select
            aria-label="Filter by department"
            value={empDeptFilter}
            onChange={(e) => {
              setPage(1);
              setEmpDeptFilter(e.target.value);
            }}
            className="field-input w-40"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.deptId} value={d.deptId}>
                {d.deptName}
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
          className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
        >
          + Create Worker / Admin
        </button>
      </div>

      {empMsg && (
        <p role="status" className="rounded-xl bg-[var(--surface-tint)] px-4 py-2 text-xs font-semibold text-[var(--status-success-ink)]">
          {empMsg}
        </p>
      )}
      {empErr && (
        <p role="alert" className="rounded-xl border border-[var(--status-error)] bg-[var(--status-error-surface)] px-4 py-2 text-xs font-semibold text-[var(--status-error)]">
          {empErr}
        </p>
      )}

      <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-card)]">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-xs font-semibold text-[var(--ink-muted)]">
            <tr>
              <th className="px-4 py-3">Worker</th>
              <th className="px-4 py-3">Roles &amp; Specialty</th>
              <th className="px-4 py-3">Salary &amp; Service</th>
              <th className="px-4 py-3">Department</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {empLoading ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-xs text-[var(--ink-muted)]">
                  Loading workers…
                </td>
              </tr>
            ) : employees.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-xs text-[var(--ink-muted)]">
                  No workers found.
                </td>
              </tr>
            ) : (
              employees.map((emp) => {
                const isEmpAdmin = emp.isAdmin || emp.roles.includes('Admin');
                const subtitle = emp.doctor?.specialization || emp.jobRole || '';
                return (
                  <tr key={emp.nationalId} className="hover:bg-[var(--surface-subtle)]/30">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => void openDetailModal(emp.nationalId)}
                        className="text-left font-semibold text-[var(--brand-primary)] hover:underline"
                      >
                        {emp.fullName || emp.nationalId}
                      </button>
                      <p className="text-xs text-[var(--ink-muted)]">
                        {emp.email || emp.nationalId} · ID {emp.nationalId}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="font-semibold text-[var(--brand-primary)]">
                        {emp.roles.join(', ') || 'Employee'}
                        {emp.isDepartmentHead && (
                          <span className="ml-1.5 rounded-full bg-[var(--surface-tint)] px-2 py-0.5 text-[10px] font-bold">
                            Dept Head
                          </span>
                        )}
                      </p>
                      {subtitle && <p className="text-[var(--ink-muted)]">{subtitle}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <p className="tabular-nums font-semibold text-[var(--ink-primary)]">
                        EGP {CURRENCY_FMT.format(emp.salary)}
                      </p>
                      <p className="tabular-nums text-[var(--ink-muted)]">
                        {emp.yearsOfService} yrs · Hired {emp.hireDate}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <select
                        aria-label={`Department for ${emp.fullName || emp.nationalId}`}
                        value={emp.deptId != null ? String(emp.deptId) : ''}
                        onChange={(e) => void handleTransferDepartment(emp.nationalId, e.target.value)}
                        className="field-input max-w-44 py-1 text-xs"
                      >
                        <option value="">Unassigned</option>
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
                      <button
                        type="button"
                        onClick={() => void openDetailModal(emp.nationalId)}
                        className="text-xs font-semibold text-[var(--ink-primary)] hover:underline"
                      >
                        Details
                      </button>
                      <button
                        type="button"
                        onClick={() => void openEditModal(emp.nationalId)}
                        className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                      >
                        Edit
                      </button>
                      {emp.isActive === false ? (
                        <button
                          type="button"
                          onClick={() => {
                            setReactivateErr(null);
                            setReactivateTarget(emp);
                            setReactivatePassword('');
                            setReactivateConfirmEmail(true);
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

      {totalCount > 0 && (
        <div className="flex items-center justify-between text-xs text-[var(--ink-muted)]">
          <span>
            Showing {employees.length} of {totalCount} workers (Page {page} of {totalPages})
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-full border border-[var(--border-strong)] px-3 py-1 font-semibold text-[var(--ink-primary)] disabled:opacity-40"
            >
              Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-full border border-[var(--border-strong)] px-3 py-1 font-semibold text-[var(--ink-primary)] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Employee Detail Drawer / Modal */}
      {detailTargetId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="emp-detail-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setDetailTargetId(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 id="emp-detail-title" className="text-lg font-bold text-[var(--ink-primary)]">
                  {detailData?.fullName || `Employee ${detailTargetId}`}
                </h2>
                <p className="text-xs text-[var(--ink-muted)]">
                  National ID: {detailTargetId}
                  {detailData?.username ? ` · @${detailData.username}` : ''}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close employee details"
                onClick={() => setDetailTargetId(null)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-muted)]"
              >
                ✕
              </button>
            </div>

            {detailLoading ? (
              <p className="mt-4 text-xs text-[var(--ink-muted)]">Loading employee record…</p>
            ) : detailErr ? (
              <p role="alert" className="mt-4 text-xs font-semibold text-[var(--status-error)]">
                {detailErr}
              </p>
            ) : detailData ? (
              <div className="mt-4 space-y-4 text-xs">
                <div className="flex flex-wrap gap-2">
                  {detailData.roles.map((r) => (
                    <span
                      key={r}
                      className="rounded-full bg-[var(--surface-tint)] px-3 py-1 font-semibold text-[var(--brand-primary)]"
                    >
                      {r}
                    </span>
                  ))}
                  <span
                    className={`rounded-full px-3 py-1 font-semibold ${
                      detailData.isActive
                        ? 'bg-[var(--surface-subtle)] text-[var(--status-success-ink)]'
                        : 'bg-[var(--status-error-surface)] text-[var(--status-error)]'
                    }`}
                  >
                    {detailData.isActive ? 'Active' : 'Deactivated'}
                  </span>
                  {detailData.isDepartmentHead && (
                    <span className="rounded-full bg-[var(--surface-subtle)] px-3 py-1 font-semibold text-[var(--ink-primary)]">
                      Department Head (#{detailData.headOfDeptId})
                    </span>
                  )}
                  {detailData.isPatient && (
                    <span className="rounded-full bg-[var(--surface-subtle)] px-3 py-1 font-semibold text-[var(--ink-muted)]">
                      Also Registered Patient
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)]/40 p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-[var(--ink-muted)]">Email</p>
                    <p className="font-semibold text-[var(--ink-primary)]">
                      {detailData.email || '—'}{' '}
                      <span className="text-[11px] font-normal text-[var(--ink-muted)]">
                        ({detailData.emailConfirmed ? 'Confirmed' : 'Unconfirmed'})
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--ink-muted)]">Phone Numbers</p>
                    <p className="font-semibold text-[var(--ink-primary)]">
                      {detailData.phoneNumbers.length > 0 ? detailData.phoneNumbers.join(', ') : 'None'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--ink-muted)]">Address</p>
                    <p className="font-semibold text-[var(--ink-primary)]">
                      {detailData.street}, {detailData.city}, {detailData.governorate}
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--ink-muted)]">Gender &amp; Birth Date</p>
                    <p className="font-semibold text-[var(--ink-primary)]">
                      {detailData.gender} · {detailData.birthDate}
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--ink-muted)]">Department</p>
                    <p className="font-semibold text-[var(--ink-primary)]">
                      {detailData.deptName || 'Unassigned'}
                    </p>
                  </div>
                  <div>
                    <p className="text-[var(--ink-muted)]">Employment &amp; Shifts</p>
                    <p className="font-semibold text-[var(--ink-primary)]">
                      EGP {CURRENCY_FMT.format(detailData.salary)} · Hired {detailData.hireDate} (
                      {detailData.yearsOfService} yrs) · {detailData.shiftsCount} shifts
                    </p>
                  </div>
                  {detailData.doctor && (
                    <div className="sm:col-span-2">
                      <p className="text-[var(--ink-muted)]">Doctor Credentials</p>
                      <p className="font-semibold text-[var(--ink-primary)]">
                        {detailData.doctor.specialization} · License #{detailData.doctor.licenseNo} ·
                        Fee EGP {CURRENCY_FMT.format(detailData.doctor.consultationFee)}
                      </p>
                    </div>
                  )}
                  {detailData.jobRole && (
                    <div>
                      <p className="text-[var(--ink-muted)]">Staff Job Role</p>
                      <p className="font-semibold text-[var(--ink-primary)]">{detailData.jobRole}</p>
                    </div>
                  )}
                  {(detailData.createdByName || detailData.createdByNationalId) && (
                    <div>
                      <p className="text-[var(--ink-muted)]">Admin Role Created By</p>
                      <p className="font-semibold text-[var(--ink-primary)]">
                        {detailData.createdByName || detailData.createdByNationalId}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const id = detailData.nationalId;
                      setDetailTargetId(null);
                      void openEditModal(id);
                    }}
                    className="inline-flex min-h-9 items-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
                  >
                    Edit Employee
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailTargetId(null)}
                    className="inline-flex min-h-9 items-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Edit Employee Modal */}
      {(editLoading || editTarget) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-emp-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => {
            if (!editing) {
              setEditTarget(null);
              setEditLoading(false);
            }
          }}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="edit-emp-title" className="text-lg font-bold text-[var(--ink-primary)]">
                {editTarget
                  ? `Edit ${editTarget.fullName} (${editTarget.nationalId})`
                  : 'Loading Employee…'}
              </h2>
              <button
                type="button"
                aria-label="Close edit employee modal"
                onClick={() => {
                  setEditTarget(null);
                  setEditLoading(false);
                }}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] text-[var(--ink-muted)]"
              >
                ✕
              </button>
            </div>

            {editLoading ? (
              <p className="mt-4 text-xs text-[var(--ink-muted)]">Loading current employee values…</p>
            ) : editTarget ? (
              <form onSubmit={(e) => void handleEditEmployee(e)} className="mt-4 space-y-3">
                {editErr && (
                  <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
                    {editErr}
                  </p>
                )}

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="edit-fn" className="mb-1 block text-xs font-medium">
                      First Name
                    </label>
                    <input
                      id="edit-fn"
                      type="text"
                      value={eFirstName}
                      onChange={(e) => setEFirstName(e.target.value)}
                      required
                      className="field-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-mn" className="mb-1 block text-xs font-medium">
                      Middle Name
                    </label>
                    <input
                      id="edit-mn"
                      type="text"
                      value={eMiddleName}
                      onChange={(e) => setEMiddleName(e.target.value)}
                      className="field-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-ln" className="mb-1 block text-xs font-medium">
                      Last Name
                    </label>
                    <input
                      id="edit-ln"
                      type="text"
                      value={eLastName}
                      onChange={(e) => setELastName(e.target.value)}
                      required
                      className="field-input"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="edit-email" className="mb-1 block text-xs font-medium">
                      Email
                    </label>
                    <input
                      id="edit-email"
                      type="email"
                      value={eEmail}
                      onChange={(e) => setEEmail(e.target.value)}
                      className="field-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-user" className="mb-1 block text-xs font-medium">
                      Username
                    </label>
                    <input
                      id="edit-user"
                      type="text"
                      value={eUsername}
                      onChange={(e) => setEUsername(e.target.value)}
                      className="field-input"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="edit-street" className="mb-1 block text-xs font-medium">
                      Street
                    </label>
                    <input
                      id="edit-street"
                      type="text"
                      value={eStreet}
                      onChange={(e) => setEStreet(e.target.value)}
                      required
                      className="field-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-city" className="mb-1 block text-xs font-medium">
                      City
                    </label>
                    <input
                      id="edit-city"
                      type="text"
                      value={eCity}
                      onChange={(e) => setECity(e.target.value)}
                      required
                      className="field-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-gov" className="mb-1 block text-xs font-medium">
                      Governorate
                    </label>
                    <input
                      id="edit-gov"
                      type="text"
                      value={eGovernorate}
                      onChange={(e) => setEGovernorate(e.target.value)}
                      required
                      className="field-input"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="edit-phones" className="mb-1 block text-xs font-medium">
                    Phone Numbers (comma-separated)
                  </label>
                  <input
                    id="edit-phones"
                    type="text"
                    value={ePhones}
                    onChange={(e) => setEPhones(e.target.value)}
                    placeholder="e.g. 01012345678, 01112345678"
                    className="field-input"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="edit-hire" className="mb-1 block text-xs font-medium">
                      Hire Date
                    </label>
                    <input
                      id="edit-hire"
                      type="date"
                      value={eHireDate}
                      onChange={(e) => setEHireDate(e.target.value)}
                      className="field-input"
                    />
                  </div>
                  <div>
                    <label htmlFor="edit-salary" className="mb-1 block text-xs font-medium">
                      Salary (EGP)
                    </label>
                    <input
                      id="edit-salary"
                      type="number"
                      min={0}
                      value={eSalary}
                      onChange={(e) => setESalary(e.target.value)}
                      required
                      className="field-input"
                    />
                  </div>
                </div>

                {(editTarget.jobRole != null || editTarget.roles.includes('Staff')) && (
                  <div>
                    <label htmlFor="edit-jobrole" className="mb-1 block text-xs font-medium">
                      Staff Job Role
                    </label>
                    <input
                      id="edit-jobrole"
                      type="text"
                      value={eJobRole}
                      onChange={(e) => setEJobRole(e.target.value)}
                      required
                      className="field-input"
                    />
                  </div>
                )}

                {(editTarget.doctor != null || editTarget.roles.includes('Doctor')) && (
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="edit-spec" className="mb-1 block text-xs font-medium">
                        Specialization
                      </label>
                      <input
                        id="edit-spec"
                        type="text"
                        value={eSpec}
                        onChange={(e) => setESpec(e.target.value)}
                        required
                        className="field-input"
                      />
                    </div>
                    <div>
                      <label htmlFor="edit-lic" className="mb-1 block text-xs font-medium">
                        License No
                      </label>
                      <input
                        id="edit-lic"
                        type="number"
                        min={1}
                        value={eLicenseNo}
                        onChange={(e) => setELicenseNo(e.target.value)}
                        required
                        className="field-input"
                      />
                    </div>
                    <div>
                      <label htmlFor="edit-fee" className="mb-1 block text-xs font-medium">
                        Consultation Fee
                      </label>
                      <input
                        id="edit-fee"
                        type="number"
                        min={0}
                        value={eFee}
                        onChange={(e) => setEFee(e.target.value)}
                        required
                        className="field-input"
                      />
                    </div>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditTarget(null)}
                    className="inline-flex min-h-10 items-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={editing}
                    className="inline-flex min-h-10 items-center rounded-full bg-[var(--brand-solid)] px-5 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
                  >
                    {editing ? 'Saving…' : 'Save Changes'}
                  </button>
                </div>
              </form>
            ) : null}
          </div>
        </div>
      )}

      {/* Reactivate Modal */}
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
              {reactivateErr && (
                <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
                  {reactivateErr}
                </p>
              )}
              <input
                type="password"
                value={reactivatePassword}
                onChange={(e) => setReactivatePassword(e.target.value)}
                placeholder="Temporary password (8+ chars)"
                minLength={8}
                required
                className="field-input"
              />
              <label className="flex items-center gap-2 text-xs text-[var(--ink-primary)]">
                <input
                  type="checkbox"
                  checked={reactivateConfirmEmail}
                  onChange={(e) => setReactivateConfirmEmail(e.target.checked)}
                />
                Confirm email immediately
              </label>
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

      {/* Create Employee Modal */}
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
                aria-label="Close create employee modal"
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
                    className={`min-h-9 rounded-full text-xs font-semibold ${
                      createRole === r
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
              <div className="grid grid-cols-3 gap-3">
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
                  placeholder="Middle (optional)"
                  value={cMiddleName}
                  onChange={(e) => setCMiddleName(e.target.value)}
                  className="field-input"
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
                <input
                  type="date"
                  aria-label="Birth date"
                  value={cBirthDate}
                  onChange={(e) => setCBirthDate(e.target.value)}
                  className="field-input"
                  required
                />
                <input
                  type="date"
                  aria-label="Hire date"
                  value={cHireDate}
                  onChange={(e) => setCHireDate(e.target.value)}
                  className="field-input"
                  required
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="Street"
                  value={cStreet}
                  onChange={(e) => setCStreet(e.target.value)}
                  className="field-input"
                  required
                />
                <input
                  type="text"
                  placeholder="City"
                  value={cCity}
                  onChange={(e) => setCCity(e.target.value)}
                  className="field-input"
                  required
                />
                <input
                  type="text"
                  placeholder="Governorate"
                  value={cGovernorate}
                  onChange={(e) => setCGovernorate(e.target.value)}
                  className="field-input"
                  required
                />
              </div>
              <input
                type="text"
                placeholder="Phone numbers (comma-separated, optional)"
                value={cPhones}
                onChange={(e) => setCPhones(e.target.value)}
                className="field-input"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="number"
                  min={0}
                  placeholder="Salary"
                  value={cSalary}
                  onChange={(e) => setCSalary(e.target.value)}
                  className="field-input"
                  required
                />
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
                  <input
                    type="text"
                    placeholder="Specialization"
                    value={cSpec}
                    onChange={(e) => setCSpec(e.target.value)}
                    className="field-input"
                    required
                  />
                  <input
                    type="number"
                    min={1}
                    placeholder="License No"
                    value={cLicenseNo}
                    onChange={(e) => setCLicenseNo(e.target.value)}
                    className="field-input"
                    required
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Fee (EGP)"
                    value={cFee}
                    onChange={(e) => setCFee(e.target.value)}
                    className="field-input"
                    required
                  />
                </div>
              )}
              {createRole === 'Staff' && (
                <input
                  type="text"
                  placeholder="Job role (e.g. Nurse)"
                  value={cJobRole}
                  onChange={(e) => setCJobRole(e.target.value)}
                  className="field-input"
                  required
                />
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
