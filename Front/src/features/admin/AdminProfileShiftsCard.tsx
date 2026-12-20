import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { extractApiError, fetchWithAuth, unwrapApiData } from '../auth/authSession';
import {
  CURRENCY_FMT,
  type EmployeeOwnProfileDto,
  type MyShiftsResponseDto,
} from './adminTypes';

export function AdminProfileShiftsCard({ accessToken }: { accessToken: string }) {
  const [profile, setProfile] = useState<EmployeeOwnProfileDto | null>(null);
  const [shiftsData, setShiftsData] = useState<MyShiftsResponseDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [shiftsLoading, setShiftsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shiftsErr, setShiftsErr] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [shiftType, setShiftType] = useState('');

  const loadShifts = useCallback(
    async (signal?: AbortSignal, f?: string, t?: string, st?: string) => {
      if (f && t && f > t) {
        setShiftsErr('From date cannot be after To date.');
        return;
      }
      setShiftsLoading(true);
      setShiftsErr(null);
      try {
        const params = new URLSearchParams();
        if (f) params.set('fromDate', f);
        if (t) params.set('toDate', t);
        if (st?.trim()) params.set('shiftType', st.trim());
        const qs = params.toString();
        const url = qs ? `/api/v1/profile/me/shifts?${qs}` : '/api/v1/profile/me/shifts';
        const res = await fetchWithAuth(url, { signal }, accessToken);
        if (!res.ok) {
          if (!signal?.aborted) {
            setShiftsErr(await extractApiError(res, `Unable to load shifts (HTTP ${res.status}).`));
          }
          return;
        }
        const data = unwrapApiData<MyShiftsResponseDto>(await res.json());
        if (!signal?.aborted) {
          setShiftsData(data);
        }
      } catch {
        if (!signal?.aborted) {
          setShiftsErr('Connection interrupted while loading shifts.');
        }
      } finally {
        if (!signal?.aborted) {
          setShiftsLoading(false);
        }
      }
    },
    [accessToken],
  );

  useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const [profRes, shRes] = await Promise.all([
          fetchWithAuth('/api/v1/profile/me', { signal: controller.signal }, accessToken),
          fetchWithAuth('/api/v1/profile/me/shifts', { signal: controller.signal }, accessToken),
        ]);

        if (!profRes.ok) {
          if (!controller.signal.aborted) {
            setError(await extractApiError(profRes, `Failed to load admin profile (HTTP ${profRes.status}).`));
          }
        } else {
          const profData = unwrapApiData<EmployeeOwnProfileDto>(await profRes.json());
          if (!controller.signal.aborted) setProfile(profData);
        }

        if (!shRes.ok) {
          if (!controller.signal.aborted) {
            setShiftsErr(await extractApiError(shRes, `Failed to load shifts (HTTP ${shRes.status}).`));
          }
        } else {
          const shData = unwrapApiData<MyShiftsResponseDto>(await shRes.json());
          if (!controller.signal.aborted) setShiftsData(shData);
        }
      } catch {
        if (!controller.signal.aborted) {
          setError('Connection interrupted while loading profile.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [accessToken]);

  const handleFilterShifts = (e: FormEvent) => {
    e.preventDefault();
    void loadShifts(undefined, fromDate, toDate, shiftType);
  };

  const handleResetFilters = () => {
    setFromDate('');
    setToDate('');
    setShiftType('');
    void loadShifts(undefined, '', '', '');
  };

  const displayedShifts = shiftsData?.shifts ?? profile?.shifts ?? [];
  const totalShifts = shiftsData?.totalShifts ?? profile?.totalShiftsCount ?? 0;
  const totalHours = shiftsData?.totalHours ?? profile?.totalScheduledHours ?? 0;

  return (
    <section
      aria-label="My Admin Profile and Shifts"
      className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--brand-primary)]">
            Admin Employment &amp; Shift Profile
          </p>
          <h2 className="text-base font-bold text-[var(--ink-primary)]">
            {loading
              ? 'Loading employment record…'
              : profile
                ? `${profile.fullName} · ID ${profile.nationalId}`
                : 'My Employment Profile'}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex min-h-9 items-center justify-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
        >
          {expanded ? 'Hide Shifts & Details' : `View My Shifts (${totalShifts})`}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-xs font-semibold text-[var(--status-error)]">
          {error}
        </p>
      )}

      {profile && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)]/40 p-3">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">Assigned Department</p>
            <p className="mt-0.5 text-sm font-bold text-[var(--ink-primary)]">
              {profile.department ? profile.department.deptName : 'Unassigned'}
            </p>
            {profile.department && (
              <p className="text-[11px] text-[var(--ink-muted)]">
                Bldg {profile.department.building} · Floor {profile.department.floor}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)]/40 p-3">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">Monthly Salary</p>
            <p className="tabular-nums mt-0.5 text-sm font-bold text-[var(--ink-primary)]">
              EGP {CURRENCY_FMT.format(profile.salary)}
            </p>
            <p className="text-[11px] text-[var(--ink-muted)]">{profile.roles.join(', ')}</p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)]/40 p-3">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">Hire Date</p>
            <p className="tabular-nums mt-0.5 text-sm font-bold text-[var(--ink-primary)]">
              {profile.hireDate}
            </p>
            <p className="text-[11px] text-[var(--ink-muted)]">Birth: {profile.birthDate}</p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)]/40 p-3">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">Years of Service</p>
            <p className="tabular-nums mt-0.5 text-sm font-bold text-[var(--ink-primary)]">
              {profile.yearsOfService} {profile.yearsOfService === 1 ? 'year' : 'years'}
            </p>
            <p className="text-[11px] text-[var(--ink-muted)]">
              {profile.headOfDepartmentId ? `Head of Dept #${profile.headOfDepartmentId}` : 'Admin access'}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-subtle)]/40 p-3">
            <p className="text-[11px] font-medium text-[var(--ink-muted)]">Scheduled Shifts</p>
            <p className="tabular-nums mt-0.5 text-sm font-bold text-[var(--ink-primary)]">
              {totalShifts} shifts
            </p>
            <p className="tabular-nums text-[11px] text-[var(--ink-muted)]">
              {CURRENCY_FMT.format(totalHours)} hrs total
            </p>
          </div>
        </div>
      )}

      {expanded && (
        <div className="mt-5 space-y-4 border-t border-[var(--border-subtle)] pt-4">
          {profile && (
            <div className="grid grid-cols-1 gap-2 rounded-xl bg-[var(--surface-subtle)]/50 p-3 text-xs sm:grid-cols-3">
              <div>
                <span className="font-semibold text-[var(--ink-muted)]">Address: </span>
                <span className="text-[var(--ink-primary)]">
                  {profile.street}, {profile.city}, {profile.governorate}
                </span>
              </div>
              <div>
                <span className="font-semibold text-[var(--ink-muted)]">Phones: </span>
                <span className="text-[var(--ink-primary)]">
                  {profile.phoneNumbers.length > 0 ? profile.phoneNumbers.join(', ') : 'None listed'}
                </span>
              </div>
              <div>
                <span className="font-semibold text-[var(--ink-muted)]">Dept Head: </span>
                <span className="text-[var(--ink-primary)]">
                  {profile.department
                    ? `${profile.department.headName}${profile.department.headStartDate ? ` (since ${profile.department.headStartDate})` : ''}`
                    : '—'}
                </span>
              </div>
            </div>
          )}

          <form onSubmit={handleFilterShifts} className="flex flex-wrap items-end gap-2">
            <div>
              <label htmlFor="admin-shift-from" className="mb-1 block text-[11px] font-medium">
                From Date
              </label>
              <input
                id="admin-shift-from"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="field-input py-1.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="admin-shift-to" className="mb-1 block text-[11px] font-medium">
                To Date
              </label>
              <input
                id="admin-shift-to"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="field-input py-1.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="admin-shift-type" className="mb-1 block text-[11px] font-medium">
                Shift Type
              </label>
              <input
                id="admin-shift-type"
                type="text"
                value={shiftType}
                onChange={(e) => setShiftType(e.target.value)}
                placeholder="e.g. Morning, Night"
                className="field-input w-40 py-1.5 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={shiftsLoading}
              className="inline-flex min-h-9 items-center justify-center rounded-full bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)] disabled:opacity-60"
            >
              {shiftsLoading ? 'Filtering…' : 'Filter Shifts'}
            </button>
            {(fromDate || toDate || shiftType) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex min-h-9 items-center justify-center rounded-full border border-[var(--border-strong)] px-3 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
              >
                Reset
              </button>
            )}
          </form>

          {shiftsErr && (
            <p role="alert" className="text-xs font-semibold text-[var(--status-error)]">
              {shiftsErr}
            </p>
          )}

          {shiftsLoading ? (
            <p className="text-xs text-[var(--ink-muted)]">Loading shifts…</p>
          ) : displayedShifts.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--ink-muted)]">
              No shifts match the selected filters.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] font-semibold text-[var(--ink-muted)]">
                  <tr>
                    <th className="px-3 py-2">Shift #</th>
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Time</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2 text-right">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {displayedShifts.map((s) => (
                    <tr key={s.shiftId}>
                      <td className="tabular-nums px-3 py-2 font-medium text-[var(--ink-muted)]">
                        #{s.shiftId}
                      </td>
                      <td className="tabular-nums px-3 py-2 font-semibold text-[var(--ink-primary)]">
                        {s.shiftDate}
                      </td>
                      <td className="tabular-nums px-3 py-2 text-[var(--ink-primary)]">
                        {s.startTime} – {s.endTime}
                      </td>
                      <td className="px-3 py-2">
                        <span className="rounded-full bg-[var(--surface-tint)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand-primary)]">
                          {s.shiftType}
                        </span>
                      </td>
                      <td className="tabular-nums px-3 py-2 text-right font-semibold text-[var(--ink-primary)]">
                        {CURRENCY_FMT.format(s.durationHours)} hrs
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
