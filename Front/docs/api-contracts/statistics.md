---
doc_id: API-CONTRACT-STATS
title: Statistics & Reports Contract
version: 1.0.0
status: draft
owners:
  - Agent-01
source_paths:
  - swagger.json
  - PROJECT_DOCS.md
test_paths: []
requirements:
  - REQ-STAT-001
  - REQ-STAT-002
  - REQ-STAT-003
  - REQ-STAT-004
---

# Contract: Statistics

## Spec Target vs. Real Backend
- **Spec expects:** `GET /api/v1/statistics` (anonymous) → `{ doctorsCount, patientsServed, satisfactionRate, avgWaitMinutes, capturedAt? }`.
- **Real backend:** No anonymous `/api/v1/statistics` endpoint exists in `swagger.json`.
- **Available Admin-only endpoints (`[Authorize(Roles = "Admin")]`):**
  - `GET /api/v1/admin/statistics/catalog`
  - `GET /api/v1/admin/statistics/managerial/workforce` (`doctorsCount`, `totalEmployees`, etc.)
  - `GET /api/v1/admin/statistics/managerial/patients` (`totalPatients`, etc.)
  - `GET /api/v1/admin/statistics/managerial/appointments` (`completionRatePct`, etc.)
  - `GET /api/v1/reports/operational-summary?fromDate=&toDate=`
- **Frontend handling:**
  - Keep the resilient `formatSafeStat` + 4-tile UI and `12h` snapshot fallback (`clinical_portal:stats_snapshot:v1`).
  - Playwright specs (`03-statistics-resilience.spec.ts`) can intercept `/api/v1/statistics` cleanly, while live unauthenticated mode gracefully degrades to the unavailable notice + Retry if `/api/v1/statistics` returns `404`/`5xx`.
