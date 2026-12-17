---
doc_id: API-CONTRACT-SITEMAP
title: Sitemap & SEO Data Contract
version: 1.0.0
status: draft
owners:
  - Agent-01
source_paths:
  - swagger.json
  - PROJECT_DOCS.md
test_paths: []
requirements:
  - REQ-SEO-001
  - REQ-SEO-002
  - REQ-SEO-003
---

# Contract: Sitemap Data Sources

## Spec Target vs. Real Backend
- **Spec expects:** `GET /api/v1/doctors/sitemap-index` → `{ doctors: [{ slug, updatedAt }] }`.
- **Real backend:** No `/api/v1/doctors/sitemap-index` endpoint exists.
- **Available public sources:**
  - `GET /api/v1/public/doctors` → `PublicDoctorDto[]` (`nationalId`, `fullName`, `specialization`). Can derive URL-safe slugs matching `^[a-z0-9-]+$` if doctor detail routes exist.
  - `GET /api/v1/public/specialties` → `PublicSpecialtyDto[]` (`specialization`, `doctorsCount` ≥ 1).
- **Fallback:** On 5s timeout or backend failure, keep static public routes (`/`, `/doctors`, `/about`, `/contact`, `/privacy`) and last cached snapshot; return HTTP `200` with `application/xml; charset=utf-8`.
