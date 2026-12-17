import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/**
 * Runs a WCAG 2.2 AA axe scan and fails on any critical or serious violations.
 */
export async function expectNoCriticalA11yViolations(
  page: Page,
  includeSelector?: string,
): Promise<void> {
  let builder = new AxeBuilder({ page }).withTags([
    'wcag2a',
    'wcag2aa',
    'wcag21a',
    'wcag21aa',
    'wcag22aa',
  ]);

  if (includeSelector) {
    builder = builder.include(includeSelector);
  }

  const results = await builder.analyze();
  const blocking = results.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  );

  expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
}
