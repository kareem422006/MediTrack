import { useCallback, useEffect, useState } from 'react';
import { fetchWithAuth, unwrapApiData } from '../auth/authSession';
import { AdminDepartmentsSection } from './AdminDepartmentsSection';
import { AdminDiagnosticsSection } from './AdminDiagnosticsSection';
import { AdminEmployeesSection } from './AdminEmployeesSection';
import { AdminFacilitiesSection } from './AdminFacilitiesSection';
import { AdminInsuranceSection } from './AdminInsuranceSection';
import { AdminProfileShiftsCard } from './AdminProfileShiftsCard';
import { AdminReportsSection } from './AdminReportsSection';
import { AdminStatisticsDashboard } from './AdminStatisticsDashboard';
import type { DepartmentSummaryDto } from './adminTypes';

type AdminTab =
  | 'statistics'
  | 'reports'
  | 'employees'
  | 'departments'
  | 'facilities'
  | 'diagnostics'
  | 'insurance';

const ADMIN_TABS: ReadonlyArray<{ id: AdminTab; label: string }> = [
  { id: 'statistics', label: 'Statistics & Charts' },
  { id: 'reports', label: 'Operational Reports' },
  { id: 'employees', label: 'Workers & Onboarding' },
  { id: 'departments', label: 'Departments & Heads' },
  { id: 'facilities', label: 'Operating Rooms' },
  { id: 'diagnostics', label: 'Diagnostic Tests' },
  { id: 'insurance', label: 'Insurance Partners' },
];

export function AdminWorkspace({ accessToken }: { accessToken: string }) {
  const [tab, setTab] = useState<AdminTab>('statistics');
  const [departments, setDepartments] = useState<DepartmentSummaryDto[]>([]);
  const [deptTick, setDeptTick] = useState(0);

  const refreshDepartments = useCallback(() => {
    setDeptTick((t) => t + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    void (async () => {
      try {
        const res = await fetchWithAuth(
          '/api/v1/departments',
          { signal: controller.signal },
          accessToken,
        );
        if (res.ok && !controller.signal.aborted) {
          const list = unwrapApiData<DepartmentSummaryDto[]>(await res.json());
          setDepartments(Array.isArray(list) ? list : []);
        }
      } catch {
        // Individual tabs surface fetch errors when active
      }
    })();

    return () => controller.abort();
  }, [accessToken, deptTick]);

  return (
    <div className="space-y-6">
      <AdminProfileShiftsCard accessToken={accessToken} />

      <div
        role="tablist"
        aria-label="Admin management sections"
        className="flex flex-wrap gap-2 border-b border-[var(--border-subtle)] pb-3"
      >
        {ADMIN_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors ${
              tab === t.id
                ? 'bg-[var(--brand-solid)] text-[var(--brand-solid-ink)]'
                : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'statistics' && <AdminStatisticsDashboard accessToken={accessToken} />}

      {tab === 'reports' && <AdminReportsSection accessToken={accessToken} />}

      {tab === 'employees' && (
        <AdminEmployeesSection
          accessToken={accessToken}
          departments={departments}
          onMutated={refreshDepartments}
        />
      )}

      {tab === 'departments' && (
        <AdminDepartmentsSection
          accessToken={accessToken}
          onMutated={refreshDepartments}
        />
      )}

      {tab === 'facilities' && (
        <AdminFacilitiesSection
          accessToken={accessToken}
          departments={departments}
        />
      )}

      {tab === 'diagnostics' && <AdminDiagnosticsSection accessToken={accessToken} />}

      {tab === 'insurance' && <AdminInsuranceSection accessToken={accessToken} />}
    </div>
  );
}
