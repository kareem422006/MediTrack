---
doc_id: LOADING-03
title: Pre-Hydration Boot Loader, Skeletons & Resilient Fallbacks
version: 1.0.0
status: draft
owners:
  - Agent-01
source_paths:
  - index.html
  - src/bootstrap/dismissBootLoader.ts
  - src/styles/skeletons.css
  - src/components/Skeleton.tsx
  - src/features/doctors/doctorsApi.ts
  - src/features/doctors/DoctorCard.tsx
  - src/features/doctors/DoctorCardSkeleton.tsx
  - src/features/doctors/DoctorsSection.tsx
  - src/features/doctors/index.ts
  - src/features/stats/formatSafeStat.ts
  - src/features/stats/statsApi.ts
  - src/features/stats/StatisticsSection.tsx
  - src/features/stats/index.ts
  - src/lib/telemetry.ts
  - src/components/SectionErrorBoundary.tsx
test_paths:
  - tests/specs/01-boot-loader.spec.ts
  - tests/specs/02-doctors-resilience.spec.ts
  - tests/specs/03-statistics-resilience.spec.ts
  - src/features/stats/formatSafeStat.test.ts
  - src/features/doctors/doctorsApi.test.ts
  - src/components/SectionErrorBoundary.test.tsx
requirements:
  - REQ-BOOT-001
  - REQ-BOOT-002
  - REQ-BOOT-003
  - REQ-BOOT-004
  - REQ-DOC-001
  - REQ-DOC-002
  - REQ-DOC-003
  - REQ-DOC-004
  - REQ-DOC-005
  - REQ-STAT-001
  - REQ-STAT-002
  - REQ-STAT-003
  - REQ-STAT-004
---

# 03 — Loading, Skeletons & Resilient Fallbacks

## Pre-Hydration Boot Loader (`REQ-BOOT-001`..`004`)
- Inline critical CSS + 56px dual-arc SVG in `index.html` (`#app-boot-loader`, `role="status"`, `aria-live="polite"`, `aria-busy="true"`, `data-testid="app-boot-loader"`).
- Reduced-motion CSS targets both `.boot-spinner-arc` and `.boot-svg` (per `AGENT_PLAN.md` S3), disabling rotation and using a gentle 1.8s opacity pulse.
- 12s watchdog (`window.__BOOT_WATCHDOG__`) reveals `"Taking longer than expected."` + Reload button; `<noscript>` hides the spinner.
- `dismissBootLoader()` clears the watchdog, waits two `requestAnimationFrame`s, sets `data-state="exiting"` and `aria-busy="false"`, and detaches after 240ms fade (immediate on reduced motion).

## Doctors & Statistics Fallbacks (`REQ-DOC-001`..`005`, `REQ-STAT-001`..`004`)
- **Doctors 5-state FSM:** `loading`, `ready`, `empty`, `stale`, `error`, wrapped in `SectionErrorBoundary` (Tier 4).
- **Doctors retries & cache:** 10s `AbortController` timeout, 2 automatic retries on network/5xx (never 4xx), 4s slow hint, 220ms min skeleton, 24h `localStorage` snapshot (`clinical_portal:doctors_snapshot:v1`).
- **Statistics:** 8s timeout, `formatSafeStat` (never shows `NaN`/`undefined`/fake `0`; invalid/null renders `—` + telemetry), 12h snapshot (`clinical_portal:stats_snapshot:v1`).
