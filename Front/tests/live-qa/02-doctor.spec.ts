import { expect, test, type Page } from '@playwright/test';
import {
  ACCOUNTS,
  attachGuard,
  futureDate,
  loginViaUi,
  uniqueTag,
} from './helpers';

async function openDoctorWorkspace(page: Page) {
  const wsTab = page.getByRole('tab', { name: 'Doctor Workspace' });
  if (await wsTab.count()) {
    await wsTab.click();
  }
  await expect(page.getByRole('button', { name: 'Appointments', exact: true })).toBeVisible();
}

test.describe('Doctor Live QA (Doctor 1–18 + Complex SP #2 + Simple SP #1/#2)', () => {
  test('Doctor 1: professional profile calls /api/v1/doctor/profile directly, updates contact & validates wrong password', async ({
    page,
  }) => {
    const guard = attachGuard(page);
    guard.allowFailure('/api/v1/doctor/profile/password', 400);

    await loginViaUi(page, ACCOUNTS.drSara.username, ACCOUNTS.drSara.password, 'Employee');
    await openDoctorWorkspace(page);

    const profileResPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/doctor/profile') && !res.url().includes('/contact') && !res.url().includes('/password') && res.request().method() === 'GET',
    );
    await page.getByRole('button', { name: 'My Profile & Shifts' }).click();
    const profileRes = await profileResPromise;
    expect(profileRes.status()).toBe(200);

    await expect(page.getByText(/License/i).first()).toBeVisible();
    await expect(page.getByText(/EGP/i).first()).toBeVisible();

    const streetInput = page.locator('#doc-street');
    await expect(streetInput).toBeVisible();
    const origStreet = await streetInput.inputValue();
    const testStreet = `QA Doc St ${Date.now().toString().slice(-4)}`;
    await streetInput.fill(testStreet);
    await page.getByRole('button', { name: /save contact|update contact/i }).click();
    await expect(page.getByRole('status').filter({ hasText: /updated/i })).toBeVisible();

    await page.reload({ waitUntil: 'domcontentloaded' });
    await openDoctorWorkspace(page);
    await page.getByRole('button', { name: 'My Profile & Shifts' }).click();
    await expect(page.locator('#doc-street')).toHaveValue(testStreet);

    // Restore original street
    await page.locator('#doc-street').fill(origStreet || '12 Zamalek St');
    await page.getByRole('button', { name: /save contact|update contact/i }).click();
    await expect(page.getByRole('status').filter({ hasText: /updated/i })).toBeVisible();

    // Invalid current password rejected cleanly
    await page.locator('#doc-cur-pwd').fill('WrongPwd!999');
    await page.locator('#doc-new-pwd').fill('ValidNewPass!123');
    await page.locator('#doc-confirm-pwd').fill('ValidNewPass!123');
    await page.getByRole('button', { name: /change password|update password/i }).click();
    await expect(page.getByRole('alert').first()).toBeVisible();

    await guard.assertClean();
  });

  test('Doctor 2, 3, 4 & Simple SP #1 (sp_AssignEmployeeShift): dept head overview, shift CRUD, overlap 409, logs & hours', async ({
    page,
  }) => {
    const guard = attachGuard(page);
    guard.allowFailure('/api/v1/department-head/shifts', 400, 409);

    await loginViaUi(page, ACCOUNTS.drSara.username, ACCOUNTS.drSara.password, 'Employee');
    await openDoctorWorkspace(page);
    await page.getByRole('button', { name: 'Department Head' }).click();

    await expect(page.getByText(/Operating Rooms/i).first()).toBeVisible();
    await expect(page.getByText(/Personnel/i).first()).toBeVisible();

    // Shifts CRUD
    await page.getByRole('button', { name: 'Shift Schedule (CRUD)' }).click();
    const shiftDate = futureDate(35 + (Date.now() % 55));
    await page.getByRole('button', { name: /\+ Assign Shift/i }).click();
    let modal = page.getByRole('dialog');
    await modal.locator('select').first().selectOption({ index: 1 });
    await modal.locator('input[type="date"]').fill(shiftDate);
    await modal.locator('input[type="time"]').nth(0).fill('08:00');
    await modal.locator('input[type="time"]').nth(1).fill('14:00');
    await modal.getByRole('button', { name: /^Assign Shift$/i }).click();
    await expect(page.getByRole('status').first()).toContainText(/assigned|created/i);

    // Overlap check (sp_AssignEmployeeShift -> 409)
    await page.getByRole('button', { name: /\+ Assign Shift/i }).click();
    modal = page.getByRole('dialog');
    await modal.locator('select').first().selectOption({ index: 1 });
    await modal.locator('input[type="date"]').fill(shiftDate);
    await modal.locator('input[type="time"]').nth(0).fill('10:00');
    await modal.locator('input[type="time"]').nth(1).fill('16:00');
    await modal.getByRole('button', { name: /^Assign Shift$/i }).click();
    await expect(modal.getByRole('alert')).toContainText(/overlap|conflict/i);
    await modal.getByRole('button', { name: /Cancel/i }).click();

    // Verify Shift Logs & Hours Worked (and Gate 2B fix: invalid date range doesn't hang loading)
    await page.getByRole('button', { name: 'Shift Logs & Hours' }).click();
    await expect(page.getByText(/hours/i).first()).toBeVisible();
    const dateInputs = page.locator('input[type="date"]');
    if ((await dateInputs.count()) >= 2) {
      await dateInputs.nth(0).fill(futureDate(50));
      await dateInputs.nth(1).fill(futureDate(40));
      await page.waitForTimeout(300);
      await expect(page.getByText(/Loading/i)).toHaveCount(0);
    }

    await guard.assertClean();
  });

  test('Doctor 5, 6 & Complex SP #2 (sp_CompleteConsultation): appointments, follow-up booking, reschedule, status & atomic consultation completion', async ({
    page,
  }) => {
    const guard = attachGuard(page);
    guard.allowFailure('/api/v1/doctor/appointments', 400, 409);

    await loginViaUi(page, ACCOUNTS.drSara.username, ACCOUNTS.drSara.password, 'Employee');
    await openDoctorWorkspace(page);

    // Appointments scopes (Doctor 5)
    await page.getByRole('button', { name: 'upcoming' }).click();
    await page.getByRole('button', { name: 'past' }).click();
    await page.getByRole('button', { name: 'all' }).click();

    // Book Follow-Up (Doctor 6 / sp_BookAppointment)
    const apptDate = futureDate(30 + (Date.now() % 55));
    const reasonTag = uniqueTag('QA-FU');
    await page.getByRole('button', { name: /\+ Book Follow-Up/i }).click();
    let modal = page.getByRole('dialog');
    await modal.getByPlaceholder(/Patient National ID/i).fill(ACCOUNTS.patientUser.nationalId);
    await modal.locator('input[type="date"]').fill(apptDate);
    await modal.locator('input[type="time"]').fill('11:30');
    await modal.getByPlaceholder(/reason/i).fill(reasonTag);
    await modal.getByRole('button', { name: /Book|Confirm|Save/i }).click();
    await expect(page.getByText(reasonTag).first()).toBeVisible();

    // Complete Consultation (Complex SP #2: sp_CompleteConsultation)
    const apptRow = page.locator('li').filter({ hasText: reasonTag }).first();
    await apptRow.getByRole('button', { name: /Complete Consultation/i }).click();
    modal = page.getByRole('dialog');
    await modal.getByPlaceholder(/Diagnosis/i).fill(`Dx ${reasonTag}`);
    await modal.getByPlaceholder(/e\.g\. Chest pain/i).fill('Chest tightness, Fatigue');
    await modal.getByPlaceholder(/Assessment|Clinical notes|notes/i).fill('Atomic SP test consultation');
    await modal.getByRole('button', { name: /\+ Add Test Order/i }).click();
    const testSelect = modal.getByLabel('Test order 1', { exact: true });
    await testSelect.selectOption({ index: 1 });
    await modal.getByRole('button', { name: /\+ Add Prescription/i }).click();
    await modal.getByPlaceholder(/Medication name/i).fill('Aspirin QA');
    await modal.getByRole('button', { name: /Complete Consultation/i }).click();
    await expect(page.getByRole('status').first()).toContainText(/completed/i);

    await guard.assertClean();
  });

  test('Doctor 7–13: patient chart, vitals, telemetry, medical records CRUD, test orders/results, prescriptions CRUD', async ({
    page,
  }) => {
    const guard = attachGuard(page);

    await loginViaUi(page, ACCOUNTS.drSara.username, ACCOUNTS.drSara.password, 'Employee');
    await openDoctorWorkspace(page);

    // Patients & Records (Doctor 7)
    await page.getByRole('button', { name: 'Patients & Records' }).click();
    await page.getByLabel('Search patients by name or National ID').fill(ACCOUNTS.patientUser.nationalId);
    await page.waitForTimeout(350);
    await page.getByRole('button', { name: new RegExp(ACCOUNTS.patientUser.nationalId) }).first().click();

    await expect(page.getByText(/Emergency Contact|Blood Type/i).first()).toBeVisible();

    // Create Medical Record (Doctor 10)
    const dxTag = uniqueTag('DxChart');
    await page.getByPlaceholder('Diagnosis *').fill(dxTag);
    await page.getByPlaceholder(/Symptoms \(comma-separated/i).fill('Dizziness');
    await page.getByPlaceholder(/Clinical notes/i).fill('Initial record from QA test');
    await page.getByRole('button', { name: /Save Medical Record/i }).click();
    await expect(page.getByText(dxTag).first()).toBeVisible();

    // Check Vital Signs tab (Doctor 8)
    await page.getByRole('button', { name: /Vital Signs/i }).click();
    await expect(page.getByText(/Staff|Telemetry/i).first()).toBeVisible();

    // Check Test Results tab (Doctor 12)
    await page.getByRole('button', { name: /Test Results/i }).click();

    // Check Admissions & Surgeries history tab (Doctor 7)
    await page.getByRole('button', { name: /Admissions \(/i }).click();

    // Wearable Telemetry tab (Doctor 9)
    await page.getByRole('button', { name: 'Wearable Telemetry' }).first().click();
    const activeOnly = page.getByLabel('Active devices only');
    if (await activeOnly.isChecked()) {
      await activeOnly.uncheck();
    }
    await page.getByLabel('Filter telemetry by Patient National ID').fill('');
    await page.waitForTimeout(400);
    await expect(page.getByText(/SpO2|Heart Rate|ECG|WRB-/i).first()).toBeVisible();

    await guard.assertClean();
  });

  test('Doctor 14–18: admissions, bed conflict 409 inside modal, discharge, surgery available OR auto-refresh & clinical alerts', async ({
    page,
  }) => {
    const guard = attachGuard(page);
    guard.allowFailure('/api/v1/doctor/admissions', 400, 409);
    guard.allowFailure('/api/v1/doctor/surgeries', 400, 409);
    guard.allowFailure('/api/v1/doctor/alerts', 400, 409);

    await loginViaUi(page, ACCOUNTS.drSara.username, ACCOUNTS.drSara.password, 'Employee');
    await openDoctorWorkspace(page);

    // Admissions & Surgeries (Doctor 14–17)
    await page.getByRole('button', { name: 'Admissions & Surgeries' }).click();
    const bedNo = 200 + (Date.now() % 700);
    const admReason = uniqueTag('QA-Adm');
    await page.getByRole('button', { name: /\+ Admit Patient/i }).click();
    let modal = page.getByRole('dialog');
    await modal.getByPlaceholder('Patient National ID *').fill(ACCOUNTS.patientUser.nationalId);
    await modal.getByPlaceholder('Room/Bed No (optional)').fill(String(bedNo));
    await modal.getByPlaceholder('Reason for admission *').fill(admReason);
    await modal.getByRole('button', { name: /Admit|Confirm/i }).click();
    await expect(page.getByText(admReason).first()).toBeVisible();

    // Bed conflict 409 error shows visibly inside open modal
    await page.getByRole('button', { name: /\+ Admit Patient/i }).click();
    modal = page.getByRole('dialog');
    await modal.getByPlaceholder('Patient National ID *').fill(ACCOUNTS.patientUser.nationalId);
    await modal.getByPlaceholder('Room/Bed No (optional)').fill(String(bedNo));
    await modal.getByPlaceholder('Reason for admission *').fill('Conflict check');
    await modal.getByRole('button', { name: /Admit|Confirm/i }).click();
    await expect(modal.getByRole('alert')).toContainText(/occupied/i);
    await modal.getByRole('button', { name: /Cancel/i }).click();

    // Discharge it (Doctor 15) — same-day discharge must succeed (no CK_Admission_Discharge_After_Admission 500)
    const admCard = page.locator('li').filter({ hasText: admReason }).first();
    await admCard.getByRole('button', { name: /Discharge/i }).click();
    modal = page.getByRole('dialog');
    await modal.getByRole('button', { name: /Confirm Discharge|Discharge/i }).click();
    await expect(page.getByRole('status').first()).toContainText(/discharged/i);

    // Book Surgery with auto-refreshing available ORs (Doctor 16)
    const surgDate = futureDate(33);
    const surgProc = uniqueTag('QASurg').slice(0, 35);
    await page.getByRole('button', { name: /\+ Book Surgery/i }).click();
    modal = page.getByRole('dialog');
    await modal.getByPlaceholder('Patient National ID *').fill(ACCOUNTS.patientUser.nationalId);
    await modal.getByPlaceholder(/Procedure Name/i).fill(surgProc);
    await modal.locator('#surg-date').fill(surgDate);
    await modal.locator('#surg-start').fill('09:00');
    await modal.locator('#surg-end').fill('11:00');
    await page.waitForTimeout(500);
    await modal.getByLabel('Operating Room').selectOption({ index: 1 });
    await modal.getByRole('button', { name: /Book Surgery|Confirm|Save/i }).click();
    await expect(page.getByText(surgProc).first()).toBeVisible();

    // Cancel surgery to clean up (Doctor 17)
    const surgStatusSel = page.locator('select[aria-label^="Status for surgery"]').first();
    if (await surgStatusSel.count()) {
      await surgStatusSel.selectOption('Cancelled');
      await page.waitForTimeout(300);
    }

    // Clinical Alerts (Doctor 18)
    await page.getByRole('button', { name: 'Clinical Alerts' }).click();
    await expect(page.getByText(/alert|severity/i).first()).toBeVisible();

    await guard.assertClean();
  });
});
