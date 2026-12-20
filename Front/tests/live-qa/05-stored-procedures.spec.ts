import { expect, test } from '@playwright/test';
import {
  ACCOUNTS,
  attachGuard,
  futureDate,
  loginViaUi,
  uniqueTag,
} from './helpers';

test.describe('Stored Procedures Live Verification (Simple 4–5 & Full Integration)', () => {
  test('Simple SP #4 (sp_UploadTestResult): Staff uploads diagnostic test result and marks order Completed', async ({
    page,
  }) => {
    const guard = attachGuard(page);

    // 1. Doctor creates a fresh appointment & completes consultation with a diagnostic test order (Complex SP #2)
    await loginViaUi(page, ACCOUNTS.drSara.username, ACCOUNTS.drSara.password, 'Employee');
    const wsTab = page.getByRole('tab', { name: 'Doctor Workspace' });
    if (await wsTab.count()) await wsTab.click();

    const reasonTag = uniqueTag('SP4-Lab');
    const apptDate = futureDate(65 + (Date.now() % 40));
    await page.getByRole('button', { name: /\+ Book Follow-Up/i }).click();
    let modal = page.getByRole('dialog');
    await modal.getByPlaceholder(/Patient National ID/i).fill(ACCOUNTS.patientUser.nationalId);
    await modal.locator('input[type="date"]').fill(apptDate);
    await modal.locator('input[type="time"]').fill('10:15');
    await modal.getByPlaceholder(/reason/i).fill(reasonTag);
    await modal.getByRole('button', { name: /Book|Confirm|Save/i }).click();
    await expect(page.getByText(reasonTag).first()).toBeVisible();

    await page.locator('li').filter({ hasText: reasonTag }).first().getByRole('button', { name: /Complete Consultation/i }).click();
    modal = page.getByRole('dialog');
    await modal.getByPlaceholder(/Diagnosis/i).fill(`Dx ${reasonTag}`);
    await modal.getByRole('button', { name: /\+ Add Test Order/i }).click();
    await modal.getByLabel('Test order 1', { exact: true }).selectOption({ index: 1 });
    await modal.getByRole('button', { name: /Complete Consultation/i }).click();
    await expect(page.getByRole('status').first()).toContainText(/completed/i);

    // 2. Staff opens Pending Lab Orders and uploads result (sp_UploadTestResult)
    await page.context().clearCookies();
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await loginViaUi(page, ACCOUNTS.nurseOmar.username, ACCOUNTS.nurseOmar.password, 'Employee');
    await page.getByRole('button', { name: 'Lab Orders' }).click();
    await page.getByPlaceholder(/Filter by Patient ID/i).fill(ACCOUNTS.patientUser.nationalId);
    await page.waitForTimeout(350);

    const uploadBtn = page.getByRole('button', { name: /Upload Result|Enter Result/i }).first();
    await expect(uploadBtn).toBeVisible();
    await uploadBtn.click();
    modal = page.getByRole('dialog');
    await modal.getByPlaceholder(/Result value/i).fill('6.2 x10^9/L');
    await modal.getByPlaceholder(/Result notes/i).fill('Within normal reference range (SP4 verified)');
    await modal.getByRole('button', { name: /Save & Complete/i }).click();
    await expect(page.getByRole('status').first()).toContainText(/uploaded|completed/i);

    await guard.assertClean();
  });

  test('Simple SP #5 (sp_RecordInvoicePayment) & Complex SP #3 (sp_GenerateInsuredPatientInvoice): auto-insured invoice generation + Patient pays with payment method selector', async ({
    page,
  }) => {
    const guard = attachGuard(page);

    // 1. Staff generates an insured invoice via sp_GenerateInsuredPatientInvoice (no date restriction -> picks up completed items)
    await loginViaUi(page, ACCOUNTS.nurseOmar.username, ACCOUNTS.nurseOmar.password, 'Employee');
    await page.getByRole('button', { name: 'Billing & Invoices' }).click();
    await page.getByPlaceholder(/Patient National ID for auto-insured invoice/i).fill(ACCOUNTS.patientUser.nationalId);
    const genResPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/staff/invoices/generate-insured') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: /Generate Insured|Auto-Generate/i }).click();
    const genRes = await genResPromise;
    expect(genRes.status()).toBe(201);
    const genJson = (await genRes.json()) as { data?: { invoiceId?: string }; invoiceId?: string };
    const createdInvoiceId = genJson.data?.invoiceId ?? genJson.invoiceId ?? '';
    expect(createdInvoiceId).toBeTruthy();

    await expect(page.getByRole('status').first()).toContainText(createdInvoiceId);

    // 2. Patient views itemized invoice & pays it directly via sp_RecordInvoicePayment with Bank Transfer / Card
    await page.context().clearCookies();
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await loginViaUi(page, ACCOUNTS.patientUser.username, ACCOUNTS.patientUser.password, 'Patient');
    await page.getByRole('button', { name: /^Invoices/i }).first().click();
    await page.getByText(createdInvoiceId).first().click();
    const modal = page.getByRole('dialog');
    await expect(modal).toBeVisible();
    await expect(modal).toContainText(/Subtotal/i);
    await expect(modal).toContainText(/Discount|Insurance/i);

    const methodSelect = modal.locator('select').first();
    if (await methodSelect.count()) {
      await methodSelect.selectOption('Card');
    }
    const payResPromise = page.waitForResponse(
      (res) => res.url().includes(`/api/v1/patient/invoices/${createdInvoiceId}/pay`) && res.request().method() === 'POST',
    );
    await modal.getByRole('button', { name: /Pay/i }).first().click();
    const payRes = await payResPromise;
    expect(payRes.status()).toBe(200);
    await expect(modal).toContainText(/Paid/i);

    await guard.assertClean();
  });
});
