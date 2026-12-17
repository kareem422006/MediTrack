---
doc_id: FORMS-05
title: Forms, Validation & Password Checklist
version: 1.0.0
status: draft
owners:
  - Agent-01
source_paths:
  - src/components/forms/PasswordChecklist.tsx
  - src/components/forms/passwordRules.ts
  - src/components/forms/PasswordChecklist.css
  - src/features/auth/SignupForm.tsx
  - src/features/auth/LoginForm.tsx
test_paths:
  - src/components/forms/PasswordChecklist.test.tsx
  - tests/specs/05-forms-validation.spec.ts
requirements:
  - REQ-FRM-001
  - REQ-FRM-002
  - REQ-FRM-003
  - REQ-FRM-004
  - REQ-FRM-005
  - REQ-FRM-006
---

# 05 — Forms, Validation & Password Checklist

## Password Checklist (`REQ-FRM-003`, `REQ-FRM-004`)
- Five rules (`minLength`, `uppercase`, `lowercase`, `number`, `special`) evaluated by `evaluatePasswordRules` without trimming passwords.
- No visible heading or label above `#password-checklist`.
- 16px indicator circles (`#CBD5E1` unmet, `#16A34A` / `#22C55E` met with 180ms check pop-in, 120ms under reduced motion; red unmet state only after submit).

## Signup & Login Forms (`REQ-FRM-001`, `REQ-FRM-002`, `REQ-FRM-005`, `REQ-FRM-006`)
- `noValidate` forms; trim username/email; focus first invalid field on submit; clear field error on typing; disable submit button immediately on submit to prevent double-POST.
- Signup handles `409` field conflicts (`username` / `email`), preserves entered values, renders `"Sign in instead"` **outside** `error-email` (K5), and shows dedicated `429` / `5xx` / offline messages.
- Login uses no password checklist and always displays `"Invalid username or password"` on auth failure.
