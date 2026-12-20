import { useRef, useState, type FormEvent } from 'react';
import { PasswordToggleButton } from '../../components/forms/PasswordToggleButton';
import { setAuthSession, type AuthSession } from './authSession';

interface LoginErrors {
  identifier?: string;
  password?: string;
  loginAs?: string;
  form?: string;
}

export interface LoginFormProps {
  initialIdentifier?: string;
  onLoginSuccess?: (session: AuthSession) => void;
  onRequireConfirmEmail?: (email: string, loginAs: 'Patient' | 'Employee') => void;
  onNavigateForgotPassword?: (email?: string) => void;
  onNavigateSignup?: () => void;
}

export function LoginForm({
  initialIdentifier = '',
  onLoginSuccess,
  onRequireConfirmEmail,
  onNavigateForgotPassword,
  onNavigateSignup,
}: LoginFormProps) {
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginAs, setLoginAs] = useState<'Patient' | 'Employee'>('Patient');
  const [errors, setErrors] = useState<LoginErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const identifierRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const nextErrors: LoginErrors = {
      identifier: !identifier.trim() ? 'Username is required' : undefined,
      password: !password ? 'Password is required' : undefined,
    };

    if (nextErrors.identifier || nextErrors.password) {
      setErrors(nextErrors);
      if (nextErrors.identifier) {
        identifierRef.current?.focus();
      } else {
        passwordRef.current?.focus();
      }
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    const rawId = identifier.trim();
    const normalizedIdentifier =
      !rawId.startsWith('@') && !rawId.includes('@') && !/^\d+$/.test(rawId)
        ? `@${rawId}`
        : rawId;

    try {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          identifier: normalizedIdentifier,
          password,
          loginAs,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          accessToken: string;
          accessExpiresAt: string;
        };
        const session = setAuthSession(data.accessToken, data.accessExpiresAt, loginAs);
        onLoginSuccess?.(session);
        return;
      }

      const errData = (await res.json().catch(() => ({}))) as {
        message?: string;
        detail?: string;
        code?: string;
        email?: string;
      };
      const rawMsg = errData.message || errData.detail || '';
      const lowerMsg = rawMsg.toLowerCase();

      if (res.status >= 500) {
        setErrors({
          form: rawMsg || 'Service temporarily unavailable. Please try again later.',
        });
        return;
      }

      const isUnconfirmed =
        lowerMsg.includes('confirm') ||
        lowerMsg.includes('verify') ||
        errData.code === 'EMAIL_NOT_CONFIRMED';

      if (isUnconfirmed) {
        const looksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawId);
        const targetEmail = errData.email || (looksLikeEmail ? rawId : '');
        onRequireConfirmEmail?.(targetEmail, loginAs);
        return;
      }

      if (lowerMsg.includes('deactivated')) {
        setErrors({ form: rawMsg || 'This account has been deactivated.' });
        return;
      }

      const isModeMismatch =
        res.status === 403 ||
        lowerMsg.includes('employee') ||
        lowerMsg.includes('patient') ||
        lowerMsg.includes('not registered') ||
        lowerMsg.includes('role');

      if (isModeMismatch) {
        const modeError =
          rawMsg ||
          (loginAs === 'Employee'
            ? 'This account cannot sign in as Employee. Please select Patient.'
            : 'This account is not registered as Patient.');
        setErrors({
          loginAs: modeError,
          form: modeError,
        });
        return;
      }

      setErrors({ form: 'Invalid username or password' });
    } catch {
      setErrors({ form: 'Connection interrupted. Check your network and try again.' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="portal-form-container py-10">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-7 shadow-[var(--shadow-card)]">
        <div className="mb-6 flex items-center gap-3">
          <img src="/meditrack-logo.svg" alt="" className="h-9 w-9 rounded-xl" />
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[var(--ink-primary)]">
              Welcome back
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Sign in with your username, email, or national ID
            </p>
          </div>
        </div>

        {errors.form && (
          <div
            role="alert"
            data-testid="login-form-error"
            className="mb-4 rounded-xl border border-[var(--status-error)] bg-[var(--status-error-surface)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-error)]"
          >
            {errors.form}
          </div>
        )}

        <form
          noValidate
          data-testid="login-form"
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4"
        >
          <div>
            <label
              htmlFor="login-identifier"
              className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
            >
              Username or email
            </label>
            <input
              ref={identifierRef}
              id="login-identifier"
              name="identifier"
              type="text"
              autoComplete="username"
              value={identifier}
              placeholder="e.g. @patient.user, email@example.com, or National ID"
              aria-required="true"
              aria-invalid={errors.identifier ? 'true' : 'false'}
              aria-describedby={errors.identifier ? 'error-login-identifier' : undefined}
              data-testid="input-login-identifier"
              onChange={(e) => {
                setIdentifier(e.target.value);
                if (errors.identifier) {
                  setErrors((prev) => ({ ...prev, identifier: undefined }));
                }
              }}
              className="field-input"
            />
            {errors.identifier && (
              <p
                id="error-login-identifier"
                role="alert"
                data-testid="error-login-identifier"
                className="mt-1.5 text-xs font-medium text-[var(--status-error)]"
              >
                {errors.identifier}
              </p>
            )}
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-[var(--ink-primary)]"
              >
                Password
              </label>
              {onNavigateForgotPassword && (
                <button
                  type="button"
                  onClick={() => {
                    const trimmed = identifier.trim();
                    onNavigateForgotPassword(
                      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) ? trimmed : undefined,
                    );
                  }}
                  className="text-xs font-semibold text-[var(--brand-primary)] hover:underline"
                >
                  Reset password
                </button>
              )}
            </div>
            <div className="relative">
              <input
                ref={passwordRef}
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                aria-required="true"
                aria-invalid={errors.password ? 'true' : 'false'}
                aria-describedby={errors.password ? 'error-login-password' : undefined}
                data-testid="input-login-password"
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errors.password) {
                    setErrors((prev) => ({ ...prev, password: undefined }));
                  }
                }}
                className="field-input pr-10"
              />
              <PasswordToggleButton
                visible={showPassword}
                onToggle={() => setShowPassword((v) => !v)}
              />
            </div>
            {errors.password && (
              <p
                id="error-login-password"
                role="alert"
                data-testid="error-login-password"
                className="mt-1.5 text-xs font-medium text-[var(--status-error)]"
              >
                {errors.password}
              </p>
            )}
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]">
              Sign in as
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(['Patient', 'Employee'] as const).map((mode) => {
                const isSelected = loginAs === mode;
                const hasError = Boolean(errors.loginAs) && isSelected;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setLoginAs(mode);
                      if (errors.loginAs || errors.form) {
                        setErrors((prev) => ({
                          ...prev,
                          loginAs: undefined,
                          form: undefined,
                        }));
                      }
                    }}
                    aria-pressed={isSelected}
                    className={`min-h-10 rounded-xl border text-sm font-semibold transition-all ${
                      hasError
                        ? 'border-[var(--status-error)] bg-[var(--status-error-surface)] text-[var(--status-error)]'
                        : isSelected
                          ? 'border-[var(--brand-primary)] bg-[var(--surface-subtle)] text-[var(--brand-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-muted)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {mode}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            data-testid="login-submit-btn"
            className="mt-2 inline-flex w-full min-h-11 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] transition-colors hover:bg-[var(--brand-solid-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        {onNavigateSignup && (
          <p className="mt-5 text-center text-xs text-[var(--ink-muted)]">
            New to MediTrack?{' '}
            <button
              type="button"
              onClick={onNavigateSignup}
              className="font-semibold text-[var(--brand-primary)] underline-offset-2 hover:underline"
            >
              Create an account
            </button>
          </p>
        )}
      </div>
    </section>
  );
}
