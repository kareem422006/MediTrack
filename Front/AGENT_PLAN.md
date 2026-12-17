# AGENT_PLAN.md — Clinical Portal Frontend

Implementation plan for multiple AI agents, built from **DOC-ARCH-2026-V2.0** (Frontend Architecture, Resilience & QA Specification).
Task status lives in `progress.md`. Test accounts live in `accounts.md`.

---

## 0. Rules every agent MUST follow

### 0.1 Sources of truth (in this order)
1. **This file**, then the full specification as plain text: `docs/specs/SPEC_FULL.md` (converted from the original .docx, which also goes in `docs/specs/`). Each task below lists its `SPEC §` sections. **Read those sections before coding**; they hold the exact HTML/CSS/test code. This file wins where they conflict (see Appendix B).
2. **`swagger.json`** (project root): the real backend contract. **Read-only. Never edit it.**
3. **`PROJECT_DOCS.md`** and the files in `/docs`: secondary source of truth. Return to them whenever unsure.
4. `TestAccounts.md` (project root) and `accounts.md`: test credentials.

If the spec and `swagger.json` disagree on a path, field name, status code or payload shape, **swagger.json wins for the API**, the spec wins for **UX behaviour**. Log every difference in `docs/api-mapping.md`. If the backend cannot support a required behaviour (for example field-level 409 conflicts), mark the task **BLOCKED** and ask the user. Never invent an endpoint.

### 0.2 Editing and running commands
- You **edit files yourself**.
- You **do not run commands**. Give the user **PowerShell commands only**, in one `powershell` block, then stop and wait. The user runs them and pastes back the output.
- One block per turn. Number the lines with comments if there is more than one command.
- Use PowerShell syntax: no `&&`, no `export`, use `curl.exe` or `Invoke-RestMethod`, set variables with `$env:NAME = "value"`.
- Keep output short: `... 2>&1 | Select-Object -Last 60`.
- Long-running servers (`npm run dev`, `npm run preview`): tell the user to start them in a **separate window**.
- **Never mark a test as passed until you have seen the pasted output.**

### 0.3 Accounts
1. Look in `accounts.md`, then `TestAccounts.md`.
2. If no suitable account exists, ask the user: *"I need a [role] test account to test [thing]. Please give me the username/email and password."*
3. Save it in `accounts.md` using this format:

```markdown
| Role | Username | Email | Password | Environment | Used for |
|------|----------|-------|----------|-------------|----------|
```
4. Test accounts only, never real or production ones. `accounts.md` and `TestAccounts.md` must be in `.gitignore`. Never print passwords in logs, tests or commits; read them from environment variables.

### 0.4 Progress tracking (multi-agent safe)
1. Before starting: re-read `progress.md`. Pick the **lowest-numbered** task that is `TODO` and whose dependencies are all `DONE`.
2. Claim it: set Status `IN PROGRESS` and Owner to your agent name.
3. Edit **only your own task row** and your own log lines. Append to the log; never rewrite others.
4. Tick `[x]` in this file for each finished item **only after it is verified**.
5. When all items are `[x]` and tests pass: Status `DONE`, then update the total.
6. **Completion % = sum of weights of DONE tasks** (weights total 100). Partial tasks count 0.
7. If stuck: Status `BLOCKED` plus the reason and the question for the user.
8. Do not edit shared files (`package.json`, `playwright.config.ts`, `tokens.css`, routes) while another agent's task lists them as in progress.

### 0.5 End every turn with
`Task: Txx | Status: ... | Done items: n/m | Overall: NN% | Waiting for: <command output / account / decision>`

---

## 1. Global specification (applies to all tasks)

**Reference stack** (keep the existing project stack if it differs; behaviour is what matters): TypeScript 5.x, React 19 (Vite SPA or Next.js App Router), Tailwind tokens, TanStack Query v5 or fetch + AbortController, React Hook Form + Zod, Playwright 1.50+, `@axe-core/playwright`.

**Five pillars, in priority order:** (1) no blank screen before hydration, (2) isolated section failures with honest fallbacks, (3) progressive visuals with no layout shift, (4) calm and clear forms, (5) every requirement is documented and tested.

**Targets:** WCAG 2.2 AA with 0 critical/serious axe violations. LCP ≤ 2.0s (fail > 2.5s), CLS target ≤ 0.02 (fail > 0.05), INP target ≤ 120ms (fail > 200ms), FCP ≤ 0.8s (fail > 1.2s).

**Never:** show raw errors, stack traces or HTTP codes to users; show fake `0`, `NaN`, `undefined` or `null`; use arbitrary `waitForTimeout()` in tests; animate `width`, `height`, `top` or `margin`.

### 1.1 Target structure
```text
project-root/
├── AGENT_PLAN.md  progress.md  accounts.md  swagger.json  PROJECT_DOCS.md  TestAccounts.md
├── docs/  00-index.md 01-architecture.md 02-design-tokens.md 03-loading-and-fallbacks.md
│          04-avatar-morphing.md 05-forms-and-validation.md 06-seo-and-sitemap.md
│          07-playwright-testing.md 08-definition-of-done.md api-mapping.md api-contracts/ adr/
├── src/   components/ features/ styles/ bootstrap/
├── tests/ playwright.config.ts fixtures/ mocks/ page-objects/ specs/
└── scripts/ verify-docs-sync.mjs
```

### 1.2 Known problems in the spec's sample code (do NOT copy blindly)
| # | Problem | Required fix | Task |
|---|---------|--------------|------|
| K1 | Boot tests use `waitUntil: 'domcontentloaded'` while holding the module bundle. Module scripts delay DOMContentLoaded, so the test hangs. | Use `waitUntil: 'commit'`. | T06 |
| K2 | Doctors need 2 automatic retries, but the sample component has none, and the REQ-DOC-002 mock succeeds on attempt 2. | Implement retries; mock fails attempts 1–3, then succeeds on the manual click (attempt 4). | T09 |
| K3 | Avatar reads the cache on every render, so `data-instant="true"` is set on first load and cancels the morph. | Capture "was cached" once per `src` at mount. | T08 |
| K4 | Avatar SVG uses a fixed `clipPath` id, duplicated on every card. | Use `useId()`. | T08 |
| K5 | Signup sample lacks the "Sign in instead" link, username text selection and 429 message. Putting the link inside `error-email` breaks the exact-text test. | Add all three; render the link **outside** the `error-email` element. | T13 |
| K6 | `aria-label` on a plain `div` stat tile is flagged by axe. | Add `role="group"`. | T10 |
| K7 | Some test IDs (DOC-005, STAT-004, FRM-005, FRM-006, SEO-003) are listed but never defined. | Use the definitions in this plan. | several |
| K8 | Phone `+1 (800) 555-0199` and `portal.clinical-example.org` are placeholders. | Ask the user for real values. | T02 |

---

## 2. Order and parallel work

```text
T01 → T02 → T03 → T04 → T05      (sequential, one agent)
Then T06 and T07 can run in parallel (both need only T05)
Then in parallel lanes:
  Lane A: T08 → T09 → T11
  Lane B: T10
  Lane C: T12 → T13 → T14
  Lane D: T15
Finally: T16 → T17 → T18 → T19   (sequential)
```

---

## 3. Tasks

## Phase 0 — Discovery and setup

### T01 — Read sources and inventory the repo
**Weight:** 3% · **Depends on:** none · **Files:** PROJECT_DOCS.md, swagger.json, TestAccounts.md, package.json

**Work**
- [x] Read this file, PROJECT_DOCS.md, swagger.json, TestAccounts.md
- [x] Record framework, bundler, router, test tools and existing features in `docs/01-architecture.md`
- [x] List what already exists for each task below; tick only items proven to work
- [x] Create `progress.md` (if missing) and `accounts.md`; add `accounts.md` and `TestAccounts.md` to `.gitignore`

**Specification**
Do not rewrite working code. Do not switch framework without asking the user.

**Test criteria**
- [x] Stack and existing features are written down
- [x] `git check-ignore` lists both account files

**Commands for the user**
```powershell
Get-ChildItem -Name
Get-Content package.json
Get-ChildItem src -Recurse -File -Name | Select-Object -First 150
node -v
npm -v
git check-ignore accounts.md TestAccounts.md
```

### T02 — Reconcile the spec with swagger.json
**SPEC §:** 2.2, 6.1, 8.3, 10.1
**Weight:** 4% · **Depends on:** T01 · **Files:** docs/api-mapping.md, docs/api-contracts/

**Work**
- [x] Map: doctors list, statistics, signup, login, sitemap doctor slugs
- [x] For each: method, path, request, success shape, error shapes, auth
- [x] Check signup returns field-level 409 conflicts and can return 429
- [x] Ask the user for real clinic phone and production domain
- [x] List gaps and questions for the user

**Specification**
Spec assumptions to verify:
- `GET /api/v1/doctors` → `{ doctors: [...] }` (empty array = empty state)
- `GET /api/v1/statistics` → `{ doctorsCount, patientsServed, satisfactionRate, avgWaitMinutes, capturedAt? }`, each number or null
- `POST /api/v1/auth/signup` → 201 | 400 | 409 `{ code: "UNIQUE_CONSTRAINT_VIOLATION", message, conflicts: [{ field: "username"|"email", code, message }] }` | 429
- `GET /api/v1/doctors/sitemap-index` → `{ doctors: [{ slug, updatedAt }] }`

**Test criteria**
- [x] Every UI data need is mapped to a swagger path or listed as a gap
- [x] No invented endpoints

**Commands for the user**
```powershell
$api = Get-Content swagger.json -Raw | ConvertFrom-Json
$api.paths.PSObject.Properties | ForEach-Object { "$($_.Name) -> $($_.Value.PSObject.Properties.Name -join ',')" }
```

### T03 — Docs structure, frontmatter and ADRs
**SPEC §:** 2.1–2.6 (frontmatter, ADR protocol, RTM)
**Weight:** 3% · **Depends on:** T02 · **Files:** docs/**

**Work**
- [x] Create the docs files shown in 1.1
- [x] Add YAML frontmatter: doc_id, title, version, status, owners, source_paths, test_paths, requirements
- [x] Write ADR-001 boot SVG, 002 fallback hierarchy, 003 avatar morph, 004 forms and checklist, 005 deterministic tests

**Specification**
Behaviour changes must update the matching doc in the same change. Old ADRs are never deleted; mark them `Superseded by ADR-NNN`.
ADR format: Status, Context, Decision, Consequences.

**Test criteria**
- [x] All files exist; every REQ ID in section 4 appears in one doc

**Commands for the user**
```powershell
Get-ChildItem docs -Recurse -Name
Select-String -Path docs\*.md -Pattern 'REQ-[A-Z]+-\d{3}' -AllMatches | ForEach-Object { $_.Matches.Value } | Sort-Object -Unique
```

### T04 — Test harness
**SPEC §:** 11.1–11.3 (config, fixtures, mocks), 12.x (specs 01–04 sample code)
**Weight:** 5% · **Depends on:** T03 · **Files:** tests/**, package.json

**Work**
- [x] Install `@playwright/test`, `@axe-core/playwright`, a unit runner (Vitest for Vite)
- [x] `tests/playwright.config.ts` with 5 projects
- [x] `fixtures/test-base.ts` with `holdJsonRoute`, `holdImageRoute`, `failRouteWithStatus`
- [x] `fixtures/accessibility.ts`
- [x] Mocks: doctors, statistics, auth, portrait PNG 160×160
- [x] Page objects: `HomePage.ts`, `SignupPage.ts`
- [x] Scripts: typecheck, lint, test:unit, build, preview, verify:docs

**Specification**
Config: testDir `./specs`, fullyParallel, forbidOnly in CI, retries 2 in CI, workers 4 in CI, test timeout 30s, expect 7.5s, action 10s, navigation 15s, screenshot diff ratio 0.015, trace on-first-retry, screenshot only-on-failure, video retain-on-failure, webServer `npm run preview -- --port 4173 --host 127.0.0.1`.
Projects: chromium-desktop, firefox-desktop, webkit-desktop, mobile-chrome (Pixel 7), mobile-safari (iPhone 14).
Mock data (adapt field names to swagger): doctor id `dr-amira`, name `Dr. Amira Hassan`, photo `/media/doctors/dr-amira.jpg`. Stats healthy: 142, 18450, 98.6, 14. Partial: satisfactionRate null. Poisoned: "abc".
Network gates use a manual Promise barrier, never sleeps.

**Test criteria**
- [x] `npx playwright test --list` runs with no config errors

**Commands for the user**
```powershell
npm install -D @playwright/test @axe-core/playwright
npx playwright install
npx playwright test --config=tests/playwright.config.ts --list 2>&1 | Select-Object -Last 30
```

## Phase 1 — Foundations

### T05 — Design tokens, typography, motion, focus
**SPEC §:** 3.1–3.6
**Weight:** 4% · **Depends on:** T04 · **Files:** src/styles/tokens.css, tailwind config, docs/02-design-tokens.md

**Work**
- [x] Light and dark color tokens
- [x] Type scale with tabular numerals for numbers
- [x] Motion tokens and reduced-motion rules
- [x] `:focus-visible` rings and 44×44px touch targets
- [x] Breakpoints

**Specification**
| Token | Light | Dark |
|---|---|---|
| surface-canvas | #F8FAFC | #0F172A |
| surface-card | #FFFFFF | #1E293B |
| surface-skeleton | #E2E8F0 | #334155 |
| border-subtle / strong | #E2E8F0 / #CBD5E1 | #334155 / #475569 |
| brand-primary / secondary | #0F766E / #0284C7 | #14B8A6 / #38BDF8 |
| ink-primary / muted | #0F172A / #475569 | #F8FAFC / #94A3B8 |
| status-success / ink | #16A34A / #15803D | #22C55E / #4ADE80 |
| status-error / warn | #DC2626 / #D97706 | #F87171 / #FBBF24 |

Type: Inter/system. display 32/700, kpi 28/700, section 20/700, card title 16/600, body 14.5/400, caption 13/500.
Motion: ease `cubic-bezier(.22,1,.36,1)`, spring `cubic-bezier(.34,1.56,.64,1)`, fast 160ms, medium 280ms, morph 320ms, exit 240ms. Radii 6/10/14/9999.
Focus: 2px solid brand-primary, offset 2px; invalid inputs use a red ring `0 0 0 3px rgba(220,38,38,.2)`.
Layout: 360–639 = 1 doctor column, 1–2 stat tiles, forms full width with 16px padding; 640–1023 = 2 columns, 2×2 stats, 440px form; 1024–1279 = 3 columns, 4 stats, 460px; ≥1280 = 4 columns, 4 stats, 460px.

**Test criteria**
- [ ] No hard-coded hex values in new components
- [ ] Text contrast ≥ 4.5:1, large text/icons/rings ≥ 3:1

**Commands for the user**
```powershell
npm run typecheck
npm run build 2>&1 | Select-Object -Last 30
```

### T06 — Pre-hydration boot loader
**SPEC §:** 4.1–4.4 (exact inline HTML/CSS/SVG), 12 spec 01
**Weight:** 6% · **Depends on:** T05 · **Files:** index.html (or root layout), src/bootstrap/dismissBootLoader.ts, tests/specs/01-boot-loader.spec.ts

**Work**
- [x] Inline critical CSS + SVG in the HTML, no external requests
- [x] 56px dual-arc spinner, caption, light/dark backdrop
- [x] 12s watchdog with Reload button
- [x] `<noscript>` message that hides the spinner
- [x] `dismissBootLoader()` called after app mounts
- [x] Reduced-motion variant
- [x] Spec 01 written and passing

**Specification**
- `#app-boot-loader`, `role=status`, `aria-live=polite`, `aria-busy=true`, `data-testid=app-boot-loader`, fixed inset 0, z-index 9999.
- Track r=23 width 3.25; primary arc rotates 1.15s with dash animation 1.45s; inner arc r=16 width 1.5 counter-rotates 2.2s. Radial teal glow at 50% 42%.
- Watchdog handle `window.__BOOT_WATCHDOG__`; recovery text: "Taking longer than expected." + Reload.
- Dismiss: clear watchdog, double requestAnimationFrame, set `aria-busy=false` and `data-state=exiting`, fade 240ms, remove node and its style on transitionend (320ms fallback; immediate if reduced motion).
- Payload ≤ 2.8KB gzip (fail > 4.5KB).

**Test criteria**
- [x] REQ-BOOT-001 visible before JS loads, SVG ≥ 48px (use `waitUntil: 'commit'`, K1)
- [x] REQ-BOOT-002 node count 0 after hydration, gone ≤ 500ms after mount, CLS ≤ 0.05
- [x] REQ-BOOT-003 hung bundle shows Reload at 12s (use Playwright clock)
- [x] REQ-BOOT-004 reduced motion: `.boot-svg` animationName is `none`, gentle pulse only

**Commands for the user**
```powershell
npm run build 2>&1 | Select-Object -Last 20
npx playwright test --config=tests/playwright.config.ts 01-boot-loader --project=chromium-desktop 2>&1 | Select-Object -Last 60
```

### T07 — Skeleton and shimmer primitives
**SPEC §:** 6.5, 3.4
**Weight:** 2% · **Depends on:** T05 · **Files:** src/styles/skeletons.css, src/components/Skeleton*

**Work**
- [x] `.skeleton-block` and `.skeleton-circle`
- [x] Shimmer via translateX on a pseudo-element, 1.5s
- [x] Static under reduced motion
- [x] `.sr-only` utility

**Specification**
Animate `transform` only, never `background-position`. Skeletons are `aria-hidden=true`; the section announces one hidden status text.

**Test criteria**
- [x] Shimmer stops with reduced motion
- [x] Build passes

**Commands for the user**
```powershell
npm run build 2>&1 | Select-Object -Last 20
```

## Phase 2 — Features

### T08 — Progressive avatar
**SPEC §:** 7.1–7.5, 12 spec 04
**Weight:** 8% · **Depends on:** T07 · **Files:** src/components/ProgressiveAvatar/*, tests/specs/04-avatar-morph.spec.ts

**Work**
- [x] Inline silhouette SVG layer (unique ids, K4)
- [x] Image layer that waits for `img.decode()`
- [x] Phases placeholder → loaded / fallback
- [x] Session cache without first-load bug (K3)
- [x] Optional initials monogram
- [x] Reduced motion: 150ms fade only
- [x] Spec 04 written and passing

**Specification**
- Props: src, alt, size=72, priority, className, testId. Wrapper `role=img`, `aria-label=alt`, `data-phase`, `data-instant`.
- SVG: viewBox 80, bg #E2E8F0, figure #94A3B8 (tokens for dark).
- Image starts opacity 0, scale 1.045, blur 5px; 320ms opacity/transform/filter. SVG goes to opacity 0, scale .94.
- `object-fit: cover; object-position: center 20%`; `contain: layout paint size`.
- priority = eager + fetchPriority high; else lazy. Missing or failed src: stay on SVG and unmount `<img>`.

**Test criteria**
- [x] REQ-AVT-001 SVG visible while image request is held, phase `placeholder`
- [x] REQ-AVT-002 after release: phase `loaded`, image opacity 1, SVG 0, naturalWidth > 0, transition not disabled on first load
- [x] REQ-AVT-003 404: phase `fallback`, no `<img>` element

**Commands for the user**
```powershell
npx playwright test --config=tests/playwright.config.ts 04-avatar-morph --project=chromium-desktop 2>&1 | Select-Object -Last 60
```

### T09 — Doctors section
**SPEC §:** 5.1–5.4, 12 spec 02
**Weight:** 10% · **Depends on:** T02, T08 · **Files:** src/features/doctors/*, tests/specs/02-doctors-resilience.spec.ts

**Work**
- [x] DoctorCard using ProgressiveAvatar (`testId=doctor-avatar-{id}`)
- [x] Skeleton with identical geometry, 6 cards
- [x] State machine: loading, ready, empty, stale, error
- [x] 10s timeout with AbortController; runtime schema validation
- [x] 2 retries (≈600ms, ≈1500ms + jitter) on network/5xx only, never 4xx
- [x] 4s slow hint; 220ms minimum skeleton
- [x] 24h localStorage snapshot
- [x] Recovery card with Try Again and phone
- [x] Spec 02 written and passing

**Specification**
- Card: padding 20px, radius 12px, min height 236px, avatar 72px, button 40px (44px touch target on mobile).
- Section `aria-labelledby=doctors-heading`, `aria-busy`; test ids `doctors-section`, `doctors-skeleton-grid`, `doctor-card-skeleton`, `doctors-grid`, `doctors-slow-hint`, `doctors-stale-banner`, `doctors-empty-state`, `doctors-error-fallback`, `doctors-retry-btn`.
- Cache key `clinical_portal:doctors_snapshot:v1`; storage errors ignored.
- Stale banner text: "Showing saved directory from [HH:MM]. Live availability could not be refreshed." + inline Refresh button. Recovery card has a medical-shield SVG, matches grid height, shows the scheduling-desk phone (ask user, K8). Empty state has a search-filter SVG.
- Texts: "Still connecting to the medical directory…", "Medical directory temporarily unavailable", "No doctors match your current specialty filter" + Clear Filters (if filters exist).
- Stale = amber banner with saved time + Refresh. Stale/retry attempts must not overwrite newer requests.

**Test criteria**
- [x] REQ-DOC-001 6 skeletons, height ≥ 220px, aria-busy true→false, no jump
- [x] REQ-DOC-002 failing API shows recovery card, no `500`/`DB_DOWN` text, Try Again recovers (K2)
- [x] REQ-DOC-003 after a good visit, 503 shows stale banner + cached doctors
- [x] REQ-DOC-004 200 empty shows empty state, not error
- [x] REQ-DOC-005 a throwing card renders recovery panel, rest of page stays (verified in T11)

**Commands for the user**
```powershell
npx playwright test --config=tests/playwright.config.ts 02-doctors-resilience --project=chromium-desktop 2>&1 | Select-Object -Last 60
```

### T10 — Statistics section
**SPEC §:** 6.1–6.6, 12 spec 03
**Weight:** 8% · **Depends on:** T02, T07 · **Files:** src/features/stats/*, tests/specs/03-statistics-resilience.spec.ts, unit tests

**Work**
- [x] `formatSafeStat` with unit tests
- [x] 4 labeled tiles with fixed skeletons
- [x] 8s timeout
- [x] 12h snapshot fallback
- [x] Unavailable state with Retry
- [x] Spec 03 written and passing

**Specification**
- Labels: Board-Certified Doctors (integer), Patients Cared For (integer+), Patient Satisfaction (percent, 1 decimal, max 100), Median Wait Time (`N min`).
- Invalid = not a number, not finite or negative → `—` with "temporarily unavailable" for screen readers. A real 0 is valid.
- At least one valid metric = healthy; null fields affect only their own tile. No valid metric = failure.
- Tile min-height 118px, `role=group` (K6); skeleton 92×32px.
- Cache key `clinical_portal:stats_snapshot:v1`.
- Texts: stale "Showing saved metrics from [time]" + Retry; no cache "Live statistics temporarily unavailable." + Retry; null tile tooltip "Updating…"; optional "Live updated" timestamp. Grid has `aria-busy` while pending. A corrupt value ("abc", NaN) renders `—` and emits a telemetry event.
- Test ids `statistics-section`, `stat-skeleton-{key}`, `stat-tile-{key}`, `stat-value-{key}`, `stats-stale-notice`, `stats-unavailable-notice`, `stats-retry-btn`.

**Test criteria**
- [x] REQ-STAT-001 skeleton then `142`, `18,450+`, `98.6%`, `14 min`
- [x] REQ-STAT-002 500 shows 4 `—`, no 0/NaN/undefined
- [x] REQ-STAT-003 null/corrupt field shows `—`, others intact
- [x] REQ-STAT-004 failure with cache shows values + saved time; Retry refetches

**Commands for the user**
```powershell
npm run test:unit 2>&1 | Select-Object -Last 30
npx playwright test --config=tests/playwright.config.ts 03-statistics-resilience --project=chromium-desktop 2>&1 | Select-Object -Last 60
```

### T11 — Error boundaries and telemetry
**SPEC §:** 5.3 (Tier 4), 6.6
**Weight:** 3% · **Depends on:** T09, T10 · **Files:** src/components/SectionErrorBoundary.tsx, src/lib/telemetry.ts

**Work**
- [x] Boundary around each data section
- [x] Event `ui.section.fallback_activated` (non-blocking)
- [x] Correlation ID in logs only
- [x] Unit test with a throwing card

**Specification**
Event fields: section, failure class (timeout, http_5xx, network_offline, schema_mismatch), cache hit, route. Never send personal data. Alert rule (document only): > 2% of page views in 5 minutes.

**Test criteria**
- [x] REQ-DOC-005 passes
- [x] Telemetry failure never breaks the UI

**Commands for the user**
```powershell
npm run test:unit 2>&1 | Select-Object -Last 30
```

### T12 — Password checklist
**SPEC §:** 9.1–9.4, 9.6
**Weight:** 5% · **Depends on:** T05 · **Files:** src/components/forms/PasswordChecklist.tsx/.css, unit tests

**Work**
- [x] Five rules and `evaluatePasswordRules`
- [x] No visible heading or label above the list
- [x] 16px circles with green + white check
- [x] Red unmet state only after submit
- [x] Screen-reader text and polite summary
- [x] Unit tests

**Specification**
| id | text | test |
|---|---|---|
| minLength | At least 8 characters | length ≥ 8 |
| uppercase | One uppercase letter | [A-Z] |
| lowercase | One lowercase letter | [a-z] |
| number | One number | [0-9] |
| special | One special character | [^A-Za-z0-9\s] |

8px below input; 2 columns, 1 column under 400px; 6–7px row gap. Unmet ring 1.5px #CBD5E1; met #16A34A (dark #22C55E), check scales in ≈180ms; error ring #DC2626 on #FEF2F2. Test ids `password-checklist`, `pwd-rule-{id}`, `pwd-circle-{id}` with `data-met`. Passwords are never trimmed.

**Test criteria**
- [x] Unit tests cover each rule, paste of a strong password and spaces-only
- [x] REQ-FRM-003/004 verified in T13

**Commands for the user**
```powershell
npm run test:unit 2>&1 | Select-Object -Last 30
```

### T13 — Signup form
**SPEC §:** 8.1–8.4, 13.1
**Weight:** 8% · **Depends on:** T02, T12 · **Files:** src/features/auth/SignupForm.tsx, tests/specs/05-forms-validation.spec.ts

**Work**
- [x] `noValidate` form with required labels
- [x] Focus first invalid field; clear error on typing
- [x] Blurred-empty touched fields show errors
- [x] 409 field conflicts, values preserved
- [x] Sign in instead link, select username, 429 message (K5)
- [x] Disable button while submitting
- [x] Spec 05 written and passing

**Specification**
- Errors: "Username is required", "Email address is required", "Enter a valid email address", "Password is required", "Complete all password requirements below".
- Username and email are trimmed. `aria-required`, `aria-invalid`, `aria-describedby`, error has `role=alert`; 14px error icon.
- Uniqueness is checked only on submit click, never per keystroke.
- "This username is already taken. Please choose another." / "An account with this email already exists." / both together, focus the first.
- "Sign in instead" opens login with email prefilled via navigation state (not the URL).
- 429: "Too many attempts. Please wait a moment before trying again." 5xx: "Unable to create your account right now. Please try again." Offline: "Connection interrupted. Check your network and try again."
- Test ids `signup-form`, `signup-submit-btn`, `input-username|email|password`, `error-username|email|password`, `signup-form-error`.

**Test criteria**
- [x] REQ-FRM-001 empty submit shows 3 labels, focuses username
- [x] REQ-FRM-002 409 shows field errors, keeps values, focus
- [x] REQ-FRM-003 list sits below input, no heading/label
- [x] REQ-FRM-004 circles turn rgb(22, 163, 74) and revert
- [x] REQ-FRM-006 double-click sends exactly one POST
- [ ] Manual test against the real backend with a test account (see 0.3)

**Commands for the user**
```powershell
npx playwright test --config=tests/playwright.config.ts 05-forms-validation --project=chromium-desktop 2>&1 | Select-Object -Last 60
```

### T14 — Login form
**SPEC §:** 9.5, 13.1
**Weight:** 4% · **Depends on:** T13 · **Files:** src/features/auth/LoginForm.tsx, spec 05

**Work**
- [x] Same required-label behaviour
- [x] No password checklist
- [x] One generic invalid-credentials message
- [ ] Test with a real test account

**Specification**
Texts: "Username is required", "Password is required", "Invalid username or password". Never reveal which part was wrong. Match the login field and auth flow to swagger.json.

**Test criteria**
- [x] REQ-FRM-005 empty, wrong and correct logins behave as specified; no checklist in DOM

**Commands for the user**
```powershell
npx playwright test --config=tests/playwright.config.ts 05-forms-validation --project=chromium-desktop 2>&1 | Select-Object -Last 60
```

### T15 — Sitemap and robots.txt
**SPEC §:** 10.1–10.2, 13.x spec 06
**Weight:** 6% · **Depends on:** T02 · **Files:** sitemap route or scripts/generate-sitemap.mjs, robots.txt, tests/specs/06-sitemap-seo.spec.ts

**Work**
- [x] Static routes + published doctor slugs
- [x] 5s timeout; on failure keep static routes and last snapshot
- [x] robots.txt; staging blocks all
- [x] Canonicals, noindex on auth pages, JSON-LD on home
- [x] Sitemap index above 40,000 URLs
- [x] Spec 06 written and passing

**Specification**
| Route | In sitemap | freq / priority |
|---|---|---|
| / | yes | daily / 1.0 |
| /doctors, /doctors/[slug] | yes | weekly / 0.9 |
| /specialties/[slug] (≥1 active doctor) | yes | weekly / 0.8 |
| /about /contact /privacy | yes | monthly / 0.5 |
| /login /signup /reset-password | no (`noindex, follow`) | |
| /portal/* /api/* /admin/* | no (`X-Robots-Tag: noindex, nofollow`) | |

Include only routes that really exist. Slugs match `^[a-z0-9-]+$`. robots: Allow /, Disallow /api/ /portal/ /admin/ /auth/callback, absolute HTTPS Sitemap line. Headers: `application/xml; charset=utf-8`, `Cache-Control: public, max-age=300, s-maxage=3600, stale-while-revalidate=86400` (shorter when degraded).

**Test criteria**
- [x] REQ-SEO-001 200, valid XML, public routes in, auth/private out
- [x] REQ-SEO-002 robots has Sitemap and Disallow lines
- [x] REQ-SEO-003 backend down still returns 200 with static routes

**Commands for the user**
```powershell
npm run build 2>&1 | Select-Object -Last 20
npx playwright test --config=tests/playwright.config.ts 06-sitemap-seo --project=chromium-desktop 2>&1 | Select-Object -Last 60
```

## Phase 3 — Quality and release

### T16 — Accessibility, visual and responsive QA
**SPEC §:** 3.5, 11.x, 13.x spec 07
**Weight:** 7% · **Depends on:** T06, T09, T10, T11, T13, T14, T15 · **Files:** tests/specs/07-a11y-visual.spec.ts

**Work**
- [x] axe on home (ready and fallback) and signup (errors)
- [x] Keyboard-only walkthrough
- [x] Screenshot baselines
- [x] Reduced motion checks
- [x] All breakpoints, light and dark
- [x] All 5 browser projects

**Specification**
Baselines are created once with `--update-snapshots`, then reviewed by the user before acceptance.

**Test criteria**
- [x] 0 critical/serious on home; 0 violations on signup form
- [x] No console errors or uncaught exceptions
- [x] All 5 projects green

**Commands for the user**
```powershell
npx playwright test --config=tests/playwright.config.ts 07-a11y-visual --update-snapshots 2>&1 | Select-Object -Last 40
npx playwright test --config=tests/playwright.config.ts 2>&1 | Select-Object -Last 80
```

### T17 — Docs sync guard and unit coverage
**SPEC §:** 2.5, 2.6
**Weight:** 4% · **Depends on:** T16 · **Files:** scripts/verify-docs-sync.mjs, docs/**

**Work**
- [x] Script checks every source_paths/test_paths file exists
- [x] Every documented REQ ID appears in a spec or unit test
- [x] Exit code 1 on failure
- [x] Unit tests: formatter, password rules, schemas

**Specification**
Use `gray-matter`. Scan both Playwright specs and unit tests.

**Test criteria**
- [x] `npm run verify:docs` exits 0

**Commands for the user**
```powershell
npm install -D gray-matter
npm run verify:docs
$LASTEXITCODE
npm run test:unit 2>&1 | Select-Object -Last 30
```

### T18 — CI pipeline and performance budgets
**SPEC §:** 14.1–14.3
**Weight:** 5% · **Depends on:** T17 · **Files:** .github/workflows/ci-release-gate.yml, PULL_REQUEST_TEMPLATE.md

**Work**
- [x] Static job: npm ci, verify:docs, typecheck, lint, build
- [x] Playwright job: 4 shards, report artifacts 14 days
- [x] Docs-sync guard for changed source folders
- [x] Lighthouse or equivalent budget check
- [x] PR template with sign-off table

**Specification**
Node 22. A test passing only on retry twice in 7 days is flaky: fix the race (never just raise timeouts), then pass `--repeat-each=20`. Ask first if CI is not GitHub Actions.

**Test criteria**
- [ ] Workflow is green on a pull request (user pastes result)
- [ ] Budgets in section 1 are enforced

**Commands for the user**
```powershell
git status --short
# after push, if GitHub CLI is installed:
gh run list --limit 3
```

### T19 — Definition of Done and sign-off
**SPEC §:** 15.1–15.7
**Weight:** 5% · **Depends on:** T18 · **Files:** docs/08-definition-of-done.md, progress.md

**Work**
- [x] Gate 1: docs and ADRs current
- [x] Gate 2: boot, doctors, statistics, boundary
- [x] Gate 3: avatar including reduced motion
- [x] Gate 4: forms, conflicts, checklist, double-submit
- [x] Gate 5: SEO, axe, keyboard, 5 browsers, budgets
- [ ] Sign-off: engineer, code reviewer, QA lead, UX reviewer (humans)
- [x] Final report in progress.md

**Specification**
A skipped gate needs a written exception from the user. Agents never tick human sign-offs.

**Test criteria**
- [ ] Full sequence below passes from a clean install

**Commands for the user**
```powershell
npm ci
npm run verify:docs
npm run typecheck
npm run lint
npm run test:unit
npm run build
npx playwright test --config=tests/playwright.config.ts 2>&1 | Select-Object -Last 80
```

---

---

## 4. Requirement traceability

| Requirement | Meaning | Task | Spec file |
|---|---|---|---|
| REQ-BOOT-001..004 | Inline loader, clean exit, watchdog, reduced motion | T06 | 01-boot-loader |
| REQ-DOC-001..005 | Skeleton, recovery, stale, empty, boundary | T09, T11 | 02-doctors-resilience, unit |
| REQ-STAT-001..004 | Skeleton, outage, partial data, snapshot | T10 | 03-statistics-resilience |
| REQ-AVT-001..003 | SVG first, morph, broken image | T08 | 04-avatar-morph |
| REQ-FRM-001..006 | Required, 409, checklist, circles, login, double submit | T12–T14 | 05-forms-validation |
| REQ-SEO-001..003 | Sitemap, robots, degraded sitemap | T15 | 06-sitemap-seo |

Put the REQ ID in every test title.

## 5. Prompt to start each agent

> Read `AGENT_PLAN.md`, then `progress.md`. Follow section 0 exactly. Claim the lowest available task, edit the files, give me PowerShell commands only and wait for my output. Ask me for any account you need. Your name is Agent-__.

---

## Appendix A — Edge-case matrices from the spec (each needs a test or a unit test)

**Boot loader (SPEC 4.4)**
| Scenario | Required behaviour | REQ |
|---|---|---|
| Warm load < 150ms | Exits on hydration, no flicker, zero CLS, node detached ≤ 500ms after mount | BOOT-002 |
| Slow 3G (2–6s) | Spinner visible before JS resolves, `aria-busy="true"` | BOOT-001 |
| Stalled script > 12s | Watchdog shows recovery notice + working Reload | BOOT-003 |
| JavaScript disabled | `<noscript>` rule hides spinner, shows how to enable JS | (add a test) |
| Reduced motion | Rotation stops, gentle opacity pulse only | BOOT-004 |

**Doctors fallback tiers (SPEC 5.3)**
| Tier | Trigger | Shows |
|---|---|---|
| 0 | Pending > 4s | Skeleton stays + "Still connecting to the medical directory…" |
| 1 | API fails and cache < 24h | Cached cards + amber stale banner + Refresh |
| 2 | API fails and no cache | Recovery card: Try Again + phone |
| 3 | 200 with `[]` | Empty state (not an error) + Clear Filters |
| 4 | Card throws | Section boundary shows Tier 2, page stays alive, telemetry with correlation ID |

**Statistics (SPEC 6.2)**
| Condition | Shows | Test |
|---|---|---|
| Pending < 8s | 92×32 skeleton, `aria-busy` | no layout jump |
| 200 complete | Formatted values | `142`, `18,450+`, `98.6%`, `14 min` |
| 200, one null | 3 values + `—` on that tile only | never `0` |
| 500/timeout + cache < 12h | Cached values + amber notice + Retry | Retry refetches |
| 500/timeout, no cache | `—` in all 4 tiles + unavailable notice + Retry | no fake zeros |
| Corrupt "abc"/NaN | `—` + telemetry | never `NaN` in DOM |

**Forms and checklist (SPEC 9.6)**
| Edge case | Behaviour |
|---|---|
| Whitespace-only username | Trimmed, shows "Username is required" |
| Paste strong password | One change event, all 5 circles green together |
| Backspace removes the only digit | "One number" circle reverts at once |
| Double-click submit | Button disables immediately, exactly one POST |
| Leading/trailing space in password | Never trimmed; spaces alone do not count as a special character |
| Colour blindness | State differs by shape and icon (ring to filled circle with check) plus SR text "(satisfied)" |

**Performance budgets (SPEC 14.2)**
| Metric | Target | CI fails above |
|---|---|---|
| FCP | ≤ 0.8s | 1.2s |
| LCP | ≤ 2.0s | 2.5s |
| CLS | ≤ 0.02 | 0.05 |
| INP | ≤ 120ms | 200ms |
| Boot payload | ≤ 2.8KB gzip | 4.5KB gzip |
| Playwright flake rate | < 0.5% | 2.0% weekly |

**Reduced-motion guardrail (SPEC 3.4):** shimmer off (static tone); boot arc becomes a 1.8s opacity pulse; avatar morph is a 150ms opacity cross-fade with no scale or blur; password circle colour changes in 120ms with no overshoot.

## Appendix B — Inconsistencies inside the spec (this file's value wins; log each in `docs/api-mapping.md` or an ADR)

| # | Spec says | Decision |
|---|---|---|
| S1 | Section 3.4 gives the checklist circle pop-in as 200ms; sections 9.x give about 180ms | Use **180ms**, within the sub-350ms rule |
| S2 | Section 5.1 calls the doctors FSM "6-state" but draws 5 states (loading, ready, empty, stale, error) | Implement the 5 states; tier 4 is the error boundary |
| S3 | Section 3.4 reduced-motion CSS targets `.boot-spinner-arc`; spec 01 checks `.boot-svg` | Give both classes to the animated element(s) and check `animationName` on whichever the test uses; document the final class names in docs/03 |
| S4 | Section 3.4 password-circle reduced-motion transition is 120ms; section 9.4 may differ | Use 120ms under reduced motion |
| S5 | Sample code issues K1–K8 in section 1.2 | Fixes in section 1.2 are mandatory |

## Appendix C — Final report template (T19, paste into progress.md)

```markdown
### Final report
- Date / agents:
- Overall completion: 100%
- Commands run and last lines of output (verify:docs, typecheck, lint, test:unit, build, playwright):
- Budgets measured: FCP / LCP / CLS / INP / boot payload:
- Known gaps, user-approved exceptions:
- Human sign-offs: engineer / code reviewer / QA lead / UX reviewer
```
