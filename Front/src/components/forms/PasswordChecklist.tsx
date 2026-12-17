import './PasswordChecklist.css';
import { evaluatePasswordRules } from './passwordRules';

export interface PasswordChecklistProps {
  password: string;
  confirmPassword?: string;
  showError?: boolean;
  id?: string;
}

export function PasswordChecklist({
  password,
  confirmPassword,
  showError = false,
  id = 'password-checklist',
}: PasswordChecklistProps) {
  const { rules, metCount } = evaluatePasswordRules(password);
  const hasConfirm = confirmPassword !== undefined;
  const matchMet = hasConfirm && password.length > 0 && password === confirmPassword;

  const items = hasConfirm
    ? [...rules, { id: 'match', text: 'Passwords match', met: matchMet }]
    : rules;

  const totalMet = hasConfirm ? metCount + (matchMet ? 1 : 0) : metCount;

  return (
    <div id={id} data-testid="password-checklist">
      <ul className="password-checklist" aria-label="Password requirements">
        {items.map((rule) => {
          const isError = showError && !rule.met;
          return (
            <li
              key={rule.id}
              data-testid={`pwd-rule-${rule.id}`}
              data-met={rule.met ? 'true' : 'false'}
              data-error={isError ? 'true' : 'false'}
              className="password-checklist__item"
            >
              <span
                data-testid={`pwd-circle-${rule.id}`}
                data-met={rule.met ? 'true' : 'false'}
                data-error={isError ? 'true' : 'false'}
                className="password-checklist__circle"
                aria-hidden="true"
              >
                <svg
                  className="password-checklist__check"
                  viewBox="0 0 12 12"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M2.5 6.5 5 9l4.5-6" />
                </svg>
              </span>
              <span>
                {rule.text}
                <span className="sr-only">
                  {rule.met ? ' (satisfied)' : ' (not satisfied)'}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <span className="sr-only" aria-live="polite">
        {totalMet} of {items.length} password requirements satisfied
      </span>
    </div>
  );
}
