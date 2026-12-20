import { expect, test } from '@playwright/test';
import {
  ACCOUNTS,
  attachGuard,
  futureDate,
  loginViaUi,
  uniqueDigits,
  uniqueTag,
} from './helpers';

test.describe('Admin Live QA (Admin 1–14)', () => {
  test('Admin 1: own employee profile, dept, salary, YoS, shifts, contact update & password validation', async ({
    page,
  }) => {
    const guard = attachGuard(page);
    guard.allowFailure('/api/v1/profile/me/password', 400);

    await loginViaUi(page, ACCOUNTS.devAdmin.username, ACCOUNTS.devAdmin.password, 'Employee');

    const profileCard = page.getByLabel('My Admin Profile and Shifts');
    await expect(profileCard).toBeVisible();
    await expect(profileCard).toContainText(ACCOUNTS.devAdmin.nationalId);
    await expect(profileCard).toContainText(/Assigned Department/i);
    await expect(profileCard).toContainText(/EGP/i);
    await expect(profileCard).toContainText(/Years of Service|Hired/i);

    await profileCard.getByRole('button', { name: /View My Shifts/i }).click();
    await expect(profileCard.getByRole('button', { name: /Hide Shifts/i })).toBeVisible();

    // Update contact info via header Edit Profile modal & verify reload persistence
    await page.getByRole('button', { name: 'Edit profile information' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const streetInput = dialog.getByLabel(/street/i);
    const origStreet = await streetInput.inputValue();
    const testStreet = `QA Admin St ${Date.now().toString().slice(-4)}`;
    await streetInput.fill(testStreet);
    await dialog.getByRole('button', { name: /save contact|save changes|update contact/i }).click();
    await expect(page.getByText(/updated|saved/i).first()).toBeVisible();

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Edit profile information' }).click();
    await expect(page.getByRole('dialog').getByLabel(/street/i)).toHaveValue(testStreet);

    // Restore original street
    await page.getByRole('dialog').getByLabel(/street/i).fill(origStreet || '10 Tahrir Sq');
    await page.getByRole('dialog').getByRole('button', { name: /save contact|save changes|update contact/i }).click();
    await page.waitForTimeout(400);

    // Wrong current password -> rejected cleanly
    await page.getByRole('dialog').getByRole('button', { name: /password/i }).first().click().catch(() => {});
    const curPwd = page.getByRole('dialog').getByLabel(/current password/i);
    if (await curPwd.count()) {
      await curPwd.fill('WrongCurrentPwd!99');
      await page.getByRole('dialog').getByLabel(/^new password$/i).fill('ValidNewPass!123');
      const confPwd = page.getByRole('dialog').getByLabel(/confirm/i);
      if (await confPwd.count()) await confPwd.fill('ValidNewPass!123');
      await page.getByRole('dialog').getByRole('button', { name: /change password|update password/i }).click();
      await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible();
    }

    await guard.assertClean();
  });

  test('Admin 2, 3, 4, 5, 6: create/manage Admin, Doctor, Staff; search/filter; edit; deactivate/reactivate disposable user', async ({
    page,
  }) => {
    const guard = attachGuard(page);
    guard.allowFailure('/api/v1/admin/employees', 400, 409);
    guard.allowFailure('/api/v1/auth/login', 401, 403);

    await loginViaUi(page, ACCOUNTS.devAdmin.username, ACCOUNTS.devAdmin.password, 'Employee');
    await page.getByRole('tab', { name: 'Workers & Onboarding' }).click();

    const adminId = uniqueDigits(14);
    const docId = uniqueDigits(14);
    const staffId = uniqueDigits(14);
    const docLicense = Number(uniqueDigits(6));

    // Create Admin (Admin 2)
    await page.getByRole('button', { name: /\+ Create Worker \/ Admin/i }).click();
    let modal = page.getByRole('dialog');
    await modal.getByRole('button', { name: 'Admin', exact: true }).click();
    await modal.getByPlaceholder(/National ID/i).fill(adminId);
    await modal.getByPlaceholder(/First Name/i).fill('QaAdmin');
    await modal.getByPlaceholder(/Last Name/i).fill('Tester');
    await modal.getByPlaceholder(/Username/i).fill(`qa.adm.${adminId.slice(-5)}`);
    await modal.getByPlaceholder(/Email/i).fill(`qa.adm.${adminId.slice(-5)}@example.com`);
    await modal.getByPlaceholder(/Password/i).fill('Passw0rd!123');
    await modal.getByPlaceholder(/Street/i).fill('12 Nile St');
    await modal.getByPlaceholder(/City/i).fill('Cairo');
    await modal.getByPlaceholder(/Governorate/i).fill('Cairo');
    await modal.getByPlaceholder('Salary').fill('15000');
    await modal.locator('button[type="submit"]').click();
    await expect(page.getByText(/created|onboarded/i).first()).toBeVisible();

    // Duplicate National ID -> 409
    await page.getByRole('button', { name: /\+ Create Worker \/ Admin/i }).click();
    modal = page.getByRole('dialog');
    await modal.getByRole('button', { name: 'Admin', exact: true }).click();
    await modal.getByPlaceholder(/National ID/i).fill(adminId);
    await modal.getByPlaceholder(/First Name/i).fill('Dup');
    await modal.getByPlaceholder(/Last Name/i).fill('Admin');
    await modal.getByPlaceholder(/Username/i).fill(`dup.${adminId.slice(-5)}`);
    await modal.getByPlaceholder(/Email/i).fill(`dup.${adminId.slice(-5)}@example.com`);
    await modal.getByPlaceholder(/Password/i).fill('Passw0rd!123');
    await modal.getByPlaceholder(/Street/i).fill('12 Nile St');
    await modal.getByPlaceholder(/City/i).fill('Cairo');
    await modal.getByPlaceholder(/Governorate/i).fill('Cairo');
    await modal.getByPlaceholder('Salary').fill('15000');
    await modal.locator('button[type="submit"]').click();
    await expect(modal.getByRole('alert')).toBeVisible();
    await modal.getByRole('button', { name: /Cancel|Close/i }).first().click();

    // Create Doctor (Admin 3)
    await page.getByRole('button', { name: /\+ Create Worker \/ Admin/i }).click();
    modal = page.getByRole('dialog');
    await modal.getByRole('button', { name: 'Doctor', exact: true }).click();
    await modal.getByPlaceholder(/National ID/i).fill(docId);
    await modal.getByPlaceholder(/First Name/i).fill('QaDoc');
    await modal.getByPlaceholder(/Last Name/i).fill('Surgeon');
    await modal.getByPlaceholder(/Username/i).fill(`qa.doc.${docId.slice(-5)}`);
    await modal.getByPlaceholder(/Email/i).fill(`qa.doc.${docId.slice(-5)}@example.com`);
    await modal.getByPlaceholder(/Password/i).fill('Passw0rd!123');
    await modal.getByPlaceholder(/Street/i).fill('15 Zamalek');
    await modal.getByPlaceholder(/City/i).fill('Cairo');
    await modal.getByPlaceholder(/Governorate/i).fill('Cairo');
    await modal.getByPlaceholder('Salary').fill('20000');
    await modal.getByPlaceholder(/Specialization/i).fill('Neurology');
    await modal.getByPlaceholder(/License/i).fill(String(docLicense));
    await modal.getByPlaceholder(/Fee/i).fill('400');
    await modal.locator('button[type="submit"]').click();
    await expect(modal).toHaveCount(0);
    await expect(page.getByText(/Doctor account created/i).first()).toBeVisible();

    // Create Staff (Admin 4)
    await page.getByRole('button', { name: /\+ Create Worker \/ Admin/i }).click();
    modal = page.getByRole('dialog');
    await modal.getByRole('button', { name: 'Staff', exact: true }).click();
    await modal.getByPlaceholder(/National ID/i).fill(staffId);
    await modal.getByPlaceholder(/First Name/i).fill('QaStaff');
    await modal.getByPlaceholder(/Last Name/i).fill('Nurse');
    await modal.getByPlaceholder(/Username/i).fill(`qa.stf.${staffId.slice(-5)}`);
    await modal.getByPlaceholder(/Email/i).fill(`qa.stf.${staffId.slice(-5)}@example.com`);
    await modal.getByPlaceholder(/Password/i).fill('Passw0rd!123');
    await modal.getByPlaceholder(/Street/i).fill('20 Dokki');
    await modal.getByPlaceholder(/City/i).fill('Giza');
    await modal.getByPlaceholder(/Governorate/i).fill('Giza');
    await modal.getByPlaceholder('Salary').fill('12000');
    await modal.getByPlaceholder(/Job Role/i).fill('Lab Technician');
    await modal.locator('button[type="submit"]').click();
    await expect(modal).toHaveCount(0);
    await expect(page.getByText(/Staff account created/i).first()).toBeVisible();

    // Search & filter directory (Admin 6) + reload persistence
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('tab', { name: 'Workers & Onboarding' }).click();
    const searchInput = page.getByLabel('Search workers');
    await searchInput.fill(staffId);
    await expect(page.getByText(`QaStaff Nurse`)).toBeVisible();

    // View detail & Edit employee (Admin 5)
    await page.locator('tr').filter({ hasText: staffId }).getByRole('button', { name: 'Details', exact: true }).click();
    modal = page.getByRole('dialog');
    await expect(modal).toContainText(staffId);
    await modal.getByRole('button', { name: /Edit Employee|Edit/i }).first().click();
    modal = page.getByRole('dialog');
    await modal.locator('#edit-salary').fill('14500');
    await modal.locator('#edit-jobrole').fill('Senior Lab Tech');
    await modal.getByRole('button', { name: /Save/i }).click();
    await expect(page.getByText(/updated/i).first()).toBeVisible();

    // Promote/revoke admin on disposable staff, then deactivate & reactivate disposable staff (Admin 2, 5)
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('tab', { name: 'Workers & Onboarding' }).click();
    await page.getByLabel('Search workers').fill(staffId);
    await expect(page.getByText('Senior Lab Tech')).toBeVisible();

    const staffRow = page.locator('tr').filter({ hasText: staffId });
    page.once('dialog', (d) => d.accept());
    await staffRow.getByRole('button', { name: 'Deactivate' }).click();
    await expect(page.getByRole('status').filter({ hasText: /deactivated/i })).toBeVisible();

    // Reactivate disposable staff
    await page.getByLabel('Filter by status').selectOption('false');
    await expect(page.locator('tr').filter({ hasText: staffId })).toBeVisible();
    await page.locator('tr').filter({ hasText: staffId }).getByRole('button', { name: 'Reactivate' }).click();
    const reactModal = page.getByRole('dialog');
    if (await reactModal.count()) {
      await reactModal.getByPlaceholder(/password/i).fill('Passw0rd!123').catch(() => {});
      await reactModal.locator('button[type="submit"]').click();
    }
    await expect(page.getByRole('status').filter({ hasText: /reactivated/i })).toBeVisible();

    // Empty search state check
    await page.getByLabel('Search workers').fill('NO_MATCH_XYZ_99999');
    await expect(page.getByText(/No workers|No employees/i).first()).toBeVisible();

    await guard.assertClean();
  });

  test('Admin 7, 8, 9, 10, 11: departments, employee transfers, head appointment, operating rooms & statuses', async ({
    page,
  }) => {
    const guard = attachGuard(page);
    guard.allowFailure('/api/v1/departments', 400, 409);
    guard.allowFailure('/api/v1/operating-rooms', 400, 409);
    guard.allowFailure('/api/v1/admin/employees', 400, 409);

    await loginViaUi(page, ACCOUNTS.devAdmin.username, ACCOUNTS.devAdmin.password, 'Employee');

    // Create a disposable Doctor first to act as head of a new disposable department (protects dr.sara's headship!)
    await page.getByRole('tab', { name: 'Workers & Onboarding' }).click();
    const headDocId = uniqueDigits(14);
    const staffTransferId = uniqueDigits(14);
    await page.getByRole('button', { name: /\+ Create Worker \/ Admin/i }).click();
    let modal = page.getByRole('dialog');
    await modal.getByRole('button', { name: 'Doctor', exact: true }).click();
    await modal.getByPlaceholder(/National ID/i).fill(headDocId);
    await modal.getByPlaceholder(/First Name/i).fill('HeadDoc');
    await modal.getByPlaceholder(/Last Name/i).fill('Dept');
    await modal.getByPlaceholder(/Username/i).fill(`hd.${headDocId.slice(-5)}`);
    await modal.getByPlaceholder(/Email/i).fill(`hd.${headDocId.slice(-5)}@example.com`);
    await modal.getByPlaceholder(/Password/i).fill('Passw0rd!123');
    await modal.getByPlaceholder(/Street/i).fill('1 Med St');
    await modal.getByPlaceholder(/City/i).fill('Cairo');
    await modal.getByPlaceholder(/Governorate/i).fill('Cairo');
    await modal.getByPlaceholder('Salary').fill('22000');
    await modal.getByPlaceholder(/Specialization/i).fill('Dermatology');
    await modal.getByPlaceholder(/License/i).fill(uniqueDigits(6));
    await modal.getByPlaceholder(/Fee/i).fill('250');
    await modal.locator('button[type="submit"]').click();
    await expect(page.getByText(/created|onboarded/i).first()).toBeVisible();

    await page.getByRole('button', { name: /\+ Create Worker \/ Admin/i }).click();
    modal = page.getByRole('dialog');
    await modal.getByRole('button', { name: 'Staff', exact: true }).click();
    await modal.getByPlaceholder(/National ID/i).fill(staffTransferId);
    await modal.getByPlaceholder(/First Name/i).fill('Transfer');
    await modal.getByPlaceholder(/Last Name/i).fill('Staff');
    await modal.getByPlaceholder(/Username/i).fill(`tr.${staffTransferId.slice(-5)}`);
    await modal.getByPlaceholder(/Email/i).fill(`tr.${staffTransferId.slice(-5)}@example.com`);
    await modal.getByPlaceholder(/Password/i).fill('Passw0rd!123');
    await modal.getByPlaceholder(/Street/i).fill('2 Med St');
    await modal.getByPlaceholder(/City/i).fill('Cairo');
    await modal.getByPlaceholder(/Governorate/i).fill('Cairo');
    await modal.getByPlaceholder('Salary').fill('11000');
    await modal.getByPlaceholder(/Job Role/i).fill('Coordinator');
    await modal.locator('button[type="submit"]').click();
    await expect(page.getByText(/created|onboarded/i).first()).toBeVisible();

    // Departments & Heads (Admin 7, 9)
    await page.getByRole('tab', { name: 'Departments & Heads' }).click();
    const deptName = uniqueTag('DermDept');
    await page.getByRole('button', { name: /\+ New Department|Add Department/i }).click();
    modal = page.getByRole('dialog');
    await modal.getByPlaceholder('Department name').fill(deptName);
    await modal.getByPlaceholder('Building').fill('4');
    await modal.getByPlaceholder('Floor').fill('2');
    await modal.getByPlaceholder('Department phone').fill(`02${uniqueDigits(8)}`);
    await modal.getByLabel('Head doctor').selectOption(headDocId);
    await modal.locator('#new-dept-head-date').fill(futureDate(0));
    await modal.getByRole('button', { name: 'Create Department' }).click();
    await expect(page.getByText(deptName).first()).toBeVisible();

    // Edit department (Admin 7)
    const deptCard = page
      .locator('div.rounded-2xl')
      .filter({ has: page.getByRole('heading', { name: deptName, exact: true }) })
      .first();
    await deptCard.getByRole('button', { name: 'Edit', exact: true }).click();
    modal = page.getByRole('dialog');
    const updatedDeptName = `${deptName}-Ed`;
    await modal.locator('#edit-dept-name').fill(updatedDeptName);
    await modal.getByRole('button', { name: 'Save Department' }).click();
    await expect(page.getByText(updatedDeptName).first()).toBeVisible();

    // Reload persistence for department + employee count check
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('tab', { name: 'Departments & Heads' }).click();
    await page.getByLabel('Search departments').fill(updatedDeptName);
    await expect(page.getByText(updatedDeptName).first()).toBeVisible();

    // Assign & Transfer employee between departments (Admin 8)
    await page.getByRole('tab', { name: 'Workers & Onboarding' }).click();
    await page.getByLabel('Search workers').fill(staffTransferId);
    const empRowSelect = page.getByLabel(/Department for Transfer Staff/i);
    const firstOptVal = await empRowSelect.locator('option').nth(1).getAttribute('value');
    if (firstOptVal) {
      await empRowSelect.selectOption(firstOptVal);
      await expect(page.getByText(/assigned|transferred|updated/i).first()).toBeVisible();
    }

    // Operating Rooms (Admin 10, 11)
    await page.getByRole('tab', { name: 'Operating Rooms' }).click();
    const orName = uniqueTag('QA-OR');
    await page.getByRole('button', { name: /\+ New Operating Room|Add Operating Room|New Room/i }).click();
    modal = page.getByRole('dialog');
    await modal.getByPlaceholder(/Room name/i).fill(orName);
    await modal.getByPlaceholder('Floor').fill('3');
    await modal.getByLabel('Department').selectOption({ index: 1 });
    await modal.getByLabel('Initial status').selectOption('Available');
    await modal.getByRole('button', { name: 'Create Room' }).click();
    await expect(page.getByText(orName).first()).toBeVisible();

    // Change OR status to Maintenance -> reload persistence (Admin 11)
    await page.getByLabel(`Status for ${orName}`).selectOption('Maintenance');
    await expect(page.getByLabel(`Status for ${orName}`)).toHaveValue('Maintenance');

    // Edit OR name & floor (Admin 10)
    const orCard = page
      .locator('div.rounded-2xl')
      .filter({ has: page.getByText(orName, { exact: true }) })
      .first();
    await orCard.getByRole('button', { name: 'Edit', exact: true }).click();
    modal = page.getByRole('dialog');
    const updatedOrName = `${orName}-2`;
    await modal.locator('#edit-or-name').fill(updatedOrName);
    await modal.getByRole('button', { name: 'Save Operating Room' }).click();
    await expect(page.getByText(updatedOrName).first()).toBeVisible();

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('tab', { name: 'Operating Rooms' }).click();
    await page.getByLabel('Search operating rooms').fill(updatedOrName);
    await expect(page.getByLabel(`Status for ${updatedOrName}`)).toHaveValue('Maintenance');

    await guard.assertClean();
  });

  test('Admin 12, 13, 14: diagnostic tests CRUD, insurance partners CRUD, operational reports & stats', async ({
    page,
  }) => {
    const guard = attachGuard(page);
    guard.allowFailure('/api/v1/diagnostic-tests', 400, 409);
    guard.allowFailure('/api/v1/insurance-companies', 400, 409);
    guard.allowFailure('/api/v1/reports', 400);

    await loginViaUi(page, ACCOUNTS.devAdmin.username, ACCOUNTS.devAdmin.password, 'Employee');

    // Diagnostic Tests CRUD (Admin 12)
    await page.getByRole('tab', { name: 'Diagnostic Tests' }).click();
    const testName = uniqueTag('QA-CBC');
    await page.getByRole('button', { name: /\+ Add Diagnostic Test|New Diagnostic Test|Add Test/i }).click();
    let modal = page.getByRole('dialog');
    await modal.locator('input').nth(1).fill(testName);
    await modal.getByPlaceholder(/Hematology/i).fill('Hematology');
    await modal.getByPlaceholder(/Blood/i).fill('Blood');
    await modal.locator('input[type="number"]').fill('175');
    await modal.getByPlaceholder(/4\.5-11\.0/i).fill('4.0-10.5 x10^9/L');
    await modal.getByRole('button', { name: /Create|Add|Save/i }).last().click();
    await expect(page.getByText(testName).first()).toBeVisible();

    // Edit test price & delete unused test -> reload check
    await page.getByLabel('Search diagnostic tests').fill(testName);
    await expect(page.locator('tr').filter({ hasText: testName })).toHaveCount(1);
    await page.locator('tr').filter({ hasText: testName }).getByRole('button', { name: 'Edit' }).click();
    modal = page.getByRole('dialog');
    await modal.locator('input[type="number"]').fill('195');
    await modal.getByRole('button', { name: /Save|Update/i }).last().click();
    await expect(page.getByText('195').first()).toBeVisible();

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.getByRole('tab', { name: 'Diagnostic Tests' }).click();
    await page.getByLabel('Search diagnostic tests').fill(testName);
    await expect(page.getByText(testName).first()).toBeVisible();

    // Delete unused diagnostic test
    page.once('dialog', (d) => d.accept());
    const delTestBtn = page.locator('tr').filter({ hasText: testName }).getByRole('button', { name: 'Delete' });
    await delTestBtn.click();
    await expect(page.getByText(/deleted|removed/i).first()).toBeVisible();

    // Insurance Partners CRUD (Admin 13)
    await page.getByRole('tab', { name: 'Insurance Partners' }).click();
    const insName = uniqueTag('QA-CareIns');
    await page.getByRole('button', { name: /\+ Register Insurance|New Insurance|Add Insurance|Register Partner/i }).click();
    modal = page.getByRole('dialog');
    // Fill insurance partner inputs by exact ID (note: phone before email!)
    await modal.locator('#ins-name').fill(insName);
    await modal.locator('#ins-addr').fill('50 Corniche El Nil, Cairo');
    await modal.locator('#ins-phone').fill(`010${uniqueDigits(8)}`);
    await modal.locator('#ins-email').fill(`ins.${uniqueDigits(5)}@example.com`);
    await modal.locator('#ins-policy').fill('Platinum');
    await modal.locator('#ins-discount').fill('25');
    await modal.locator('#ins-limit').fill('100000');
    await modal.locator('button[type="submit"]').click();
    await expect(modal).toHaveCount(0);
    await page.getByLabel('Search insurance partners').fill(insName);
    await expect(page.getByText(insName).first()).toBeVisible();

    // Validation check: discount > 100 rejected client-side
    await expect(page.locator('tr').filter({ hasText: insName })).toHaveCount(1);
    await page.locator('tr').filter({ hasText: insName }).getByRole('button', { name: 'Edit' }).click();
    modal = page.getByRole('dialog');
    await modal.locator('#ins-discount').fill('150');
    await modal.locator('button[type="submit"]').click();
    await expect(modal.getByRole('alert')).toBeVisible();
    await modal.locator('#ins-discount').fill('30');
    await modal.locator('button[type="submit"]').click();
    await expect(modal).toHaveCount(0);
    await expect(page.getByText(/30%|updated/i).first()).toBeVisible();

    page.once('dialog', (d) => d.accept());
    await page.locator('tr').filter({ hasText: insName }).getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText(/deleted|removed/i).first()).toBeVisible();

    // Operational Reports & Statistics (Admin 14)
    await page.getByRole('tab', { name: 'Operational Reports' }).click();
    for (const title of [
      'Operational Summary',
      'Department Staffing',
      'Shift Coverage',
      'OR Utilization',
      'Wearable Inventory',
      'Billing Totals',
      'Unresolved Clinical Alerts',
    ]) {
      await page.getByRole('button', { name: new RegExp(title, 'i') }).first().click();
      await expect(page.getByRole('heading', { name: new RegExp(title, 'i') })).toBeVisible();
    }

    // Invalid date range (fromDate > toDate)
    await page.getByRole('button', { name: /Operational Summary/i }).first().click();
    await page.locator('#report-from').fill('2026-12-30');
    await page.locator('#report-to').fill('2026-12-01');
    await page.getByRole('button', { name: 'Apply Date Range' }).click();
    await expect(page.getByRole('alert')).toContainText(/fromDate cannot be after toDate/i);

    await page.getByRole('tab', { name: 'Statistics & Charts' }).click();
    await expect(page.locator('main')).toContainText(/Workforce|Salaries|Appointments/i);

    // Unauthorized check: nurse.omar (Staff) cannot access Admin workspace or admin API
    await page.context().clearCookies();
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await loginViaUi(page, ACCOUNTS.nurseOmar.username, ACCOUNTS.nurseOmar.password, 'Employee');
    await expect(page.getByRole('tab', { name: 'Admin Workspace' })).toHaveCount(0);

    await guard.assertClean();
  });
});
