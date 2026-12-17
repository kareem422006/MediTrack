import { useEffect, useState } from 'react';
import {
  fetchPublicDepartments,
  type PublicDepartment,
} from './publicCatalogApi';

export interface DepartmentsSectionProps {
  onSelectDepartment?: (dept: PublicDepartment) => void;
}

export function DepartmentsSection({
  onSelectDepartment,
}: DepartmentsSectionProps) {
  const [departments, setDepartments] = useState<PublicDepartment[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const items = await fetchPublicDepartments(controller.signal);
        if (!controller.signal.aborted) {
          setDepartments(items);
          setLoaded(true);
        }
      } catch {
        if (!controller.signal.aborted) {
          setLoaded(true);
        }
      }
    })();
    return () => controller.abort();
  }, []);

  if (!loaded || departments.length === 0) {
    return null;
  }

  return (
    <section id="departments" aria-labelledby="departments-heading" className="space-y-5">
      <div>
        <h2
          id="departments-heading"
          className="text-2xl font-bold tracking-tight text-[var(--ink-primary)]"
        >
          Clinical Departments
        </h2>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">
          Select a department to view its specialists, location, and capacity
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {departments.map((dept) => (
          <article
            key={dept.deptId}
            className="group rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-[var(--shadow-card)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-strong)] hover:shadow-[var(--shadow-card-hover)]"
          >
            <button
              type="button"
              onClick={() => onSelectDepartment?.(dept)}
              className="flex h-full w-full flex-col justify-between p-5 text-left"
            >
              <div className="w-full">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-semibold text-[var(--ink-primary)] group-hover:text-[var(--brand-primary)]">
                    {dept.deptName}
                  </h3>
                  <span className="shrink-0 rounded-full bg-[var(--surface-tint)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-primary)]">
                    Bldg {dept.building} · Fl {dept.floor}
                  </span>
                </div>
                {dept.headName && (
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    Head: {dept.headName}
                  </p>
                )}
              </div>

              <div className="mt-4 flex w-full items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--ink-muted)]">
                <span className="tabular-nums">
                  {dept.doctorsCount} {dept.doctorsCount === 1 ? 'Doctor' : 'Doctors'} ·{' '}
                  {dept.operatingRoomsCount} ORs
                </span>
                <span className="font-semibold text-[var(--brand-primary)] transition-transform group-hover:translate-x-0.5">
                  View doctors →
                </span>
              </div>
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
