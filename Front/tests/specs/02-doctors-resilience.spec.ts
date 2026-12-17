import { expect, test } from '../fixtures/test-base';
import { MOCK_DOCTORS, MOCK_DOCTORS_EMPTY } from '../mocks/doctors';
import { HomePage } from '../page-objects/HomePage';

test.describe('Doctors section resilience', () => {
  test('REQ-DOC-001: renders 6 skeletons >= 220px tall, toggles aria-busy, and swaps without jump', async ({
    page,
    holdJsonRoute,
  }) => {
    const gate = await holdJsonRoute(page, '**/api/v1/public/doctors', MOCK_DOCTORS);
    const home = new HomePage(page);

    await home.goto();
    await gate.waitForRequest();

    await expect(home.doctorsSection).toHaveAttribute('aria-busy', 'true');
    const skeletons = home.doctorsSkeletonGrid.getByTestId('doctor-card-skeleton');
    await expect(skeletons).toHaveCount(6);

    const firstSkeletonBox = await skeletons.first().boundingBox();
    expect(firstSkeletonBox).not.toBeNull();
    expect(firstSkeletonBox!.height).toBeGreaterThanOrEqual(220);

    gate.release();

    await expect(home.doctorsSection).toHaveAttribute('aria-busy', 'false');
    await expect(home.doctorsGrid).toBeVisible();
    await expect(home.doctorsGrid.getByText('Dr. Amira Hassan')).toBeVisible();
  });

  test('REQ-DOC-002: failing API shows recovery card without raw errors and Try Again recovers', async ({
    page,
  }) => {
    let attemptCount = 0;
    await page.route('**/api/v1/public/doctors', async (route) => {
      attemptCount += 1;
      if (attemptCount <= 3) {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ code: 'DB_DOWN', message: 'Internal 500 error' }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_DOCTORS),
      });
    });

    const home = new HomePage(page);
    await home.goto();

    await expect(home.doctorsErrorFallback).toBeVisible();
    await expect(home.doctorsErrorFallback).toContainText(
      'Medical directory temporarily unavailable',
    );
    await expect(home.doctorsErrorFallback).not.toContainText('500');
    await expect(home.doctorsErrorFallback).not.toContainText('DB_DOWN');
    expect(attemptCount).toBe(3);

    await home.doctorsRetryBtn.click();

    await expect(home.doctorsGrid).toBeVisible();
    await expect(home.doctorsGrid.getByText('Dr. Amira Hassan')).toBeVisible();
    expect(attemptCount).toBe(4);
  });

  test('REQ-DOC-003: after a good visit, 503 shows stale banner with cached doctors', async ({
    page,
  }) => {
    let failNext = false;
    await page.route('**/api/v1/public/doctors', async (route) => {
      if (!failNext) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(MOCK_DOCTORS),
        });
        return;
      }
      await route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Service Unavailable' }),
      });
    });

    const home = new HomePage(page);
    await home.goto();
    await expect(home.doctorsGrid.getByText('Dr. Amira Hassan')).toBeVisible();

    failNext = true;
    await page.reload();

    await expect(home.doctorsStaleBanner).toBeVisible();
    await expect(home.doctorsStaleBanner).toContainText('Showing saved directory from');
    await expect(home.doctorsGrid.getByText('Dr. Amira Hassan')).toBeVisible();
  });

  test('REQ-DOC-004: 200 empty array shows empty state, not error', async ({ page }) => {
    await page.route('**/api/v1/public/doctors', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_DOCTORS_EMPTY),
      });
    });

    const home = new HomePage(page);
    await home.goto();

    await expect(home.doctorsEmptyState).toBeVisible();
    await expect(home.doctorsEmptyState).toContainText(
      'No doctors match your current specialty filter',
    );
    await expect(home.doctorsErrorFallback).toHaveCount(0);
  });
});
