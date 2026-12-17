import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SectionErrorBoundary } from './SectionErrorBoundary';

function ThrowingCard(): never {
  throw new Error('Simulated card render failure');
}

describe('SectionErrorBoundary', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('REQ-DOC-005: throwing card renders recovery panel while rest of page stays alive', () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    Object.defineProperty(navigator, 'sendBeacon', {
      configurable: true,
      value: vi.fn(() => {
        throw new Error('Telemetry transport down');
      }),
    });

    render(
      <div>
        <header>Portal Header</header>
        <SectionErrorBoundary
          section="doctors"
          fallbackTitle="Medical directory temporarily unavailable"
        >
          <ThrowingCard />
        </SectionErrorBoundary>
      </div>,
    );

    expect(screen.getByText('Portal Header')).toBeInTheDocument();
    expect(screen.getByTestId('doctors-error-fallback')).toBeInTheDocument();
    expect(
      screen.getByText('Medical directory temporarily unavailable'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try Again' })).toBeInTheDocument();
    expect(consoleSpy).toHaveBeenCalled();
  });
});
