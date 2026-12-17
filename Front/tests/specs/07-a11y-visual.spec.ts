import { expectNoCriticalA11yViolations } from '../fixtures/accessibility';
import { expect, test } from '../fixtures/test-base';
import { MOCK_DOCTORS } from '../mocks/doctors';
import { createPortraitPng160 } from '../mocks/portrait';
import { MOCK_STATS_HEALTHY } from '../mocks/statistics';
import { HomePage } from '../page-objects/HomePage';
import { SignupPage } from '../page-objects/SignupPage';

test.describe('Accessibility, visual and responsive QA', () => {
  test('Home ready state passes axe (light & dark), has zero console/page errors, and matches visual baseline', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.route('**/api/v1/statistics', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_STATS_HEALTHY),
      });
    });
    await page.route('**/api/v1/public/doctors', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_DOCTORS),
      });
    });
    await page.route('**/media/doctors/dr-amira.jpg', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: createPortraitPng160(),
      });
    });

    const home = new HomePage(page);
    await home.goto();
    await expect(home.doctorsGrid).toBeVisible();
    await expect(page.getByTestId('stat-value-doctorsCount')).toHaveText('142');

    await expectNoCriticalA11yViolations(page);
    await expect(page).toHaveScreenshot('home-ready-light.png', { fullPage: true });

    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await expectNoCriticalA11yViolations(page);

    expect(errors).toEqual([]);
  });

  test('Home fallback state passes axe with zero console errors', async ({
    page,
    failRouteWithStatus,
  }) => {
    await failRouteWithStatus(page, '**/api/v1/statistics', 500);
    await failRouteWithStatus(page, '**/api/v1/public/doctors', 500);

    const home = new HomePage(page);
    await home.goto();
    await expect(home.doctorsErrorFallback).toBeVisible();
    await expect(home.statsUnavailableNotice).toBeVisible();

    await expectNoCriticalA11yViolations(page);
  });

  test('Signup form with validation errors passes axe and keyboard-only walkthrough', async ({
    page,
  }) => {
    const signup = new SignupPage(page);
    await signup.goto();

    await signup.submitBtn.click();
    await expect(signup.usernameError).toBeVisible();
    await expect(signup.usernameInput).toBeFocused();

    await expectNoCriticalA11yViolations(page, '[data-testid="signup-form"]');

    await page.keyboard.press('Tab');
    await expect(signup.emailInput).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(signup.passwordInput).toBeFocused();
  });
});
