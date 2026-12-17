import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { PasswordChecklist } from '../../components/forms/PasswordChecklist';
import { PasswordToggleButton } from '../../components/forms/PasswordToggleButton';
import {
  evaluatePasswordRules,
  isValidEgyptianPhone,
} from '../../components/forms/passwordRules';

interface SignupErrors {
  nationalId?: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  email?: string;
  gender?: string;
  birthDate?: string;
  street?: string;
  city?: string;
  governorate?: string;
  phone?: string;
  password?: string;
  confirmPassword?: string;
  form?: string;
}

interface ConflictItem {
  field?: string;
  code?: string;
  message?: string;
}

export interface SignupFormProps {
  onNavigateLogin: (prefillEmail?: string) => void;
  onSignupSuccess?: (email: string, avatarFile: File | null) => void;
}

function ErrorIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      className="mt-0.5 shrink-0"
    >
      <path d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm0 3.25a.75.75 0 0 1 .75.75v3.25a.75.75 0 0 1-1.5 0V5.5A.75.75 0 0 1 8 4.75Zm0 6.5a.875.875 0 1 1 0-1.75.875.875 0 0 1 0 1.75Z" />
    </svg>
  );
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function SignupForm({ onNavigateLogin, onSignupSuccess }: SignupFormProps) {
  const [nationalId, setNationalId] = useState('');
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [gender, setGender] = useState('Male');
  const [birthDate, setBirthDate] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [governorate, setGovernorate] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [errors, setErrors] = useState<SignupErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [emailConflict, setEmailConflict] = useState(false);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const usernameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmPasswordRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    };
  }, [avatarPreviewUrl]);

  const handleAvatarSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    setAvatarFile(file);
    setAvatarPreviewUrl(URL.createObjectURL(file));
  };

  const handleAvatarRemove = () => {
    if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    setAvatarFile(null);
    setAvatarPreviewUrl(null);
  };

  const validateUsername = (val: string): string | undefined => {
    const trimmed = val.trim();
    if (!trimmed) return 'Username is required';
    if (!trimmed.startsWith('@')) return 'Username must start with @';
    const cleaned = trimmed.slice(1);
    if (!/^[A-Za-z0-9_.]{3,30}$/.test(cleaned)) {
      return '3–30 characters: letters, numbers, _ or .';
    }
    return undefined;
  };

  const validateEmail = (val: string): string | undefined => {
    const trimmed = val.trim();
    if (!trimmed) return 'Email address is required';
    if (!EMAIL_PATTERN.test(trimmed)) return 'Enter a valid email address';
    return undefined;
  };

  const validatePassword = (val: string): string | undefined => {
    if (!val) return 'Password is required';
    if (!evaluatePasswordRules(val).allMet) {
      return 'Complete all password requirements below';
    }
    return undefined;
  };

  const validateConfirmPassword = (val: string, pwd: string): string | undefined => {
    if (!val) return 'Confirm password is required';
    if (val !== pwd) return 'Passwords do not match';
    return undefined;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setSubmitted(true);
    setEmailConflict(false);

    const trimmedNid = nationalId.trim();
    const cleanedPhone = phone.replace(/\s+/g, '');

    const todayIso = new Date().toISOString().split('T')[0];
    const birthDateError = !birthDate
      ? 'Birth date is required'
      : birthDate < '1900-01-01' || birthDate > todayIso
        ? 'Birth date must be between 1900-01-01 and today'
        : undefined;

    const nextErrors: SignupErrors = {
      nationalId: !/^\d{1,20}$/.test(trimmedNid)
        ? 'National ID must be digits only'
        : undefined,
      firstName: !firstName.trim() ? 'First name is required' : undefined,
      lastName: !lastName.trim() ? 'Last name is required' : undefined,
      username: validateUsername(username),
      email: validateEmail(email),
      gender: !gender.trim() ? 'Gender is required' : undefined,
      birthDate: birthDateError,
      street: !street.trim()
        ? 'Street is required'
        : street.trim().length > 150
          ? 'Street cannot exceed 150 characters'
          : undefined,
      city: !city.trim()
        ? 'City is required'
        : city.trim().length > 80
          ? 'City cannot exceed 80 characters'
          : undefined,
      governorate: !governorate.trim()
        ? 'Governorate is required'
        : governorate.trim().length > 40
          ? 'Governorate cannot exceed 40 characters'
          : undefined,
      phone:
        cleanedPhone && !isValidEgyptianPhone(cleanedPhone)
          ? 'Invalid phone number'
          : undefined,
      password: validatePassword(password),
      confirmPassword: validateConfirmPassword(confirmPassword, password),
    };

    if (Object.values(nextErrors).some(Boolean)) {
      setErrors(nextErrors);
      if (nextErrors.username) {
        usernameRef.current?.focus();
      } else if (nextErrors.email) {
        emailRef.current?.focus();
      } else if (nextErrors.password) {
        passwordRef.current?.focus();
      } else if (nextErrors.confirmPassword) {
        confirmPasswordRef.current?.focus();
      }
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    const cleanedUsername = username.trim().replace(/^@/, '');

    try {
      const res = await fetch('/api/v1/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          nationalId: trimmedNid,
          username: cleanedUsername,
          email: email.trim(),
          password,
          firstName: firstName.trim(),
          ...(middleName.trim() ? { middleName: middleName.trim() } : {}),
          lastName: lastName.trim(),
          gender: gender.trim(),
          birthDate,
          street: street.trim(),
          city: city.trim(),
          governorate: governorate.trim(),
          phoneNumbers: cleanedPhone ? [cleanedPhone] : undefined,
        }),
      });

      if (res.ok) {
        onSignupSuccess?.(email.trim(), avatarFile);
        return;
      }

      if (res.status === 409) {
        const body = (await res.json().catch(() => ({}))) as {
          conflicts?: ConflictItem[];
          message?: string;
          detail?: string;
        };
        const conflictErrors: SignupErrors = {};
        let hasEmailConflict = false;

        for (const c of body.conflicts ?? []) {
          if (c.field === 'username') {
            conflictErrors.username =
              c.message ?? 'This username is already taken. Please choose another.';
          } else if (c.field === 'email') {
            conflictErrors.email =
              c.message ?? 'An account with this email already exists.';
            hasEmailConflict = true;
          } else if (c.field === 'nationalId') {
            conflictErrors.nationalId =
              c.message ?? 'An account with this National ID already exists.';
          }
        }

        const msgLower = (body.message || body.detail || '').toLowerCase();
        if (!conflictErrors.username && msgLower.includes('username')) {
          conflictErrors.username = 'This username is already taken. Please choose another.';
        }
        if (!conflictErrors.email && msgLower.includes('email')) {
          conflictErrors.email = 'An account with this email already exists.';
          hasEmailConflict = true;
        }
        if (!conflictErrors.nationalId && msgLower.includes('national')) {
          conflictErrors.nationalId = 'An account with this National ID already exists.';
        }

        if (
          !conflictErrors.username &&
          !conflictErrors.email &&
          !conflictErrors.nationalId
        ) {
          conflictErrors.form =
            body.message ?? 'An account with these details already exists.';
        }

        setEmailConflict(hasEmailConflict);
        setErrors(conflictErrors);

        if (conflictErrors.username) {
          usernameRef.current?.focus();
          usernameRef.current?.select();
        } else if (conflictErrors.email) {
          emailRef.current?.focus();
        }
        return;
      }

      if (res.status === 429) {
        setErrors({
          form: 'Too many attempts. Please wait a moment before trying again.',
        });
        return;
      }

      const errBody = (await res.json().catch(() => ({}))) as {
        message?: string;
        detail?: string;
        errors?: Record<string, string[] | string>;
      };
      const firstValidationMsg = errBody.errors
        ? Object.values(errBody.errors)
            .flatMap((v) => (Array.isArray(v) ? v : [v]))
            .find((v): v is string => typeof v === 'string' && v.trim().length > 0)
        : undefined;
      setErrors({
        form:
          errBody.message ||
          errBody.detail ||
          firstValidationMsg ||
          'Unable to create your account right now. Please try again.',
      });
    } catch {
      setErrors({
        form: 'Connection interrupted. Check your network and try again.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section className="mx-auto w-full max-w-xl px-4 py-8 sm:px-0">
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-7 shadow-[var(--shadow-card)]">
        <div className="mb-6 flex items-center gap-3">
          <img src="/meditrack-logo.svg" alt="" className="h-9 w-9 rounded-xl" />
          <div>
            <h2 className="text-xl font-bold tracking-tight text-[var(--ink-primary)]">
              Create your account
            </h2>
          </div>
        </div>

        {errors.form && (
          <div
            role="alert"
            data-testid="signup-form-error"
            className="mb-4 flex items-start gap-2 rounded-xl border border-[var(--status-error)] bg-[var(--status-error-surface)] px-3.5 py-2.5 text-sm font-medium text-[var(--status-error)]"
          >
            <ErrorIcon />
            <span>{errors.form}</span>
          </div>
        )}

        <div className="mb-6 flex justify-center">
          <div className="group relative h-24 w-24">
            <img
              src={avatarPreviewUrl ?? '/default-user.svg'}
              alt="Selected profile picture"
              className="h-24 w-24 rounded-full border border-[var(--border-subtle)] object-cover shadow-sm"
            />
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              aria-label="Choose profile picture"
              onChange={handleAvatarSelect}
            />
            <button
              type="button"
              disabled={!avatarPreviewUrl}
              onClick={handleAvatarRemove}
              aria-label="Remove selected picture"
              title="Remove picture"
              className="absolute -bottom-1 -left-1 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--status-error)] opacity-60 shadow-sm transition-all group-hover:opacity-100 hover:scale-105 hover:bg-[var(--status-error-surface)] focus-visible:opacity-100 disabled:pointer-events-none disabled:opacity-0"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 6h18" />
                <path d="M8 6V4h8v2" />
                <path d="M19 6l-1 14H6L5 6" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              aria-label="Choose profile picture"
              title="Choose picture"
              className="absolute -right-1 -bottom-1 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)] opacity-60 shadow-sm transition-all group-hover:opacity-100 hover:scale-105 hover:bg-[var(--surface-subtle)] focus-visible:opacity-100"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
              </svg>
            </button>
          </div>
        </div>

        <form
          noValidate
          data-testid="signup-form"
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="signup-first-name"
                className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
              >
                First name
              </label>
              <input
                id="signup-first-name"
                type="text"
                value={firstName}
                placeholder="First name"
                aria-invalid={errors.firstName ? 'true' : 'false'}
                onChange={(e) => {
                  setFirstName(e.target.value);
                  if (errors.firstName) setErrors((p) => ({ ...p, firstName: undefined }));
                }}
                className="field-input"
              />
              {errors.firstName && (
                <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                  {errors.firstName}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="signup-middle-name"
                className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
              >
                Middle name
              </label>
              <input
                id="signup-middle-name"
                type="text"
                value={middleName}
                placeholder="Optional"
                onChange={(e) => setMiddleName(e.target.value)}
                className="field-input"
              />
            </div>
            <div>
              <label
                htmlFor="signup-last-name"
                className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
              >
                Last name
              </label>
              <input
                id="signup-last-name"
                type="text"
                value={lastName}
                placeholder="Last name"
                aria-invalid={errors.lastName ? 'true' : 'false'}
                onChange={(e) => {
                  setLastName(e.target.value);
                  if (errors.lastName) setErrors((p) => ({ ...p, lastName: undefined }));
                }}
                className="field-input"
              />
              {errors.lastName && (
                <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                  {errors.lastName}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="signup-national-id"
                className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
              >
                National ID
              </label>
              <input
                id="signup-national-id"
                type="text"
                inputMode="numeric"
                maxLength={20}
                value={nationalId}
                placeholder="14-digit National ID"
                aria-invalid={errors.nationalId ? 'true' : 'false'}
                onChange={(e) => {
                  setNationalId(e.target.value);
                  if (errors.nationalId) setErrors((p) => ({ ...p, nationalId: undefined }));
                }}
                className="field-input tabular-nums"
              />
              {errors.nationalId && (
                <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                  {errors.nationalId}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="signup-username"
                className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
              >
                Username
              </label>
              <input
                ref={usernameRef}
                id="signup-username"
                name="username"
                type="text"
                autoComplete="username"
                value={username}
                placeholder="@username"
                aria-required="true"
                aria-invalid={errors.username ? 'true' : 'false'}
                aria-describedby={errors.username ? 'error-username' : undefined}
                data-testid="input-username"
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (errors.username) {
                    setErrors((prev) => ({ ...prev, username: undefined }));
                  }
                }}
                className="field-input"
              />
              {errors.username && (
                <p
                  id="error-username"
                  role="alert"
                  data-testid="error-username"
                  className="mt-1 flex items-start gap-1.5 text-xs font-medium text-[var(--status-error)]"
                >
                  <ErrorIcon />
                  <span>{errors.username}</span>
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="signup-email"
                className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
              >
                Email address
              </label>
              <input
                ref={emailRef}
                id="signup-email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                placeholder="you@example.com"
                aria-required="true"
                aria-invalid={errors.email ? 'true' : 'false'}
                aria-describedby={errors.email ? 'error-email' : undefined}
                data-testid="input-email"
                onChange={(e) => {
                  setEmail(e.target.value);
                  setEmailConflict(false);
                  if (errors.email) {
                    setErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
                className="field-input"
              />
              {errors.email && (
                <p
                  id="error-email"
                  role="alert"
                  data-testid="error-email"
                  className="mt-1 flex items-start gap-1.5 text-xs font-medium text-[var(--status-error)]"
                >
                  <ErrorIcon />
                  <span>{errors.email}</span>
                </p>
              )}
              {emailConflict && (
                <div className="mt-1">
                  <button
                    type="button"
                    onClick={() => onNavigateLogin(email.trim())}
                    className="text-xs font-semibold text-[var(--brand-primary)] underline"
                  >
                    Sign in instead
                  </button>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="signup-phone"
                className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
              >
                Phone number
              </label>
              <input
                id="signup-phone"
                type="tel"
                value={phone}
                placeholder="01012345678 or +201012345678"
                aria-invalid={errors.phone ? 'true' : 'false'}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (errors.phone) setErrors((p) => ({ ...p, phone: undefined }));
                }}
                className="field-input tabular-nums"
              />
              {errors.phone && (
                <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                  {errors.phone}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="signup-gender"
                className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
              >
                Gender
              </label>
              <select
                id="signup-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                className="field-input"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="signup-birthdate"
                className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
              >
                Birth date
              </label>
              <input
                id="signup-birthdate"
                type="date"
                min="1900-01-01"
                max={new Date().toISOString().split('T')[0]}
                value={birthDate}
                aria-invalid={errors.birthDate ? 'true' : 'false'}
                onChange={(e) => {
                  setBirthDate(e.target.value);
                  if (errors.birthDate) setErrors((p) => ({ ...p, birthDate: undefined }));
                }}
                className="field-input"
              />
              {errors.birthDate && (
                <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                  {errors.birthDate}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="signup-street"
                className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
              >
                Street
              </label>
              <input
                id="signup-street"
                type="text"
                value={street}
                placeholder="Street"
                aria-invalid={errors.street ? 'true' : 'false'}
                onChange={(e) => {
                  setStreet(e.target.value);
                  if (errors.street) setErrors((p) => ({ ...p, street: undefined }));
                }}
                className="field-input"
              />
              {errors.street && (
                <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                  {errors.street}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="signup-city"
                className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
              >
                City
              </label>
              <input
                id="signup-city"
                type="text"
                value={city}
                placeholder="City"
                aria-invalid={errors.city ? 'true' : 'false'}
                onChange={(e) => {
                  setCity(e.target.value);
                  if (errors.city) setErrors((p) => ({ ...p, city: undefined }));
                }}
                className="field-input"
              />
              {errors.city && (
                <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                  {errors.city}
                </p>
              )}
            </div>
            <div>
              <label
                htmlFor="signup-governorate"
                className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
              >
                Governorate
              </label>
              <input
                id="signup-governorate"
                type="text"
                value={governorate}
                placeholder="Governorate"
                aria-invalid={errors.governorate ? 'true' : 'false'}
                onChange={(e) => {
                  setGovernorate(e.target.value);
                  if (errors.governorate) setErrors((p) => ({ ...p, governorate: undefined }));
                }}
                className="field-input"
              />
              {errors.governorate && (
                <p role="alert" className="mt-1 text-xs font-medium text-[var(--status-error)]">
                  {errors.governorate}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="signup-password"
                className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
              >
                Password
              </label>
              <div className="relative">
                <input
                  ref={passwordRef}
                  id="signup-password"
                  name="password"
                  type={showPasswords ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  aria-required="true"
                  aria-invalid={errors.password ? 'true' : 'false'}
                  aria-describedby={errors.password ? 'error-password' : undefined}
                  data-testid="input-password"
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errors.password) {
                      setErrors((prev) => ({ ...prev, password: undefined }));
                    }
                  }}
                  className="field-input pr-10"
                />
                <PasswordToggleButton
                  visible={showPasswords}
                  onToggle={() => setShowPasswords((v) => !v)}
                />
              </div>
              {errors.password && (
                <p
                  id="error-password"
                  role="alert"
                  data-testid="error-password"
                  className="mt-1 flex items-start gap-1.5 text-xs font-medium text-[var(--status-error)]"
                >
                  <ErrorIcon />
                  <span>{errors.password}</span>
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="signup-confirm-password"
                className="mb-1.5 block text-sm font-medium text-[var(--ink-primary)]"
              >
                Confirm password
              </label>
              <input
                ref={confirmPasswordRef}
                id="signup-confirm-password"
                name="confirmPassword"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                aria-required="true"
                aria-invalid={errors.confirmPassword ? 'true' : 'false'}
                aria-describedby={
                  errors.confirmPassword
                    ? 'error-confirm-password password-checklist'
                    : 'password-checklist'
                }
                data-testid="input-confirm-password"
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (errors.confirmPassword) {
                    setErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                  }
                }}
                className="field-input"
              />
              {errors.confirmPassword && (
                <p
                  id="error-confirm-password"
                  role="alert"
                  data-testid="error-confirm-password"
                  className="mt-1 flex items-start gap-1.5 text-xs font-medium text-[var(--status-error)]"
                >
                  <ErrorIcon />
                  <span>{errors.confirmPassword}</span>
                </p>
              )}
            </div>
          </div>

          <PasswordChecklist
            password={password}
            confirmPassword={confirmPassword}
            showError={submitted}
            id="password-checklist"
          />

          <button
            type="submit"
            disabled={isSubmitting}
            data-testid="signup-submit-btn"
            className="mt-2 inline-flex w-full min-h-11 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] transition-colors hover:bg-[var(--brand-solid-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-[var(--ink-muted)]">
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => onNavigateLogin(email.trim() || undefined)}
            className="font-semibold text-[var(--brand-primary)] underline-offset-2 hover:underline"
          >
            Sign in
          </button>
        </p>
      </div>
    </section>
  );
}
