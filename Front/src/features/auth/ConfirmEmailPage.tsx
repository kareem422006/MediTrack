import { useRef, useState, type FormEvent } from 'react';
import { setAuthSession, type AccountMode, type AuthSession } from './authSession';

export interface ConfirmEmailPageProps {
  email: string;
  loginAs?: AccountMode;
  onConfirmedSession: (session: AuthSession) => Promise<void> | void;
  onConfirmedRedirectLogin: (email: string) => void;
}

export function ConfirmEmailPage({
  email,
  loginAs = 'Patient',
  onConfirmedSession,
  onConfirmedRedirectLogin,
}: ConfirmEmailPageProps) {
  const [targetEmail, setTargetEmail] = useState(email);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const codeRef = useRef<HTMLInputElement>(null);
  const effectiveEmail = (email.trim() || targetEmail.trim());

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    if (!effectiveEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(effectiveEmail)) {
      setEmailError('Enter the email address associated with your account');
      return;
    }

    const trimmedCode = code.trim();
    if (!/^\d{6}$/.test(trimmedCode)) {
      setCodeError('Enter the 6-digit verification code');
      codeRef.current?.focus();
      return;
    }

    setEmailError(null);
    setCodeError(null);
    setErrorMsg(null);
    setStatusMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/v1/auth/confirm-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          email: effectiveEmail,
          code: trimmedCode,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        accessToken?: string;
        accessExpiresAt?: string;
        message?: string;
        detail?: string;
      };

      if (res.ok) {
        if (data.accessToken && data.accessExpiresAt) {
          const session = setAuthSession(data.accessToken, data.accessExpiresAt, loginAs);
          await onConfirmedSession(session);
          return;
        }
        onConfirmedRedirectLogin(effectiveEmail);
        return;
      }

      setErrorMsg(
        data.message || data.detail || 'Invalid or expired verification code.',
      );
    } catch {
      setErrorMsg('Connection interrupted. Check your network and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!effectiveEmail || resending) {
      if (!effectiveEmail) setEmailError('Enter your account email first');
      return;
    }

    setResending(true);
    setErrorMsg(null);
    setEmailError(null);
    setCodeError(null);
    setStatusMsg(null);

    try {
      const res = await fetch('/api/v1/auth/resend-confirmation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ email: effectiveEmail }),
      });
      if (res.ok) {
        setStatusMsg('A new 6-digit code was sent to your mailbox.');
      } else {
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        setErrorMsg(data.message || 'Unable to resend verification code.');
      }
    } catch {
      setErrorMsg('Connection interrupted. Please try again.');
    } finally {
      setResending(false);
    }
  };

  return (
    <section className="portal-form-container py-10">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-7 shadow-[var(--shadow-card)]">
        <div className="mb-6 flex items-center gap-3">
          <img src="/meditrack-logo.svg" alt="" className="h-9 w-9 rounded-xl" />
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[var(--ink-primary)]">
              Confirm your email
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              An email was sent to{' '}
              <span className="font-semibold text-[var(--ink-primary)]">
                {email || 'your email'}
              </span>
              . Check your mailbox.
            </p>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-[var(--status-error)] bg-[var(--status-error-surface)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-error)]"
          >
            {errorMsg}
          </div>
        )}

        {statusMsg && (
          <div
            role="status"
            className="mb-4 rounded-xl border border-[var(--status-success)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-success-ink)]"
          >
            {statusMsg}
          </div>
        )}

        <form noValidate onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {!email.trim() && (
            <div>
              <label
                htmlFor="confirm-email-input"
                className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
              >
                Account email
              </label>
              <input
                id="confirm-email-input"
                type="email"
                value={targetEmail}
                placeholder="you@example.com"
                aria-invalid={emailError ? 'true' : 'false'}
                onChange={(e) => {
                  setTargetEmail(e.target.value);
                  if (emailError) setEmailError(null);
                }}
                className="field-input"
              />
              {emailError && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-[var(--status-error)]">
                  {emailError}
                </p>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="confirm-code-input"
              className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
            >
              6-digit verification code
            </label>
            <input
              ref={codeRef}
              id="confirm-code-input"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={code}
              placeholder="123456"
              aria-invalid={codeError ? 'true' : 'false'}
              onChange={(e) => {
                setCode(e.target.value);
                if (codeError) setCodeError(null);
              }}
              className="field-input tabular-nums tracking-widest"
            />
            {codeError && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-[var(--status-error)]">
                {codeError}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 inline-flex w-full min-h-11 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] transition-colors hover:bg-[var(--brand-solid-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Verifying…' : 'Verify & Continue'}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-xs text-[var(--ink-muted)]">
          <button
            type="button"
            disabled={resending || !effectiveEmail}
            onClick={() => void handleResend()}
            className="font-semibold text-[var(--brand-primary)] hover:underline disabled:opacity-50"
          >
            {resending ? 'Sending…' : 'Resend code'}
          </button>
          <button
            type="button"
            onClick={() => onConfirmedRedirectLogin(effectiveEmail)}
            className="font-semibold text-[var(--ink-muted)] hover:text-[var(--ink-primary)] hover:underline"
          >
            Back to Sign in
          </button>
        </div>
      </div>
    </section>
  );
}
