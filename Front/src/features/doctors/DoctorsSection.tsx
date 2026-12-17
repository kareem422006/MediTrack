import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AuthSession } from '../auth/authSession';
import { DoctorCard } from './DoctorCard';
import { DoctorCardSkeleton } from './DoctorCardSkeleton';
import { DoctorProfileModal } from './DoctorProfileModal';
import {
  fetchPublicDoctors,
  readDoctorsSnapshot,
  writeDoctorsSnapshot,
  type PublicDoctor,
} from './doctorsApi';

type DoctorsPhase = 'loading' | 'ready' | 'empty' | 'stale' | 'error';

const SKELETON_COUNT = 6;
const MIN_SKELETON_MS = 220;
const SLOW_HINT_MS = 4_000;
const CLINIC_SCHEDULING_PHONE = '+1 (800) 555-0199';

function formatSavedTime(timestampMs: number): string {
  const date = new Date(timestampMs);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export interface DoctorsSectionProps {
  searchQuery?: string;
  selectedDeptId?: number | null;
  selectedDeptName?: string | null;
  onClearDepartment?: () => void;
  onClearSearch?: () => void;
  session?: AuthSession | null;
  onRequireLogin?: () => void;
  onBookedSuccess?: () => void;
}

export function DoctorsSection({
  searchQuery = '',
  selectedDeptId = null,
  selectedDeptName = null,
  onClearDepartment,
  onClearSearch,
  session = null,
  onRequireLogin,
  onBookedSuccess,
}: DoctorsSectionProps) {
  const [phase, setPhase] = useState<DoctorsPhase>('loading');
  const [doctors, setDoctors] = useState<PublicDoctor[]>([]);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [isSlow, setIsSlow] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('All');
  const [activeDoctor, setActiveDoctor] = useState<PublicDoctor | null>(null);

  const requestIdRef = useRef(0);

  const triggerReload = useCallback(() => {
    setPhase('loading');
    setIsSlow(false);
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const currentRequestId = ++requestIdRef.current;
    const startedAt = performance.now();

    const slowTimer = window.setTimeout(() => {
      if (requestIdRef.current === currentRequestId) {
        setIsSlow(true);
      }
    }, SLOW_HINT_MS);

    void (async () => {
      try {
        const freshDoctors = await fetchPublicDoctors(controller.signal);

        const elapsed = performance.now() - startedAt;
        if (elapsed < MIN_SKELETON_MS) {
          await new Promise((resolve) =>
            window.setTimeout(resolve, MIN_SKELETON_MS - elapsed),
          );
        }

        if (controller.signal.aborted || requestIdRef.current !== currentRequestId) {
          return;
        }

        window.clearTimeout(slowTimer);
        setIsSlow(false);

        if (freshDoctors.length === 0) {
          setDoctors([]);
          setPhase('empty');
          return;
        }

        writeDoctorsSnapshot(freshDoctors);
        setDoctors(freshDoctors);
        setSavedAt(null);
        setPhase('ready');
      } catch {
        window.clearTimeout(slowTimer);

        if (controller.signal.aborted || requestIdRef.current !== currentRequestId) {
          return;
        }

        setIsSlow(false);
        const snapshot = readDoctorsSnapshot();
        if (snapshot && snapshot.doctors.length > 0) {
          setDoctors(snapshot.doctors);
          setSavedAt(snapshot.savedAt);
          setPhase('stale');
          return;
        }

        setDoctors([]);
        setPhase('error');
      }
    })();

    return () => {
      window.clearTimeout(slowTimer);
      controller.abort();
    };
  }, [reloadKey]);

  const specialties = useMemo(() => {
    const unique = Array.from(new Set(doctors.map((d) => d.specialization))).sort();
    return ['All', ...unique];
  }, [doctors]);

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return doctors.filter((doc) => {
      const matchesDept =
        selectedDeptId == null || doc.deptId === selectedDeptId;
      const matchesSpec =
        selectedSpecialty === 'All' || doc.specialization === selectedSpecialty;
      const matchesQuery =
        !q ||
        doc.fullName.toLowerCase().includes(q) ||
        doc.specialization.toLowerCase().includes(q) ||
        (doc.deptName?.toLowerCase().includes(q) ?? false);
      return matchesDept && matchesSpec && matchesQuery;
    });
  }, [doctors, searchQuery, selectedDeptId, selectedSpecialty]);

  return (
    <section
      id="doctors"
      aria-labelledby="doctors-heading"
      aria-busy={phase === 'loading'}
      data-testid="doctors-section"
      className="space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="doctors-heading"
            className="text-xl font-bold tracking-tight text-[var(--ink-primary)]"
          >
            Our Specialists
          </h2>
          <p className="text-sm text-[var(--ink-muted)]">
            Select any doctor to view department location, fees, and booking details
          </p>
          {selectedDeptId != null && (
            <div className="mt-2 inline-flex items-center gap-2 rounded-full bg-[var(--surface-tint)] px-3 py-1 text-xs font-semibold text-[var(--brand-primary)]">
              <span>Department: {selectedDeptName ?? `#${selectedDeptId}`}</span>
              {onClearDepartment && (
                <button
                  type="button"
                  onClick={onClearDepartment}
                  aria-label="Clear department filter"
                  className="hover:underline"
                >
                  ✕
                </button>
              )}
            </div>
          )}
        </div>

        {specialties.length > 1 && (phase === 'ready' || phase === 'stale') && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by specialty">
            {specialties.map((spec) => (
              <button
                key={spec}
                type="button"
                onClick={() => setSelectedSpecialty(spec)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  selectedSpecialty === spec
                    ? 'bg-[var(--brand-solid)] text-[var(--brand-solid-ink)]'
                    : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-muted)] hover:border-[var(--border-strong)]'
                }`}
              >
                {spec}
              </button>
            ))}
          </div>
        )}
      </div>

      {phase === 'loading' && (
        <div className="space-y-4">
          <span className="sr-only" role="status">
            Loading medical directory…
          </span>
          {isSlow && (
            <p
              data-testid="doctors-slow-hint"
              className="text-sm font-medium text-[var(--ink-muted)]"
            >
              Still connecting to the medical directory…
            </p>
          )}
          <div
            data-testid="doctors-skeleton-grid"
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            {Array.from({ length: SKELETON_COUNT }, (_, index) => (
              <DoctorCardSkeleton key={index} />
            ))}
          </div>
        </div>
      )}

      {phase === 'stale' && (
        <div
          role="status"
          data-testid="doctors-stale-banner"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--status-warn)] bg-[var(--status-warn-surface)] px-4 py-3 text-sm text-[var(--ink-primary)]"
        >
          <span>
            Showing saved directory from {savedAt ? formatSavedTime(savedAt) : '--:--'}.
            Live availability could not be refreshed.
          </span>
          <button
            type="button"
            onClick={triggerReload}
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-xs font-semibold text-[var(--ink-primary)] sm:min-h-9"
          >
            Refresh
          </button>
        </div>
      )}

      {(phase === 'ready' || phase === 'stale') && filteredDoctors.length > 0 && (
        <div
          data-testid="doctors-grid"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          {filteredDoctors.map((doctor, index) => (
            <DoctorCard
              key={doctor.nationalId}
              doctor={doctor}
              priority={index < 4}
              session={session}
              onSelect={setActiveDoctor}
            />
          ))}
        </div>
      )}

      {(phase === 'empty' ||
        ((phase === 'ready' || phase === 'stale') && filteredDoctors.length === 0)) && (
        <div
          data-testid="doctors-empty-state"
          className="flex min-h-59 flex-col items-center justify-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 text-center shadow-[var(--shadow-card)]"
        >
          <svg
            width="44"
            height="44"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            className="text-[var(--ink-muted)]"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
            <path d="M8 11h6" />
          </svg>
          <p className="text-base font-semibold text-[var(--ink-primary)]">
            No doctors match your current specialty filter
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedSpecialty('All');
              onClearDepartment?.();
              onClearSearch?.();
              if (phase === 'empty') triggerReload();
            }}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-sm font-semibold text-[var(--ink-primary)] sm:min-h-10"
          >
            Clear Filters
          </button>
        </div>
      )}

      {phase === 'error' && (
        <div
          role="region"
          aria-label="Medical directory recovery"
          data-testid="doctors-error-fallback"
          className="flex min-h-59 flex-col items-center justify-center gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 text-center shadow-[var(--shadow-card)]"
        >
          <svg
            width="44"
            height="44"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            className="text-[var(--brand-primary)]"
            aria-hidden="true"
          >
            <path d="M12 3 4 6v6c0 5 3.4 8.7 8 10 4.6-1.3 8-5 8-10V6l-8-3Z" />
            <path d="M12 8v6" />
            <path d="M9 11h6" />
          </svg>
          <p className="text-base font-semibold text-[var(--ink-primary)]">
            Medical directory temporarily unavailable
          </p>
          <p className="text-sm text-[var(--ink-muted)]">
            Need help scheduling? Call our desk at{' '}
            <a
              href={`tel:${CLINIC_SCHEDULING_PHONE.replace(/[^+\d]/g, '')}`}
              className="font-semibold text-[var(--brand-primary)] underline"
            >
              {CLINIC_SCHEDULING_PHONE}
            </a>
          </p>
          <button
            type="button"
            data-testid="doctors-retry-btn"
            onClick={triggerReload}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] sm:min-h-10"
          >
            Try Again
          </button>
        </div>
      )}

      <DoctorProfileModal
        doctor={activeDoctor}
        session={session}
        onClose={() => setActiveDoctor(null)}
        onRequireLogin={() => onRequireLogin?.()}
        onBookedSuccess={onBookedSuccess}
      />
    </section>
  );
}
