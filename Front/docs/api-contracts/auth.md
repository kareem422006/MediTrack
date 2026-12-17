---
doc_id: API-CONTRACT-AUTH
title: Auth Signup & Login Contract
version: 1.0.0
status: draft
owners:
  - Agent-01
source_paths:
  - swagger.json
  - PROJECT_DOCS.md
test_paths: []
requirements:
  - REQ-FRM-001
  - REQ-FRM-002
  - REQ-FRM-003
  - REQ-FRM-004
  - REQ-FRM-005
  - REQ-FRM-006
---

# Contract: Authentication (`AuthController`)

## `POST /api/v1/auth/signup`
- **Auth:** `AllowAnonymous`
- **Request (`SignupRequest`):**
  - Required: `nationalId` (`^\d+$`, max 20), `email` (email, max 100), `password` (min 8, max 100), `firstName` (max 40), `lastName` (max 40), `gender` (max 10), `birthDate` (`YYYY-MM-DD`), `street` (max 150), `city` (max 80), `governorate` (max 40).
  - Optional: `username` (`^[A-Za-z0-9_.]+$`, 3–30, nullable), `middleName` (max 40), `phoneNumbers` (`string[]`), `patient` (`PatientDetails`).
- **Success:** `200 OK` `{ message: string }` (spec mentions `201`; accept `200` or `201`).
- **Errors:**
  - `400 Bad Request` (validation errors)
  - `409 Conflict` (spec expects `{ code: "UNIQUE_CONSTRAINT_VIOLATION", message, conflicts: [{ field: "username"|"email", code, message }] }` — verify against live backend)
  - `429 Too Many Requests` (rate limit — verify against live backend)

## `POST /api/v1/auth/login`
- **Auth:** `AllowAnonymous`
- **Request (`LoginRequest`):**
  - `identifier: string` (`@username`, digits-only `NationalId`, or email containing `@`)
  - `password: string`
  - `loginAs: "Patient" | "Employee"`
- **Success (`200 OK`):** `{ accessToken: string, accessExpiresAt: string }` + `refreshToken` HttpOnly cookie.
- **Errors:** `400` / `401` → UI always displays generic `"Invalid username or password"`.
