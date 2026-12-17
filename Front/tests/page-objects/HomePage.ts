import type { Locator, Page } from '@playwright/test';

export class HomePage {
  readonly page: Page;
  readonly bootLoader: Locator;
  readonly doctorsSection: Locator;
  readonly doctorsSkeletonGrid: Locator;
  readonly doctorsGrid: Locator;
  readonly doctorsSlowHint: Locator;
  readonly doctorsStaleBanner: Locator;
  readonly doctorsEmptyState: Locator;
  readonly doctorsErrorFallback: Locator;
  readonly doctorsRetryBtn: Locator;
  readonly statsSection: Locator;
  readonly statsStaleNotice: Locator;
  readonly statsUnavailableNotice: Locator;
  readonly statsRetryBtn: Locator;

  constructor(page: Page) {
    this.page = page;
    this.bootLoader = page.getByTestId('app-boot-loader');
    this.doctorsSection = page.getByTestId('doctors-section');
    this.doctorsSkeletonGrid = page.getByTestId('doctors-skeleton-grid');
    this.doctorsGrid = page.getByTestId('doctors-grid');
    this.doctorsSlowHint = page.getByTestId('doctors-slow-hint');
    this.doctorsStaleBanner = page.getByTestId('doctors-stale-banner');
    this.doctorsEmptyState = page.getByTestId('doctors-empty-state');
    this.doctorsErrorFallback = page.getByTestId('doctors-error-fallback');
    this.doctorsRetryBtn = page.getByTestId('doctors-retry-btn');
    this.statsSection = page.getByTestId('statistics-section');
    this.statsStaleNotice = page.getByTestId('stats-stale-notice');
    this.statsUnavailableNotice = page.getByTestId('stats-unavailable-notice');
    this.statsRetryBtn = page.getByTestId('stats-retry-btn');
  }

  async goto(waitUntil: 'commit' | 'domcontentloaded' | 'load' = 'load'): Promise<void> {
    await this.page.goto('/', { waitUntil });
  }
}
