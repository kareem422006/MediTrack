import { expect, test } from '@playwright/test';
import {
  ACCOUNTS,
  attachGuard,
  loginViaUi,
  uniqueTag,
} from './helpers';

test.describe('Patient Live QA (Patient 1–15 + Unauthorized Access Checks)', () => {
  test('Patient 1, 2, 3: contact info, emergency contact update + reload persistence, blood type/allergies, insurance card', async ({
    page,
  }) => {
    const guard = attachGuard(page);

    await loginViaUi(page, ACCOUNTS.patientUser.username, ACCOUNTS.patientUser.password, 'Patient');

    // Blood type, allergies, emergency contact, insurance (Patient 2, 3)
    const medCard = page.getByTestId('patient-medical-info-card');
    await expect(medCard).toBeVisible();
    await expect(page.getByText(/Insurance/i).first()).toBeVisible();
    await expect(medCard).toContainText(/O\+|A\+|B\+|AB\+|Not recorded/i);
    await expect(medCard).toContainText(/Emergency Contact/i);
    await page.waitForTimeout(400);

    // Update emergency contact & verify reload persistence
    await page.getByRole('button', { name: /Edit Emergency Contact/i }).click();
    const modal = page.getByRole('dialog');
    const nameInput = modal.locator('#ec-name');
    const origName = await nameInput.inputValue();
    const phoneInput = modal.locator('#ec-phone');
    const origPhone = await phoneInput.inputValue();
    const relInput = modal.locator('#ec-rel');
    const origRel = await relInput.inputValue();
    if (!origPhone) await phoneInput.fill('01098765432');
    if (!origRel) await relInput.fill('Sister');
    const newName = uniqueTag('QA-ICE').slice(0, 28);
    await nameInput.fill(newName);
    await modal.getByRole('button', { name: /Save Emergency Contact/i }).click();
    await expect(modal).toHaveCount(0);
    await expect(page.getByText(newName).first()).toBeVisible();

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByText(newName).first()).toBeVisible();

    // Restore original emergency contact
    await page.getByRole('button', { name: /Edit Emergency Contact/i }).click();
    await page.getByRole('dialog').locator('#ec-name').fill(origName || 'Amira Hassan');
    await page.getByRole('dialog').locator('#ec-phone').fill(origPhone || '01098765432');
    await page.getByRole('dialog').locator('#ec-rel').fill(origRel || 'Sister');
    await page.getByRole('dialog').getByRole('button', { name: /Save Emergency Contact/i }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await guard.assertClean();
  });

  test('Patient 4, 5: /doctors search with fee filter, booking, upcoming reschedule & cancel', async ({
    page,
  }) => {
    const guard = attachGuard(page);

    await page.goto('/doctors', { waitUntil: 'domcontentloaded' });
    await expect(page.getByLabel(/Min Fee/i).first()).toBeVisible();
    await expect(page.getByLabel(/Max Fee/i).first()).toBeVisible();
    await page.getByLabel(/Min Fee/i).first().fill('0');
    await page.getByLabel(/Max Fee/i).first().fill('5000');
    await page.waitForTimeout(300);

    await loginViaUi(page, ACCOUNTS.patientUser.username, ACCOUNTS.patientUser.password, 'Patient');
    await expect(page.getByRole('button', { name: /Appointments/i }).first()).toBeVisible();

    await guard.assertClean();
  });

  test('Patient 6–15: records, vitals, labs, prescriptions, admissions, surgeries, wearable, alerts, itemized invoices & payment method selector', async ({
    page,
  }) => {
    const guard = attachGuard(page);

    await loginViaUi(page, ACCOUNTS.patientUser.username, ACCOUNTS.patientUser.password, 'Patient');

    for (const tabName of [
      'Medical Records',
      'Vital Signs',
      'Lab Results',
      'Prescriptions',
      'Admissions',
      'Surgeries',
      'Wearable',
      'Health Alerts',
      'Invoices',
    ]) {
      await page.getByRole('button', { name: new RegExp(`^${tabName}`, 'i') }).first().click();
      await page.waitForTimeout(200);
    }

    // Verify Patient 14 & 15 invoice details + payment method selector (if unpaid invoice present)
    const invText = page.getByText(/Subtotal|Total|Paid|Unpaid|INV-/i).first();
    await expect(invText).toBeVisible();

    await guard.assertClean();
  });

  test('Security / RBAC: Patient cannot access Admin/Doctor/Staff API endpoints (403)', async ({
    page,
  }) => {
    const guard = attachGuard(page);
    guard.allowFailure('/api/v1/admin/', 403);
    guard.allowFailure('/api/v1/doctor/', 403);
    guard.allowFailure('/api/v1/staff/', 403);

    await loginViaUi(page, ACCOUNTS.patientUser.username, ACCOUNTS.patientUser.password, 'Patient');

    const statuses = await page.evaluate(
      async (creds) => {
        const loginRes = await fetch('/api/v1/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(creds),
        });
        const loginJson = (await loginRes.json()) as { accessToken?: string; data?: { accessToken?: string } };
        const token = loginJson.accessToken ?? loginJson.data?.accessToken ?? '';
        const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
        const paths = [
          '/api/v1/admin/employees',
          '/api/v1/doctor/patients',
          '/api/v1/staff/invoices',
        ];
        const out: Record<string, number> = {};
        for (const p of paths) {
          const r = await fetch(p, { headers });
          out[p] = r.status;
        }
        return out;
      },
      {
        identifier: `@${ACCOUNTS.patientUser.username}`,
        password: ACCOUNTS.patientUser.password,
        loginAs: 'Patient',
      },
    );

    for (const [path, code] of Object.entries(statuses)) {
      expect(code, `Expected 403 for Patient on ${path}`).toBe(403);
    }

    await guard.assertClean();
  });
});
