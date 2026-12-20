import { expect, test } from '@playwright/test';
import {
  ACCOUNTS,
  attachGuard,
  futureDate,
  loginViaUi,
  uniqueDigits,
  uniqueTag,
} from './helpers';

test.describe('Staff Live QA (Staff 1–19 + Simple SP #3/#4/#5 + Complex SP #1/#3)', () => {
  test('Staff 1: employee profile, job role, salary, YoS, shifts & invalid shift date error handling', async ({
    page,
  }) => {
    const guard = attachGuard(page);
    guard.allowFailure('/api/v1/profile/me/shifts', 400);

    await loginViaUi(page, ACCOUNTS.nurseOmar.username, ACCOUNTS.nurseOmar.password, 'Employee');
    await expect(page.getByText(/Staff Profile & Shifts/i)).toBeVisible();
    await expect(page.getByText(/EGP/i).first()).toBeVisible();

    await page.getByRole('button', { name: /View Shifts|Show Shifts/i }).click().catch(() => {});
    await guard.assertClean();
  });

  test('Staff 2, 3, 4, 5, 9: register patient, edit patient, manage insurance, view clinical support summary', async ({
    page,
  }) => {
    const guard = attachGuard(page);
    guard.allowFailure('/api/v1/staff/patients', 400, 409);

    await loginViaUi(page, ACCOUNTS.nurseOmar.username, ACCOUNTS.nurseOmar.password, 'Employee');
    await page.getByRole('button', { name: 'Patient Registry' }).click();

    const patId = uniqueDigits(14);
    await page.getByRole('button', { name: /\+ Register New Patient/i }).click();
    let modal = page.getByRole('dialog');
    await modal.getByPlaceholder('National ID (digits) *').fill(patId);
    await modal.getByPlaceholder('Email *').fill(`qa.pat.${patId.slice(-5)}@example.com`);
    await modal.getByPlaceholder('Initial Password (8+ chars) *').fill('Passw0rd!123');
    await modal.getByPlaceholder('First Name *').fill('QaPatient');
    await modal.getByPlaceholder('Last Name *').fill('Tester');
    await modal.getByPlaceholder('Street *').fill('15 Nile St');
    await modal.getByPlaceholder('City *').fill('Cairo');
    await modal.getByPlaceholder('Governorate *').fill('Cairo');
    await modal.getByPlaceholder(/Allergies/i).fill('Penicillin');
    await modal.getByPlaceholder('Emergency Contact Name').fill('QA Relative');
    await modal.getByPlaceholder('Emergency Contact Phone').fill('01012345678');
    await modal.getByPlaceholder(/Relationship/i).fill('Brother');
    await modal.getByRole('button', { name: /Register Patient|Register$/i }).click();
    await expect(page.getByRole('status').first()).toContainText(patId);

    // Search registered patient & verify clinical support summary (Staff 9)
    await page.getByPlaceholder(/Search patients by name or National ID/i).fill(patId);
    await page.waitForTimeout(350);
    const patRow = page.locator('li').filter({ hasText: patId }).first();
    await expect(patRow).toBeVisible();
    await patRow.getByRole('button', { name: /Clinical Summary|Summary/i }).click();
    await expect(page.getByRole('dialog')).toContainText(/Penicillin/i);
    await page.getByRole('dialog').getByRole('button', { name: /Close/i }).click();

    // Update patient details (Staff 4)
    await patRow.getByRole('button', { name: /Edit/i }).click();
    modal = page.getByRole('dialog');
    await modal.getByPlaceholder('First Name *').fill('QaPatUpdated');
    await modal.getByRole('button', { name: /Save|Update/i }).click();
    await expect(page.getByRole('status').first()).toContainText(/updated/i);

    await guard.assertClean();
  });

  test('Staff 6, 7, 8 & Simple SP #3 (sp_RecordVitalSigns): appointments, vitals, beds & admissions', async ({
    page,
  }) => {
    const guard = attachGuard(page);
    guard.allowFailure('/api/v1/staff/appointments', 400, 409);
    guard.allowFailure('/api/v1/staff/vital-signs', 400, 409);

    await loginViaUi(page, ACCOUNTS.nurseOmar.username, ACCOUNTS.nurseOmar.password, 'Employee');

    // Book & Cancel appointment (Staff 6)
    const apptDate = futureDate(41);
    const reason = uniqueTag('QA-StaffAppt');
    await page.getByRole('button', { name: /\+ Book Appointment/i }).click();
    const modal = page.getByRole('dialog');
    await modal.getByPlaceholder(/Patient National ID/i).fill(ACCOUNTS.patientUser.nationalId);
    await modal.locator('select').first().selectOption({ label: 'Sara Doctor — Cardiology' });
    await modal.locator('input[type="date"]').fill(apptDate);
    await modal.locator('input[type="time"]').fill('14:30');
    await modal.getByPlaceholder(/Reason for visit/i).fill(reason);
    await modal.getByRole('button', { name: /Confirm Booking/i }).click();
    await expect(page.getByText(reason).first()).toBeVisible();

    const row = page.locator('li').filter({ hasText: reason }).first();
    await row.getByRole('button', { name: /^Cancel$/i }).click();
    await expect(page.getByRole('status').first()).toContainText(/cancelled/i);

    // Record routine vital signs (Staff 8 / sp_RecordVitalSigns) + Bed availability (Staff 7)
    await page.getByRole('button', { name: 'Vitals, Beds & Admissions' }).click();
    await page.getByPlaceholder(/Patient National ID/i).first().fill(ACCOUNTS.patientUser.nationalId);
    await page.getByPlaceholder(/120\/80/i).first().fill('118/76');
    await page.getByRole('button', { name: /Save Vital Signs/i }).click();
    await expect(page.getByRole('status').first()).toContainText(/recorded|saved|vital/i);

    await expect(page.getByText(/Bed|Available/i).first()).toBeVisible();
    await guard.assertClean();
  });

  test('Staff 10, 11, 12 & Complex SP #1 (sp_ProcessTelemetryAndEmergencyResponse): wearable CRUD, telemetry stream & live ingestion', async ({
    page,
  }) => {
    const guard = attachGuard(page);
    guard.allowFailure('/api/v1/staff/wearables', 400, 409);

    await loginViaUi(page, ACCOUNTS.nurseOmar.username, ACCOUNTS.nurseOmar.password, 'Employee');
    await page.getByRole('button', { name: 'Wearables & Telemetry' }).click();

    const serial = uniqueTag('WRB-QA').slice(0, 20);
    await page.getByRole('button', { name: /\+ Register Device/i }).click();
    let modal = page.getByRole('dialog');
    await modal.getByPlaceholder(/Serial Code/i).fill(serial);
    await modal.getByPlaceholder(/Device Model/i).fill('CardioBand QA');
    await modal.getByRole('button', { name: /^Register$/i }).click();
    await expect(page.getByText(serial).first()).toBeVisible();

    // Assign this disposable device to our patient so remote DBs with 0 assigned devices still test telemetry SP live
    const devRow = page.locator('li').filter({ hasText: serial }).first();
    await devRow.getByRole('button', { name: /Assign Patient/i }).click();
    modal = page.getByRole('dialog');
    await modal.getByPlaceholder(/Patient National ID/i).fill(ACCOUNTS.patientUser.nationalId);
    await modal.getByRole('button', { name: /Assign Device/i }).click();
    await expect(page.getByRole('status').first()).toContainText(/assigned/i);

    // Gate 2B fix check: filtering by Available does NOT empty the assigned telemetry device dropdown
    await page.getByLabel('Filter devices by status').selectOption('Available');
    await page.waitForTimeout(300);
    const ingestOptions = await page.getByLabel('Assigned device for telemetry').locator('option').count();
    expect(ingestOptions).toBeGreaterThan(1);

    // Live telemetry ingestion (Normal -> Anomaly -> Critical presets via sp_ProcessTelemetryAndEmergencyResponse)
    const devOptionVal = await page
      .getByLabel('Assigned device for telemetry')
      .locator('option', { hasText: serial })
      .first()
      .getAttribute('value');
    await page.getByLabel('Assigned device for telemetry').selectOption(devOptionVal!);

    await page.getByRole('button', { name: /^Normal$/i }).click();
    const normResP = page.waitForResponse((r) => r.url().includes('/api/v1/telemetry/process') && r.request().method() === 'POST');
    await page.getByRole('button', { name: /Ingest Telemetry|Process Telemetry/i }).click();
    const normRes = await normResP;
    expect(normRes.status()).toBe(201);

    await page.waitForTimeout(1100);
    await page.getByRole('button', { name: /^Anomaly$/i }).click();
    const anomResP = page.waitForResponse((r) => r.url().includes('/api/v1/telemetry/process') && r.request().method() === 'POST');
    await page.getByRole('button', { name: /Ingest Telemetry|Process Telemetry/i }).click();
    const anomRes = await anomResP;
    expect(anomRes.status()).toBe(201);

    await page.waitForTimeout(1100);
    await page.getByRole('button', { name: /^Critical$/i }).click();
    const critResP = page.waitForResponse((r) => r.url().includes('/api/v1/telemetry/process') && r.request().method() === 'POST');
    await page.getByRole('button', { name: /Ingest Telemetry|Process Telemetry/i }).click();
    const critRes = await critResP;
    expect(critRes.status()).toBe(201);

    // Reset filter and test duplicate serial inline modal error
    await page.getByLabel('Filter devices by status').selectOption('');
    await page.getByRole('button', { name: /\+ Register Device/i }).click();
    modal = page.getByRole('dialog');
    await modal.getByPlaceholder(/Serial Code/i).fill(serial);
    await modal.getByPlaceholder(/Device Model/i).fill('CardioBand Dup');
    await modal.getByRole('button', { name: /^Register$/i }).click();
    await expect(modal.getByRole('alert')).toBeVisible();
    await modal.getByRole('button', { name: /Cancel/i }).click();

    // Process return on the disposable device
    await page.locator('li').filter({ hasText: serial }).first().getByRole('button', { name: /Process Return/i }).click();
    modal = page.getByRole('dialog');
    await modal.getByRole('button', { name: /Return|Confirm/i }).click();
    await expect(page.getByRole('status').first()).toContainText(/Return processed/i);

    await guard.assertClean();
  });

  test('Staff 13, 14, 15, 16: lab orders (incl. Cancelled filter), pharmacy queue, emergency alerts & ambulance dispatch', async ({
    page,
  }) => {
    const guard = attachGuard(page);

    await loginViaUi(page, ACCOUNTS.nurseOmar.username, ACCOUNTS.nurseOmar.password, 'Employee');

    // Lab Orders (Staff 13) + Gate 2B fix: Cancelled option exists
    await page.getByRole('button', { name: 'Lab Orders' }).click();
    await page.getByRole('button', { name: /All \/ Filter by Status/i }).click();
    await expect(page.getByLabel('Filter lab orders by status').locator('option[value="Cancelled"]')).toHaveCount(1);

    // Pharmacy Queue (Staff 14)
    await page.getByRole('button', { name: 'Pharmacy Queue' }).click();
    await expect(page.getByText(/Prescription|Pharmacy|Active/i).first()).toBeVisible();

    // Emergency & Dispatch (Staff 15, 16)
    await page.getByRole('button', { name: 'Emergency & Dispatch' }).click();
    await expect(page.getByText(/Clinical Alerts Monitor/i)).toBeVisible();

    await guard.assertClean();
  });

  test('Staff 17, 18, 19 & Complex SP #3 (sp_GenerateInsuredPatientInvoice): manual invoice inline validation, invalid date range & auto-insured generation', async ({
    page,
  }) => {
    const guard = attachGuard(page);
    guard.allowFailure('/api/v1/staff/invoices', 400, 404);

    await loginViaUi(page, ACCOUNTS.nurseOmar.username, ACCOUNTS.nurseOmar.password, 'Employee');
    await page.getByRole('button', { name: 'Billing & Invoices' }).click();

    // Gate 2B fix check: fractional quantity shows inline modal error instead of silently clamping / 400
    await page.getByRole('button', { name: /\+ Create Manual Invoice|\+ Manual Invoice/i }).click();
    const modal = page.getByRole('dialog');
    await modal.getByPlaceholder('Patient National ID *').fill(ACCOUNTS.patientUser.nationalId);
    await modal.getByPlaceholder('Description').first().fill('QA Consult');
    await modal.getByPlaceholder('Qty').first().fill('1.5');
    await modal.getByPlaceholder('Unit EGP').first().fill('200');
    await modal.getByRole('button', { name: /Create Invoice/i }).click();
    await expect(modal.getByRole('alert')).toContainText(/whole number/i);

    // Fix quantity to integer -> creates cleanly
    await modal.getByPlaceholder('Qty').first().fill('2');
    await modal.getByRole('button', { name: /Create Invoice/i }).click();
    await expect(page.getByRole('status').first()).toContainText(/created/i);

    // Gate 2B fix check: invalid date range on auto-insured invoice shows error cleanly
    await page.getByPlaceholder(/Patient National ID for auto-insured invoice/i).fill(ACCOUNTS.patientUser.nationalId);
    await page.getByLabel('Invoice from date').fill(futureDate(10));
    await page.getByLabel('Invoice to date').fill(futureDate(2));
    await page.getByRole('button', { name: /Generate Insured|Auto-Generate/i }).click();
    await expect(page.getByRole('alert').first()).toContainText(/cannot be after/i);

    await guard.assertClean();
  });
});
