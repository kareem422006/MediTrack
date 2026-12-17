import { useEffect, useState, type FormEvent } from 'react';
import { dismissBootLoader } from './bootstrap/dismissBootLoader';
import { SectionErrorBoundary } from './components/SectionErrorBoundary';
import {
  clearAuthSession,
  getAuthSession,
  subscribeAuthSession,
  type AccountMode,
  type AuthSession,
} from './features/auth/authSession';
import { ConfirmEmailPage } from './features/auth/ConfirmEmailPage';
import { ForgotPasswordPage } from './features/auth/ForgotPasswordPage';
import { LoginForm } from './features/auth/LoginForm';
import { ResetPasswordPage } from './features/auth/ResetPasswordPage';
import { SignupForm } from './features/auth/SignupForm';
import { useMyAvatar } from './features/auth/useMyAvatar';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { DoctorsSection } from './features/doctors';
import { DepartmentsSection } from './features/public/DepartmentsSection';

type AppRoute =
  | '/'
  | '/doctors'
  | '/departments'
  | '/about'
  | '/signup'
  | '/login'
  | '/confirm-email'
  | '/forgot-password'
  | '/reset-password'
  | '/dashboard';
type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'meditrack:theme:v1';

function readInitialTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

function normalizeRoute(pathname: string): AppRoute {
  if (pathname === '/doctors') return '/doctors';
  if (pathname === '/departments') return '/departments';
  if (pathname === '/about') return '/about';
  if (pathname === '/signup') return '/signup';
  if (pathname === '/login') return '/login';
  if (pathname === '/confirm-email') return '/confirm-email';
  if (pathname === '/forgot-password') return '/forgot-password';
  if (pathname === '/reset-password') return '/reset-password';
  if (pathname === '/dashboard') return '/dashboard';
  return '/';
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    normalizeRoute(window.location.pathname),
  );
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  const [loginPrefillEmail, setLoginPrefillEmail] = useState<string>('');
  const [confirmEmailTarget, setConfirmEmailTarget] = useState<{
    email: string;
    loginAs: AccountMode;
  }>({ email: '', loginAs: 'Patient' });
  const [pendingSignupAvatar, setPendingSignupAvatar] = useState<File | null>(null);
  const [resetEmail, setResetEmail] = useState<string>('');
  const [session, setSession] = useState<AuthSession | null>(() => getAuthSession());
  const { avatarUrl, uploading, uploadError, uploadAvatar, deleteAvatar } =
    useMyAvatar(session);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [selectedDept, setSelectedDept] = useState<{
    id: number;
    name: string;
  } | null>(null);
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);

  useEffect(() => {
    dismissBootLoader();
  }, []);

  useEffect(() => subscribeAuthSession(setSession), []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    const onPopState = () => {
      setRoute(normalizeRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const titles: Record<AppRoute, string> = {
      '/': 'MediTrack | Home',
      '/doctors': 'MediTrack | Doctors',
      '/departments': 'MediTrack | Departments',
      '/about': 'MediTrack | About',
      '/login': 'MediTrack | Sign In',
      '/signup': 'MediTrack | Create Account',
      '/confirm-email': 'MediTrack | Confirm Email',
      '/forgot-password': 'MediTrack | Forgot Password',
      '/reset-password': 'MediTrack | Reset Password',
      '/dashboard': 'MediTrack | Dashboard',
    };
    document.title = titles[route];

    let robotsMeta = document.querySelector('meta[name="robots"]');
    if (
      route === '/signup' ||
      route === '/login' ||
      route === '/confirm-email' ||
      route === '/forgot-password' ||
      route === '/reset-password' ||
      route === '/dashboard'
    ) {
      if (!robotsMeta) {
        robotsMeta = document.createElement('meta');
        robotsMeta.setAttribute('name', 'robots');
        document.head.appendChild(robotsMeta);
      }
      robotsMeta.setAttribute('content', 'noindex, follow');
    } else if (robotsMeta) {
      robotsMeta.remove();
    }
  }, [route]);

  const navigate = (nextRoute: AppRoute, prefillEmail?: string) => {
    if (prefillEmail !== undefined) {
      setLoginPrefillEmail(prefillEmail);
    }
    window.history.pushState(
      prefillEmail ? { email: prefillEmail } : null,
      '',
      nextRoute,
    );
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const confirmSignOut = async () => {
    setShowSignOutConfirm(false);
    try {
      await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' });
    } catch {
      // Clear local session regardless
    }
    clearAuthSession();
    setSession(null);
    navigate('/');
  };

  const requestSignOut = () => {
    setShowSignOutConfirm(true);
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setAppliedSearch(searchInput.trim());
    if (route !== '/doctors') {
      navigate('/doctors');
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--surface-page)] text-[var(--ink-primary)]">
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--surface-card)]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-8">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className="flex items-center gap-2.5 text-[var(--ink-primary)] no-underline"
            >
              <img src="/meditrack-logo.svg" alt="MediTrack" className="h-9 w-9 rounded-xl" />
              <span className="text-lg font-bold tracking-tight text-[var(--brand-deep)]">
                MediTrack
              </span>
            </a>

            <div className="hidden items-center gap-6 text-sm font-semibold md:flex">
              {(
                [
                  { path: '/', label: 'Home' },
                  { path: '/doctors', label: 'Doctors' },
                  { path: '/departments', label: 'Departments' },
                  { path: '/about', label: 'About' },
                ] as const
              ).map((item) => {
                const active = route === item.path;
                return (
                  <a
                    key={item.path}
                    href={item.path}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(item.path);
                    }}
                    className={`relative py-1 no-underline transition-colors ${active
                      ? 'text-[var(--brand-deep)]'
                      : 'text-[var(--ink-muted)] hover:text-[var(--brand-deep)]'
                      }`}
                  >
                    {item.label}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 -bottom-1 h-1 rounded-full bg-[var(--brand-accent)]"
                      />
                    )}
                  </a>
                );
              })}
            </div>
          </div>

          <nav aria-label="Primary navigation" className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-sm text-[var(--ink-muted)] hover:bg-[var(--surface-subtle)]"
            >
              {theme === 'light' ? '☾' : '☀'}
            </button>

            {session ? (
              <>
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="inline-flex min-h-10 items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-3 py-1.5 text-sm font-semibold text-[var(--ink-primary)] hover:border-[var(--border-strong)]"
                >
                  <img
                    src={avatarUrl ?? '/default-user.svg'}
                    alt=""
                    className="h-6 w-6 rounded-full object-cover"
                  />
                  <span>My Profile</span>
                </button>
                <button
                  type="button"
                  onClick={requestSignOut}
                  className="inline-flex min-h-10 items-center rounded-full px-3 text-sm font-semibold text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                >
                  Sign out
                </button>
              </>
            ) : (
              <>
                <a
                  href="/login"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/login');
                  }}
                  className={`relative inline-flex min-h-10 items-center px-3.5 text-sm font-semibold no-underline transition-colors ${route === '/login'
                    ? 'text-[var(--brand-deep)]'
                    : 'text-[var(--ink-muted)] hover:text-[var(--brand-deep)]'
                    }`}
                >
                  Sign in
                  {route === '/login' && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3.5 bottom-1 h-0.5 rounded-full bg-[var(--brand-accent)]"
                    />
                  )}
                </a>
                <a
                  href="/signup"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/signup');
                  }}
                  className={`relative inline-flex min-h-10 items-center px-3.5 text-sm font-semibold no-underline transition-colors ${route === '/signup'
                    ? 'text-[var(--brand-deep)]'
                    : 'rounded-full bg-[var(--brand-solid)] px-5 text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]'
                    }`}
                >
                  Sign up
                  {route === '/signup' && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-3.5 bottom-1 h-0.5 rounded-full bg-[var(--brand-accent)]"
                    />
                  )}
                </a>
              </>
            )}
          </nav>
        </div>

        {/* Compact mobile navigation row */}
        <div className="flex items-center justify-center gap-5 border-t border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold md:hidden">
          {(
            [
              { path: '/', label: 'Home' },
              { path: '/doctors', label: 'Doctors' },
              { path: '/departments', label: 'Departments' },
              { path: '/about', label: 'About' },
            ] as const
          ).map((item) => {
            const active = route === item.path;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(item.path);
                }}
                className={`py-0.5 no-underline ${
                  active ? 'text-[var(--brand-deep)] underline underline-offset-4' : 'text-[var(--ink-muted)]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </div>
      </header>

      <main className="flex-1">
        {route === '/signup' &&
          (session ? (
            <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
              <DashboardPage
                key={`${session.nationalId}:${session.loginAs}`}
                session={session}
                avatarUrl={avatarUrl}
                uploadingAvatar={uploading}
                avatarError={uploadError}
                onUploadAvatar={uploadAvatar}
                onDeleteAvatar={deleteAvatar}
                onSignOut={requestSignOut}
                onBrowseDoctors={() => navigate('/doctors')}
              />
            </div>
          ) : (
            <SignupForm
              onNavigateLogin={(email) => navigate('/login', email)}
              onSignupSuccess={(signedUpEmail, avatarFile) => {
                setPendingSignupAvatar(avatarFile);
                setConfirmEmailTarget({ email: signedUpEmail, loginAs: 'Patient' });
                navigate('/confirm-email');
              }}
            />
          ))}

        {route === '/confirm-email' && (
          <ConfirmEmailPage
            email={confirmEmailTarget.email}
            loginAs={confirmEmailTarget.loginAs}
            onConfirmedSession={async (newSession) => {
              setSession(newSession);
              if (pendingSignupAvatar) {
                await uploadAvatar(pendingSignupAvatar, newSession);
                setPendingSignupAvatar(null);
              }
              navigate('/');
            }}
            onConfirmedRedirectLogin={(confirmedEmail) => {
              setPendingSignupAvatar(null);
              navigate('/login', confirmedEmail);
            }}
          />
        )}

        {route === '/forgot-password' && (
          <ForgotPasswordPage
            initialEmail={resetEmail}
            onCodeSent={(sentEmail) => {
              setResetEmail(sentEmail);
              navigate('/reset-password');
            }}
            onBackToLogin={(email) => navigate('/login', email)}
          />
        )}

        {route === '/reset-password' && (
          <ResetPasswordPage
            email={resetEmail}
            onResetSuccess={(confirmedEmail) => navigate('/login', confirmedEmail)}
            onEditEmail={(email) => {
              setResetEmail(email);
              navigate('/forgot-password');
            }}
          />
        )}

        {route === '/login' &&
          (session ? (
            <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
              <DashboardPage
                key={`${session.nationalId}:${session.loginAs}`}
                session={session}
                avatarUrl={avatarUrl}
                uploadingAvatar={uploading}
                avatarError={uploadError}
                onUploadAvatar={uploadAvatar}
                onDeleteAvatar={deleteAvatar}
                onSignOut={requestSignOut}
                onBrowseDoctors={() => navigate('/doctors')}
              />
            </div>
          ) : (
            <LoginForm
              initialIdentifier={loginPrefillEmail}
              onLoginSuccess={(newSession) => {
                setSession(newSession);
                navigate('/dashboard');
              }}
              onRequireConfirmEmail={(unconfirmedEmail, mode) => {
                setConfirmEmailTarget({ email: unconfirmedEmail, loginAs: mode });
                navigate('/confirm-email');
              }}
              onNavigateForgotPassword={(email) => {
                if (email) setResetEmail(email);
                navigate('/forgot-password');
              }}
              onNavigateSignup={() => navigate('/signup')}
            />
          ))}

        {route === '/dashboard' && (
          <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
            {session ? (
              <DashboardPage
                key={`${session.nationalId}:${session.loginAs}`}
                session={session}
                avatarUrl={avatarUrl}
                uploadingAvatar={uploading}
                avatarError={uploadError}
                onUploadAvatar={uploadAvatar}
                onDeleteAvatar={deleteAvatar}
                onSignOut={requestSignOut}
                onBrowseDoctors={() => navigate('/doctors')}
              />
            ) : (
              <LoginForm
                initialIdentifier={loginPrefillEmail}
                onLoginSuccess={(newSession) => {
                  setSession(newSession);
                  navigate('/dashboard');
                }}
                onRequireConfirmEmail={(unconfirmedEmail, mode) => {
                  setConfirmEmailTarget({ email: unconfirmedEmail, loginAs: mode });
                  navigate('/confirm-email');
                }}
                onNavigateForgotPassword={(email) => {
                  if (email) setResetEmail(email);
                  navigate('/forgot-password');
                }}
                onNavigateSignup={() => navigate('/signup')}
              />
            )}
          </div>
        )}

        {route === '/doctors' && (
          <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
            <form
              onSubmit={handleSearchSubmit}
              className="flex max-w-md flex-col gap-2 sm:flex-row"
            >
              <label htmlFor="doctors-page-search" className="sr-only">
                Search doctors by name, specialty, or department
              </label>
              <input
                id="doctors-page-search"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Doctor name or specialty…"
                className="field-input flex-1"
              />
              <button
                type="submit"
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
              >
                Search
              </button>
              {(appliedSearch || selectedDept) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setAppliedSearch('');
                    setSelectedDept(null);
                  }}
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--border-strong)] px-4 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                >
                  Reset
                </button>
              )}
            </form>

            <SectionErrorBoundary
              section="doctors"
              fallbackTitle="Medical directory temporarily unavailable"
            >
              <DoctorsSection
                searchQuery={appliedSearch}
                selectedDeptId={selectedDept?.id ?? null}
                selectedDeptName={selectedDept?.name ?? null}
                onClearDepartment={() => setSelectedDept(null)}
                onClearSearch={() => {
                  setSearchInput('');
                  setAppliedSearch('');
                }}
                session={session}
                onRequireLogin={() => navigate('/login')}
                onBookedSuccess={() => navigate('/dashboard')}
              />
            </SectionErrorBoundary>
          </div>
        )}

        {route === '/departments' && (
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
            <DepartmentsSection
              onSelectDepartment={(dept) => {
                setSelectedDept({ id: dept.deptId, name: dept.deptName });
                navigate('/doctors');
              }}
            />
          </div>
        )}

        {route === '/about' && (
          <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6">
            <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-8 shadow-[var(--shadow-card)]">
              <h1 className="text-3xl font-bold text-[var(--brand-deep)]">
                About MediTrack Hospital
              </h1>
              <p className="mt-4 text-base text-[var(--ink-muted)]">
                MediTrack connects patients, physicians, and hospital care teams through a
                single clinical platform—supporting outpatient booking, diagnostic lab workflows,
                inpatient admissions, and real-time wearable monitoring.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/doctors')}
                  className="inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--brand-solid)] px-6 text-sm font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
                >
                  Browse Doctors
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/departments')}
                  className="inline-flex min-h-11 items-center justify-center rounded-full border border-[var(--border-strong)] px-6 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                >
                  View Departments
                </button>
              </div>
            </div>
          </div>
        )}

        {route === '/' && (
          <div>
            {/* 8045779.jpg-inspired Hero Section */}
            <section className="relative overflow-hidden border-b border-[var(--border-subtle)] bg-[var(--surface-card)]">
              <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
                <div className="space-y-6 lg:col-span-6">
                  <div className="flex items-center gap-2 text-lg font-bold text-[var(--brand-accent)]" aria-hidden="true">
                    <span>+</span>
                    <span>+</span>
                    <span>+</span>
                  </div>

                  <h1 className="text-4xl font-extrabold tracking-tight text-[var(--brand-deep)] sm:text-5xl sm:leading-[1.12]">
                    Medical
                    <br />
                    <span className="relative inline-block">
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-1 h-4 bg-[var(--brand-highlight)]/70"
                      />
                      <span className="relative">Excellence</span>
                    </span>
                  </h1>

                  <p className="max-w-lg text-base text-[var(--ink-muted)]">
                    Find verified specialists across hospital departments, pick an open
                    appointment slot, and track your prescriptions and test results.
                  </p>

                  <form
                    onSubmit={handleSearchSubmit}
                    className="flex max-w-md flex-col gap-2 pt-1 sm:flex-row"
                  >
                    <label htmlFor="hero-doctor-search" className="sr-only">
                      Search doctors by name, specialty, or department
                    </label>
                    <input
                      id="hero-doctor-search"
                      type="search"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Doctor or specialty…"
                      className="field-input flex-1"
                    />
                    <button
                      type="submit"
                      className="inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--brand-solid)] px-6 text-sm font-semibold text-[var(--brand-solid-ink)] transition-colors hover:bg-[var(--brand-solid-hover)]"
                    >
                      Search
                    </button>
                  </form>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => navigate('/departments')}
                      className="inline-flex min-h-10 items-center justify-center rounded-full border border-[var(--border-strong)] px-5 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
                    >
                      Explore Departments
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(session ? '/dashboard' : '/signup')}
                      className="inline-flex min-h-10 items-center justify-center rounded-full px-4 text-sm font-semibold text-[var(--brand-primary)] hover:underline"
                    >
                      {session ? 'Open My Dashboard →' : 'Create Patient Account →'}
                    </button>
                  </div>
                </div>

                {/* Medical Cross Framed Visual (8045779.jpg motif) */}
                <div className="relative flex items-center justify-center lg:col-span-6">
                  <svg
                    viewBox="0 0 320 320"
                    className="h-64 w-64 drop-shadow-md sm:h-72 sm:w-72"
                    role="img"
                    aria-label="MediTrack Clinical Care"
                  >
                    <rect x="20" y="20" width="280" height="280" rx="56" fill="var(--surface-tint)" />
                    <path
                      d="M128 56h64v72h72v64h-72v72h-64v-72H56v-64h72V56Z"
                      fill="var(--brand-deep)"
                    />
                    <path
                      d="M96 162h34l16-36 22 68 18-32h38"
                      fill="none"
                      stroke="var(--brand-accent)"
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>
            </section>

            {/* Quick Navigation Cards */}
            <section className="mx-auto max-w-6xl space-y-12 px-4 py-12 sm:px-6">
              <SectionErrorBoundary
                section="doctors"
                fallbackTitle="Medical directory temporarily unavailable"
              >
                <DoctorsSection
                  searchQuery={appliedSearch}
                  selectedDeptId={selectedDept?.id ?? null}
                  selectedDeptName={selectedDept?.name ?? null}
                  onClearDepartment={() => setSelectedDept(null)}
                  onClearSearch={() => {
                    setSearchInput('');
                    setAppliedSearch('');
                  }}
                  session={session}
                  onRequireLogin={() => navigate('/login')}
                  onBookedSuccess={() => navigate('/dashboard')}
                />
              </SectionErrorBoundary>

              <DepartmentsSection
                onSelectDepartment={(dept) => {
                  setSelectedDept({ id: dept.deptId, name: dept.deptName });
                  navigate('/doctors');
                }}
              />
            </section>
          </div>
        )}
      </main>

      <footer className="border-t border-[var(--border-subtle)] bg-[var(--surface-card)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-[var(--ink-muted)] sm:px-6">
          <div className="flex items-center gap-2">
            <img src="/meditrack-logo.svg" alt="" className="h-5 w-5 rounded" />
            <span className="font-semibold text-[var(--ink-primary)]">MediTrack</span>
          </div>
          <div className="flex gap-5">
            <button
              type="button"
              onClick={() => navigate('/doctors')}
              className="hover:text-[var(--ink-primary)]"
            >
              Doctors
            </button>
            <button
              type="button"
              onClick={() => navigate('/departments')}
              className="hover:text-[var(--ink-primary)]"
            >
              Departments
            </button>
            <button
              type="button"
              onClick={() => navigate('/about')}
              className="hover:text-[var(--ink-primary)]"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => navigate(session ? '/dashboard' : '/login')}
              className="hover:text-[var(--ink-primary)]"
            >
              {session ? 'Dashboard' : 'Sign in'}
            </button>
          </div>
        </div>
      </footer>
      {showSignOutConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="signout-confirm-title"
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setShowSignOutConfirm(false)}
        >
          <div
            className="w-full max-w-sm rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-modal)] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2
              id="signout-confirm-title"
              className="text-lg font-bold text-[var(--ink-primary)]"
            >
              Sign out
            </h2>
            <p className="mt-2 text-sm text-[var(--ink-muted)]">
              Are you sure you want to sign out of your account?
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowSignOutConfirm(false)}
                className="inline-flex min-h-10 items-center justify-center rounded-full border border-[var(--border-strong)] px-5 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--surface-subtle)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmSignOut()}
                className="inline-flex min-h-10 items-center justify-center rounded-full bg-[var(--brand-solid)] px-5 text-sm font-semibold text-[var(--brand-solid-ink)] hover:bg-[var(--brand-solid-hover)]"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
