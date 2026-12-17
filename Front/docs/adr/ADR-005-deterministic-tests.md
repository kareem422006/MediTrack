# ADR-005: Deterministic Playwright Network Gates

- **Status:** Accepted
- **Context:** Time-based `waitForTimeout()` calls cause flaky E2E tests, and `waitUntil: 'domcontentloaded'` hangs when module scripts are held (K1).
- **Decision:** Use manual Promise barriers (`holdJsonRoute`, `holdImageRoute`, `failRouteWithStatus`) in `tests/fixtures/test-base.ts`, Playwright's fake clock for the 12s watchdog, and `waitUntil: 'commit'` for boot-loader tests.
- **Consequences:** Fast, deterministic E2E suites across all 5 browser projects with `< 0.5%` target flake rate.
