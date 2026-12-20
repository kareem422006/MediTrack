import { useEffect, useState } from 'react';
import { extractApiError, fetchWithAuth, unwrapApiData } from '../auth/authSession';
import type {
  EmployeeOwnProfileDto,
  EmployeeShiftItemDto,
  MyShiftsResponseDto,
} from './staffTypes';

interface StaffProfilePanelProps {
  accessToken: string;
}

export function StaffProfilePanel({ accessToken }: StaffProfilePanelProps) {
  const [profile, setProfile] = useState<EmployeeOwnProfileDto | null>(null);
  const [shiftsData, setShiftsData] = useState<MyShiftsResponseDto | null>(null);
  const [expanded, setExpanded] = useState(false);

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [shiftType, setShiftType] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [loadedProfileKey, setLoadedProfileKey] = useState('');
  const profileKey = accessToken;

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetchWithAuth(
          '/api/v1/profile/me',
          { signal: controller.signal },
          accessToken,
        );
        if (res.ok && !controller.signal.aborted) {
          const data = unwrapApiData<EmployeeOwnProfileDto>(await res.json());
          setProfile(data);
          setErrorMsg(null);
        } else if (!controller.signal.aborted) {
          setErrorMsg(await extractApiError(res, 'Unable to load staff profile.'));
        }
      } catch {
        // Ignore transient abort
      } finally {
        if (!controller.signal.aborted) {
          setLoadedProfileKey(profileKey);
        }
      }
    })();
    return () => controller.abort();
  }, [accessToken, profileKey]);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const qs = new URLSearchParams();
        if (fromDate) qs.set('fromDate', fromDate);
        if (toDate) qs.set('toDate', toDate);
        if (shiftType.trim()) qs.set('shiftType', shiftType.trim());
        const suffix = qs.toString() ? `?${qs.toString()}` : '';
        const res = await fetchWithAuth(
          `/api/v1/profile/me/shifts${suffix}`,
          { signal: controller.signal },
          accessToken,
        );
        if (res.ok && !controller.signal.aborted) {
          const data = unwrapApiData<MyShiftsResponseDto>(await res.json());
          setShiftsData(data);
        } else if (!controller.signal.aborted) {
          setErrorMsg(await extractApiError(res, 'Unable to load working shifts.'));
        }
      } catch {
        // Ignore transient abort
      }
    })();
    return () => controller.abort();
  }, [accessToken, fromDate, toDate, shiftType]);

  const loadingProfile = loadedProfileKey !== profileKey;
  const shifts: EmployeeShiftItemDto[] = shiftsData?.shifts ?? profile?.shifts ?? [];

  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--brand-primary)]">
            Staff Profile &amp; Shifts
          </p>
          {loadingProfile && !profile ? (
            <p className="text-xs text-[var(--ink-muted)]">Loading your staff profile…</p>
          ) : errorMsg && !profile ? (
            <p className="text-xs text-[var(--status-error)]">{errorMsg}</p>
          ) : profile ? (
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <span className="text-sm font-bold text-[var(--ink-primary)]">{profile.fullName}</span>
              <span className="rounded-full bg-[var(--surface-subtle)] px-2.5 py-0.5 font-semibold text-[var(--brand-primary)]">
                {profile.jobRole || 'Staff'}
              </span>
              <span className="text-[var(--ink-muted)]">
                Dept:{' '}
                <strong className="text-[var(--ink-primary)]">
                  {profile.department ? `${profile.department.deptName} (Bldg ${profile.department.building}, Fl ${profile.department.floor})` : 'Unassigned'}
                </strong>
              </span>
              <span className="tabular-nums text-[var(--ink-muted)]">
                Hired: <strong className="text-[var(--ink-primary)]">{profile.hireDate}</strong> ({profile.yearsOfService} yrs)
              </span>
              <span className="tabular-nums text-[var(--ink-muted)]">
                Salary: <strong className="text-[var(--ink-primary)]">{profile.salary.toLocaleString()} EGP</strong>
              </span>
              <span className="tabular-nums text-[var(--ink-muted)]">
                Shifts:{' '}
                <strong className="text-[var(--ink-primary)]">
                  {shiftsData?.totalShifts ?? profile.totalShiftsCount} ({(shiftsData?.totalHours ?? profile.totalScheduledHours).toFixed(1)} hrs)
                </strong>
              </span>
            </div>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
        >
          {expanded ? 'Hide Shifts & Dept Details' : 'View My Shifts & Details'}
        </button>
      </div>

      {expanded && profile && (
        <div className="mt-4 space-y-4 border-t border-[var(--border-subtle)] pt-4 text-xs">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-[var(--surface-subtle)] p-3">
              <p className="font-semibold text-[var(--ink-muted)]">Employment Details</p>
              <p className="mt-1 text-[var(--ink-primary)]">
                National ID: <span className="tabular-nums font-medium">{profile.nationalId}</span>
              </p>
              <p className="text-[var(--ink-primary)]">Job Role: {profile.jobRole || '—'}</p>
              <p className="tabular-nums text-[var(--ink-primary)]">
                Hire Date: {profile.hireDate} · {profile.yearsOfService} years of service
              </p>
              <p className="tabular-nums text-[var(--ink-primary)]">
                Salary: {profile.salary.toLocaleString()} EGP
              </p>
            </div>
            <div className="rounded-xl bg-[var(--surface-subtle)] p-3">
              <p className="font-semibold text-[var(--ink-muted)]">Assigned Department</p>
              {profile.department ? (
                <>
                  <p className="mt-1 font-semibold text-[var(--ink-primary)]">
                    {profile.department.deptName}
                  </p>
                  <p className="text-[var(--ink-primary)]">
                    Building {profile.department.building}, Floor {profile.department.floor}
                  </p>
                  <p className="text-[var(--ink-primary)]">Phone: {profile.department.phoneNo}</p>
                  <p className="text-[var(--ink-primary)]">Head: {profile.department.headName}</p>
                </>
              ) : (
                <p className="mt-1 text-[var(--ink-muted)]">No department assigned.</p>
              )}
            </div>
            <div className="rounded-xl bg-[var(--surface-subtle)] p-3">
              <p className="font-semibold text-[var(--ink-muted)]">Shift Filters</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <input
                  type="date"
                  aria-label="Shift from date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="field-input !min-h-8 !py-1 text-xs"
                />
                <input
                  type="date"
                  aria-label="Shift to date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="field-input !min-h-8 !py-1 text-xs"
                />
              </div>
              <input
                type="text"
                value={shiftType}
                onChange={(e) => setShiftType(e.target.value)}
                placeholder="Shift type (e.g. Morning, Night)"
                className="field-input mt-2 !min-h-8 !py-1 text-xs"
              />
            </div>
          </div>

          <div>
            <p className="mb-2 font-semibold text-[var(--ink-primary)]">
              Scheduled Working Shifts ({shifts.length})
            </p>
            {shifts.length === 0 ? (
              <p className="text-[var(--ink-muted)]">No shifts match the selected filter.</p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {shifts.map((s) => (
                  <div
                    key={s.shiftId}
                    className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] px-3 py-2"
                  >
                    <div>
                      <p className="tabular-nums font-semibold text-[var(--ink-primary)]">
                        {s.shiftDate}
                      </p>
                      <p className="tabular-nums text-[var(--ink-muted)]">
                        {s.startTime.slice(0, 5)} – {s.endTime.slice(0, 5)} ({s.durationHours.toFixed(1)}h)
                      </p>
                    </div>
                    <span className="rounded-full bg-[var(--surface-tint)] px-2.5 py-0.5 font-semibold text-[var(--brand-primary)]">
                      {s.shiftType}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
