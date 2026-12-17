import { expect, test } from '../fixtures/test-base';
import { HomePage } from '../page-objects/HomePage';

test.describe('Pre-hydration boot loader', () => {
  test('REQ-BOOT-001: loader is visible before JS loads with SVG >= 48px', async ({ page }) => {
    let releaseBundle!: () => void;
    const bundleGate = new Promise<void>((resolve) => {
      releaseBundle = resolve;
    });

    await page.route(/\/assets\/.*\.js$/, async (route) => {
      await bundleGate;
      await route.continue();
    });

    const home = new HomePage(page);
    await home.goto('commit');

    await expect(home.bootLoader).toBeVisible();
    await expect(home.bootLoader).toHaveAttribute('aria-busy', 'true');

    const svgBox = await home.bootLoader.locator('.boot-svg').boundingBox();
    expect(svgBox).not.toBeNull();
    expect(svgBox!.width).toBeGreaterThanOrEqual(48);
    expect(svgBox!.height).toBeGreaterThanOrEqual(48);

    releaseBundle();
    await expect(home.bootLoader).toHaveCount(0);
  });

  test('REQ-BOOT-002: loader detaches cleanly after hydration with CLS <= 0.05', async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { __CLS__?: number }).__CLS__ = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const shift = entry as PerformanceEntry & { hadRecentInput?: boolean; value?: number };
          if (!shift.hadRecentInput && typeof shift.value === 'number') {
            (window as unknown as { __CLS__: number }).__CLS__ += shift.value;
          }
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });

    const home = new HomePage(page);
    await home.goto('load');

    await expect(home.bootLoader).toHaveCount(0);
    const cls = await page.evaluate(() => (window as unknown as { __CLS__?: number }).__CLS__ ?? 0);
    expect(cls).toBeLessThanOrEqual(0.05);
  });

  test('REQ-BOOT-003: hung bundle shows Reload recovery after 12s', async ({ page }) => {
    await page.clock.install();
    await page.route(/\/assets\/.*\.js$/, async () => {
      // Intentionally hold module bundle to simulate stalled network
    });

    const home = new HomePage(page);
    await home.goto('commit');
    await expect(home.bootLoader).toBeVisible();

    await page.clock.fastForward(12_000);

    await expect(home.bootLoader.getByText('Taking longer than expected.')).toBeVisible();
    await expect(home.bootLoader.getByRole('button', { name: 'Reload' })).toBeVisible();
  });

  test('REQ-BOOT-004: reduced motion disables .boot-svg rotation animation', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.route(/\/assets\/.*\.js$/, async () => {
      // Hold bundle so we can inspect the pre-hydration SVG
    });

    const home = new HomePage(page);
    await home.goto('commit');
    await expect(home.bootLoader).toBeVisible();

    const animName = await home.bootLoader
      .locator('.boot-svg')
      .evaluate((el) => getComputedStyle(el).animationName);
    expect(animName).toBe('none');

    const arcAnim = await home.bootLoader
      .locator('.boot-spinner-arc')
      .evaluate((el) => getComputedStyle(el).animationName);
    expect(arcAnim).toBe('boot-pulse');
  });
});
