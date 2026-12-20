import { useEffect, useState, type FormEvent } from 'react';
import { extractApiError, fetchWithAuth, unwrapApiData } from '../auth/authSession';
import {
  normalizeTimeWithSeconds,
  todayIso,
  type DepartmentHeadOverviewResponse,
  type DepartmentShiftDto,
  type DepartmentShiftLogsReportDto,
  type DoctorProfileResponse,
  type PagedResponse,
} from './doctorWorkspaceTypes';

const SHIFT_TYPES = ['Morning', 'Evening', 'Night', 'On-Call', 'Weekend'] as const;

export function DoctorProfilePanel({ accessToken }: { accessToken: string }) {
  const [profile, setProfile] = useState<DoctorProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Contact form
  const [email, setEmail] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [governorate, setGovernorate] = useState('');
  const [phonesText, setPhonesText] = useState('');
  const [contactSaving, setContactSaving] = useState(false);
  const [contactMsg, setContactMsg] = useState<string | null>(null);
  const [contactErr, setContactErr] = useState<string | null>(null);

  // Password form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);
  const [pwdErr, setPwdErr] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const res = await fetchWithAuth(
          '/api/v1/doctor/profile',
          { signal: controller.signal },
          accessToken,
        );
        if (!res.ok) {
          if (!controller.signal.aborted) {
            setLoadError(await extractApiError(res, 'Unable to load doctor profile.'));
          }
          return;
        }
        const raw = (await res.json()) as unknown;
        const data = unwrapApiData<DoctorProfileResponse>(raw);
        if (!controller.signal.aborted) {
          setProfile(data);
          setEmail(data.email ?? '');
          setStreet(data.street ?? '');
          setCity(data.city ?? '');
          setGovernorate(data.governorate ?? '');
          setPhonesText(Array.isArray(data.phoneNumbers) ? data.phoneNumbers.join(', ') : '');
        }
      } catch {
        if (!controller.signal.aborted) {
          setLoadError('Connection interrupted while loading doctor profile.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();
    return () => controller.abort();
  }, [accessToken, reloadTick]);

  const handleUpdateContact = async (e: FormEvent) => {
    e.preventDefault();
    if (contactSaving) return;
    setContactMsg(null);
    setContactErr(null);

    const trimmedEmail = email.trim();
    const trimmedStreet = street.trim();
    const trimmedCity = city.trim();
    const trimmedGov = governorate.trim();
    if (!trimmedEmail || !trimmedStreet || !trimmedCity || !trimmedGov) {
      setContactErr('Email, street, city, and governorate are all required.');
      return;
    }

    const phoneNumbers = phonesText
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean);

    if (phoneNumbers.some((p) => p.length > 20)) {
      setContactErr('Each phone number must be 20 characters or fewer.');
      return;
    }

    setContactSaving(true);
    try {
      const res = await fetchWithAuth(
        '/api/v1/doctor/profile/contact',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: trimmedEmail,
            street: trimmedStreet,
            city: trimmedCity,
            governorate: trimmedGov,
            phoneNumbers,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setContactMsg('Doctor contact information updated.');
        setReloadTick((t) => t + 1);
      } else {
        setContactErr(await extractApiError(res, 'Unable to update contact information.'));
      }
    } catch {
      setContactErr('Connection interrupted while updating contact information.');
    } finally {
      setContactSaving(false);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (pwdSaving) return;
    setPwdMsg(null);
    setPwdErr(null);

    if (!currentPassword || !newPassword) {
      setPwdErr('Current password and new password are required.');
      return;
    }
    if (newPassword.length < 8) {
      setPwdErr('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdErr('New password and confirmation do not match.');
      return;
    }

    setPwdSaving(true);
    try {
      const res = await fetchWithAuth(
        '/api/v1/doctor/profile/password',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            currentPassword,
            newPassword,
          }),
        },
        accessToken,
      );
      if (res.ok) {
        setPwdMsg('Password updated successfully.');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        setPwdErr(await extractApiError(res, 'Unable to update password.'));
      }
    } catch {
      setPwdErr('Connection interrupted while updating password.');
    } finally {
      setPwdSaving(false);
    }
  };

  if (loading && !profile) {
    return (
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 text-sm text-[var(--ink-muted)]">
        Loading doctor profile &amp; schedule…
      </div>
    );
  }

  if (loadError && !profile) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-[var(--status-error)] bg-[var(--status-error-surface)] p-5 text-sm text-[var(--status-error)]"
      >
        {loadError}
      </div>
    );
  }

  if (!profile) return null;

  const fullName = [profile.firstName, profile.middleName, profile.lastName]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[var(--ink-primary)]">
              {fullName.startsWith('Dr.') ? fullName : `Dr. ${fullName}`}
            </h3>
            <p className="text-xs text-[var(--ink-muted)]">
              National ID: {profile.nationalId}
              {profile.username ? ` · @${profile.username.replace(/^@/, '')}` : ''} ·{' '}
              {profile.gender} · Born {profile.birthDate}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-[var(--surface-tint)] px-3 py-1 text-xs font-semibold text-[var(--brand-primary)]">
              {profile.specialization}
            </span>
            {profile.department?.isHead && (
              <span className="rounded-full bg-[var(--surface-subtle)] px-3 py-1 text-xs font-semibold text-[var(--brand-deep)]">
                Department Head
                {profile.department.headStartDate ? ` (since ${profile.department.headStartDate})` : ''}
              </span>
            )}
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[var(--surface-subtle)]/60 p-4 text-xs sm:grid-cols-4">
          <div>
            <dt className="font-medium text-[var(--ink-muted)]">License Number</dt>
            <dd className="tabular-nums mt-0.5 font-bold text-[var(--ink-primary)]">
              #{profile.licenseNo}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-[var(--ink-muted)]">Consultation Fee</dt>
            <dd className="tabular-nums mt-0.5 font-bold text-[var(--ink-primary)]">
              {profile.consultationFee} EGP
            </dd>
          </div>
          <div>
            <dt className="font-medium text-[var(--ink-muted)]">Hire Date</dt>
            <dd className="tabular-nums mt-0.5 font-bold text-[var(--ink-primary)]">
              {profile.hireDate}
            </dd>
          </div>
          <div>
            <dt className="font-medium text-[var(--ink-muted)]">Assigned Department</dt>
            <dd className="mt-0.5 font-bold text-[var(--ink-primary)]">
              {profile.department
                ? `${profile.department.deptName} (Bldg ${profile.department.building}, Fl ${profile.department.floor})`
                : 'Unassigned'}
            </dd>
            {profile.department?.phoneNo && (
              <dd className="tabular-nums text-[var(--ink-muted)]">
                Desk: {profile.department.phoneNo}
              </dd>
            )}
          </div>
        </dl>
      </div>

      {/* Working Shifts */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
        <h3 className="mb-3 text-sm font-bold text-[var(--ink-primary)]">
          My Working Shifts ({profile.shifts.length})
        </h3>
        {profile.shifts.length === 0 ? (
          <p className="text-xs text-[var(--ink-muted)]">No working shifts currently scheduled.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--ink-muted)]">
                  <th className="py-2 pr-3 font-semibold">Date</th>
                  <th className="py-2 pr-3 font-semibold">Time</th>
                  <th className="py-2 font-semibold">Shift Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {profile.shifts.map((s) => (
                  <tr key={s.shiftId}>
                    <td className="tabular-nums py-2 pr-3 font-medium text-[var(--ink-primary)]">
                      {s.shiftDate}
                    </td>
                    <td className="tabular-nums py-2 pr-3 text-[var(--ink-primary)]">
                      {s.startTime.slice(0, 5)} – {s.endTime.slice(0, 5)}
                    </td>
                    <td className="py-2">
                      <span className="rounded-full bg-[var(--surface-tint)] px-2.5 py-0.5 font-semibold text-[var(--brand-primary)]">
                        {s.shiftType}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Contact Update */}
        <form
          onSubmit={(e) => void handleUpdateContact(e)}
          className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]"
        >
          <h3 className="text-sm font-bold text-[var(--ink-primary)]">
            Update Doctor Contact Info
          </h3>
          {contactMsg && (
            <p role="status" className="text-xs font-semibold text-[var(--status-success-ink)]">
              {contactMsg}
            </p>
          )}
          {contactErr && (
            <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
              {contactErr}
            </p>
          )}
          <div>
            <label htmlFor="doc-email" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
              Email *
            </label>
            <input
              id="doc-email"
              type="email"
              required
              maxLength={100}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="field-input"
            />
          </div>
          <div>
            <label htmlFor="doc-street" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
              Street *
            </label>
            <input
              id="doc-street"
              type="text"
              required
              maxLength={150}
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              className="field-input"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="doc-city" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                City *
              </label>
              <input
                id="doc-city"
                type="text"
                required
                maxLength={80}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="field-input"
              />
            </div>
            <div>
              <label htmlFor="doc-gov" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                Governorate *
              </label>
              <input
                id="doc-gov"
                type="text"
                required
                maxLength={40}
                value={governorate}
                onChange={(e) => setGovernorate(e.target.value)}
                className="field-input"
              />
            </div>
          </div>
          <div>
            <label htmlFor="doc-phones" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
              Phone Numbers (comma-separated)
            </label>
            <input
              id="doc-phones"
              type="text"
              value={phonesText}
              onChange={(e) => setPhonesText(e.target.value)}
              placeholder="+201001234567, +201112345678"
              className="field-input"
            />
          </div>
          <button
            type="submit"
            disabled={contactSaving}
            className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
          >
            {contactSaving ? 'Saving…' : 'Save Contact Info'}
          </button>
        </form>

        {/* Password Update */}
        <form
          onSubmit={(e) => void handleChangePassword(e)}
          className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]"
        >
          <h3 className="text-sm font-bold text-[var(--ink-primary)]">Change Doctor Password</h3>
          {pwdMsg && (
            <p role="status" className="text-xs font-semibold text-[var(--status-success-ink)]">
              {pwdMsg}
            </p>
          )}
          {pwdErr && (
            <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
              {pwdErr}
            </p>
          )}
          <div>
            <label htmlFor="doc-cur-pwd" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
              Current Password *
            </label>
            <input
              id="doc-cur-pwd"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="field-input"
            />
          </div>
          <div>
            <label htmlFor="doc-new-pwd" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
              New Password (min 8 characters) *
            </label>
            <input
              id="doc-new-pwd"
              type="password"
              required
              minLength={8}
              maxLength={100}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="field-input"
            />
          </div>
          <div>
            <label htmlFor="doc-confirm-pwd" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
              Confirm New Password *
            </label>
            <input
              id="doc-confirm-pwd"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="field-input"
            />
          </div>
          <button
            type="submit"
            disabled={pwdSaving}
            className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
          >
            {pwdSaving ? 'Updating…' : 'Update Password'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function DepartmentHeadPanel({
  accessToken,
  onStatus,
  onError,
}: {
  accessToken: string;
  onStatus: (msg: string | null) => void;
  onError: (msg: string | null) => void;
}) {
  const [subTab, setSubTab] = useState<'overview' | 'shifts' | 'logs'>('overview');
  const [overview, setOverview] = useState<DepartmentHeadOverviewResponse | null>(null);
  const [isForbidden, setIsForbidden] = useState(false);
  const [overviewFetchedKey, setOverviewFetchedKey] = useState('');

  // Shifts list state
  const [shiftsPage, setShiftsPage] = useState<PagedResponse<DepartmentShiftDto> | null>(null);
  const [shiftsFetchedKey, setShiftsFetchedKey] = useState('');
  const [filterEmpId, setFilterEmpId] = useState('');
  const [filterFromDate, setFilterFromDate] = useState('');
  const [filterToDate, setFilterToDate] = useState('');
  const [filterShiftType, setFilterShiftType] = useState('');
  const [page, setPage] = useState(1);

  // Shift logs state
  const [shiftLogs, setShiftLogs] = useState<DepartmentShiftLogsReportDto | null>(null);
  const [logsFetchedKey, setLogsFetchedKey] = useState('');
  const [logsEmpId, setLogsEmpId] = useState('');
  const [logsFromDate, setLogsFromDate] = useState('');
  const [logsToDate, setLogsToDate] = useState('');

  // Assign / Edit Shift modal
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [editingShift, setEditingShift] = useState<DepartmentShiftDto | null>(null);
  const [shiftEmpId, setShiftEmpId] = useState('');
  const [shiftDate, setShiftDate] = useState(todayIso);
  const [shiftStartTime, setShiftStartTime] = useState('08:00');
  const [shiftEndTime, setShiftEndTime] = useState('16:00');
  const [shiftType, setShiftType] = useState('Morning');
  const [shiftSaving, setShiftSaving] = useState(false);
  const [shiftModalErr, setShiftModalErr] = useState<string | null>(null);

  const [refreshTick, setRefreshTick] = useState(0);

  const overviewReqKey = `${refreshTick}`;
  const loadingOverview = overviewFetchedKey !== overviewReqKey;
  const shiftsReqKey = `${filterEmpId}|${filterFromDate}|${filterToDate}|${filterShiftType}|${page}|${refreshTick}`;
  const loadingShifts = subTab === 'shifts' && shiftsFetchedKey !== shiftsReqKey;
  const logsReqKey = `${logsEmpId}|${logsFromDate}|${logsToDate}|${refreshTick}`;
  const loadingLogs = subTab === 'logs' && logsFetchedKey !== logsReqKey;

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetchWithAuth(
          '/api/v1/doctor/department-head/overview',
          { signal: controller.signal },
          accessToken,
        );
        if (res.status === 403) {
          if (!controller.signal.aborted) {
            setIsForbidden(true);
            setOverview(null);
          }
          return;
        }
        if (res.ok && !controller.signal.aborted) {
          const data = unwrapApiData<DepartmentHeadOverviewResponse>(await res.json());
          setIsForbidden(false);
          setOverview(data);
        } else if (!controller.signal.aborted) {
          onError(await extractApiError(res, 'Unable to load department head overview.'));
        }
      } catch {
        if (!controller.signal.aborted) {
          onError('Connection interrupted while loading department overview.');
        }
      } finally {
        if (!controller.signal.aborted) setOverviewFetchedKey(overviewReqKey);
      }
    })();
    return () => controller.abort();
  }, [accessToken, onError, overviewReqKey]);

  useEffect(() => {
    if (isForbidden || !overview) return;
    if (subTab === 'shifts') {
      if (filterFromDate && filterToDate && filterFromDate > filterToDate) {
        queueMicrotask(() => setShiftsFetchedKey(shiftsReqKey));
        return;
      }
      const controller = new AbortController();
      void (async () => {
        try {
          const params = new URLSearchParams({ Page: String(page), PageSize: '15' });
          if (filterEmpId) params.set('EmployeeNationalId', filterEmpId);
          if (filterFromDate) params.set('FromDate', filterFromDate);
          if (filterToDate) params.set('ToDate', filterToDate);
          if (filterShiftType) params.set('ShiftType', filterShiftType);
          const res = await fetchWithAuth(
            `/api/v1/department-head/shifts?${params.toString()}`,
            { signal: controller.signal },
            accessToken,
          );
          if (res.status === 403) {
            if (!controller.signal.aborted) setIsForbidden(true);
            return;
          }
          if (res.ok && !controller.signal.aborted) {
            const data = unwrapApiData<PagedResponse<DepartmentShiftDto>>(await res.json());
            setShiftsPage(data);
          } else if (!controller.signal.aborted) {
            onError(await extractApiError(res, 'Unable to load department shifts.'));
          }
        } catch {
          if (!controller.signal.aborted) onError('Connection interrupted while loading shifts.');
        } finally {
          if (!controller.signal.aborted) setShiftsFetchedKey(shiftsReqKey);
        }
      })();
      return () => controller.abort();
    } else if (subTab === 'logs') {
      if (logsFromDate && logsToDate && logsFromDate > logsToDate) {
        queueMicrotask(() => setLogsFetchedKey(logsReqKey));
        return;
      }
      const controller = new AbortController();
      void (async () => {
        try {
          const params = new URLSearchParams();
          if (logsFromDate) params.set('fromDate', logsFromDate);
          if (logsToDate) params.set('toDate', logsToDate);
          if (logsEmpId) params.set('employeeNationalId', logsEmpId);
          const qs = params.toString();
          const res = await fetchWithAuth(
            `/api/v1/department-head/shifts/logs${qs ? `?${qs}` : ''}`,
            { signal: controller.signal },
            accessToken,
          );
          if (res.status === 403) {
            if (!controller.signal.aborted) setIsForbidden(true);
            return;
          }
          if (res.ok && !controller.signal.aborted) {
            const data = unwrapApiData<DepartmentShiftLogsReportDto>(await res.json());
            setShiftLogs(data);
          } else if (!controller.signal.aborted) {
            onError(await extractApiError(res, 'Unable to load department shift logs.'));
          }
        } catch {
          if (!controller.signal.aborted) onError('Connection interrupted while loading shift logs.');
        } finally {
          if (!controller.signal.aborted) setLogsFetchedKey(logsReqKey);
        }
      })();
      return () => controller.abort();
    }
  }, [
    accessToken,
    filterEmpId,
    filterFromDate,
    filterShiftType,
    filterToDate,
    isForbidden,
    logsEmpId,
    logsFromDate,
    logsReqKey,
    logsToDate,
    onError,
    overview,
    page,
    shiftsReqKey,
    subTab,
  ]);

  const openAssignShiftModal = (preselectedEmpId?: string) => {
    setEditingShift(null);
    setShiftEmpId(preselectedEmpId ?? overview?.personnel[0]?.nationalId ?? '');
    setShiftDate(todayIso());
    setShiftStartTime('08:00');
    setShiftEndTime('16:00');
    setShiftType('Morning');
    setShiftModalErr(null);
    setShowShiftModal(true);
  };

  const openEditShiftModal = (shift: DepartmentShiftDto) => {
    setEditingShift(shift);
    setShiftEmpId(shift.employeeNationalId);
    setShiftDate(shift.shiftDate);
    setShiftStartTime(shift.startTime.slice(0, 5));
    setShiftEndTime(shift.endTime.slice(0, 5));
    setShiftType(shift.shiftType);
    setShiftModalErr(null);
    setShowShiftModal(true);
  };

  const handleSaveShift = async (e: FormEvent) => {
    e.preventDefault();
    if (shiftSaving) return;
    setShiftModalErr(null);
    onStatus(null);
    onError(null);

    if (!shiftEmpId.trim() || !shiftDate || !shiftStartTime || !shiftEndTime || !shiftType.trim()) {
      setShiftModalErr('Employee, date, start time, end time, and shift type are required.');
      return;
    }
    if (shiftStartTime === shiftEndTime) {
      setShiftModalErr('Shift start time and end time cannot be the same.');
      return;
    }

    setShiftSaving(true);
    try {
      const payload = {
        employeeNationalId: shiftEmpId.trim(),
        shiftDate,
        startTime: normalizeTimeWithSeconds(shiftStartTime),
        endTime: normalizeTimeWithSeconds(shiftEndTime),
        shiftType: shiftType.trim(),
      };
      const url = editingShift
        ? `/api/v1/department-head/shifts/${editingShift.shiftId}`
        : '/api/v1/department-head/shifts';
      const method = editingShift ? 'PUT' : 'POST';

      const res = await fetchWithAuth(
        url,
        {
          method,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        accessToken,
      );

      if (res.ok) {
        setShowShiftModal(false);
        onStatus(
          editingShift
            ? `Shift #${editingShift.shiftId} updated.`
            : 'Shift assigned successfully.',
        );
        setRefreshTick((t) => t + 1);
      } else {
        const msg = await extractApiError(
          res,
          res.status === 409
            ? 'Shift overlaps with an existing shift for this employee.'
            : 'Unable to save shift.',
        );
        setShiftModalErr(msg);
        onError(msg);
      }
    } catch {
      setShiftModalErr('Connection interrupted while saving shift.');
    } finally {
      setShiftSaving(false);
    }
  };

  const handleCancelShift = async (shiftId: number) => {
    onStatus(null);
    onError(null);
    try {
      const res = await fetchWithAuth(
        `/api/v1/department-head/shifts/${shiftId}`,
        { method: 'DELETE' },
        accessToken,
      );
      if (res.ok) {
        onStatus(`Shift #${shiftId} cancelled.`);
        setRefreshTick((t) => t + 1);
      } else {
        onError(await extractApiError(res, 'Unable to cancel shift.'));
      }
    } catch {
      onError('Connection interrupted while cancelling shift.');
    }
  };

  if (loadingOverview && !overview && !isForbidden) {
    return (
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 text-sm text-[var(--ink-muted)]">
        Checking department head permissions &amp; loading overview…
      </div>
    );
  }

  if (isForbidden) {
    return (
      <div
        role="status"
        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]"
      >
        <h3 className="text-base font-bold text-[var(--ink-primary)]">
          Department Head Management
        </h3>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">
          You are not currently appointed as a Department Head. Department overview, personnel
          shift assignment, and department shift hour logs are available only to appointed
          department heads.
        </p>
      </div>
    );
  }

  if (!overview) return null;

  const w = overview.workloadSummary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
        <div>
          <h3 className="text-base font-bold text-[var(--ink-primary)]">
            {overview.deptName} — Department Head Console
          </h3>
          <p className="text-xs text-[var(--ink-muted)]">
            Building {overview.building}, Floor {overview.floor} · Desk: {overview.phoneNo}
            {overview.headStartDate ? ` · Head since ${overview.headStartDate}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'overview', label: 'Overview & Personnel' },
              { id: 'shifts', label: 'Shift Schedule (CRUD)' },
              { id: 'logs', label: 'Shift Logs & Hours' },
            ] as const
          ).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setSubTab(st.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                subTab === st.id
                  ? 'bg-[var(--surface-tint)] text-[var(--brand-primary)] ring-1 ring-[var(--brand-primary)]'
                  : 'border border-[var(--border-subtle)] text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]'
              }`}
            >
              {st.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => openAssignShiftModal()}
            className="inline-flex min-h-9 items-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
          >
            + Assign Shift
          </button>
        </div>
      </div>

      {subTab === 'overview' && (
        <div className="space-y-6">
          {/* Workload summary */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {[
              { label: 'Personnel', value: `${w.totalPersonnel} (${w.totalDoctors} Dr / ${w.totalStaff} Staff)` },
              { label: 'Operating Rooms', value: `${w.availableOperatingRooms} / ${w.totalOperatingRooms} avail` },
              { label: 'Appointments', value: `${w.scheduledAppointments} sched / ${w.completedAppointments} done` },
              { label: 'Total Appts', value: String(w.totalAppointments) },
              { label: 'Active Admissions', value: String(w.activeAdmissions) },
              { label: 'Surgeries', value: `${w.scheduledSurgeries} sched / ${w.inProgressSurgeries} active` },
              { label: 'Total Shifts', value: String(w.totalShifts) },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3.5 shadow-[var(--shadow-card)]"
              >
                <p className="text-[11px] font-semibold text-[var(--ink-muted)]">{stat.label}</p>
                <p className="tabular-nums mt-1 text-sm font-bold text-[var(--ink-primary)]">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Personnel */}
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)] lg:col-span-7">
              <h4 className="mb-3 text-sm font-bold text-[var(--ink-primary)]">
                Department Personnel ({overview.personnel.length})
              </h4>
              {overview.personnel.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)]">No personnel assigned.</p>
              ) : (
                <ul className="space-y-2.5">
                  {overview.personnel.map((p) => (
                    <li
                      key={p.nationalId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[var(--ink-primary)]">
                          {p.fullName}{' '}
                          <span className="rounded-full bg-[var(--surface-tint)] px-2 py-0.5 text-[11px] text-[var(--brand-primary)]">
                            {p.role}
                          </span>
                        </p>
                        <p className="text-[var(--ink-muted)]">
                          {p.nationalId}
                          {p.specialization ? ` · ${p.specialization}` : ''}
                          {p.jobRole ? ` · ${p.jobRole}` : ''}
                          {p.email ? ` · ${p.email}` : ''}
                        </p>
                        <p className="tabular-nums text-[var(--ink-muted)]">
                          Hired {p.hireDate} · {p.shiftCount} shifts
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openAssignShiftModal(p.nationalId)}
                        className="rounded-full border border-[var(--border-strong)] px-3 py-1 font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                      >
                        + Shift
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Operating Rooms */}
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)] lg:col-span-5">
              <h4 className="mb-3 text-sm font-bold text-[var(--ink-primary)]">
                Department Operating Rooms ({overview.operatingRooms.length})
              </h4>
              {overview.operatingRooms.length === 0 ? (
                <p className="text-xs text-[var(--ink-muted)]">No operating rooms in this department.</p>
              ) : (
                <ul className="space-y-2.5">
                  {overview.operatingRooms.map((or) => (
                    <li
                      key={or.orId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-[var(--ink-primary)]">{or.orName}</p>
                        <p className="text-[var(--ink-muted)]">
                          OR #{or.orId} · Floor {or.floor}
                        </p>
                      </div>
                      <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 font-semibold text-[var(--ink-primary)]">
                        {or.orStatus}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'shifts' && (
        <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label htmlFor="dh-filter-emp" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                Employee
              </label>
              <select
                id="dh-filter-emp"
                value={filterEmpId}
                onChange={(e) => {
                  setFilterEmpId(e.target.value);
                  setPage(1);
                }}
                className="field-input !min-h-9 text-xs"
              >
                <option value="">All department staff</option>
                {overview.personnel.map((p) => (
                  <option key={p.nationalId} value={p.nationalId}>
                    {p.fullName} ({p.role})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="dh-filter-from" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                From Date
              </label>
              <input
                id="dh-filter-from"
                type="date"
                value={filterFromDate}
                onChange={(e) => {
                  setFilterFromDate(e.target.value);
                  setPage(1);
                }}
                className="field-input !min-h-9 text-xs"
              />
            </div>
            <div>
              <label htmlFor="dh-filter-to" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                To Date
              </label>
              <input
                id="dh-filter-to"
                type="date"
                value={filterToDate}
                onChange={(e) => {
                  setFilterToDate(e.target.value);
                  setPage(1);
                }}
                className="field-input !min-h-9 text-xs"
              />
            </div>
            <div>
              <label htmlFor="dh-filter-type" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                Shift Type
              </label>
              <select
                id="dh-filter-type"
                value={filterShiftType}
                onChange={(e) => {
                  setFilterShiftType(e.target.value);
                  setPage(1);
                }}
                className="field-input !min-h-9 text-xs"
              >
                <option value="">All types</option>
                {SHIFT_TYPES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={() => {
                  setFilterEmpId('');
                  setFilterFromDate('');
                  setFilterToDate('');
                  setFilterShiftType('');
                  setPage(1);
                }}
                className="inline-flex min-h-9 w-full items-center justify-center rounded-full border border-[var(--border-strong)] px-3 text-xs font-semibold hover:bg-[var(--surface-subtle)]"
              >
                Clear Filters
              </button>
            </div>
          </div>

          {filterFromDate && filterToDate && filterFromDate > filterToDate && (
            <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
              From date cannot be after To date.
            </p>
          )}
          {loadingShifts ? (
            <p className="text-xs text-[var(--ink-muted)]">Loading shifts…</p>
          ) : !shiftsPage || shiftsPage.items.length === 0 ? (
            <p className="text-xs text-[var(--ink-muted)]">No shifts match the selected filters.</p>
          ) : (
            <>
              <ul className="space-y-2.5">
                {shiftsPage.items.map((sh) => (
                  <li
                    key={sh.shiftId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-3.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-[var(--ink-primary)]">
                        {sh.employeeName}{' '}
                        <span className="font-normal text-[var(--ink-muted)]">
                          ({sh.employeeNationalId} · {sh.employeeRoles.join(', ')})
                        </span>
                      </p>
                      <p className="tabular-nums text-[var(--ink-muted)]">
                        {sh.shiftDate} · {sh.startTime.slice(0, 5)}–{sh.endTime.slice(0, 5)} ({sh.durationHours}h) ·{' '}
                        <span className="font-semibold text-[var(--brand-primary)]">{sh.shiftType}</span>
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => openEditShiftModal(sh)}
                        className="rounded-full border border-[var(--border-strong)] px-3 py-1 font-semibold text-[var(--brand-primary)] hover:bg-[var(--surface-subtle)]"
                      >
                        Edit / Reassign
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCancelShift(sh.shiftId)}
                        className="rounded-full border border-[var(--status-error)] px-3 py-1 font-semibold text-[var(--status-error)] hover:bg-[var(--status-error-surface)]"
                      >
                        Cancel Shift
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              {shiftsPage.totalPages > 1 && (
                <div className="flex items-center justify-between pt-2 text-xs text-[var(--ink-muted)]">
                  <span>
                    Page {shiftsPage.page} of {shiftsPage.totalPages} ({shiftsPage.totalCount} total)
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="rounded-full border border-[var(--border-strong)] px-3 py-1 font-semibold disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={page >= shiftsPage.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className="rounded-full border border-[var(--border-strong)] px-3 py-1 font-semibold disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {subTab === 'logs' && (
        <div className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <label htmlFor="dh-logs-emp" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                Employee
              </label>
              <select
                id="dh-logs-emp"
                value={logsEmpId}
                onChange={(e) => setLogsEmpId(e.target.value)}
                className="field-input !min-h-9 text-xs"
              >
                <option value="">All employees</option>
                {overview.personnel.map((p) => (
                  <option key={p.nationalId} value={p.nationalId}>
                    {p.fullName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="dh-logs-from" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                From Date
              </label>
              <input
                id="dh-logs-from"
                type="date"
                value={logsFromDate}
                onChange={(e) => setLogsFromDate(e.target.value)}
                className="field-input !min-h-9 text-xs"
              />
            </div>
            <div>
              <label htmlFor="dh-logs-to" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                To Date
              </label>
              <input
                id="dh-logs-to"
                type="date"
                value={logsToDate}
                onChange={(e) => setLogsToDate(e.target.value)}
                className="field-input !min-h-9 text-xs"
              />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={() => {
                  setLogsEmpId('');
                  setLogsFromDate('');
                  setLogsToDate('');
                }}
                className="inline-flex min-h-9 w-full items-center justify-center rounded-full border border-[var(--border-strong)] px-3 text-xs font-semibold hover:bg-[var(--surface-subtle)]"
              >
                Reset
              </button>
            </div>
          </div>

          {logsFromDate && logsToDate && logsFromDate > logsToDate && (
            <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
              From date cannot be after To date.
            </p>
          )}
          {loadingLogs ? (
            <p className="text-xs text-[var(--ink-muted)]">Loading shift logs…</p>
          ) : !shiftLogs ? (
            <p className="text-xs text-[var(--ink-muted)]">No shift log report available.</p>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-3 rounded-xl bg-[var(--surface-subtle)]/60 p-4 text-xs">
                <div>
                  <span className="text-[var(--ink-muted)]">Employees</span>
                  <p className="tabular-nums text-base font-bold text-[var(--ink-primary)]">
                    {shiftLogs.employeesCount}
                  </p>
                </div>
                <div>
                  <span className="text-[var(--ink-muted)]">Total Shifts</span>
                  <p className="tabular-nums text-base font-bold text-[var(--ink-primary)]">
                    {shiftLogs.totalShifts}
                  </p>
                </div>
                <div>
                  <span className="text-[var(--ink-muted)]">Total Hours Worked</span>
                  <p className="tabular-nums text-base font-bold text-[var(--brand-primary)]">
                    {shiftLogs.totalHoursWorked} hrs
                  </p>
                </div>
              </div>

              {shiftLogs.employees.map((emp) => (
                <div
                  key={emp.employeeNationalId}
                  className="space-y-2 rounded-xl border border-[var(--border-subtle)] p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-[var(--ink-primary)]">
                        {emp.employeeName}{' '}
                        <span className="font-normal text-[var(--ink-muted)]">
                          ({emp.employeeNationalId} · {emp.roles.join(', ')})
                        </span>
                      </p>
                    </div>
                    <div className="tabular-nums font-bold text-[var(--brand-primary)]">
                      {emp.shiftsCount} shifts · {emp.totalHoursWorked} hrs
                    </div>
                  </div>
                  {emp.byShiftType.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {emp.byShiftType.map((bt) => (
                        <span
                          key={bt.shiftType}
                          className="rounded-full bg-[var(--surface-tint)] px-2.5 py-0.5 font-semibold text-[var(--brand-primary)]"
                        >
                          {bt.shiftType}: {bt.shiftsCount} ({bt.hoursWorked}h)
                        </span>
                      ))}
                    </div>
                  )}
                  {emp.shifts.length > 0 && (
                    <ul className="mt-2 space-y-1 border-t border-[var(--border-subtle)] pt-2 text-[var(--ink-muted)]">
                      {emp.shifts.map((s) => (
                        <li key={s.shiftId} className="tabular-nums">
                          {s.shiftDate} · {s.startTime.slice(0, 5)}–{s.endTime.slice(0, 5)} ({s.durationHours}h) — {s.shiftType}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Assign / Edit Shift Modal */}
      {showShiftModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="dh-shift-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowShiftModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="dh-shift-modal-title" className="text-lg font-bold text-[var(--ink-primary)]">
              {editingShift ? `Modify / Reassign Shift #${editingShift.shiftId}` : 'Assign Employee Shift'}
            </h2>
            {shiftModalErr && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-[var(--status-error)] bg-[var(--status-error-surface)] px-3 py-2 text-xs font-semibold text-[var(--status-error)]"
              >
                {shiftModalErr}
              </p>
            )}
            <form onSubmit={(e) => void handleSaveShift(e)} className="mt-4 space-y-3">
              <div>
                <label htmlFor="modal-shift-emp" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                  Department Employee *
                </label>
                <select
                  id="modal-shift-emp"
                  required
                  value={shiftEmpId}
                  onChange={(e) => setShiftEmpId(e.target.value)}
                  className="field-input"
                >
                  <option value="">Select employee…</option>
                  {overview.personnel.map((p) => (
                    <option key={p.nationalId} value={p.nationalId}>
                      {p.fullName} ({p.role} · {p.nationalId})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="modal-shift-date" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                    Shift Date *
                  </label>
                  <input
                    id="modal-shift-date"
                    type="date"
                    required
                    value={shiftDate}
                    onChange={(e) => setShiftDate(e.target.value)}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="modal-shift-type" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                    Shift Type *
                  </label>
                  <select
                    id="modal-shift-type"
                    required
                    value={shiftType}
                    onChange={(e) => setShiftType(e.target.value)}
                    className="field-input"
                  >
                    {SHIFT_TYPES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="modal-shift-start" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                    Start Time *
                  </label>
                  <input
                    id="modal-shift-start"
                    type="time"
                    required
                    value={shiftStartTime}
                    onChange={(e) => setShiftStartTime(e.target.value)}
                    className="field-input"
                  />
                </div>
                <div>
                  <label htmlFor="modal-shift-end" className="mb-1 block text-xs font-medium text-[var(--ink-muted)]">
                    End Time *
                  </label>
                  <input
                    id="modal-shift-end"
                    type="time"
                    required
                    value={shiftEndTime}
                    onChange={(e) => setShiftEndTime(e.target.value)}
                    className="field-input"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowShiftModal(false)}
                  className="rounded-full border border-[var(--border-strong)] px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={shiftSaving}
                  className="rounded-full bg-[var(--brand-solid)] px-5 py-2 text-xs font-semibold text-[var(--brand-solid-ink)] disabled:opacity-60"
                >
                  {shiftSaving ? 'Saving…' : editingShift ? 'Update Shift' : 'Assign Shift'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
