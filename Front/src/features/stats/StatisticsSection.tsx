import { useCallback, useEffect, useRef, useState } from 'react';
import { SkeletonBlock } from '../../components/Skeleton';
import { formatSafeStat } from './formatSafeStat';
import {
  fetchStatistics,
  readStatsSnapshot,
  STAT_DEFINITIONS,
  writeStatsSnapshot,
  type RawStatisticsPayload,
} from './statsApi';

type StatsPhase = 'loading' | 'ready' | 'stale' | 'unavailable';

function formatSavedTime(timestampMs: number): string {
  const date = new Date(timestampMs);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function StatisticsSection() {
  const [phase, setPhase] = useState<StatsPhase>('loading');
  const [payload, setPayload] = useState<RawStatisticsPayload>({});
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const requestIdRef = useRef(0);

  const triggerReload = useCallback(() => {
    setPhase('loading');
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const currentRequestId = ++requestIdRef.current;

    void (async () => {
      try {
        const fresh = await fetchStatistics(controller.signal);
        if (controller.signal.aborted || requestIdRef.current !== currentRequestId) {
          return;
        }
        writeStatsSnapshot(fresh);
        setPayload(fresh);
        setSavedAt(null);
        setPhase('ready');
      } catch {
        if (controller.signal.aborted || requestIdRef.current !== currentRequestId) {
          return;
        }
        const snapshot = readStatsSnapshot();
        if (snapshot) {
          setPayload(snapshot.data);
          setSavedAt(snapshot.savedAt);
          setPhase('stale');
          return;
        }
        setPayload({});
        setPhase('unavailable');
      }
    })();

    return () => {
      controller.abort();
    };
  }, [reloadKey]);

  return (
    <section
      aria-labelledby="statistics-heading"
      data-testid="statistics-section"
      className="space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="statistics-heading"
          className="text-xl font-bold text-[var(--ink-primary)]"
        >
          Clinical Outcomes &amp; Capacity
        </h2>
        {phase === 'ready' && payload.capturedAt && (
          <span className="text-xs font-medium text-[var(--ink-muted)]">
            Live updated
          </span>
        )}
      </div>

      {phase === 'stale' && (
        <div
          role="status"
          data-testid="stats-stale-notice"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--status-warn)] bg-[var(--status-warn-surface)] px-4 py-3 text-sm text-[var(--ink-primary)]"
        >
          <span>
            Showing saved metrics from {savedAt ? formatSavedTime(savedAt) : '--:--'}
          </span>
          <button
            type="button"
            data-testid="stats-retry-btn"
            onClick={triggerReload}
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-xs font-semibold text-[var(--ink-primary)] sm:min-h-9"
          >
            Retry
          </button>
        </div>
      )}

      {phase === 'unavailable' && (
        <div
          role="status"
          data-testid="stats-unavailable-notice"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-3 text-sm text-[var(--ink-primary)]"
        >
          <span>Live statistics temporarily unavailable.</span>
          <button
            type="button"
            data-testid="stats-retry-btn"
            onClick={triggerReload}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[var(--brand-solid)] px-4 text-xs font-semibold text-[var(--brand-solid-ink)] sm:min-h-9"
          >
            Retry
          </button>
        </div>
      )}

      <div
        aria-busy={phase === 'loading'}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        {STAT_DEFINITIONS.map((def) => {
          const result = formatSafeStat(payload[def.key], def.kind);
          return (
            <div
              key={def.key}
              role="group"
              aria-label={def.label}
              data-testid={`stat-tile-${def.key}`}
              title={phase !== 'loading' && !result.valid ? 'Updating…' : undefined}
              className="flex min-h-30 flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5"
            >
              <span className="text-xs font-medium text-[var(--ink-muted)]">
                {def.label}
              </span>

              {phase === 'loading' ? (
                <SkeletonBlock
                  width={92}
                  height={32}
                  testId={`stat-skeleton-${def.key}`}
                />
              ) : (
                <div
                  data-testid={`stat-value-${def.key}`}
                  className="tabular-nums text-3xl font-bold leading-tight text-[var(--ink-primary)]"
                >
                  <span aria-hidden={!result.valid}>{result.display}</span>
                  {!result.valid && (
                    <span className="sr-only">temporarily unavailable</span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
