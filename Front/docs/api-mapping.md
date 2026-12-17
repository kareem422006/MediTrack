---
doc_id: API-MAP-01
title: Spec-to-Swagger API Mapping & Discrepancy Log
version: 1.0.0
status: draft
owners:
  - Agent-01
source_paths:
  - swagger.json
  - PROJECT_DOCS.md
  - AGENT_PLAN.md
test_paths: []
requirements:
  - REQ-DOC-001
  - REQ-DOC-002
  - REQ-DOC-003
  - REQ-DOC-004
  - REQ-STAT-001
  - REQ-STAT-002
  - REQ-STAT-003
  - REQ-STAT-004
  - REQ-FRM-001
  - REQ-FRM-002
  - REQ-FRM-005
  - REQ-SEO-001
  - REQ-SEO-003
---

# API Mapping & Spec Discrepancies

Backend base address (Development): `https://localhost:7190`

> **Rule (`AGENT_PLAN.md` §0.1):** `swagger.json` wins for API paths, field names, status codes, and payload shapes; the spec wins for UX behaviour.

## 1. Endpoint Mapping Summary

| UI Need | Spec Assumption | Real Backend (`swagger.json` / `PROJECT_DOCS.md`) | Auth | Status |
|---|---|---|---|---|
| Doctors list | `GET /api/v1/doctors` → `{ doctors: [...] }` | `GET /api/v1/public/doctors` → `PublicDoctorDto[]` | `AllowAnonymous` | Mapped (shape & path differ) |
| Doctor specialties | — | `GET /api/v1/public/specialties` → `PublicSpecialtyDto[]` | `AllowAnonymous` | Available |
| Doctor departments | — | `GET /api/v1/public/departments` → `PublicDepartmentDto[]` | `AllowAnonymous` | Available |
| Doctor avatar | Static `/media/doctors/{id}.jpg` | `GET /api/v1/profile-picture/{nationalId}` (JPEG bytes; `404` if none) | `Authorize` (JWT Bearer) | Gap for public unauthenticated home page |
| Public statistics | `GET /api/v1/statistics` → `{ doctorsCount, patientsServed, satisfactionRate, avgWaitMinutes, capturedAt? }` | **None.** Only Admin-only `/api/v1/admin/statistics/*` and `/api/v1/reports/*` exist | `Admin` only | **Gap** (no anonymous stats endpoint; `satisfactionRate` & `avgWaitMinutes` not in backend) |
| Patient signup | `POST /api/v1/auth/signup` (`username`, `email`, `password`) → `201`, `409` `{ conflicts }` | `POST /api/v1/auth/signup` (`SignupRequest` with 10 required fields) → `200 { message }` | `AllowAnonymous` | Mapped (extra required fields; `409 conflicts[]` & `429` unconfirmed in swagger) |
| Login | `POST /api/v1/auth/login` | `POST /api/v1/auth/login` (`{ identifier, password, loginAs }`) → `200 { accessToken, accessExpiresAt }` + `refreshToken` cookie | `AllowAnonymous` | Mapped |
| Sitemap doctor slugs | `GET /api/v1/doctors/sitemap-index` → `{ doctors: [{ slug, updatedAt }] }` | **None.** Nearest: `GET /api/v1/public/doctors` (`nationalId`, `fullName`, `specialization`) | `AllowAnonymous` | **Gap** (no `slug` or `updatedAt` fields) |

## 2. Spec Internal Inconsistencies (`AGENT_PLAN.md` Appendix B)

- **S1:** Checklist circle pop-in timing: use **180ms** (within sub-350ms rule).
- **S2:** Doctors FSM: implement **5 states** (`loading`, `ready`, `empty`, `stale`, `error`); Tier 4 is the `SectionErrorBoundary`.
- **S3:** Boot reduced-motion CSS: apply both `.boot-spinner-arc` and `.boot-svg` classes and document in `docs/03-loading-and-fallbacks.md`.
- **S4:** Password-circle reduced-motion transition: use **120ms**.
- **S5:** Known sample code issues **K1–K8** in `AGENT_PLAN.md` §1.2 are mandatory fixes.

## 3. Open Questions / Gaps for User

1. **K8 — Clinic scheduling-desk phone & production domain:** Not provisioned yet (user approved keeping placeholders until production values exist). Local backend runs at `https://localhost:7190` (proxied via `vite.config.ts` `/api`), with test credentials in `TestAccounts.md` / `accounts.md`.
2. **Public Statistics (`GET /api/v1/statistics`):** The backend has no anonymous statistics endpoint and does not compute `satisfactionRate` or `avgWaitMinutes`. Frontend degrades gracefully to the unavailable notice + Retry when unauthenticated.
3. **Signup `409` & `429`:** `POST /api/v1/auth/signup` requires `nationalId`, `firstName`, `lastName`, `gender`, `birthDate`, `street`, `city`, `governorate` in `swagger.json`; next step when wiring full patient registration is adding those fields or a multi-step flow.
