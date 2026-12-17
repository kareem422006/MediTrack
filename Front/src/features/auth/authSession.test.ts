import { afterEach, describe, expect, it } from 'vitest';
import {
  clearAuthSession,
  extractApiError,
  getAuthSession,
  setAuthSession,
  unwrapApiData,
} from './authSession';

function makeFakeJwt(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const body = btoa(JSON.stringify(payload))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `${header}.${body}.sig`;
}

describe('authSession utilities', () => {
  afterEach(() => {
    clearAuthSession();
  });

  it('decodes Base64URL JWT payloads with unpadded lengths and resolves mode', () => {
    const token = makeFakeJwt({
      sub: '12345678901234',
      role: ['Admin', 'Doctor'],
    });
    const session = setAuthSession(token, '2026-12-31T00:00:00Z', 'Employee');
    expect(session.nationalId).toBe('12345678901234');
    expect(session.roles).toEqual(['Admin', 'Doctor']);
    expect(session.loginAs).toBe('Employee');
    expect(getAuthSession()?.nationalId).toBe('12345678901234');
  });

  it('unwraps { message, data } envelopes and passes raw payloads through', () => {
    expect(unwrapApiData({ message: 'OK', data: { id: 42 } })).toEqual({ id: 42 });
    expect(unwrapApiData({ id: 7 })).toEqual({ id: 7 });
    expect(unwrapApiData([1, 2, 3])).toEqual([1, 2, 3]);
  });

  it('extracts message, detail, and ValidationProblemDetails.errors cleanly', async () => {
    const validationRes = new Response(
      JSON.stringify({
        title: 'One or more validation errors occurred.',
        errors: { Street: ['The field Street must be a string with a maximum length of 150.'] },
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
    expect(await extractApiError(validationRes, 'Fallback')).toBe(
      'The field Street must be a string with a maximum length of 150.',
    );

    const msgRes = new Response(JSON.stringify({ message: 'Duplicate entry.' }), {
      status: 409,
      headers: { 'Content-Type': 'application/json' },
    });
    expect(await extractApiError(msgRes, 'Fallback')).toBe('Duplicate entry.');
  });
});
