---
doc_id: QA-07
title: Deterministic Playwright & Accessibility Testing
version: 1.0.0
status: draft
owners:
  - Agent-01
source_paths:
  - tests/playwright.config.ts
  - tests/fixtures/test-base.ts
  - tests/fixtures/accessibility.ts
test_paths:
  - tests/specs/01-boot-loader.spec.ts
  - tests/specs/02-doctors-resilience.spec.ts
  - tests/specs/03-statistics-resilience.spec.ts
  - tests/specs/04-avatar-morph.spec.ts
  - tests/specs/05-forms-validation.spec.ts
  - tests/specs/06-sitemap-seo.spec.ts
  - tests/specs/07-a11y-visual.spec.ts
requirements: []
---

# 07 — Deterministic Playwright & Accessibility Testing

- Config (`tests/playwright.config.ts`): 5 projects (`chromium-desktop`, `firefox-desktop`, `webkit-desktop`, `mobile-chrome`, `mobile-safari`), `testDir: './specs'`, `fullyParallel: true`, `webServer` on `127.0.0.1:4173`.
- Deterministic network gates (`holdJsonRoute`, `holdImageRoute`, `failRouteWithStatus`) use manual Promise barriers — **never** `waitForTimeout()`.
- Boot-loader tests navigate with `waitUntil: 'commit'` (K1) so held module scripts do not stall `domcontentloaded`.
- Accessibility checks via `@axe-core/playwright` enforce 0 critical/serious violations across light/dark and responsive breakpoints.
