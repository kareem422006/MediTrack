export type FailureClass =
  | 'timeout'
  | 'http_5xx'
  | 'network_offline'
  | 'schema_mismatch'
  | 'render_error';

export interface TelemetryEvent {
  event: string;
  section: string;
  failureClass: FailureClass;
  cacheHit: boolean;
  route: string;
  correlationId?: string;
}

export function createCorrelationId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `corr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Emits a non-blocking telemetry event. Failures are swallowed so UI never breaks.
 */
export function emitTelemetry(payload: TelemetryEvent): void {
  try {
    if (typeof window === 'undefined') return;
    const body = JSON.stringify({
      ...payload,
      correlationId: payload.correlationId ?? createCorrelationId(),
    });
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      navigator.sendBeacon('/api/v1/telemetry/ui', body);
    }
  } catch {
    // Telemetry must never throw or disrupt rendering
  }
}
