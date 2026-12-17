export type AccountMode = 'Patient' | 'Employee';

export interface AuthSession {
  accessToken: string;
  accessExpiresAt: string;
  loginAs: AccountMode;
  nationalId: string;
  roles: string[];
}

const SESSION_KEY = 'meditrack:auth_session:v1';
const SESSION_EVENT = 'meditrack:session-changed';

let refreshInFlight: Promise<AuthSession | null> | null = null;

function decodeJwtPayload(token: string): Record<string, unknown> {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return {};
    const normalized = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    const json = atob(padded);
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return {};
  }
}

function notifySessionChanged(session: AuthSession | null): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<AuthSession | null>(SESSION_EVENT, { detail: session }));
}

export function subscribeAuthSession(
  listener: (session: AuthSession | null) => void,
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (event: Event) => {
    const custom = event as CustomEvent<AuthSession | null>;
    listener(custom.detail ?? getAuthSession());
  };
  window.addEventListener(SESSION_EVENT, handler);
  return () => window.removeEventListener(SESSION_EVENT, handler);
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

  const hasEmployeeRole =
    roles.includes('Employee') ||
    roles.includes('Admin') ||
    roles.includes('Doctor') ||
    roles.includes('Staff');
  const hasPatientRole = roles.includes('Patient');

  const effectiveMode: AccountMode =
    hasPatientRole && !hasEmployeeRole
      ? 'Patient'
      : hasEmployeeRole && !hasPatientRole
        ? 'Employee'
        : loginAs;

  const session: AuthSession = {
    accessToken,
    accessExpiresAt,
    loginAs: effectiveMode,
    nationalId: sub,
    roles,
  };

  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage errors
  }

  notifySessionChanged(session);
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
  notifySessionChanged(null);
}

export async function refreshAuthSession(): Promise<AuthSession | null> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const current = getAuthSession();
    try {
      const res = await fetch('/api/v1/auth/refresh', {
        method: 'POST',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        clearAuthSession();
        return null;
      }
      const data = (await res.json()) as {
        accessToken?: string;
        accessExpiresAt?: string;
      };
      if (!data.accessToken || !data.accessExpiresAt) {
        clearAuthSession();
        return null;
      }
      return setAuthSession(
        data.accessToken,
        data.accessExpiresAt,
        current?.loginAs ?? 'Patient',
      );
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

export async function fetchWithAuth(
  input: string,
  init: RequestInit = {},
  overrideToken?: string,
): Promise<Response> {
  const token = overrideToken ?? getAuthSession()?.accessToken;
  const buildHeaders = (authToken?: string): Headers => {
    const headers = new Headers(init.headers);
    if (!headers.has('Accept')) {
      headers.set('Accept', 'application/json');
    }
    if (authToken) {
      headers.set('Authorization', `Bearer ${authToken}`);
    }
    return headers;
  };

  const firstRes = await fetch(input, {
    ...init,
    headers: buildHeaders(token),
  });

  if (firstRes.status !== 401 || !token || init.signal?.aborted) {
    return firstRes;
  }

  const refreshed = await refreshAuthSession();
  if (!refreshed || init.signal?.aborted) {
    return firstRes;
  }

  return fetch(input, {
    ...init,
    headers: buildHeaders(refreshed.accessToken),
  });
}

export async function switchAccountMode(
  targetMode: AccountMode,
): Promise<{ ok: true; session: AuthSession } | { ok: false; message: string }> {
  try {
    const res = await fetchWithAuth('/api/v1/auth/switch-mode', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginAs: targetMode }),
    });
    if (!res.ok) {
      return {
        ok: false,
        message: await extractApiError(res, `Cannot switch to ${targetMode} mode.`),
      };
    }
    const data = (await res.json()) as {
      accessToken: string;
      accessExpiresAt: string;
    };
    const next = setAuthSession(data.accessToken, data.accessExpiresAt, targetMode);
    return { ok: true, session: next };
  } catch {
    return { ok: false, message: 'Connection interrupted while switching account mode.' };
  }
}

export function unwrapApiData<T>(payload: unknown): T {
  if (payload && typeof payload === 'object' && 'data' in payload && !Array.isArray(payload)) {
    const record = payload as Record<string, unknown>;
    if ('message' in record && record.data !== undefined) {
      return record.data as T;
    }
  }
  return payload as T;
}

export async function extractApiError(res: Response, fallback: string): Promise<string> {
  const body = (await res.json().catch(() => ({}))) as {
    message?: string;
    detail?: string;
    error?: string;
    title?: string;
    errors?: Record<string, string[] | string>;
  };

  if (body.message) return body.message;
  if (body.detail) return body.detail;
  if (body.error) return body.error;

  if (body.errors && typeof body.errors === 'object') {
    const messages = Object.values(body.errors)
      .flatMap((v) => (Array.isArray(v) ? v : [v]))
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
    if (messages.length > 0) return messages[0];
  }

  return body.title || fallback;
}
