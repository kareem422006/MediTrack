import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { extractApiError, fetchWithAuth } from '../auth/authSession';
import { StatChart, type ChartDatum, type ChartKind } from './StatChart';

interface StatEndpointConfig {
  id: string;
  title: string;
  group: 'Managerial' | 'Detailed';
  path: string;
  defaultChart: ChartKind;
  filters: ReadonlyArray<
    'fromDate' | 'toDate' | 'groupBy' | 'search' | 'minEmployees' | 'deptId' | 'specialization' | 'status'
  >;
  groupByOptions?: readonly string[];
}

const ADMIN_STAT_ENDPOINTS: readonly StatEndpointConfig[] = [
  {
    id: 'M1',
    title: 'Workforce Overview',
    group: 'Managerial',
    path: '/api/v1/admin/statistics/managerial/workforce',
    defaultChart: 'bar',
    filters: [],
  },
  {
    id: 'M2',
    title: 'Salaries & Consultation Fees',
    group: 'Managerial',
    path: '/api/v1/admin/statistics/managerial/salaries',
    defaultChart: 'bar',
    filters: [],
  },
  {
    id: 'M3',
    title: 'Patient Demographics',
    group: 'Managerial',
    path: '/api/v1/admin/statistics/managerial/patients',
    defaultChart: 'donut',
    filters: [],
  },
  {
    id: 'M4',
    title: 'Appointments Summary',
    group: 'Managerial',
    path: '/api/v1/admin/statistics/managerial/appointments',
    defaultChart: 'donut',
    filters: ['fromDate', 'toDate'],
  },
  {
    id: 'M5',
    title: 'Billing & Revenue',
    group: 'Managerial',
    path: '/api/v1/admin/statistics/managerial/billing',
    defaultChart: 'bar',
    filters: ['fromDate', 'toDate'],
  },
  {
    id: 'M6',
    title: 'Inpatient Admissions',
    group: 'Managerial',
    path: '/api/v1/admin/statistics/managerial/admissions',
    defaultChart: 'bar',
    filters: ['fromDate', 'toDate'],
  },
  {
    id: 'M7',
    title: 'Surgeries & OR Usage',
    group: 'Managerial',
    path: '/api/v1/admin/statistics/managerial/surgeries',
    defaultChart: 'donut',
    filters: ['fromDate', 'toDate'],
  },
  {
    id: 'M8',
    title: 'Pharmacy & Lab Turnaround',
    group: 'Managerial',
    path: '/api/v1/admin/statistics/managerial/pharmacy-and-lab',
    defaultChart: 'bar',
    filters: ['fromDate', 'toDate'],
  },
  {
    id: 'M9',
    title: 'Emergency & Telemetry',
    group: 'Managerial',
    path: '/api/v1/admin/statistics/managerial/emergency-telemetry',
    defaultChart: 'bar',
    filters: ['fromDate', 'toDate'],
  },
  {
    id: 'M10',
    title: 'Facilities & Wearables',
    group: 'Managerial',
    path: '/api/v1/admin/statistics/managerial/facilities',
    defaultChart: 'donut',
    filters: [],
  },
  {
    id: 'D1',
    title: 'Admins Created by Admin',
    group: 'Detailed',
    path: '/api/v1/admin/statistics/detailed/admins-created-by-admin',
    defaultChart: 'bar',
    filters: ['search'],
  },
  {
    id: 'D2',
    title: 'Department Workload',
    group: 'Detailed',
    path: '/api/v1/admin/statistics/detailed/department-workload',
    defaultChart: 'bar',
    filters: ['minEmployees', 'search'],
  },
  {
    id: 'D3',
    title: 'Doctor Performance',
    group: 'Detailed',
    path: '/api/v1/admin/statistics/detailed/doctor-performance',
    defaultChart: 'bar',
    filters: ['fromDate', 'toDate', 'deptId', 'specialization', 'search'],
  },
  {
    id: 'D4',
    title: 'Appointments Over Time',
    group: 'Detailed',
    path: '/api/v1/admin/statistics/detailed/appointments-over-time',
    defaultChart: 'line',
    filters: ['fromDate', 'toDate', 'groupBy', 'deptId'],
    groupByOptions: ['month', 'week', 'day'],
  },
  {
    id: 'D5',
    title: 'Billing Breakdown',
    group: 'Detailed',
    path: '/api/v1/admin/statistics/detailed/billing-breakdown',
    defaultChart: 'donut',
    filters: ['fromDate', 'toDate', 'groupBy', 'status'],
    groupByOptions: ['company', 'status', 'month'],
  },
];

const PREFERRED_LABEL_KEYS = [
  'adminName',
  'deptName',
  'doctorName',
  'period',
  'groupKey',
  'name',
  'label',
  'status',
  'key',
];

const PREFERRED_VALUE_KEYS = [
  'adminsCreated',
  'employees',
  'appointments',
  'total',
  'grossBilled',
  'estimatedRevenue',
  'invoices',
  'count',
  'value',
];

const NUM_FMT = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });

function humanizeKey(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (c) => c.toUpperCase())
    .trim();
}

function extractChartData(raw: unknown): {
  chartData: ChartDatum[];
  kpis: ChartDatum[];
  detailedRows: Array<Record<string, unknown>>;
} {
  if (!raw || typeof raw !== 'object') {
    return { chartData: [], kpis: [], detailedRows: [] };
  }

  const obj = raw as Record<string, unknown>;
  const kpis: ChartDatum[] = [];
  const namedSeries: ChartDatum[] = [];

  // Detailed reports return DetailedReportResponse<TRow> where data = PagedResponse<TRow> ({ items, totalCount, ... })
  let rows: unknown[] | null = null;
  if (Array.isArray(obj.data)) {
    rows = obj.data;
  } else if (
    obj.data &&
    typeof obj.data === 'object' &&
    Array.isArray((obj.data as { items?: unknown[] }).items)
  ) {
    rows = (obj.data as { items: unknown[] }).items;
  }

  if (rows !== null) {
    const detailedRows: Array<Record<string, unknown>> = [];
    for (const row of rows) {
      if (!row || typeof row !== 'object') continue;
      const r = row as Record<string, unknown>;
      detailedRows.push(r);

      const keys = Object.keys(r);
      const labelKey =
        PREFERRED_LABEL_KEYS.find((k) => typeof r[k] === 'string' && String(r[k]).trim() !== '') ??
        keys.find((k) => typeof r[k] === 'string' && !k.toLowerCase().includes('id')) ??
        keys.find((k) => typeof r[k] === 'string');

      const numKey =
        PREFERRED_VALUE_KEYS.find((k) => typeof r[k] === 'number' && Number.isFinite(r[k])) ??
        keys.find(
          (k) =>
            typeof r[k] === 'number' &&
            Number.isFinite(r[k]) &&
            !k.toLowerCase().includes('id') &&
            !k.toLowerCase().includes('year'),
        );

      if (labelKey && numKey && typeof r[numKey] === 'number') {
        namedSeries.push({
          label: String(r[labelKey]),
          value: r[numKey] as number,
        });
      }
    }

    if (obj.totals && typeof obj.totals === 'object') {
      for (const [k, v] of Object.entries(obj.totals as Record<string, unknown>)) {
        if (typeof v === 'number' && Number.isFinite(v) && !k.toLowerCase().includes('id')) {
          kpis.push({ label: humanizeKey(k), value: v });
        }
      }
    }
    return { chartData: namedSeries, kpis, detailedRows };
  }

  for (const [key, val] of Object.entries(obj)) {
    if (typeof val === 'number' && Number.isFinite(val)) {
      kpis.push({ label: humanizeKey(key), value: val });
    } else if (Array.isArray(val) && val.length > 0 && namedSeries.length === 0) {
      for (const item of val) {
        if (item && typeof item === 'object') {
          const rec = item as Record<string, unknown>;
          const label = rec.name ?? rec.label ?? rec.status ?? rec.key;
          const count = rec.count ?? rec.value ?? rec.total;
          if (typeof label === 'string' && typeof count === 'number') {
            namedSeries.push({ label, value: count });
          }
        }
      }
    } else if (val && typeof val === 'object' && !Array.isArray(val)) {
      for (const [subKey, subVal] of Object.entries(val as Record<string, unknown>)) {
        if (typeof subVal === 'number' && Number.isFinite(subVal)) {
          kpis.push({ label: `${humanizeKey(key)} · ${humanizeKey(subKey)}`, value: subVal });
        }
      }
    }
  }

  return {
    chartData: namedSeries.length > 0 ? namedSeries : kpis,
    kpis,
    detailedRows: [],
  };
}

interface FetchState {
  url: string;
  payload: unknown;
  error: string | null;
}

export function AdminStatisticsDashboard({ accessToken }: { accessToken: string }) {
  const [activeId, setActiveId] = useState<string>('M1');
  const activeCfg = useMemo(
    () => ADMIN_STAT_ENDPOINTS.find((e) => e.id === activeId) ?? ADMIN_STAT_ENDPOINTS[0],
    [activeId],
  );

  const [chartKind, setChartKind] = useState<ChartKind>(activeCfg.defaultChart);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [groupBy, setGroupBy] = useState('');
  const [search, setSearch] = useState('');
  const [minEmployees, setMinEmployees] = useState('');
  const [deptId, setDeptId] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [status, setStatus] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');

  const targetUrl = appliedQuery ? `${activeCfg.path}?${appliedQuery}` : activeCfg.path;
  const [fetchState, setFetchState] = useState<FetchState>({
    url: '',
    payload: null,
    error: null,
  });

  const loading = fetchState.url !== targetUrl;
  const rawPayload = loading ? null : fetchState.payload;
  const errorMsg = loading ? null : fetchState.error;

  const selectReport = (cfg: StatEndpointConfig) => {
    setActiveId(cfg.id);
    setChartKind(cfg.defaultChart);
    setFromDate('');
    setToDate('');
    setGroupBy(cfg.groupByOptions?.[0] ?? '');
    setSearch('');
    setMinEmployees('');
    setDeptId('');
    setSpecialization('');
    setStatus('');
    setAppliedQuery('');
  };

  useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      try {
        const res = await fetchWithAuth(
          targetUrl,
          { signal: controller.signal },
          accessToken,
        );
        if (!res.ok) {
          const message = await extractApiError(
            res,
            `Unable to load ${activeCfg.title} (HTTP ${res.status}).`,
          );
          if (!controller.signal.aborted) {
            setFetchState({ url: targetUrl, payload: null, error: message });
          }
          return;
        }
        const json = (await res.json()) as unknown;
        if (!controller.signal.aborted) {
          setFetchState({ url: targetUrl, payload: json, error: null });
        }
      } catch {
        if (!controller.signal.aborted) {
          setFetchState({
            url: targetUrl,
            payload: null,
            error: 'Connection interrupted while loading statistics.',
          });
        }
      }
    })();

    return () => controller.abort();
  }, [accessToken, targetUrl, activeCfg.title]);

  const handleApplyFilters = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (activeCfg.filters.includes('fromDate') && fromDate) params.set('fromDate', fromDate);
    if (activeCfg.filters.includes('toDate') && toDate) params.set('toDate', toDate);
    if (activeCfg.filters.includes('groupBy') && groupBy) params.set('groupBy', groupBy);
    if (activeCfg.filters.includes('search') && search.trim()) params.set('search', search.trim());
    if (activeCfg.filters.includes('minEmployees') && minEmployees) {
      params.set('minEmployees', minEmployees);
    }
    if (activeCfg.filters.includes('deptId') && deptId) params.set('deptId', deptId);
    if (activeCfg.filters.includes('specialization') && specialization.trim()) {
      params.set('specialization', specialization.trim());
    }
    if (activeCfg.filters.includes('status') && status.trim()) {
      params.set('status', status.trim());
    }
    setAppliedQuery(params.toString());
  };

  const { chartData, kpis, detailedRows } = useMemo(
    () => extractChartData(rawPayload),
    [rawPayload],
  );

  const detailedColumns = useMemo(() => {
    if (detailedRows.length === 0) return [];
    return Object.keys(detailedRows[0]);
  }, [detailedRows]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]">
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              Managerial Reports
            </h2>
            <div className="space-y-1">
              {ADMIN_STAT_ENDPOINTS.filter((e) => e.group === 'Managerial').map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectReport(item)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${activeId === item.id
                    ? 'bg-[var(--surface-tint)] text-[var(--brand-primary)]'
                    : 'text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
                    }`}
                >
                  <span>{item.title}</span>
                  <span className="text-[10px] opacity-70">{item.id}</span>
                </button>
              ))}
            </div>

            <h2 className="mt-5 mb-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
              Detailed Reports
            </h2>
            <div className="space-y-1">
              {ADMIN_STAT_ENDPOINTS.filter((e) => e.group === 'Detailed').map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectReport(item)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${activeId === item.id
                    ? 'bg-[var(--surface-tint)] text-[var(--brand-primary)]'
                    : 'text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
                    }`}
                >
                  <span>{item.title}</span>
                  <span className="text-[10px] opacity-70">{item.id}</span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        <div className="space-y-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-[var(--shadow-card)]">
            <div>
              <span className="text-xs font-bold text-[var(--brand-primary)]">
                {activeCfg.id} · {activeCfg.group}
              </span>
              <h2 className="text-lg font-bold text-[var(--ink-primary)]">
                {activeCfg.title}
              </h2>
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chart type">
              {(['bar', 'line', 'donut', 'table'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setChartKind(kind)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors ${chartKind === kind
                    ? 'bg-[var(--brand-solid)] text-[var(--brand-solid-ink)]'
                    : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-muted)] hover:border-[var(--border-strong)]'
                    }`}
                >
                  {kind}
                </button>
              ))}
            </div>
          </div>

          {activeCfg.filters.length > 0 && (
            <form
              onSubmit={handleApplyFilters}
              className="flex flex-wrap items-end gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-[var(--shadow-card)]"
            >
              {activeCfg.filters.includes('fromDate') && (
                <div>
                  <label htmlFor="stat-from" className="mb-1 block text-xs font-medium">
                    From
                  </label>
                  <input
                    id="stat-from"
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="field-input"
                  />
                </div>
              )}
              {activeCfg.filters.includes('toDate') && (
                <div>
                  <label htmlFor="stat-to" className="mb-1 block text-xs font-medium">
                    To
                  </label>
                  <input
                    id="stat-to"
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="field-input"
                  />
                </div>
              )}
              {activeCfg.filters.includes('groupBy') && activeCfg.groupByOptions && (
                <div>
                  <label htmlFor="stat-groupby" className="mb-1 block text-xs font-medium">
                    Group by
                  </label>
                  <select
                    id="stat-groupby"
                    value={groupBy}
                    onChange={(e) => setGroupBy(e.target.value)}
                    className="field-input"
                  >
                    {activeCfg.groupByOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {activeCfg.filters.includes('search') && (
                <div>
                  <label htmlFor="stat-search" className="mb-1 block text-xs font-medium">
                    Search
                  </label>
                  <input
                    id="stat-search"
                    type="text"
                    value={search}
                    placeholder="Filter text…"
                    onChange={(e) => setSearch(e.target.value)}
                    className="field-input"
                  />
                </div>
              )}
              {activeCfg.filters.includes('minEmployees') && (
                <div>
                  <label htmlFor="stat-minemp" className="mb-1 block text-xs font-medium">
                    Min employees
                  </label>
                  <input
                    id="stat-minemp"
                    type="number"
                    min={0}
                    value={minEmployees}
                    onChange={(e) => setMinEmployees(e.target.value)}
                    className="field-input w-28"
                  />
                </div>
              )}
              {activeCfg.filters.includes('deptId') && (
                <div>
                  <label htmlFor="stat-deptid" className="mb-1 block text-xs font-medium">
                    Dept ID
                  </label>
                  <input
                    id="stat-deptid"
                    type="number"
                    min={1}
                    value={deptId}
                    onChange={(e) => setDeptId(e.target.value)}
                    className="field-input w-24"
                  />
                </div>
              )}
              {activeCfg.filters.includes('specialization') && (
                <div>
                  <label htmlFor="stat-spec" className="mb-1 block text-xs font-medium">
                    Specialization
                  </label>
                  <input
                    id="stat-spec"
                    type="text"
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    className="field-input"
                  />
                </div>
              )}
              {activeCfg.filters.includes('status') && (
                <div>
                  <label htmlFor="stat-status" className="mb-1 block text-xs font-medium">
                    Status
                  </label>
                  <input
                    id="stat-status"
                    type="text"
                    value={status}
                    placeholder="e.g. Paid"
                    onChange={(e) => setStatus(e.target.value)}
                    className="field-input"
                  />
                </div>
              )}
              <button
                type="submit"
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-xs font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
              >
                Apply Filter
              </button>
              {appliedQuery && (
                <button
                  type="button"
                  onClick={() => selectReport(activeCfg)}
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--border-strong)] px-4 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                >
                  Reset
                </button>
              )}
            </form>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--status-error)] bg-[var(--status-error-surface)] p-4 text-sm font-medium text-[var(--status-error)]"
            >
              {errorMsg}
            </div>
          )}

          {loading ? (
            <div className="flex h-64 items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-sm text-[var(--ink-muted)]">
              Loading {activeCfg.title}…
            </div>
          ) : (
            <>
              <StatChart
                data={chartData}
                kind={chartKind}
                title={activeCfg.title}
              />

              {kpis.length > 0 && (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {kpis.slice(0, 6).map((kpi) => (
                    <div
                      key={kpi.label}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-xs"
                    >
                      <p className="text-xs font-medium text-[var(--ink-muted)]">
                        {kpi.label}
                      </p>
                      <p className="tabular-nums mt-1 text-xl font-bold text-[var(--ink-primary)]">
                        {NUM_FMT.format(kpi.value)}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {detailedRows.length > 0 && detailedColumns.length > 0 && (
                <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-card)]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] font-semibold text-[var(--ink-muted)]">
                      <tr>
                        {detailedColumns.map((col) => (
                          <th key={col} className="whitespace-nowrap px-3.5 py-2.5">
                            {humanizeKey(col)}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {detailedRows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {detailedColumns.map((col) => {
                            const cell = row[col];
                            const formatted =
                              typeof cell === 'number'
                                ? NUM_FMT.format(cell)
                                : cell == null
                                  ? '—'
                                  : String(cell);
                            return (
                              <td
                                key={col}
                                className="whitespace-nowrap px-3.5 py-2 tabular-nums text-[var(--ink-primary)]"
                              >
                                {formatted}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
