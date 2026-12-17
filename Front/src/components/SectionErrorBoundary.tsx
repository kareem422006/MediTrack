import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createCorrelationId, emitTelemetry } from '../lib/telemetry';

export interface SectionErrorBoundaryProps {
  section: string;
  children: ReactNode;
  fallbackTitle?: string;
  fallbackPhone?: string;
}

interface SectionErrorBoundaryState {
  hasError: boolean;
}

const DEFAULT_CLINIC_PHONE = '+1 (800) 555-0199';

export class SectionErrorBoundary extends Component<
  SectionErrorBoundaryProps,
  SectionErrorBoundaryState
> {
  state: SectionErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): SectionErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    const correlationId = createCorrelationId();
    console.error(`[${correlationId}] Section "${this.props.section}" render error:`, error, info);

    emitTelemetry({
      event: 'ui.section.fallback_activated',
      section: this.props.section,
      failureClass: 'schema_mismatch',
      cacheHit: false,
      route: typeof window !== 'undefined' ? window.location.pathname : '/',
      correlationId,
    });
  }

  private handleReset = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const title = this.props.fallbackTitle ?? 'This section is temporarily unavailable';
    const phone = this.props.fallbackPhone ?? DEFAULT_CLINIC_PHONE;

    return (
      <div
        role="region"
        aria-label={`${this.props.section} recovery`}
        data-testid={`${this.props.section}-error-fallback`}
        className="flex min-h-59 flex-col items-center justify-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 text-center"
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
        <p className="text-base font-semibold text-[var(--ink-primary)]">{title}</p>
        <p className="text-sm text-[var(--ink-muted)]">
          Need help scheduling? Call our desk at{' '}
          <a
            href={`tel:${phone.replace(/[^+\d]/g, '')}`}
            className="font-semibold text-[var(--brand-primary)] underline"
          >
            {phone}
          </a>
        </p>
        <button
          type="button"
          onClick={this.handleReset}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] sm:min-h-10"
        >
          Try Again
        </button>
      </div>
    );
  }
}
