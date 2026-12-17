import { expect, test } from '../fixtures/test-base';
import {
  MOCK_STATS_HEALTHY,
  MOCK_STATS_PARTIAL,
  MOCK_STATS_POISONED,
} from '../mocks/statistics';
import { HomePage } from '../page-objects/HomePage';

test.describe('Statistics section resilience', () => {
  test('REQ-STAT-001: renders skeletons while pending then formats healthy metrics', async ({
    page,
    holdJsonRoute,
  }) => {
    const gate = await holdJsonRoute(
      page,
      '**/api/v1/statistics',
      MOCK_STATS_HEALTHY,
    );
    const home = new HomePage(page);

    await home.goto();
    await gate.waitForRequest();

    await expect(page.getByTestId('stat-skeleton-doctorsCount')).toBeVisible();
    await expect(page.getByTestId('stat-skeleton-patientsServed')).toBeVisible();
    await expect(page.getByTestId('stat-skeleton-satisfactionRate')).toBeVisible();
    await expect(page.getByTestId('stat-skeleton-avgWaitMinutes')).toBeVisible();

    gate.release();

    await expect(page.getByTestId('stat-value-doctorsCount')).toHaveText('142');
    await expect(page.getByTestId('stat-value-patientsServed')).toHaveText('18,450+');
    await expect(page.getByTestId('stat-value-satisfactionRate')).toHaveText('98.6%');
    await expect(page.getByTestId('stat-value-avgWaitMinutes')).toHaveText('14 min');
  });

  test('REQ-STAT-002: 500 outage shows 4 em-dashes with no fake zeros, NaN, or undefined', async ({
    page,
    failRouteWithStatus,
  }) => {
    await failRouteWithStatus(page, '**/api/v1/statistics', 500);
    const home = new HomePage(page);

    await home.goto();

    await expect(home.statsUnavailableNotice).toBeVisible();
    await expect(home.statsUnavailableNotice).toContainText(
      'Live statistics temporarily unavailable.',
    );

    for (const key of [
      'doctorsCount',
      'patientsServed',
      'satisfactionRate',
      'avgWaitMinutes',
    ]) {
      const valueEl = page.getByTestId(`stat-value-${key}`);
      await expect(valueEl).toContainText('—');
      await expect(valueEl).not.toContainText('0');
      await expect(valueEl).not.toContainText('NaN');
      await expect(valueEl).not.toContainText('undefined');
    }
  });

  test('REQ-STAT-003: null or corrupt field shows em-dash while other metrics stay intact', async ({
    page,
  }) => {
    await page.route('**/api/v1/statistics', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_STATS_PARTIAL),
      });
    });

    const home = new HomePage(page);
    await home.goto();

    await expect(page.getByTestId('stat-value-doctorsCount')).toHaveText('142');
    await expect(page.getByTestId('stat-value-patientsServed')).toHaveText('18,450+');
    await expect(page.getByTestId('stat-value-satisfactionRate')).toContainText('—');
    await expect(page.getByTestId('stat-value-avgWaitMinutes')).toHaveText('14 min');

    await page.route('**/api/v1/statistics', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_STATS_POISONED),
      });
    });

    await page.reload();

    await expect(page.getByTestId('stat-value-doctorsCount')).toContainText('—');
    await expect(page.getByTestId('stat-value-doctorsCount')).not.toContainText('NaN');
    await expect(page.getByTestId('stat-value-patientsServed')).toHaveText('18,450+');
  });

  test('REQ-STAT-004: failure with cache shows saved values and Retry refetches', async ({
    page,
  }) => {
    let shouldFail = false;
    await page.route('**/api/v1/statistics', async (route) => {
      if (shouldFail) {
        await route.fulfill({ status: 500, body: 'Error' });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(MOCK_STATS_HEALTHY),
      });
    });

    const home = new HomePage(page);
    await home.goto();
    await expect(page.getByTestId('stat-value-doctorsCount')).toHaveText('142');

    shouldFail = true;
    await page.reload();

    await expect(home.statsStaleNotice).toBeVisible();
    await expect(home.statsStaleNotice).toContainText('Showing saved metrics from');
    await expect(page.getByTestId('stat-value-doctorsCount')).toHaveText('142');

    shouldFail = false;
    await home.statsRetryBtn.click();

    await expect(home.statsStaleNotice).toHaveCount(0);
    await expect(page.getByTestId('stat-value-doctorsCount')).toHaveText('142');
  });
});
