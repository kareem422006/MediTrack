import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PasswordChecklist } from './PasswordChecklist';
import { evaluatePasswordRules } from './passwordRules';

describe('evaluatePasswordRules', () => {
  it('validates each individual rule accurately', () => {
    expect(evaluatePasswordRules('abcdefgh').rules).toEqual([
      { id: 'minLength', text: 'At least 8 characters', met: true },
      { id: 'uppercase', text: 'One uppercase letter', met: false },
      { id: 'lowercase', text: 'One lowercase letter', met: true },
      { id: 'number', text: 'One number', met: false },
      { id: 'special', text: 'One special character', met: false },
    ]);
  });

  it('marks all rules met on a pasted strong password', () => {
    const result = evaluatePasswordRules('MediTrack!2026');
    expect(result.allMet).toBe(true);
    expect(result.metCount).toBe(5);
  });

  it('does not trim spaces and does not count spaces as a special character', () => {
    const spacesOnly = evaluatePasswordRules('        ');
    expect(spacesOnly.rules.find((r) => r.id === 'minLength')?.met).toBe(true);
    expect(spacesOnly.rules.find((r) => r.id === 'special')?.met).toBe(false);
    expect(spacesOnly.allMet).toBe(false);
  });

  it('renders checklist with no heading and toggles unmet error state only when showError is true', () => {
    const { rerender } = render(
      <PasswordChecklist password="abc" showError={false} />,
    );
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.getByTestId('pwd-circle-uppercase')).toHaveAttribute(
      'data-error',
      'false',
    );

    rerender(<PasswordChecklist password="abc" showError={true} />);
    expect(screen.getByTestId('pwd-circle-uppercase')).toHaveAttribute(
      'data-error',
      'true',
    );
    expect(screen.getByTestId('pwd-circle-lowercase')).toHaveAttribute(
      'data-met',
      'true',
    );
  });
});
