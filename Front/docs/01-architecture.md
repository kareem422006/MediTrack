---
doc_id: ARCH-01
title: Clinical Portal Frontend Architecture & Inventory
version: 1.0.0
status: draft
owners:
  - Agent-01
source_paths:
  - package.json
  - vite.config.ts
  - index.html
  - tsconfig.app.json
  - src/main.tsx
  - src/App.tsx
test_paths: []
requirements: []
---

# 01 — Architecture & Repository Inventory

## Tech Stack (from `package.json` and `vite.config.ts`)
- **Runtime / Package Manager:** Node `v24.21.0`, npm `12.1.0`
- **Framework:** React `^19.3.1` (`react`, `react-dom`)
- **Language:** TypeScript `~6.0.3` (`tsconfig.app.json` targeting `es2023`, `react-jsx`)
- **Bundler:** Vite `^8.4.3` with `@vitejs/plugin-react` `^6.3.1`
- **Styling:** Tailwind CSS `^4.3.5` and `@tailwindcss/vite` `^4.3.5` installed (not yet enabled in `vite.config.ts`)
- **State / Data Fetching:** `@tanstack/react-query` `^5.108.7` installed (not yet wired)
- **Forms / Validation:** `react-hook-form` `^7.93.0`, `@hookform/resolvers` `^7.0.21`, `zod` `^4.6.7` installed (not yet wired)
- **Router:** None installed yet (SPA starter only)
- **Testing & QA:**
  - Unit: `vitest` `^5.1.2`, `jsdom` `^31.3.0`, `@testing-library/react` `^16.3.3`, `@testing-library/jest-dom` `^8.0.0`, `@testing-library/user-event` `^14.6.15`
  - E2E & Accessibility: `@playwright/test` `^1.66.0`, `@axe-core/playwright` `^4.14.1`
  - Docs Sync: `gray-matter` `^4.0.3` (`npm run verify:docs` -> `node scripts/verify-docs-sync.mjs`)

## Existing Repository Inventory
- **Root files:** `AGENT_PLAN.md`, `SPEC_FULL.md`, `PROJECT_DOCS.md`, `swagger.json`, `TestAccounts.md`, `accounts.md`, `progress.md`, `package.json`, `vite.config.ts`, `index.html`, `eslint.config.js`, `tsconfig*.json`, `.gitignore`, `default-doctor.svg`, `default-user.svg`, `meditrack-logo.svg`.
- **Folders:** `docs/`, `scripts/`, `tests/`, `public/`, `src/`.
- **`src/` contents:** Default Vite React + TypeScript starter (`App.tsx`, `App.css`, `index.css`, `main.tsx`, `assets/hero.png`, `assets/react.svg`, `assets/vite.svg`).
- **Gitignore:** `.gitignore` includes `accounts.md` and `TestAccounts.md`. (`git` CLI was not in PATH during T01; verified directly in `.gitignore`).

## Task Readiness Summary
- **T01–T19 + UI Redesign:** Completed initial `T01–T19` gates, followed by the `8045779.jpg`-inspired UI redesign, multi-route navigation (`/`, `/doctors`, `/departments`, `/about`, `/login`, `/signup`, `/dashboard`), persisted light/dark theme (`meditrack:theme:v1`), Patient dashboard (appointments, prescriptions, invoices with card-only payment modal, health alerts, profile/avatar/password management), and `/api` proxy to `https://localhost:7190`.
- **Next steps:** Re-verify `typecheck`/`lint`/`build` and update Playwright specs & visual baselines for the redesigned UI, then implement full Doctor, Staff, and Admin dashboard workflows.
