import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { extractApiError, fetchWithAuth, unwrapApiData } from '../auth/authSession';
import { StatChart } from './StatChart';
import {
  CURRENCY_FMT,
  type BillingTotalsReportDto,
  type DepartmentStaffingReportDto,
  type HospitalOperationalSummaryDto,
  type OperatingRoomUtilizationReportDto,
  type ShiftCoverageReportDto,
  type UnresolvedClinicalAlertsReportDto,
  type WearableInventoryReportDto,
} from './adminTypes';

type ReportId =
  | 'operational-summary'
  | 'department-staffing'
  | 'shift-coverage'
  | 'operating-room-utilization'
  | 'wearable-inventory'
  | 'billing-totals'
  | 'unresolved-alerts';

interface ReportMeta {
  id: ReportId;
  title: string;
  subtitle: string;
  supportsDates: boolean;
}

const REPORT_LIST: readonly ReportMeta[] = [
  {
    id: 'operational-summary',
    title: 'Operational Summary',
    subtitle: 'Hospital-wide overview across all operational domains',
    supportsDates: true,
  },
  {
    id: 'department-staffing',
    title: 'Department Staffing',
    subtitle: 'Headcounts, active staff, and payroll by department',
    supportsDates: false,
  },
  {
    id: 'shift-coverage',
    title: 'Shift Coverage',
    subtitle: 'Scheduled shifts and hours by department, type, and day',
    supportsDates: true,
  },
  {
    id: 'operating-room-utilization',
    title: 'OR Utilization',
    subtitle: 'Operating room statuses, surgeries, and utilization hours',
    supportsDates: true,
  },
  {
    id: 'wearable-inventory',
    title: 'Wearable Inventory',
    subtitle: 'Telemetry devices by status, model, and low-battery alerts',
    supportsDates: false,
  },
  {
    id: 'billing-totals',
    title: 'Billing Totals',
    subtitle: 'Gross subtotal, insurance discounts, paid & outstanding revenue',
    supportsDates: true,
  },
  {
    id: 'unresolved-alerts',
    title: 'Unresolved Clinical Alerts',
    subtitle: 'Open clinical alerts, severity breakdown, and ambulance dispatch',
    supportsDates: false,
  },
];

function KpiCard({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-xs">
      <p className="text-xs font-medium text-[var(--ink-muted)]">{label}</p>
      <p className="tabular-nums mt-1 text-xl font-bold text-[var(--ink-primary)]">{value}</p>
      {hint && <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">{hint}</p>}
    </div>
  );
}

export function AdminReportsSection({ accessToken }: { accessToken: string }) {
  const [activeReport, setActiveReport] = useState<ReportId>('operational-summary');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [appliedFrom, setAppliedFrom] = useState('');
  const [appliedTo, setAppliedTo] = useState('');
  const [validationErr, setValidationErr] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [fetchErr, setFetchErr] = useState<string | null>(null);
  const [payload, setPayload] = useState<unknown>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const meta = useMemo(
    () => REPORT_LIST.find((r) => r.id === activeReport) ?? REPORT_LIST[0],
    [activeReport],
  );

  useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      setLoading(true);
      setFetchErr(null);
      try {
        const params = new URLSearchParams();
        if (meta.supportsDates) {
          if (appliedFrom) params.set('fromDate', appliedFrom);
          if (appliedTo) params.set('toDate', appliedTo);
        }
        const qs = params.toString();
        const url = qs
          ? `/api/v1/reports/${activeReport}?${qs}`
          : `/api/v1/reports/${activeReport}`;

        const res = await fetchWithAuth(url, { signal: controller.signal }, accessToken);
        if (!res.ok) {
          const msg = await extractApiError(
            res,
            `Failed to load ${meta.title} (HTTP ${res.status}).`,
          );
          if (!controller.signal.aborted) {
            setPayload(null);
            setFetchErr(msg);
          }
          return;
        }
        const data = unwrapApiData<unknown>(await res.json());
        if (!controller.signal.aborted) {
          setPayload(data);
          setFetchErr(null);
        }
      } catch {
        if (!controller.signal.aborted) {
          setPayload(null);
          setFetchErr('Connection interrupted while loading operational report.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [accessToken, activeReport, appliedFrom, appliedTo, meta.supportsDates, meta.title, reloadTick]);

  const handleSelectReport = (id: ReportId) => {
    setActiveReport(id);
    setValidationErr(null);
    setFetchErr(null);
    setPayload(null);
  };

  const handleApplyDates = (e: FormEvent) => {
    e.preventDefault();
    setValidationErr(null);
    if (fromDate && toDate && fromDate > toDate) {
      setValidationErr('fromDate cannot be after toDate.');
      return;
    }
    setAppliedFrom(fromDate);
    setAppliedTo(toDate);
  };

  const handleResetDates = () => {
    setFromDate('');
    setToDate('');
    setAppliedFrom('');
    setAppliedTo('');
    setValidationErr(null);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <aside className="lg:col-span-4">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]">
          <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
            Operational Reports
          </h2>
          <div className="space-y-1">
            {REPORT_LIST.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => handleSelectReport(r.id)}
                className={`flex w-full flex-col rounded-xl px-3 py-2.5 text-left transition-colors ${
                  activeReport === r.id
                    ? 'bg-[var(--surface-tint)] text-[var(--brand-primary)]'
                    : 'text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
                }`}
              >
                <span className="text-xs font-bold">{r.title}</span>
                <span className="text-[11px] text-[var(--ink-muted)]">{r.subtitle}</span>
              </button>
            ))}
          </div>
        </div>
      </aside>

      <div className="space-y-5 lg:col-span-8">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
          <div>
            <span className="text-xs font-bold text-[var(--brand-primary)]">
              /api/v1/reports/{activeReport}
            </span>
            <h2 className="text-lg font-bold text-[var(--ink-primary)]">{meta.title}</h2>
            <p className="text-xs text-[var(--ink-muted)]">{meta.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => setReloadTick((t) => t + 1)}
            className="inline-flex min-h-9 items-center justify-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
          >
            Refresh
          </button>
        </div>

        {meta.supportsDates && (
          <form
            onSubmit={handleApplyDates}
            className="flex flex-wrap items-end gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]"
          >
            <div>
              <label htmlFor="report-from" className="mb-1 block text-xs font-medium">
                From Date
              </label>
              <input
                id="report-from"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="field-input"
              />
            </div>
            <div>
              <label htmlFor="report-to" className="mb-1 block text-xs font-medium">
                To Date
              </label>
              <input
                id="report-to"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="field-input"
              />
            </div>
            <button
              type="submit"
              className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
            >
              Apply Date Range
            </button>
            {(fromDate || toDate || appliedFrom || appliedTo) && (
              <button
                type="button"
                onClick={handleResetDates}
                className="inline-flex min-h-10 items-center justify-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
              >
                Reset
              </button>
            )}
          </form>
        )}

        {(validationErr || fetchErr) && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--status-error)] bg-[var(--status-error-surface)] p-4 text-xs font-semibold text-[var(--status-error)]"
          >
            {validationErr || fetchErr}
          </div>
        )}

        {loading ? (
          <div className="flex h-56 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-sm text-[var(--ink-muted)]">
            Loading {meta.title}…
          </div>
        ) : payload ? (
          <ReportBody activeReport={activeReport} payload={payload} />
        ) : null}
      </div>
    </div>
  );
}

function ReportBody({ activeReport, payload }: { activeReport: ReportId; payload: unknown }) {
  if (activeReport === 'operational-summary') {
    const s = payload as HospitalOperationalSummaryDto;
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <KpiCard
            label="Active Employees"
            value={`${s.departmentStaffing.activeEmployees} / ${s.departmentStaffing.totalEmployees}`}
            hint={`${s.departmentStaffing.totalDepartments} departments`}
          />
          <KpiCard
            label="Scheduled Shifts"
            value={s.shiftCoverage.totalShifts}
            hint={`${CURRENCY_FMT.format(s.shiftCoverage.totalScheduledHours)} hrs`}
          />
          <KpiCard
            label="Operating Rooms"
            value={`${s.operatingRoomUtilization.availableRooms} avail / ${s.operatingRoomUtilization.totalOperatingRooms}`}
            hint={`${s.operatingRoomUtilization.totalSurgeries} surgeries`}
          />
          <KpiCard
            label="Wearable Devices"
            value={`${s.wearableInventory.currentlyAssignedDevices} assigned / ${s.wearableInventory.totalDevices}`}
            hint={`${s.wearableInventory.lowBatteryDevicesCount} low battery`}
          />
          <KpiCard
            label="Net Billed Revenue"
            value={`EGP ${CURRENCY_FMT.format(s.billingTotals.netBilledTotal)}`}
            hint={`Paid: EGP ${CURRENCY_FMT.format(s.billingTotals.totalPaidAmount)}`}
          />
          <KpiCard
            label="Unresolved Alerts"
            value={s.unresolvedClinicalAlerts.totalUnresolvedAlerts}
            hint={`${s.unresolvedClinicalAlerts.unacknowledgedAlertsCount} unacknowledged`}
          />
        </div>

        <StatChart
          title="Workforce by Department"
          kind="bar"
          data={s.departmentStaffing.departments.map((d) => ({
            label: d.deptName,
            value: d.totalEmployees,
          }))}
        />

        <p className="text-[11px] text-[var(--ink-muted)]">
          Generated at UTC: {new Date(s.generatedAtUtc).toLocaleString()}
        </p>
      </div>
    );
  }

  if (activeReport === 'department-staffing') {
    const r = payload as DepartmentStaffingReportDto;
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <KpiCard label="Departments" value={r.totalDepartments} />
          <KpiCard
            label="Active / Total Workers"
            value={`${r.activeEmployees} / ${r.totalEmployees}`}
            hint={`${r.deactivatedEmployees} deactivated · ${r.unassignedEmployees} unassigned`}
          />
          <KpiCard
            label="Roles Split"
            value={`${r.totalDoctors} Dr · ${r.totalStaff} St`}
            hint={`${r.totalAdmins} Admins`}
          />
          <KpiCard label="Active Payroll" value={`EGP ${CURRENCY_FMT.format(r.totalActivePayroll)}`} />
        </div>

        <StatChart
          title="Employees per Department"
          kind="bar"
          data={r.departments.map((d) => ({ label: d.deptName, value: d.totalEmployees }))}
        />

        <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] font-semibold text-[var(--ink-muted)]">
              <tr>
                <th className="px-3.5 py-2.5">Department</th>
                <th className="px-3.5 py-2.5">Head Doctor</th>
                <th className="px-3.5 py-2.5 text-right">Total / Active</th>
                <th className="px-3.5 py-2.5 text-right">Dr / St / Adm</th>
                <th className="px-3.5 py-2.5 text-right">Total Payroll</th>
                <th className="px-3.5 py-2.5 text-right">Avg Salary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {r.departments.map((d) => (
                <tr key={d.deptId}>
                  <td className="px-3.5 py-2 font-semibold text-[var(--ink-primary)]">{d.deptName}</td>
                  <td className="px-3.5 py-2 text-[var(--ink-muted)]">{d.headName}</td>
                  <td className="tabular-nums px-3.5 py-2 text-right">
                    {d.totalEmployees} / {d.activeEmployees}
                  </td>
                  <td className="tabular-nums px-3.5 py-2 text-right">
                    {d.doctorsCount} / {d.staffCount} / {d.adminsCount}
                  </td>
                  <td className="tabular-nums px-3.5 py-2 text-right font-semibold">
                    EGP {CURRENCY_FMT.format(d.totalSalary)}
                  </td>
                  <td className="tabular-nums px-3.5 py-2 text-right">
                    EGP {CURRENCY_FMT.format(d.averageSalary)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (activeReport === 'shift-coverage') {
    const r = payload as ShiftCoverageReportDto;
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-3 gap-3">
          <KpiCard label="Total Shifts" value={r.totalShifts} />
          <KpiCard label="Total Scheduled Hours" value={CURRENCY_FMT.format(r.totalScheduledHours)} />
          <KpiCard label="Unique Employees" value={r.uniqueEmployeesScheduled} />
        </div>

        <StatChart
          title="Shift Hours by Shift Type"
          kind="donut"
          data={r.byShiftType.map((s) => ({ label: s.shiftType, value: s.totalHours }))}
        />

        <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] font-semibold text-[var(--ink-muted)]">
              <tr>
                <th className="px-3.5 py-2.5">Department</th>
                <th className="px-3.5 py-2.5 text-right">Shifts</th>
                <th className="px-3.5 py-2.5 text-right">Total Hours</th>
                <th className="px-3.5 py-2.5 text-right">Unique Employees</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {r.byDepartment.map((d, idx) => (
                <tr key={`${d.deptName}-${idx}`}>
                  <td className="px-3.5 py-2 font-semibold text-[var(--ink-primary)]">{d.deptName}</td>
                  <td className="tabular-nums px-3.5 py-2 text-right">{d.shiftsCount}</td>
                  <td className="tabular-nums px-3.5 py-2 text-right">{CURRENCY_FMT.format(d.totalHours)}</td>
                  <td className="tabular-nums px-3.5 py-2 text-right">{d.uniqueEmployeesCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (activeReport === 'operating-room-utilization') {
    const r = payload as OperatingRoomUtilizationReportDto;
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <KpiCard
            label="Operating Rooms"
            value={r.totalOperatingRooms}
            hint={`${r.availableRooms} avail · ${r.occupiedRooms} occ · ${r.maintenanceRooms} maint`}
          />
          <KpiCard label="Total Surgeries" value={r.totalSurgeries} />
          <KpiCard
            label="Completed / Scheduled"
            value={`${r.completedSurgeries} / ${r.scheduledSurgeries}`}
            hint={`${r.inProgressSurgeries} in progress`}
          />
          <KpiCard
            label="Surgery Hours"
            value={CURRENCY_FMT.format(r.totalActiveAndCompletedSurgeryHours)}
          />
        </div>

        <StatChart
          title="Surgeries by Operating Room"
          kind="bar"
          data={r.rooms.map((rm) => ({ label: rm.orName, value: rm.totalSurgeries }))}
        />

        <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] font-semibold text-[var(--ink-muted)]">
              <tr>
                <th className="px-3.5 py-2.5">Room</th>
                <th className="px-3.5 py-2.5">Department</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5 text-right">Total Surgeries</th>
                <th className="px-3.5 py-2.5 text-right">Completed</th>
                <th className="px-3.5 py-2.5 text-right">Hours</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {r.rooms.map((rm) => (
                <tr key={rm.orId}>
                  <td className="px-3.5 py-2 font-semibold text-[var(--ink-primary)]">
                    {rm.orName} (Fl {rm.floor})
                  </td>
                  <td className="px-3.5 py-2 text-[var(--ink-muted)]">{rm.deptName}</td>
                  <td className="px-3.5 py-2">{rm.orStatus}</td>
                  <td className="tabular-nums px-3.5 py-2 text-right">{rm.totalSurgeries}</td>
                  <td className="tabular-nums px-3.5 py-2 text-right">{rm.completedSurgeries}</td>
                  <td className="tabular-nums px-3.5 py-2 text-right">
                    {CURRENCY_FMT.format(rm.activeAndCompletedHours)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (activeReport === 'wearable-inventory') {
    const r = payload as WearableInventoryReportDto;
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <KpiCard label="Total Wearables" value={r.totalDevices} />
          <KpiCard
            label="Assigned / Unassigned"
            value={`${r.currentlyAssignedDevices} / ${r.unassignedDevices}`}
          />
          <KpiCard label="Low Battery Devices" value={r.lowBatteryDevicesCount} />
          <KpiCard label="Average Battery" value={`${CURRENCY_FMT.format(r.averageBatteryLevel)}%`} />
        </div>

        <StatChart
          title="Wearables by Status"
          kind="donut"
          data={r.byStatus.map((s) => ({ label: s.key, value: s.count }))}
        />

        {r.byModel.length > 0 && (
          <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] font-semibold text-[var(--ink-muted)]">
                <tr>
                  <th className="px-3.5 py-2.5">Model</th>
                  <th className="px-3.5 py-2.5 text-right">Total</th>
                  <th className="px-3.5 py-2.5 text-right">Assigned</th>
                  <th className="px-3.5 py-2.5 text-right">Low Battery</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {r.byModel.map((m) => (
                  <tr key={m.deviceModel}>
                    <td className="px-3.5 py-2 font-semibold text-[var(--ink-primary)]">{m.deviceModel}</td>
                    <td className="tabular-nums px-3.5 py-2 text-right">{m.totalCount}</td>
                    <td className="tabular-nums px-3.5 py-2 text-right">{m.assignedCount}</td>
                    <td className="tabular-nums px-3.5 py-2 text-right">{m.lowBatteryCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {r.lowBatteryDevices.length > 0 && (
          <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
            <p className="border-b border-[var(--border-subtle)] px-3.5 py-2 text-xs font-bold text-[var(--status-warn)]">
              Low Battery Devices
            </p>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] font-semibold text-[var(--ink-muted)]">
                <tr>
                  <th className="px-3.5 py-2">Serial</th>
                  <th className="px-3.5 py-2">Model</th>
                  <th className="px-3.5 py-2">Status</th>
                  <th className="px-3.5 py-2 text-right">Battery</th>
                  <th className="px-3.5 py-2">Patient</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {r.lowBatteryDevices.map((d) => (
                  <tr key={d.deviceId}>
                    <td className="px-3.5 py-2 font-semibold">{d.serialCode}</td>
                    <td className="px-3.5 py-2">{d.deviceModel}</td>
                    <td className="px-3.5 py-2">{d.deviceStatus}</td>
                    <td className="tabular-nums px-3.5 py-2 text-right font-bold text-[var(--status-error)]">
                      {d.batteryLevel}%
                    </td>
                    <td className="px-3.5 py-2 text-[var(--ink-muted)]">
                      {d.assignedPatientNationalId || 'Unassigned'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  if (activeReport === 'billing-totals') {
    const r = payload as BillingTotalsReportDto;
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <KpiCard
            label="Total Invoices"
            value={r.totalInvoices}
            hint={`${r.paidInvoicesCount} paid · ${r.outstandingInvoicesCount} unpaid`}
          />
          <KpiCard
            label="Net Billed Total"
            value={`EGP ${CURRENCY_FMT.format(r.netBilledTotal)}`}
            hint={`Gross: ${CURRENCY_FMT.format(r.grossSubtotal)}`}
          />
          <KpiCard
            label="Paid vs Outstanding"
            value={`EGP ${CURRENCY_FMT.format(r.totalPaidAmount)}`}
            hint={`Outstanding: EGP ${CURRENCY_FMT.format(r.totalOutstandingAmount)}`}
          />
        </div>

        <StatChart
          title="Billing Net Total by Status"
          kind="donut"
          data={r.byStatus.map((g) => ({ label: g.group, value: g.netTotal }))}
        />

        <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] font-semibold text-[var(--ink-muted)]">
              <tr>
                <th className="px-3.5 py-2.5">Payment Method</th>
                <th className="px-3.5 py-2.5 text-right">Invoices</th>
                <th className="px-3.5 py-2.5 text-right">Subtotal</th>
                <th className="px-3.5 py-2.5 text-right">Discounts</th>
                <th className="px-3.5 py-2.5 text-right">Net Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {r.byPaymentMethod.map((g) => (
                <tr key={g.group}>
                  <td className="px-3.5 py-2 font-semibold text-[var(--ink-primary)]">{g.group}</td>
                  <td className="tabular-nums px-3.5 py-2 text-right">{g.invoiceCount}</td>
                  <td className="tabular-nums px-3.5 py-2 text-right">
                    EGP {CURRENCY_FMT.format(g.subtotal)}
                  </td>
                  <td className="tabular-nums px-3.5 py-2 text-right">
                    EGP {CURRENCY_FMT.format(g.discountAmount)}
                  </td>
                  <td className="tabular-nums px-3.5 py-2 text-right font-semibold">
                    EGP {CURRENCY_FMT.format(g.netTotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // unresolved-alerts
  const r = payload as UnresolvedClinicalAlertsReportDto;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiCard label="Unresolved Alerts" value={r.totalUnresolvedAlerts} />
        <KpiCard label="Unacknowledged" value={r.unacknowledgedAlertsCount} />
        <KpiCard label="Acknowledged" value={r.acknowledgedUnresolvedCount} />
        <KpiCard label="Ambulance Dispatched" value={r.alertsWithAmbulanceDispatchCount} />
      </div>

      <StatChart
        title="Unresolved Alerts by Severity"
        kind="bar"
        data={r.bySeverity.map((s) => ({ label: s.key, value: s.count }))}
      />

      {r.alerts.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] font-semibold text-[var(--ink-muted)]">
              <tr>
                <th className="px-3.5 py-2.5">Alert</th>
                <th className="px-3.5 py-2.5">Patient</th>
                <th className="px-3.5 py-2.5">Severity</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5">Triggered</th>
                <th className="px-3.5 py-2.5">Dispatch</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {r.alerts.map((a) => (
                <tr key={a.alertId}>
                  <td className="px-3.5 py-2">
                    <p className="font-semibold text-[var(--ink-primary)]">{a.alertType}</p>
                    <p className="text-[11px] text-[var(--ink-muted)]">{a.alertId}</p>
                  </td>
                  <td className="px-3.5 py-2">
                    <p className="font-medium text-[var(--ink-primary)]">{a.patientName}</p>
                    <p className="text-[11px] text-[var(--ink-muted)]">{a.patientNationalId}</p>
                  </td>
                  <td className="px-3.5 py-2 font-semibold">{a.severityLevel}</td>
                  <td className="px-3.5 py-2">{a.alertStatus}</td>
                  <td className="tabular-nums px-3.5 py-2 text-[var(--ink-muted)]">
                    {new Date(a.triggeredAt).toLocaleString()}
                  </td>
                  <td className="px-3.5 py-2">{a.ambulanceDispatchStatus || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
