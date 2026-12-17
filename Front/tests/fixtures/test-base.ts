/* eslint-disable no-empty-pattern, react-hooks/rules-of-hooks */
import { test as base, type Page, type Route } from '@playwright/test';

export interface RouteGate {
  release: () => void;
  waitForRequest: () => Promise<void>;
}

/**
 * Holds matching JSON requests behind a manual Promise barrier until `release()` is called.
 */
export async function holdJsonRoute(
  page: Page,
  urlPattern: string | RegExp,
  payload: unknown,
  status = 200,
): Promise<RouteGate> {
  let releaseGate!: () => void;
  const gatePromise = new Promise<void>((resolve) => {
    releaseGate = resolve;
  });

  let markRequested!: () => void;
  const requestedPromise = new Promise<void>((resolve) => {
    markRequested = resolve;
  });

  await page.route(urlPattern, async (route: Route) => {
    markRequested();
    await gatePromise;
    await route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify(payload),
    });
  });

  return {
    release: () => releaseGate(),
    waitForRequest: () => requestedPromise,
  };
}

/**
 * Holds matching image requests behind a manual Promise barrier until `release()` is called.
 */
export async function holdImageRoute(
  page: Page,
  urlPattern: string | RegExp,
  imageBody: Buffer,
  contentType = 'image/png',
  status = 200,
): Promise<RouteGate> {
  let releaseGate!: () => void;
  const gatePromise = new Promise<void>((resolve) => {
    releaseGate = resolve;
  });

  let markRequested!: () => void;
  const requestedPromise = new Promise<void>((resolve) => {
    markRequested = resolve;
  });

  await page.route(urlPattern, async (route: Route) => {
    markRequested();
    await gatePromise;
    await route.fulfill({
      status,
      contentType,
      body: imageBody,
    });
  });

  return {
    release: () => releaseGate(),
    waitForRequest: () => requestedPromise,
  };
}

/**
 * Fails matching routes with a deterministic HTTP status and optional JSON body.
 */
export async function failRouteWithStatus(
  page: Page,
  urlPattern: string | RegExp,
  status = 500,
  body: unknown = { code: 'INTERNAL_ERROR', message: 'Server error' },
): Promise<void> {
  await page.route(urlPattern, async (route: Route) => {
    await route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify(body),
    });
  });
}

export const test = base.extend<{
  holdJsonRoute: typeof holdJsonRoute;
  holdImageRoute: typeof holdImageRoute;
  failRouteWithStatus: typeof failRouteWithStatus;
}>({
  holdJsonRoute: async ({}, use) => {
    await use(holdJsonRoute);
  },
  holdImageRoute: async ({}, use) => {
    await use(holdImageRoute);
  },
  failRouteWithStatus: async ({}, use) => {
    await use(failRouteWithStatus);
  },
});

export { expect } from '@playwright/test';
