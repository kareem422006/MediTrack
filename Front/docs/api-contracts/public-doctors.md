---
doc_id: API-CONTRACT-DOCTORS
title: Public Doctors & Profile Picture Contract
version: 1.0.0
status: draft
owners:
  - Agent-01
source_paths:
  - swagger.json
  - PROJECT_DOCS.md
test_paths: []
requirements:
  - REQ-DOC-001
  - REQ-DOC-002
  - REQ-DOC-003
  - REQ-DOC-004
---

# Contract: Public Doctors Directory

## `GET /api/v1/public/doctors`
- **Auth:** `AllowAnonymous`
- **Query Parameters (all optional):**
  - `specialization` (`string`)
  - `deptId` (`int32`)
  - `departmentName` (`string`)
  - `minFee` (`int32`)
  - `maxFee` (`int32`)
  - `search` (`string`)
- **Success (`200 OK`):** JSON array `PublicDoctorDto[]`:
  - `nationalId: string`
  - `fullName: string`
  - `specialization: string`
  - `consultationFee: number`
  - `deptId: number | null`
  - `deptName: string | null`
  - `building: number | null`
  - `floor: number | null`
  - `departmentPhone: string | null`
  - `hasCustomPicture: boolean`
- **Error Responses:**
  - `400 Bad Request` (e.g., `minFee > maxFee`)
  - `5xx` / network error → handled by frontend retry + 24h `localStorage` snapshot + recovery card.

## `GET /api/v1/profile-picture/{nationalId}`
- **Auth:** `Authorize` (`Patient`, `Staff`, `Doctor`, `Admin`). Note: unauthenticated visitors cannot send a Bearer token, so public cards fall back to the default avatar unless authenticated.
- **Success (`200 OK`):** JPEG binary (`image/jpeg`) with `Cache-Control: private, no-cache`.
- **Errors:** `401`, `403`, `404` (no custom picture → render default SVG).
