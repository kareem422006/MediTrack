import { useRef, useState, type FormEvent } from 'react';
import { PasswordChecklist } from '../../components/forms/PasswordChecklist';
import { PasswordToggleButton } from '../../components/forms/PasswordToggleButton';
import { evaluatePasswordRules } from '../../components/forms/passwordRules';

export interface ResetPasswordPageProps {
  email: string;
  onResetSuccess: (email: string) => void;
  onEditEmail: (email: string) => void;
}

export function ResetPasswordPage({
  email,
  onResetSuccess,
  onEditEmail,
}: ResetPasswordPageProps) {
  const [targetEmail, setTargetEmail] = useState(email);
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<{
    email?: string;
    code?: string;
    password?: string;
    confirm?: string;
    form?: string;
  }>({});

  const codeRef = useRef<HTMLInputElement>(null);
  const effectiveEmail = email.trim() || targetEmail.trim();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitted(true);

    const rulesMet = evaluatePasswordRules(newPassword).allMet;
    const matchMet = newPassword.length > 0 && newPassword === confirmPassword;
    const nextErrs: {
      email?: string;
      code?: string;
      password?: string;
      confirm?: string;
    } = {};

    if (!effectiveEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(effectiveEmail)) {
      nextErrs.email = 'Enter a valid account email address';
    }
    if (!/^\d{6}$/.test(code.trim())) {
      nextErrs.code = 'Enter the 6-digit reset code';
    }
    if (!rulesMet) {
      nextErrs.password = 'Complete all password requirements below';
    }
    if (!matchMet) {
      nextErrs.confirm = 'Passwords do not match';
    }

    if (nextErrs.email || nextErrs.code || nextErrs.password || nextErrs.confirm) {
      setErrors(nextErrs);
      if (nextErrs.code) codeRef.current?.focus();
      return;
    }

    setErrors({});
    setSubmitting(true);

    try {
      const res = await fetch('/api/v1/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          email: effectiveEmail,
          code: code.trim(),
          newPassword,
        }),
      });

      if (res.ok) {
        onResetSuccess(effectiveEmail);
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        message?: string;
        detail?: string;
      };
      setErrors({
        form: data.message || data.detail || 'Invalid or expired reset code.',
      });
    } catch {
      setErrors({ form: 'Connection interrupted. Please try again.' });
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
              Choose a new password
            </h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Reset code sent to{' '}
              <span className="font-semibold text-[var(--ink-primary)]">
                {email || 'your email'}
              </span>
              .
            </p>
          </div>
        </div>

        {errors.form && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-[var(--status-error)] bg-[var(--status-error-surface)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-error)]"
          >
            {errors.form}
          </div>
        )}

        <form noValidate onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {!email.trim() && (
            <div>
              <label
                htmlFor="reset-email-input"
                className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
              >
                Account email
              </label>
              <input
                id="reset-email-input"
                type="email"
                value={targetEmail}
                placeholder="you@example.com"
                aria-invalid={errors.email ? 'true' : 'false'}
                onChange={(e) => {
                  setTargetEmail(e.target.value);
                  if (errors.email) setErrors((p) => ({ ...p, email: undefined }));
                }}
                className="field-input"
              />
              {errors.email && (
                <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                  {errors.email}
                </p>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="reset-code-input"
              className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
            >
              6-digit reset code
            </label>
            <input
              ref={codeRef}
              id="reset-code-input"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={code}
              placeholder="123456"
              aria-invalid={errors.code ? 'true' : 'false'}
              onChange={(e) => {
                setCode(e.target.value);
                if (errors.code) setErrors((p) => ({ ...p, code: undefined }));
              }}
              className="field-input tabular-nums tracking-widest"
            />
            {errors.code && (
              <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                {errors.code}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="reset-new-password"
              className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
            >
              New password
            </label>
            <div className="relative">
              <input
                id="reset-new-password"
                type={showPasswords ? 'text' : 'password'}
                value={newPassword}
                aria-invalid={errors.password ? 'true' : 'false'}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (errors.password) setErrors((p) => ({ ...p, password: undefined }));
                }}
                className="field-input pr-10"
              />
              <PasswordToggleButton
                visible={showPasswords}
                onToggle={() => setShowPasswords((v) => !v)}
              />
            </div>
            {errors.password && (
              <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                {errors.password}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="reset-confirm-password"
              className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
            >
              Confirm new password
            </label>
            <input
              id="reset-confirm-password"
              type={showPasswords ? 'text' : 'password'}
              value={confirmPassword}
              aria-invalid={errors.confirm ? 'true' : 'false'}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (errors.confirm) setErrors((p) => ({ ...p, confirm: undefined }));
              }}
              className="field-input"
            />
            <PasswordChecklist
              password={newPassword}
              confirmPassword={confirmPassword}
              showError={submitted}
            />
            {errors.confirm && (
              <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                {errors.confirm}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 inline-flex w-full min-h-11 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] transition-colors hover:bg-[var(--brand-solid-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Resetting…' : 'Reset Password'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[var(--ink-muted)]">
          Wrong email?{' '}
          <button
            type="button"
            onClick={() => onEditEmail(email)}
            className="font-semibold text-[var(--brand-primary)] underline-offset-2 hover:underline"
          >
            Change email
          </button>
        </p>
      </div>
    </section>
  );
}
