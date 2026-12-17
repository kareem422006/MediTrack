import { useRef, useState, type FormEvent } from 'react';

export interface ForgotPasswordPageProps {
  initialEmail?: string;
  onCodeSent: (email: string) => void;
  onBackToLogin: (email?: string) => void;
}

export function ForgotPasswordPage({
  initialEmail = '',
  onCodeSent,
  onBackToLogin,
}: ForgotPasswordPageProps) {
  const [email, setEmail] = useState(initialEmail);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const emailRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;

    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError('Enter a valid email address');
      emailRef.current?.focus();
      return;
    }

    setEmailError(null);
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/v1/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ email: trimmed }),
      });

      if (res.ok) {
        onCodeSent(trimmed);
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        detail?: string;
      };
      setErrorMsg(
        data.message || data.detail || 'Unable to send reset code right now.',
      );
    } catch {
      setErrorMsg('Connection interrupted. Check your network and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="portal-form-container py-10">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-7 shadow-[var(--shadow-card)]">
        <div className="mb-6 flex items-center gap-3">
          <img src="/meditrack-logo.svg" alt="" className="h-9 w-9 rounded-xl" />
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[var(--ink-primary)]">
              Reset password
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Enter your account email to receive a 6-digit reset code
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

        <form noValidate onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label
              htmlFor="forgot-email-input"
              className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
            >
              Email address
            </label>
            <input
              ref={emailRef}
              id="forgot-email-input"
              type="email"
              value={email}
              placeholder="you@example.com"
              aria-invalid={emailError ? 'true' : 'false'}
              onChange={(e) => {
                setEmail(e.target.value);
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

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 inline-flex w-full min-h-11 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] transition-colors hover:bg-[var(--brand-solid-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Sending code…' : 'Send confirmation code'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[var(--ink-muted)]">
          Remembered your password?{' '}
          <button
            type="button"
            onClick={() => onBackToLogin(email.trim() || undefined)}
            className="font-semibold text-[var(--brand-primary)] underline-offset-2 hover:underline"
          >
            Back to Sign in
          </button>
        </p>
      </div>
    </section>
  );
}
