import { z } from 'zod';

const DOCTORS_SNAPSHOT_KEY = 'clinical_portal:doctors_snapshot:v1';
const SNAPSHOT_TTL_MS = 24 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10_000;
const RETRY_BASE_DELAYS_MS = [600, 1500];

const PublicDoctorSchema = z.object({
  nationalId: z.string().min(1),
  fullName: z.string().min(1),
  specialization: z.string().min(1),
  consultationFee: z.number().nonnegative(),
  deptId: z.number().nullable().optional(),
  deptName: z.string().nullable().optional(),
  building: z.number().nullable().optional(),
  floor: z.number().nullable().optional(),
  departmentPhone: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  username: z.string().nullable().optional(),
  hasCustomPicture: z.boolean().optional().default(false),
  photoUrl: z.string().nullable().optional(),
});

const DoctorsArraySchema = z.array(PublicDoctorSchema);
const DoctorsWrappedSchema = z.object({ doctors: DoctorsArraySchema });

export type PublicDoctor = z.infer<typeof PublicDoctorSchema>;

export interface DoctorsSnapshot {
  doctors: PublicDoctor[];
  savedAt: number;
}

class NonRetryableHttpError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

class RetryableHttpError extends Error {
  readonly status: number;
  constructor(status: number) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

export function readDoctorsSnapshot(): DoctorsSnapshot | null {
  try {
    const raw = window.localStorage.getItem(DOCTORS_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { doctors?: unknown; savedAt?: unknown };
    if (typeof parsed.savedAt !== 'number') return null;
    if (Date.now() - parsed.savedAt > SNAPSHOT_TTL_MS) return null;
    const validated = DoctorsArraySchema.safeParse(parsed.doctors);
    if (!validated.success) return null;
    return { doctors: validated.data, savedAt: parsed.savedAt };
  } catch {
    return null;
  }
}

export function writeDoctorsSnapshot(doctors: PublicDoctor[]): void {
  try {
    const payload: DoctorsSnapshot = { doctors, savedAt: Date.now() };
    window.localStorage.setItem(DOCTORS_SNAPSHOT_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function parseDoctorsResponse(json: unknown): PublicDoctor[] {
  const arr = DoctorsArraySchema.safeParse(json);
  if (arr.success) return arr.data;
  const wrapped = DoctorsWrappedSchema.safeParse(json);
  if (wrapped.success) return wrapped.data.doctors;
  throw new NonRetryableHttpError(422);
}

function sleepWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export interface PublicDoctorsFilter {
  minFee?: number;
  maxFee?: number;
}

export function buildPublicDoctorsUrl(filters?: PublicDoctorsFilter): string {
  const params = new URLSearchParams();
  if (filters?.minFee !== undefined && Number.isFinite(filters.minFee)) {
    params.set('minFee', String(Math.trunc(filters.minFee)));
  }
  if (filters?.maxFee !== undefined && Number.isFinite(filters.maxFee)) {
    params.set('maxFee', String(Math.trunc(filters.maxFee)));
  }
  const qs = params.toString();
  return qs ? `/api/v1/public/doctors?${qs}` : '/api/v1/public/doctors';
}

async function fetchOnce(
  signal: AbortSignal,
  filters?: PublicDoctorsFilter,
): Promise<PublicDoctor[]> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const onParentAbort = () => controller.abort();
  signal.addEventListener('abort', onParentAbort, { once: true });

  try {
    const res = await fetch(buildPublicDoctorsUrl(filters), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (res.status >= 400 && res.status < 500) {
      throw new NonRetryableHttpError(res.status);
    }
    if (!res.ok) {
      throw new RetryableHttpError(res.status);
    }
    const json: unknown = await res.json();
    return parseDoctorsResponse(json);
  } finally {
    window.clearTimeout(timeoutId);
    signal.removeEventListener('abort', onParentAbort);
  }
}

/**
 * Fetches public doctors with 10s timeout, runtime schema validation,
 * and 2 automatic retries on network/5xx errors (never 4xx).
 */
export async function fetchPublicDoctors(
  signal: AbortSignal,
  filters?: PublicDoctorsFilter,
): Promise<PublicDoctor[]> {
  let attempt = 0;
  while (true) {
    try {
      return await fetchOnce(signal, filters);
    } catch (err) {
      if (signal.aborted || err instanceof NonRetryableHttpError) {
        throw err;
      }
      if (attempt >= RETRY_BASE_DELAYS_MS.length) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 120);
      const delay = RETRY_BASE_DELAYS_MS[attempt] + jitter;
      attempt += 1;
      await sleepWithAbort(delay, signal);
    }
  }
}
