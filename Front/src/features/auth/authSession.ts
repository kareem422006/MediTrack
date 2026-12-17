export type AccountMode = 'Patient' | 'Employee';

export interface AuthSession {
  accessToken: string;
  accessExpiresAt: string;
  loginAs: AccountMode;
  nationalId: string;
  roles: string[];
}

const SESSION_KEY = 'meditrack:auth_session:v1';

function decodeJwtPayload(token: string): Record<string, unknown> {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return {};
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(base64);
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export function setAuthSession(
  accessToken: string,
  accessExpiresAt: string,
  loginAs: AccountMode,
): AuthSession {
  const payload = decodeJwtPayload(accessToken);
  const sub = typeof payload.sub === 'string' ? payload.sub : '';
  const rawRole = payload.role;
  const roles = Array.isArray(rawRole)
    ? rawRole.filter((r): r is string => typeof r === 'string')
    : typeof rawRole === 'string'
      ? [rawRole]
      : [loginAs];

  const session: AuthSession = {
    accessToken,
    accessExpiresAt,
    loginAs,
    nationalId: sub,
    roles,
  };

  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage errors
  }

  return session;
}

export function getAuthSession(): AuthSession | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (!parsed.accessToken) return null;
    return parsed as AuthSession;
  } catch {
    return null;
  }
}

export function clearAuthSession(): void {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}
