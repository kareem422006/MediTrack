export type StatFormatKind = 'integer' | 'integerPlus' | 'percent' | 'minutes';

export interface SafeStatResult {
  valid: boolean;
  display: string;
  srLabel?: string;
  corrupt: boolean;
}

const NUMBER_FORMATTER = new Intl.NumberFormat('en-US');

/**
 * Formats a statistic safely without ever emitting NaN, undefined, null, or fake 0.
 * Real 0 is valid; null/undefined/NaN/Infinity/negative/out-of-range values return `—`.
 */
export function formatSafeStat(
  raw: unknown,
  kind: StatFormatKind,
): SafeStatResult {
  if (raw === null || raw === undefined) {
    return {
      valid: false,
      display: '—',
      srLabel: 'temporarily unavailable',
      corrupt: false,
    };
  }

  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) {
    return {
      valid: false,
      display: '—',
      srLabel: 'temporarily unavailable',
      corrupt: true,
    };
  }

  if (kind === 'percent' && raw > 100) {
    return {
      valid: false,
      display: '—',
      srLabel: 'temporarily unavailable',
      corrupt: true,
    };
  }

  switch (kind) {
    case 'integer':
      return { valid: true, display: NUMBER_FORMATTER.format(Math.round(raw)), corrupt: false };
    case 'integerPlus':
      return { valid: true, display: `${NUMBER_FORMATTER.format(Math.round(raw))}+`, corrupt: false };
    case 'percent':
      return { valid: true, display: `${raw.toFixed(1)}%`, corrupt: false };
    case 'minutes':
      return { valid: true, display: `${Math.round(raw)} min`, corrupt: false };
  }
}
