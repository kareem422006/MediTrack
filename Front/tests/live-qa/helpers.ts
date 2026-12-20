import { expect, type Page, type Response } from '@playwright/test';

export interface AllowedFailure {
  urlIncludes: string;
  statuses: number[];
}

export interface ApiCallRecord {
  method: string;
  url: string;
  status: number;
  bodyPreview?: string;
}

export class LivePageGuard {
  readonly consoleErrors: string[] = [];
  readonly pageErrors: string[] = [];
  readonly failedRequests: string[] = [];
  readonly unexpectedApiFailures: ApiCallRecord[] = [];
  readonly apiCalls: ApiCallRecord[] = [];
  private readonly allowed: AllowedFailure[] = [];
  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Browser emits generic "Failed to load resource: the server responded with a status of 4xx"
        // when we intentionally test negative 4xx API cases; we enforce exact 4xx/5xx tracking via response listener.
        if (text.startsWith('Failed to load resource: the server responded with a status of 4')) {
          return;
        }
        this.consoleErrors.push(text);
      }
    });

    page.on('pageerror', (err) => {
      this.pageErrors.push(String(err));
    });

    page.on('requestfailed', (req) => {
      const failure = req.failure()?.errorText ?? 'unknown';
      // Aborted requests happen cleanly on component unmount / route navigation
      if (failure.includes('ERR_ABORTED')) return;
      this.failedRequests.push(`${req.method()} ${req.url()} -> ${failure}`);
    });

    page.on('response', async (res: Response) => {
      const url = res.url();
      if (!url.includes('/api/')) return;
      const status = res.status();
      const method = res.request().method();
      let bodyPreview = '';
      if (status >= 400) {
        try {
          bodyPreview = (await res.text()).slice(0, 300);
        } catch {
          bodyPreview = '';
        }
      }
      const rec: ApiCallRecord = { method, url, status, bodyPreview };
      this.apiCalls.push(rec);

      if (status >= 400) {
        const isAllowed = this.allowed.some(
          (a) => url.includes(a.urlIncludes) && a.statuses.includes(status),
        );
        if (!isAllowed) {
          this.unexpectedApiFailures.push(rec);
        }
      }
    });
  }

  allowFailure(urlIncludes: string, ...statuses: number[]) {
    this.allowed.push({ urlIncludes, statuses });
  }

  async assertBrokenImagesZero() {
    const broken = await this.page.evaluate(() =>
      Array.from(document.images)
        .filter((img) => img.complete && img.naturalWidth === 0)
        .map((img) => img.src),
    );
    expect(broken, `Broken images detected: ${broken.join(', ')}`).toEqual([]);
  }

  async assertClean() {
    await this.assertBrokenImagesZero();
    expect(this.pageErrors, `Page errors: ${this.pageErrors.join(' | ')}`).toEqual([]);
    expect(this.consoleErrors, `Console errors: ${this.consoleErrors.join(' | ')}`).toEqual([]);
    expect(this.failedRequests, `Failed network requests: ${this.failedRequests.join(' | ')}`).toEqual([]);
    expect(
      this.unexpectedApiFailures,
      `Unexpected 4xx/5xx API responses: ${JSON.stringify(this.unexpectedApiFailures)}`,
    ).toEqual([]);
  }
}

export function attachGuard(page: Page): LivePageGuard {
  return new LivePageGuard(page);
}

export const ACCOUNTS = {
  devAdmin: {
    nationalId: '00000000000001',
    username: 'dev.admin',
    password: '1234@567',
    loginAs: 'Employee' as const,
  },
  drSara: {
    nationalId: '22345678901234',
    username: 'dr.sara',
    password: '1234@567',
    loginAs: 'Employee' as const,
  },
  nurseOmar: {
    nationalId: '32345678901234',
    username: 'nurse.omar',
    password: '1234@567',
    loginAs: 'Employee' as const,
  },
  patientUser: {
    nationalId: process.env.QA_PATIENT_ID || '12345678901234',
    username: process.env.QA_PATIENT_USER || 'patient.user',
    password: process.env.QA_PATIENT_PASSWORD || 'NewPassw0rd!123',
    loginAs: 'Patient' as const,
  },
};

export async function loginViaUi(
  page: Page,
  identifier: string,
  password: string,
  loginAs: 'Patient' | 'Employee',
) {
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await page.getByLabel(/username|email|national/i).first().fill(identifier);
  await page.locator('input[type="password"]').first().fill(password);
  const modeSelect = page.locator('select').first();
  if (await modeSelect.count()) {
    await modeSelect.selectOption(loginAs);
  } else {
    const modeRadio = page.getByRole('radio', { name: new RegExp(loginAs, 'i') });
    if (await modeRadio.count()) {
      await modeRadio.click();
    } else {
      await page.getByRole('button', { name: new RegExp(`^${loginAs}$`, 'i') }).click();
    }
  }
  await page.locator('button[type="submit"]').first().click();
  await page.waitForURL(/\/dashboard/, { timeout: 15_000 });
  await expect(page.locator('header')).toBeVisible();
}

export async function signOutViaUi(page: Page) {
  const signOutBtn = page.getByRole('button', { name: /sign out|log out/i }).first();
  if (await signOutBtn.count()) {
    await signOutBtn.click();
    await page.waitForTimeout(400);
  }
}

export function futureDate(daysAhead: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + daysAhead);
  return d.toISOString().split('T')[0];
}

export function uniqueDigits(len: number): string {
  const seed = `${Date.now()}${Math.floor(Math.random() * 100000)}`.replace(/\D/g, '');
  return seed.slice(-len).padStart(len, '9');
}

export function uniqueTag(prefix: string): string {
  return `${prefix}-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 900 + 100)}`;
}
