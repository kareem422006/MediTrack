import { emitTelemetry } from '../../lib/telemetry';
import { formatSafeStat, type StatFormatKind } from './formatSafeStat';

const STATS_SNAPSHOT_KEY = 'clinical_portal:stats_snapshot:v1';
const SNAPSHOT_TTL_MS = 12 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 8_000;

export type StatKey =
  | 'doctorsCount'
  | 'patientsServed'
  | 'satisfactionRate'
  | 'avgWaitMinutes';

export interface StatDefinition {
  key: StatKey;
  label: string;
  kind: StatFormatKind;
}

export const STAT_DEFINITIONS: readonly StatDefinition[] = [
  { key: 'doctorsCount', label: 'Board-Certified Doctors', kind: 'integer' },
  { key: 'patientsServed', label: 'Patients Cared For', kind: 'integerPlus' },
  { key: 'satisfactionRate', label: 'Patient Satisfaction', kind: 'percent' },
  { key: 'avgWaitMinutes', label: 'Median Wait Time', kind: 'minutes' },
];

export type RawStatisticsPayload = Partial<Record<StatKey, unknown>> & {
  capturedAt?: string;
};

export interface StatsSnapshot {
  data: RawStatisticsPayload;
  savedAt: number;
}

export function readStatsSnapshot(): StatsSnapshot | null {
  try {
    const raw = window.localStorage.getItem(STATS_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { data?: unknown; savedAt?: unknown };
    if (typeof parsed.savedAt !== 'number' || !parsed.data || typeof parsed.data !== 'object') {
      return null;
    }
    if (Date.now() - parsed.savedAt > SNAPSHOT_TTL_MS) return null;
    return { data: parsed.data as RawStatisticsPayload, savedAt: parsed.savedAt };
  } catch {
    return null;
  }
}

export function writeStatsSnapshot(data: RawStatisticsPayload): void {
  try {
    const payload: StatsSnapshot = { data, savedAt: Date.now() };
    window.localStorage.setItem(STATS_SNAPSHOT_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function hasAnyValidMetric(payload: RawStatisticsPayload): boolean {
  let anyValid = false;
  let anyCorrupt = false;

  for (const def of STAT_DEFINITIONS) {
    const res = formatSafeStat(payload[def.key], def.kind);
    if (res.valid) anyValid = true;
    if (res.corrupt) anyCorrupt = true;
  }

  if (anyCorrupt) {
    emitTelemetry({
      event: 'ui.stats.corrupt_value',
      section: 'statistics',
      failureClass: 'schema_mismatch',
      cacheHit: false,
      route: typeof window !== 'undefined' ? window.location.pathname : '/',
    });
  }

  return anyValid;
}

export async function fetchStatistics(signal: AbortSignal): Promise<RawStatisticsPayload> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onParentAbort = () => controller.abort();
  signal.addEventListener('abort', onParentAbort, { once: true });

  try {
    const res = await fetch('/api/v1/statistics', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json: unknown = await res.json();
    if (!json || typeof json !== 'object') {
      throw new Error('Invalid statistics payload');
    }
    const payload = json as RawStatisticsPayload;
    if (!hasAnyValidMetric(payload)) {
      throw new Error('No valid metrics in payload');
    }
    return payload;
  } finally {
    window.clearTimeout(timeoutId);
    signal.removeEventListener('abort', onParentAbort);
  }
}
