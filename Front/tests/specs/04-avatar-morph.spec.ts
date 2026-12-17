import { expect, test } from '../fixtures/test-base';
import { MOCK_DOCTORS } from '../mocks/doctors';
import { createPortraitPng160 } from '../mocks/portrait';

test.describe('Progressive avatar morphing', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/v1/public/doctors', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_DOCTORS),
      });
    });
  });
  test('REQ-AVT-001: SVG placeholder is visible while image request is held', async ({
    page,
    holdImageRoute,
  }) => {
    const gate = await holdImageRoute(
      page,
      '**/media/doctors/dr-amira.jpg',
      createPortraitPng160(),
    );

    await page.goto('/');
    const avatar = page.getByTestId('doctor-avatar-dr-amira');
    await expect(avatar).toHaveAttribute('data-phase', 'placeholder');
    await expect(avatar.locator('.progressive-avatar__svg')).toHaveCSS('opacity', '1');

    gate.release();
  });

  test('REQ-AVT-002: morphs to loaded on decode with transition enabled on first load', async ({
    page,
    holdImageRoute,
  }) => {
    const gate = await holdImageRoute(
      page,
      '**/media/doctors/dr-amira.jpg',
      createPortraitPng160(),
    );

    await page.goto('/');
    const avatar = page.getByTestId('doctor-avatar-dr-amira');
    await expect(avatar).toHaveAttribute('data-phase', 'placeholder');
    await expect(avatar).toHaveAttribute('data-instant', 'false');

    gate.release();

    await expect(avatar).toHaveAttribute('data-phase', 'loaded');
    await expect(avatar.locator('.progressive-avatar__img')).toHaveCSS('opacity', '1');
    await expect(avatar.locator('.progressive-avatar__svg')).toHaveCSS('opacity', '0');

    const naturalWidth = await avatar
      .locator('.progressive-avatar__img')
      .evaluate((img: HTMLImageElement) => img.naturalWidth);
    expect(naturalWidth).toBeGreaterThan(0);
  });

  test('REQ-AVT-003: 404 image falls back to SVG and unmounts <img>', async ({ page }) => {
    await page.route('**/media/doctors/dr-amira.jpg', async (route) => {
      await route.fulfill({ status: 404, body: 'Not Found' });
    });

    await page.goto('/');
    const avatar = page.getByTestId('doctor-avatar-dr-amira');

    await expect(avatar).toHaveAttribute('data-phase', 'fallback');
    await expect(avatar.locator('img')).toHaveCount(0);
    await expect(avatar.locator('.progressive-avatar__svg')).toHaveCSS('opacity', '1');
  });
});
