**FRONTEND**** ****ARCHITECTURE,**** ****RESILIENCE**** ****&**** ****QA**** ****SPECIFICATION**

DOC-ARCH-2026-V2.0

**FRONTEND**** ****ARCHITECTURE,**** ****RESILIENCE**** ****&**** ****QA**** ****SPECIFICATION**

DOC-ARCH-2026-V2.0

**FRONTEND**** ****ARCHITECTURE,**** ****RESILIENCE**** ****&**** ****QA**** ****SPECIFICATION**

DOC-ARCH-2026-V2.0

**FRONTEND**** ****ARCHITECTURE,**** ****RESILIENCE**** ****&**** ****QA**** ****SPECIFICATION**

DOC-ARCH-2026-V2.0

**FRONTEND**** ****ARCHITECTURE,**** ****RESILIENCE**** ****&**** ****QA**** ****SPECIFICATION**

DOC-ARCH-2026-V2.0

**FRONTEND**** ****ARCHITECTURE,**** ****RESILIENCE**** ****&**** ****QA**** ****SPECIFICATION**

DOC-ARCH-2026-V2.0

**P**** ****R**** ****O**** ****D**** ****U**** ****C**** ****T**** ****I**** ****O**** ****N**** ****E**** ****N**** ****G**** ****I**** ****N**** ****E**** ****E**** ****R**** ****I**** ****N**** ****G**** ****B**** ****L**** ****U**** ****E**** ****P**** ****R**** ****I**** ****N**** ****T**** ****&**** ****Q**** ****A**** ****M**** ****A**** ****N**** ****U**** ****A**** ****L**

Frontend Architecture, Resilience, Form UX SEO & Playwright Verification Specification

Comprehensive Technical Source of Truth covering Zero-Latency Pre-Hydration SVG Loading, Resilient Doctors & Statistics Fallbacks, Progressive SVG-to-Photo

Profile Morphing, Clinical-Grade Form & Password Checklist Validation, Automated Sitemap Governance, Playwright E2E Test Architecture, and Mandatory Definition-of-Done Gates.

**DOCUMENT**** ****IDENTIFIER**	DOC-ARCH-2026-V2.0 (Master Specification Edition)

**SOURCE**** ****OF**** ****TRUTH**	Repository /docs Governance & Automated Traceability

**CORE**** ****UX**** ****PILLARS**	Pre-Hydration SVG Loader, Section Fallbacks, Avatar Morphing, Real-Time Form UX

**VERIFICATION**** ****STACK**	Playwright Multi-Browser Suite, axe-core WCAG 2.2 AA, XML Schema & CWV Budgets

**AUDIENCE**	Staff Frontend Engineers, QA Automation Leads, UX Architects & Release Managers

**EFFECTIVE**** ****DATE**	December 2026 — Production Standard

Maintained under /docs/00-index.md . Any architectural divergence requires an approved Architecture Decision Record (ADR)

Clinical Portal Engineering Standard | Single Source of Truth (/docs)	**Page 2 of ****95**

**F**** ****R**** ****O**** ****N**** ****T**** ****M**** ****AT**** ****T**** ****E**** ****R**

# Document Control, Scope & Master Table of Contents

This manual establishes the authoritative engineering, visual design, accessibility, resilience, search engine discoverability, and automated verification specification for our healthcare and clinical portal web application. Every architectural decision documented in these pages is binding across design reviews, pull requests, automated Playwright end-to-end tests, and pre-release sign-off checklists. By unifying visual loading choreography, fault-tolerant data sections, progressive avatar rendering, frictionless form validation, dynamic sitemap generation, and strict Definition-of-Done protocols into a single specification, teams eliminate ambiguity between product intent and production runtime behavior.

## Document Governance Metadata

| **Field** | **Value** | **Governance**** ****Policy** |
| --- | --- | --- |
| **Document**** ****ID** | DOC-ARCH-2026-V2.0 | Tracked in Git under /docs/specs/master-spec.md |
| **Version**** ****Status** | Release 2.0 (Expanded QA & Forms Edition) | Supersedes v1.0 architecture draft; mandatory for Q1+ deliverables |
| **Primary**** ****Owners** | Frontend Architecture Guild & QA Engineering | Requires two Staff Engineer approvals for normative edits |
| **Normative ****Language** | RFC 2119 ( MUST , SHOULD , MAY ) | MUST items are enforced by automated CI and Playwright gates |
| **Accessibility ****Target** | WCAG 2.2 Level AA & WAI-ARIA 1.2 | Zero critical or serious violations via @axe-core/ playwright |
| **Performance ****Target** | LCP ≤ 2.0s, CLS ≤ 0.05, INP ≤ 150ms | Measured at P75 across desktop broadband and throttled mobile 4G |

## Revision History

| **Version** | **Date** | **Author**** ****Role** | **Summary**** ****of**** ****Architectural**** ****Additions** |
| --- | --- | --- | --- |
| 1.0.0 | 2026-10-12 | Principal Frontend Architect | Established /docs single source of truth, global pre-hydration SVG boot loader, Doctors and Statistics fallback patterns, and baseline sitemap rules. |

| **Version** | **Date** | **Author**** ****Role** | **Summary**** ****of**** ****Architectural**** ****Additions** |
| --- | --- | --- | --- |
| 1.4.0 | 2026-11-18 | UX Systems Lead | Introduced zero-latency inline SVG avatar silhouettes with GPU-accelerated cross-fade morphing into hydrated profile photography and monogram fallback logic. |
| 2.0.0 | 2026-12-16 | Architecture & QA Committee | Added comprehensive form error UX (required field labels, click-triggered signup uniqueness conflict display), label-free password requirements checklist with animated green circle check indicators, expanded Playwright test specifications, and exhaustive Definition-of-Done completion gates. |

## Master Table of Contents

| **Part**** ****I**** ****—**** ****Architectural**** ****Foundation,**** ****Documentation**** ****Governance**** ****&**** ****Visual**** ****Design**** ****System** |
| --- |
| **Chapter**** ****1** Executive Architecture Overview, Resilience Principles & System Topology |

/docs

**Chapter**** ****2**as the Single Source of Truth: Directory Schema, ADRs & CI Synchronization

| **Chapter**** ****3** Clinical-Minimalist Visual Design Tokens, Typography, Motion Physics & Contrast |
| --- |
| **Part**** ****II**** ****—**** ****Loading**** ****Choreography**** ****&**** ****Resilient**** ****Section**** ****Fallbacks** |
| **Chapter**** ****4** Pre-Hydration Global Loading SVG Specification (Boot Backdrop, Dual-Arc Spinner & Lifecycle) |

**Chapter**** ****5**	Doctors Directory Section: Skeleton Geometry, Failure Modes & Multi-Tier Fallback Strategy

| **Chapter**** ****6** Statistics & KPI Metrics Section: Zero-CLS Placeholders, Data Integrity & Stale-Snapshot Fallbacks |
| --- |
| **Part**** ****III**** ****—**** ****Progressive**** ****Avatar**** ****Morphing**** ****&**** ****Clinical-Grade**** ****Form**** ****Validation**** ****UX** |
| **Chapter**** ****7** Progressive Profile Avatar Engine: Instant Inline SVG Silhouette & Smooth Image Morphing |

**Chapter**** ****8**	Form Validation Architecture: Required Field Error Labels & Signup Uniqueness Conflict Resolution

**Chapter**** ****10**	SEO Crawlability, Dynamic sitemap.xml , sitemap-index.xml & robots.txt

**Part IV**** ****—**** ****SEO Sitemap**** ****Engineering**** ****&**** Playwright**** ****Verification**** ****Architecture**

**Chapter**** ****9**	Password Requirements Checklist: Label-Free Layout & Interactive Green Circle Check Indicators

**Chapter**** ****11**	Playwright Test Folder Architecture, Fixtures, Page Object Models & Deterministic Network Mocks

| **Chapter**** ****12** Playwright Suites I: Pre-Hydration Loader, Doctors & Statistics Fallbacks, and Avatar Morphing |
| --- |
| **Part**** ****V**** ****—**** ****Complete**** ****QA**** ****Suites,**** ****CI/CD**** ****Governance**** ****&**** Definition**** ****of**** ****Done**** ****(DoD)** |
| **Chapter**** ****13** Playwright Suites II: Forms, Uniqueness Conflicts, Password Circles, Sitemap XML & Accessibility |

**Chapter**** ****14**	CI/CD Execution Pipelines, Sharding, Trace Forensics & Performance Regression Budgets

| **Chapter**** ****15** Mandatory Definition of Done (DoD): Pre-Completion Checklists & Component Sign-Off Protocol |
| --- |

**C**** ****H**** ****A**** ****P**** ****T**** ****E**** ****R**** ****1**

# Executive Architecture Overview & Engineering Philosophy

Modern clinical and patient-facing web applications operate under far stricter trust and reliability expectations than ordinary content websites. When a patient searches for a specialist physician, inspects clinical outcome

statistics, uploads or views a doctor profile, or registers an account to manage appointments, every millisecond of visual instability erodes confidence. A blank white screen during JavaScript bundle hydration, a broken image icon where a doctor's portrait belongs, a silent form submission failure when an email address is already

registered, or an unhandled API timeout that leaves a statistics panel frozen at zero all communicate

carelessness. This architecture treats visual stability, graceful degradation, immediate feedback, and automated testability as first-class engineering primitives rather than afterthoughts.

## 1.1 Five Core Architectural Pillars

Every frontend subsystem in this repository is governed by five non-negotiable engineering pillars. Engineers evaluating a design tradeoff during code review or architecture planning must benchmark their proposal against these principles in strict priority order:

1. **Zero-Latency**** ****Perceived**** ****Readiness:**** **The browser must never display an unstyled void while JavaScript downloads, parses, and hydrates. Critical shell styling and an inline vector boot loader are embedded

directly in the initial HTML payload so First Contentful Paint occurs immediately over any connection speed.

2. **Bounded Fault Isolation ****&**** Honest Fallbacks:**** **A backend outage in the Doctors microservice or latency spike in the Statistics telemetry pipeline must never crash the host page, trigger cascading re-renders, or fabricate misleading placeholder numbers. Each data section owns an independent error boundary, timeout ceiling, skeleton representation, and explicit user-recoverable fallback card.

3. **Progressive**** ****Visual**** ****Refinement**** ****Without**** ****Layout**** ****Shift:**** **Media assets such as physician portraits and user profile avatars always paint instantly via lightweight inline SVG geometry occupying exact reserved bounding boxes, then smoothly morph into raster photography only after the network image has fully

0.05

decoded in memory. Cumulative Layout Shift across every state transition remains locked below.

4. **Deterministic,**** ****Respectful**** ****Form**** ****Ergonomics:**** **Forms guide users proactively without clutter or scolding. Empty required fields produce unambiguous inline labels tied programmatically to their inputs; signup uniqueness collisions surface clearly on submission click with actionable recovery guidance; password requirements sit directly below the password input without a redundant heading label, displaying crisp circular indicators that turn clinical green as each rule is satisfied.

/docs

5. **Documentation-Driven**** ****Verification:**** **Every contract in	maps one-to-one to automated Playwright

/tests

specifications inand explicit Definition-of-Done gates. A component is never declared finished untilits behavior under fast networks, slow networks, 500 server failures, keyboard-only navigation, and screen readers is verified in CI.

## 1.2 High-Level Frontend Runtime Topology

The runtime architecture separates initial HTML shell delivery from asynchronous client-side hydration and section-level data orchestration. Rather than blocking the entire document on a monolithic data fetch, the application boots through four well-defined phases: *Document** **Paint*, *Application** **Hydration*, *Parallel** **Section Resolution*, and *Progressive Asset Morphing*.

PHASE 1: T+0ms

HTML Shell Paint

Inline Boot SVG Slate Backdrop

PHASE 2: HYDRATE

App Mount & Shell

Cross-fade Loader Out Mount Section Skeletons

PHASE 3: DATA

Isolated Fetches

Doctors API + Timeout Stats API + Fallback

PHASE 4: MORPH

Avatar & Forms

SVG -> Photo Decode Interactive Readiness

CROSS-CUTTING GOVERNANCE & VERIFICATION LAYER

/docs Source of Truth

sitemap.xml & SEO

/tests Playwright Suite

DoD Release Gates

*Figure** **1.1:** **Four-phase** **frontend** **lifecycle** **anchored** **by** **continuous** **documentation,** **SEO,** **Playwright** **verification,** **and** **DoD*

*governance.*

## 1.3 Reference Technology Stack & Framework Agnosticism

Although all reference implementations in this specification utilize TypeScript 5.x, React 19 / Next.js App Router (or Vite + React SPA), Tailwind CSS design tokens, and Playwright 1.50+, the architectural contracts themselves are framework-agnostic. Teams operating Vue 3, Nuxt, Angular, or SvelteKit must uphold identical DOM

semantics, ARIA roles, timing thresholds, CSS geometry, HTTP fallback contracts, XML sitemap schemas, and Playwright behavioral assertions.

| **Architectural ****Layer** | **Primary**** ****Reference**** ****Implementation** | **Mandatory**** ****Behavioral**** ****Contract** |
| --- | --- | --- |
| **Boot**** ****Shell** | Inline HTML + CSS + SVG in index.html or root layout | Renders spinner before first script executes; unmounts via CSS transition on hydration event. |
| **Data**** ****Fetching** | TanStack Query v5 / Fetch + AbortController | Independent query keys per section; explicit timeout ceiling; retry with jitter; stale cache fallback. |
| **Avatar**** ****Pipeline** | <ProgressiveAvatar /> dual-layer component | Inline SVG paints at T+0; img.decode() triggers synchronized 320ms morph; errors remain on SVG. |
| **Forms**** ****Engine** | React Hook Form + Zod / Native Constraint Mirror | Inline required labels; click-time uniqueness conflict mapping; label-free green-circle password list. |

| **Architectural ****Layer** | **Primary**** ****Reference**** ****Implementation** | **Mandatory**** ****Behavioral**** ****Contract** |
| --- | --- | --- |
| **SEO**** ****Crawl ****Layer** | Dynamic Route Handler / Build-Time Generator | Valid XML 1.0 sitemap.xml , robots.txt pointer, canonical links, HTTP 200 verification. |
| **E2E** **Verification** | Playwright Test Runner + @axe-core/playwright | Dedicated /tests hierarchy covering happy path, fault injection, visual diffs, and accessibility. |

## 1.4 Key Architectural Decisions Summary

To prevent recurring bike-shedding during sprint execution, the Architecture Committee has finalized the core

UX and engineering decisions requested by product leadership. Each decision below is expanded into complete code, state machines, and test assertions in subsequent chapters:

#F8FAFC

#0F172A

**Pre-Hydration**** ****Background**** ****&**** ****Spinner:**** **We adopt a *Clinical** **Minimalist** *full-viewport backdrop using soft

elevated slate alabaster (

) in light mode and deep midnight slate (

) in dark mode, paired

#0F766E

with a subtle radial glow and a 56px precision dual-arc circular SVG spinner in deep clinical teal ()

#E2E8F0

over a muted ring track (). We explicitly reject aggressive brand splash screens, bouncing dots, orheavy Lottie JSON bundles that delay initial paint.

—

NaN

**Doctors ****&**** Statistics Resilience: **Neither section blocks page interactivity. Both render exact-height shimmering skeletons immediately upon shell mount. If the Doctors endpoint returns HTTP 5xx, times out past 10 seconds, or drops offline, the section falls back to a calm clinical recovery panel (or verified cached roster when available) with a one-click retry action. If Statistics fail to arrive, cards display an honest em-

dash (

) or timestamped last-verified snapshot—never fabricated zeroes or raw

strings.

- **Progressive**** ****Profile**** ****Avatar**** ****Morph:**** **Every doctor card and user profile header renders an inline geometric SVG silhouette (or deterministic monogram) immediately. When the remote portrait finishes downloading

320ms

transform

and decoding, the two layers cross-fade and gently normalize scale overusing GPU-composited

opacity

properties (
and

), avoiding layout recalculation.

- **Form Validation ****&**** Password Checklist: **Required inputs display explicit inline error labels (e.g., *"**Username is required**"*) when submitted empty. Uniqueness collisions during signup (username or email already taken) display field-scoped error messages upon clicking the submit button after server verification. Underneath the password input, a clean, label-free checklist displays each complexity rule beside a 16px circular indicator that transitions smoothly into an emerald green circle with a crisp white checkmark as each condition is met.

**C**** ****H**** ****A**** ****P**** ****T**** ****E**** ****R**** ****2**

**/docs**

as the Single Source of Truth

Engineering organizations frequently suffer from documentation drift: design files live in Figma, API error codes live in Slack threads, QA edge cases live in stale Jira tickets, and actual runtime behavior diverges silently in pull requests. To eliminate institutional memory loss, this repository enforces a strict **Docs-as-Code Single Source**

**of**** ****Truth**** **model anchored inside a top-level Playwright tests.

## 2.1 Canonical Repository &

directory versioned alongside application code and

/docs

**/docs**

Directory Topology

Every developer, designer, QA automation engineer, and AI coding assistant contributing to the project must

/docs

/docs

/src

/

consultbefore implementing a component or writing a test. The repository topology cleanly separates

normative specifications (

project-root/

│	├── ADR-002-section-fallback-hierarchy.md

│	├── ADR-003-progressive-avatar-morph.md

│	├── ADR-004-form-validation-and-password-checklist.md

│	└── ADR-005-playwright-deterministic-harness.md

├── src/	# Production Frontend Application

│	├── components/

│	├── features/

│	└── styles/

├── tests/	# Playwright E2E, Visual & Accessibility Suite

│	├── playwright.config.ts

│	├── fixtures/

│	├── mocks/

│	├── page-objects/

│	└── specs/

└── scripts/

└── verify-docs-sync.mjs	# CI script ensuring code/test/doc parity

tests

).
), application source code (

), and automated behavioral verification (

| ├── | docs/ | # | SINGLE SOURCE OF TRUTH (Normative Specs) |
| --- | --- | --- | --- |
| │ | ├── 00-index.md | # | Master navigation, ownership & doc status matrix |
| │ | ├── 01-architecture.md | # | System topology, hydration lifecycle & boundaries |
| │ | ├── 02-design-tokens.md | # | Palette, typography, radii, elevation & motion tokens |
| │ | ├── 03-loading-and-fallbacks.md | # | Boot SVG, Doctors & Statistics skeletons/fallbacks |
| │ | ├── 04-avatar-morphing.md | # | Inline SVG silhouettes, decode lifecycle & morph physics |
| │ | ├── 05-forms-and-validation.md | # | Required labels, 409 uniqueness & password checklist |
| │ | ├── 06-seo-and-sitemap.md | # | sitemap.xml, robots.txt, canonicals & structured data |
| │ | ├── 07-playwright-testing.md | # | /tests structure, mock contracts & flaky-test policy |
| │ | ├── 08-definition-of-done.md | # | Mandatory pre-merge & component completion gates |
| │ | ├── api-contracts/ | # | OpenAPI / JSON Schema contracts for APIs |
| │ | │ ├── doctors.schema.json | # | /api/v1/doctors response & error envelopes |
| │ | │ ├── statistics.schema.json | # | /api/v1/statistics KPI payload & nullability rules |
| │ | │ └── auth-signup.schema.json | # | /api/v1/auth/signup 201, 400 & 409 conflict schema |
| │ | └── adr/ | # | Architecture Decision Records (Immutable History) |
| │ | ├── ADR-001-inline-boot-svg.md |  |  |

## 2.2 Document Ownership & Normative Contract Matrix

/docs

Each file insidecarries explicit YAML frontmatter declaring its document ID, code owners, linked sourcedirectories, linked Playwright test files, and last verified commit hash. This metadata transforms static Markdown files into machine-auditable governance contracts.

| **Documentation**** ****File** | **Domain ****Authority** | **Linked**** ****Production**** ****Modules** | **Linked**** ****Playwright**** ****Specs** |
| --- | --- | --- | --- |
| docs/01-architecture.md | Staff Frontend Architect | src/app/layout.tsx , src/ providers/ | tests/specs/01-boot-loader.spec.ts |
| docs/02-design-tokens.md | Design Systems Lead | src/styles/tokens.css , tailwind.config.ts | tests/specs/07-a11y-visual.spec.ts |
| docs/03-loading-and-fallbacks.md | Resilience Guild | src/features/doctors/ , src/ features/stats/ | 02-doctors-resilience.spec.ts , 03-statistics-resilience.spec.ts |
| docs/04-avatar-morphing.md | UI Performance Lead | src/components/ ProgressiveAvatar/ | tests/specs/04-avatar-morph.spec.ts |
| docs/05-forms-and-validation.md | Identity & UX Lead | src/features/auth/ , src/ components/forms/ | tests/specs/05-forms-validation.spec.ts |
| docs/06-seo-and-sitemap.md | Growth & Platform Eng | src/app/sitemap.ts , src/app/ robots.ts | tests/specs/06-sitemap-seo.spec.ts |
| docs/07-playwright-testing.md | QA Automation Lead | tests/fixtures/ , tests/mocks/ | All files under tests/specs/ *.spec.ts |
| docs/08-definition-of-done.md | Engineering Manager | .github/ PULL_REQUEST_TEMPLATE.md | CI workflow .github/ workflows/ci-release-gate.yml |

## 2.3 Standard Document Frontmatter & Traceability IDs

/docs

REQ-FRM-007

Every specification inside
assigns stable requirement identifiers (e.g.,

,	,

REQ-BOOT-001

REQ-DOC-004

REQ-AVT-002

,
). Playwright tests reference these exact requirement IDs in their

titles

test()

and annotations. When a test fails in CI, engineers can immediately jump from the Playwright trace directly to

/docs

the exact normative paragraph in.

---

doc_id: DOC-05-FORMS

title: Form Validation, Signup Uniqueness & Password Checklist UX version: 2.0.0

status: NORMATIVE

owners: ["@frontend-auth-guild", "@ux-systems"] source_paths:

- src/features/auth/SignupForm.tsx

- src/features/auth/LoginForm.tsx

- src/components/forms/PasswordChecklist.tsx test_paths:

- tests/specs/05-forms-validation.spec.ts requirements:

- REQ-FRM-001 # Required field empty validation label

- REQ-FRM-002 # Signup 409 uniqueness conflict surfaced on submit click

- REQ-FRM-003 # Label-free password checklist positioned below input

- REQ-FRM-004 # Circular rule indicator transitions to clinical green when met

---

## 2.4 Architecture Decision Record (ADR) Protocol

Whenever a team proposes altering an established architectural choice—for example, changing the global loader timeout, modifying the password strength rules, or adjusting avatar morph easing curves—the engineer

/docs/adr/

must submit an ADR in superseded decisions are marked
within the same pull request. Historical ADRs are never deleted;

Status: Superseded by ADR-NNN

to preserve institutional rationale.

| **NORMATIVE**** ****RULE**** ****—**** ****DOC-FIRST**** ****CHANGE**** ****CONTROL** If a pull request modifies behavior in src/components/ProgressiveAvatar/ , src/features/doctors/ , src/features/stats/ , src/features/auth/ , or src/app/sitemap.ts without updating the corresponding /docs/*.md contract or referencing an unchanged requirement ID in the PR description, the CI job docs-sync-guard fails automatically and blocks merge. |
| --- |

### Sample ADR Format (ADR-004 Excerpt)

# ADR-004: Clinical Form Error Presentation & Label-Free Password Checklist ## Status

Accepted (2026-12-16)

## Context

User testing on clinical signup flows revealed two friction points:

1. Users clicking "Create Account" with an existing username or email received a vague toast notification at the top-right corner, missing the field causing failure.

2. Password fields with verbose paragraph instructions and a redundant "Password Requirements:" header created vertical bloat and visual anxiety on mobile screens.

## Decision

1. Required empty fields display a concise inline error label directly beneath the input, linked via aria-describedby and styled with clinical crimson (#DC2626).

2. Uniqueness conflicts (HTTP 409) detected upon clicking Submit map directly to the conflicting input field (username or email) with clear recovery guidance.

3. Password rules render directly below the password input with NO heading label. Each rule begins with a 16px circular indicator that transitions smoothly to clinical green (#16A34A) with an inner white checkmark as soon as the rule is satisfied.

## Consequences

- Reduces signup abandonment caused by silent validation errors.

- Requires deterministic Playwright tests mocking 409 responses and verifying circle state transitions across click, input, blur, and submit events.

## 2.5 Automated CI Documentation Synchronization Check

/docs

/docs/*.md

source_paths

To preventfrom becoming shelfware, a lightweight Node.js verification script runs on every pull request.

It parses YAML frontmatter across all

files, verifies that every referenced

and

test_paths

REQ-*

file still exists on disk, confirms that everyidentifier declared in documentation appears inat least one Playwright test specification, and flags stale documentation whenever a watched source module changes without doc review sign-off.

// scripts/verify-docs-sync.mjs import fs from 'node:fs'; import path from 'node:path';

import matter from 'gray-matter';

const DOCS_DIR = path.resolve('docs');

const TESTS_DIR = path.resolve('tests/specs');

function collectTestContents() { return fs.readdirSync(TESTS_DIR)

.filter((f) => f.endsWith('.spec.ts'))

.map((f) => fs.readFileSync(path.join(TESTS_DIR, f), 'utf8'))

.join('

');

}

function validateDocs() {

const allTests = collectTestContents(); const errors = [];

for (const file of fs.readdirSync(DOCS_DIR)) { if (!file.endsWith('.md')) continue;

const raw = fs.readFileSync(path.join(DOCS_DIR, file), 'utf8'); const { data } = matter(raw);

for (const relPath of [...(data.source_paths ?? []), ...(data.test_paths ?? [])]) { if (!fs.existsSync(path.resolve(relPath))) {

errors.push(`[BROKEN LINK] docs/${file} references missing file: ${relPath}`);

}

}

for (const reqId of data.requirements ?? []) { if (!allTests.includes(reqId)) {

errors.push(`[UNVERIFIED REQ] ${reqId} in docs/${file} has no matching Playwright test.`);

}

}

}

if (errors.length > 0) {

console.error('Docs-as-Source-of-Truth Verification Failed: ' + errors.join('

'));

process.exit(1);

}

console.log('Docs-as-Source-of-Truth check passed: 100% link and requirement coverage.');

}

validateDocs();

## 2.6 Requirement Traceability Matrix (RTM)

The master traceability matrix below links every major functional requirement discussed in this manual to its owning specification file, runtime implementation unit, and automated Playwright verification test:

| **Requirement ****ID** | **Specification**** ****Summary** | **Source**** ****Doc** | **Playwright**** ****Spec** |
| --- | --- | --- | --- |
| REQ-BOOT-001 | Inline pre-hydration SVG spinner renders before JS bundle execution with slate backdrop | 03-loading-and-fallbacks.md | 01-boot-loader.spec.ts |
| REQ-BOOT-002 | Boot overlay unmounts cleanly with fade transition and zero CLS upon hydration | 03-loading-and-fallbacks.md | 01-boot-loader.spec.ts |
| REQ-DOC-001 | Doctors section displays exact-geometry shimmer skeleton cards while fetching | 03-loading-and-fallbacks.md | 02-doctors-resilience.spec.ts |
| REQ-DOC-002 | Doctors API 500/timeout/offline displays fallback card with working retry recovery | 03-loading-and-fallbacks.md | 02-doctors-resilience.spec.ts |
| REQ-STAT-001 | Statistics KPI grid displays fixed-height skeletons without shifting layout | 03-loading-and-fallbacks.md | 03-statistics-resilience.spec.ts |
| REQ-STAT-002 | Statistics outage shows cached snapshot or em-dash fallback; never NaN or fake 0 | 03-loading-and-fallbacks.md | 03-statistics-resilience.spec.ts |
| REQ-AVT-001 | Profile avatar renders inline default SVG silhouette instantaneously at T+0 | 04-avatar-morphing.md | 04-avatar-morph.spec.ts |
| REQ-AVT-002 | Loaded photo smoothly morphs over SVG; broken image URL retains SVG cleanly | 04-avatar-morphing.md | 04-avatar-morph.spec.ts |
| REQ-FRM-001 | Empty required fields (username/ password) show inline required error labels | 05-forms-and-validation.md | 05-forms-validation.spec.ts |
| REQ-FRM-002 | Signup click detecting existing username/email displays field-level uniqueness error | 05-forms-and-validation.md | 05-forms-validation.spec.ts |
| REQ-FRM-003 | Password checklist renders directly underneath input with zero heading label | 05-forms-and-validation.md | 05-forms-validation.spec.ts |
| REQ-FRM-004 | Each password rule displays small circle indicator that turns green when met | 05-forms-and-validation.md | 05-forms-validation.spec.ts |
| REQ-SEO-001 | /sitemap.xml returns HTTP 200 valid XML including static and doctor routes | 06-seo-and-sitemap.md | 06-sitemap-seo.spec.ts |
| REQ-SEO-002 | /robots.txt declares canonical sitemap directive and disallows private auth routes | 06-seo-and-sitemap.md | 06-sitemap-seo.spec.ts |

**C**** ****H**** ****A**** ****P**** ****T**** ****E**** ****R**** ****3**

# Visual Design Tokens, Clinical Aesthetic & Motion Physics

A professional user interface feels cohesive because every color, border radius, shadow, skeleton shimmer, spinner stroke, and validation icon derives from a disciplined token system rather than ad-hoc hex values. For a medical and clinical platform, the aesthetic direction is **Clinical Minimalism**: calm neutral surfaces, crisp typographic hierarchy, high-trust deep teal accents, restrained motion curves, and unambiguous semantic feedback colors that satisfy WCAG 2.2 AA contrast ratios across both light and dark modes.

## 3.1 Semantic Color Palette & Accessibility Contrast Verification

4.5:1

3.0:1

All foreground-to-background pairings are mathematically verified against WCAG 2.2 luminance contrast

thresholds (minimum

for normal body text and form error labels, minimum

for large headings,

icons, focus rings, and interactive circle indicators).

| **Token**** ****Name** | **Light**** ****Mode ****Hex** | **Dark**** ****Mode ****Hex** | **Semantic**** ****Role**** ****&**** ****Contrast**** ****Notes** |
| --- | --- | --- | --- |
| --surface-canvas | #F8FAFC | #0F172A | Global page background & pre-hydration boot screen backdrop. |
| --surface-card | #FFFFFF | #1E293B | Doctor cards, KPI metric tiles, authentication form containers. |
| --surface-skeleton | #E2E8F0 | #334155 | Base skeleton block fill and spinner circular track stroke. |
| --brand-primary | #0F766E | #14B8A6 | Primary clinical teal: spinner active arc, CTA buttons, focus rings (5.4:1 on white). |
| --brand-secondary | #0284C7 | #38BDF8 | Secondary medical blue: links, interactive badges, subtle gradient highlights. |
| --ink-primary | #0F172A | #F8FAFC | Primary headlines, doctor names, KPI figures (16.8:1 on canvas). |
| --ink-muted | #475569 | #94A3B8 | Subtitles, timestamps, unmet password checklist rule text (7.1:1 on white). |
| --status-success | #16A34A | #22C55E | Password checklist satisfied green circle fill, recovery banners. |
| --status-success-ink | #15803D | #4ADE80 | High-contrast green text for confirmed password rules (5.1:1 on white). |

| **Token**** ****Name** | **Light**** ****Mode ****Hex** | **Dark**** ****Mode ****Hex** | **Semantic**** ****Role**** ****&**** ****Contrast**** ****Notes** |
| --- | --- | --- | --- |
| --status-error | #DC2626 | #F87171 | Required field error labels, 409 uniqueness conflict text & input border (4.8:1 on white). |
| --status-warn | #D97706 | #FBBF24 | Stale snapshot notice, offline banner, degraded network warning. |

## 3.2 CSS Custom Properties Source Token File

src/styles/tokens.css

<head>

The canonical token stylesheet ( selectively inlined into the critical color ramps without flicker.
) is imported both into the main application bundle and block so the pre-hydration loader and hydrated UI share identical

/* src/styles/tokens.css - Synchronized with docs/02-design-tokens.md */

:root {

/* Surfaces */

--surface-canvas: #F8FAFC;

--surface-card: #FFFFFF;

--surface-subtle: #F1F5F9;

--surface-skeleton: #E2E8F0;

--surface-skeleton-highlight: #F8FAFC;

/* Borders */

--border-subtle: #E2E8F0;

--border-strong: #CBD5E1;

--border-focus: #0F766E;

/* Brand & Ink */

--brand-primary: #0F766E;

--brand-primary-hover: #115E59;

--brand-secondary: #0284C7;

--ink-primary: #0F172A;

--ink-secondary: #334155;

--ink-muted: #475569;

/* Semantic Status */

--status-success: #16A34A;

--status-success-ink: #15803D;

--status-success-bg: #F0FDF4;

--status-error: #DC2626;

--status-error-bg: #FEF2F2;

--status-warn: #D97706;

--status-warn-bg: #FFFBEB;

/* Motion Physics */

--ease-standard: cubic-bezier(0.22, 1, 0.36, 1);

--ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);

--ease-linear: linear;

--dur-fast: 160ms;

--dur-medium: 280ms;

--dur-morph: 320ms;

--dur-exit: 240ms;

/* Radii & Shadows */

--radius-sm: 6px;

--radius-md: 10px;

--radius-lg: 14px;

--radius-full: 9999px;

--shadow-card: 0 1px 3px rgba(15, 23, 42, 0.06), 0 1px 2px rgba(15, 23, 42, 0.04);

--shadow-focus: 0 0 0 3px rgba(15, 118, 110, 0.22);

--shadow-error-focus: 0 0 0 3px rgba(220, 38, 38, 0.20);

}

@media (prefers-color-scheme: dark) {

:root[data-theme="system"],

:root:not([data-theme="light"]) {

--surface-canvas: #0F172A;

--surface-card: #1E293B;

--surface-subtle: #1E293B;

--surface-skeleton: #334155;

--surface-skeleton-highlight: #475569;

--border-subtle: #334155;

--border-strong: #475569;

--brand-primary: #14B8A6;

--ink-primary: #F8FAFC;

--ink-secondary: #E2E8F0;

--ink-muted: #94A3B8;

--status-success: #22C55E;

--status-success-ink: #4ADE80;

--status-error: #F87171;

}

}

## 3.3 Typography, Tabular Numerals & Spacing Rhythm

Inter

Clinical data requires extreme scannability. Body copy uses a crisp geometric sans-serif stack (, fallingback to system UI fonts for instant first paint without invisible text flashes). All KPI statistics, appointment

font-variant-numeric: tabular-nums

timestamps, and doctor experience counts explicitly enableso numerical updates or animated count-ups never cause horizontal text jitter.

| **Type**** ****Scale**** ****Role** | **Size**** ****/**** ****Line ****Height** | **Weight** | **Specific**** ****Engineering**** ****Usage** |
| --- | --- | --- | --- |
| text-display | 32px / 1.2 | 700 | Primary page headings and hero titles |
| text-kpi | 28px / 1.15 | 700 (tabular) | Statistics KPI values and em-dash fallback glyphs |
| text-section | 20px / 1.3 | 700 | Section headers ("Featured Doctors", "Clinical Impact") |
| text-card-title | 16px / 1.4 | 600 | Physician full names, fallback card titles |
| text-body | 14.5px / 1.55 | 400 | Form inputs, biographies, error recovery descriptions |
| text-caption | 13px / 1.45 | 500 | Required field error labels, password checklist rules, stale timestamps |

## 3.4 Motion Choreography & Reduced-Motion Accessibility

opacity

transform

stroke-

Motion in clinical software must communicate state transitions calmly without distracting users or triggering vestibular discomfort. Every animation adheres to three rules:

width

height

top

margin

1. **GPU-Composited**** ****Properties**** ****Only:**** **Animations are restricted to

,

, and

dashoffset

. Animating layout thrashing.
,

,

, or

is prohibited because it triggers main-thread

320ms

240ms

2. **Sub-350ms**** ****Perceived**** ****Snappiness:**** **Avatar morphs complete in	, loader exits complete in	,

200ms

and password checklist green circle pop-ins complete in. No UI feedback ever feels sluggish.

**prefers-reduced-motion**

3. **First-Class**	**Support:**** **When the operating system requests reduced motion,

skeleton shimmers switch to a static muted tone, the boot spinner replaces continuous rotation with a gentle static opacity pulse, avatar morphs use a subtle 150ms cross-fade with zero scaling or blur, and password circles transition color immediately without spring overshoot.

/* Global Reduced-Motion Guardrail */ @media (prefers-reduced-motion: reduce) {

.boot-spinner-arc {

animation: boot-gentle-pulse 1.8s ease-in-out infinite !important;

}

.skeleton-shimmer::after { animation: none !important; opacity: 0 !important;

}

.avatar-morph-img,

.avatar-morph-svg {

transition: opacity 150ms ease !important; transform: none !important;

filter: none !important;

}

.pwd-circle-indicator {

transition: background-color 120ms ease, border-color 120ms ease !important;

}

}

## 3.5 Focus Management & Keyboard Interaction Contract

Every interactive control across fallback cards, doctor directory tiles, authentication forms, and password

:focus-visible

Tab

outline: 2px solid var(--brand-primary); outline-offset: 2px;

visibility toggles must expose a visible focus outline using distracting focus halos on buttons, while keyboard navigation via 2px clinical teal ring offset by 2px (Form inputs in an invalid error state switch their focus ring to crimson ( users always recognize field state even without relying solely on color.

/

. Mouse clicks do not leave

Shift+Tab

immediately renders a crisp).

--shadow-error-focus

) so keyboard

## 3.6 Component Sizing, Touch Targets & Responsive Breakpoints

To prevent accidental taps on mobile devices during appointment booking or account signup, all interactive

44px × 44px

buttons, retry controls, and form inputs enforce a minimum hit area ofon touch viewports. Layoutcontainers align to four canonical breakpoints tested systematically in our Playwright viewport matrix:

| **Breakpoint ****Token** | **Viewport**** ****Width** | **Doctors**** ****Grid Columns** | **Statistics**** ****KPI**** ****Grid** | **Form**** ****Container**** ****Max**** ****Width** |
| --- | --- | --- | --- | --- |
| mobile-sm | 360px – 639px | 1 column stacked | 1 or 2 compact tiles | 100% (16px horizontal padding) |
| tablet | 640px – 1023px | 2 columns (16px gap) | 2 × 2 grid | 440px centered card |

| **Breakpoint ****Token** | **Viewport**** ****Width** | **Doctors**** ****Grid Columns** | **Statistics**** ****KPI**** ****Grid** | **Form**** ****Container**** ****Max**** ****Width** |
| --- | --- | --- | --- | --- |
| desktop | 1024px – 1279px | 3 columns (20px gap) | 4 columns single row | 460px centered card |
| desktop-xl | 1280px+ | 4 columns (24px gap) | 4 columns single row | 460px centered card |

With the governance framework, repository source of truth, and visual design tokens established, Part II details the exact engineering specifications for the zero-latency pre-hydration SVG boot loader and resilient section fallbacks for the Doctors and Statistics modules.

**C**** ****H**** ****A**** ****P**** ****T**** ****E**** ****R**** ****4**

# Pre-Hydration Global Loading SVG Specification

Before the browser downloads, parses, and executes a single kilobyte of application JavaScript, the user judges the reliability of a web platform within the first 300 milliseconds. On mid-tier mobile hardware or hospital cellular networks with variable latency, a traditional single-page application displays an empty white viewport until the client bundle finishes hydrating. To eliminate that perception of failure, our architecture embeds a self-contained, zero-dependency, vector-rendered pre-hydration boot loader directly inside the initial HTML

document.

## 4. 1 Professional Aesthetic Direction: Clinical Minimalism

Selecting an appropriate visual treatment for a pre-hydration loader requires balancing brand authority with cognitive calm. Overly theatrical splash screens, bouncing novelty icons, or bright saturated full-screen color washes quickly become irritating on repeat visits and signal amateur engineering. Conversely, an unstyled browser spinner provides zero reassurance that the application shell is actively booting.

We standardize on a **Clinical**** ****Minimalist**** ****Dual-Arc**** ****Vector**** ****Loader**** **centered on an atmospheric neutral backdrop:

#F8FAFC

**Backdrop**** ****Surface:**** **Soft elevated alabaster slate (
) in light mode and deep midnight slate (

) in dark mode,

#0F172A

radial-gradient(circle at 50% 42%, rgba(15, 118, 110,

enhanced with a subtle, non-distracting radial atmospheric gradient (0.06) 0%, transparent 62%)

) that frames the center of focus without visual noise.

56px × 56px

#14B8A6

**Circular**** ****SVG**** ****Geometry:**** **A precisionvector ring composed of a faint 360-degree structural track

stroke-linecap="round"

( stroke-width: 3.25 , rounded line caps (
) and a smooth tapered clinical teal active arc (

#E2E8F0

#0F766E

).
in light mode,

in dark mode) with

22%

**Secondary**** ****Accent**** ****Ring:**** **An ultra-subtle inner counter-rotating hairline arc at instrument precision without adding CPU cost.
opacity provides optical depth and medical-

index.html

**Zero**** ****External**** ****Asset**** ****Requests:**** **Every gradient, keyframe, color variable, and SVG path lives inline inside(or the SSRLIGHT MODE BACKDROP (#F8FAFC)

DARK MODE BACKDROP (#0F172A)

Preparing your workspace…

Arc: #0F766E | Track: #E2E8F0 | 56px

Preparing your workspace…

Arc: #14B8A6 | Track: #1E293B | 56px

*Figure** **4.1:** **Clinical** **Minimalist** **pre-hydration** **global** **boot** **screen** **rendered** **in** **both** **light** **and** **dark** **operating** **system** **themes.*

root document). The loader paints at First Contentful Paint with zero external fonts, zero image downloads, and zero JavaScript execution.

## 4.2 Exact Inline HTML, CSS & SVG Implementation

index.html

The pre-hydration overlay MUST live directly inside(for Vite/CRA/SPA architectures) or in the non-blocking root shelldocument (foCr liSniScaRl Pforrataml EenwginoerekrsingprSitoarndtaordcl|ieSnintgslecSrioputrcheyodf rTaruttihon(/d).ocNs)otice how the overlay uses position: fixed; in**P**s**a**e**g**t**e**:**20**0**o**;**f**** ****9**z**5**-index:

9999;

so it covers the viewport cleanly without altering document flow height or introducing layout shift upon removal.

<!-- index.html: Zero-Latency Pre-Hydration Boot Loader -->

<!DOCTYPE html>

<html lang="en">

<head>

<meta charset="UTF-8" />

<meta name="viewport" content="width=device-width, initial-scale=1.0" />

<title>Clinical Portal</title>

<style id="boot-loader-critical-css">

:root {

--boot-bg: #F8FAFC;

--boot-glow: rgba(15, 118, 110, 0.07);

--boot-track: #E2E8F0;

--boot-arc: #0F766E;

--boot-accent: rgba(2, 132, 199, 0.35);

--boot-text: #475569;

}

@media (prefers-color-scheme: dark) {

:root {

--boot-bg: #0F172A;

--boot-glow: rgba(20, 184, 166, 0.14);

--boot-track: #1E293B;

--boot-arc: #14B8A6;

--boot-accent: rgba(56, 189, 248, 0.42);

--boot-text: #94A3B8;

}

}

#app-boot-loader { position: fixed; inset: 0;

z-index: 9999; display: flex;

flex-direction: column; align-items: center; justify-content: center; gap: 16px;

background-color: var(--boot-bg);

background-image: radial-gradient(circle at 50% 42%, var(--boot-glow) 0%, transparent 60%);

opacity: 1; visibility: visible;

transition: opacity 240ms cubic-bezier(0.22, 1, 0.36, 1), visibility 240ms linear;

}

#app-boot-loader[data-state="exiting"] { opacity: 0;

visibility: hidden; pointer-events: none;

}

.boot-svg { width: 56px; height: 56px;

animation: boot-rotate 1.15s linear infinite; will-change: transform;

}

.boot-arc-primary { stroke: var(--boot-arc); stroke-dasharray: 96 150;

stroke-dashoffset: 0;

animation: boot-dash 1.45s cubic-bezier(0.4, 0, 0.2, 1) infinite;

}

.boot-arc-inner {

stroke: var(--boot-accent); transform-origin: center;

animation: boot-counter-rotate 2.2s linear infinite;

}

.boot-caption {

font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 13px;

font-weight: 500; letter-spacing: 0.01em;

color: var(--boot-text); margin: 0;

}

#boot-slow-recovery { display: none; margin-top: 8px; text-align: center;

font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 12.5px;

color: var(--boot-text);

}

@keyframes boot-rotate {

100% { transform: rotate(360deg); }

}

@keyframes boot-counter-rotate {

100% { transform: rotate(-360deg); }

}

@keyframes boot-dash {

0%	{ stroke-dasharray: 12 150; stroke-dashoffset: 0; }

50% { stroke-dasharray: 88 150; stroke-dashoffset: -36; }

100% { stroke-dasharray: 12 150; stroke-dashoffset: -124; }

}

@media (prefers-reduced-motion: reduce) {

.boot-svg, .boot-arc-primary, .boot-arc-inner { animation: none !important;

}

.boot-arc-primary {

stroke-dasharray: 72 150;

animation: boot-pulse 1.8s ease-in-out infinite !important;

}

@keyframes boot-pulse {

0%, 100% { opacity: 0.45; }

50% { opacity: 1; }

}

}

</style>

</head>

<body>

<div id="app-boot-loader" role="status" aria-live="polite" aria-busy="true" data-testid="app-boot-loader">

<svg class="boot-svg" viewBox="0 0 56 56" fill="none" aria-hidden="true">

<circle cx="28" cy="28" r="23" stroke="var(--boot-track)" stroke-width="3.25" />

<circle cx="28" cy="28" r="23" class="boot-arc-primary" stroke-width="3.25" stroke-linecap="round" />

<circle cx="28" cy="28" r="16" class="boot-arc-inner" stroke-width="1.5" stroke-dasharray="20 82" stroke-linecap="round" />

</svg>

<p class="boot-caption">Loading clinical portal…</p>

<div id="boot-slow-recovery" role="alert">

Taking longer than expected. <button type="button" onclick="window.location.reload()">Reload page</button>

</div>

</div>

<div id="root"></div>

<script>

// Watchdog: if JS bundle fails to hydrate within 12 seconds, expose manual reload window. BOOT_WATCHDOG   = window.setTimeout(function () {

var el = document.getElementById('boot-slow-recovery'); if (el) el.style.display = 'block';

}, 12000);

</script>

<script type="module" src="/src/main.tsx"></script>

</body>

</html>

## 4.3 Deterministic Hydration Handshake & Clean Unmount

loader.remove()

Removing the boot overlay abruptly viaon the first tick of JavaScript execution creates aharsh visual pop before React commits its initial DOM tree. Conversely, forgetting to delete the overlay node from the DOM leaves a hidden fixed element that can intercept screen readers or leak memory. The canonical

requestAnimationFrame

teardown helper waits for the first painted React frame using double, triggers the240ms CSS fade-out, clears the 12-second watchdog timer, and detaches both the DOM element and its inline critical stylesheet cleanly.

// src/bootstrap/dismissBootLoader.ts export function dismissBootLoader(): void {

if (typeof window === 'undefined') return;

if (window. BOOT_WATCHDOG ) { window.clearTimeout(window. BOOT_WATCHDOG ); delete window. BOOT_WATCHDOG ;

}

const loader = document.getElementById('app-boot-loader'); if (!loader || loader.dataset.state === 'exiting') return;

// Wait two frames so the hydrated shell has painted underneath requestAnimationFrame(() => {

requestAnimationFrame(() => { loader.setAttribute('aria-busy', 'false'); loader.dataset.state = 'exiting';

const cleanup = () => { loader.remove();

document.getElementById('boot-loader-critical-css')?.remove();

};

const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; if (prefersReduced) {

cleanup();

} else {

loader.addEventListener('transitionend', cleanup, { once: true });

// Safety fallback in case transitionend is throttled in background tab window.setTimeout(cleanup, 320);

}

});

});

}

## 4.4 Boot Loader Timing & Edge-Case Matrix

Every boot scenario from cached desktop loads to catastrophic CDN script outages has a defined UX outcome:

| **Runtime**** ****Scenario** | **Expected**** ****Boot**** ****Loader**** ****Behavior** | **Verification**** ****Requirement** |
| --- | --- | --- |
| **Fast**** ****Warm**** ****Load (****<****150ms)** | Paints briefly or exits immediately upon hydration without flicker or blocking LCP. | REQ-BOOT-002 : Zero CLS, element detached within 500ms of mount. |
| **Slow**** ****3G**** ****Bundle**** ****(2s–****6s)** | Displays centered dual-arc teal SVG spinner over alabaster slate backdrop with smooth rotation. | REQ-BOOT-001 : Visible before JS bundle resolves; aria-busy="true" . |
| **Stalled**** ****Script**** ****(****>****12s)** | Inline watchdog reveals non-alarming slow-load recovery notice with functional Reload button. | REQ-BOOT-003 : Simulated hung main bundle exposes recovery button at T+12s. |

| **Runtime**** ****Scenario** | **Expected**** ****Boot**** ****Loader**** ****Behavior** | **Verification**** ****Requirement** |
| --- | --- | --- |
| **JavaScript**** ****Disabled ****(**** ****<****noscript****>**** ****)** | A sibling <noscript> rule hides the infinite spinner and displays accessible instructions to enable JS. | Prevents infinite spinner trap in restricted browser contexts. |
| **Reduced**** ****Motion Enabled** | Rotation stops; gentle opacity pulse communicates active loading without vestibular strain. | REQ-BOOT-004 : Verified under Playwright reducedMotion: 'reduce' . |

**C**** ****H**** ****A**** ****P**** ****T**** ****E**** ****R**** ****5**

# Doctors Directory Section: Skeletons & Multi-Tier Fallbacks

Once the application shell hydrates and the global pre-hydration loader fades away, individual page sections take ownership of their own asynchronous data lifecycles. The Doctors Directory is one of the highest-traffic,

highest-trust modules on the platform. If the physician directory API takes 900 milliseconds on a mobile network, or suffers a transient 503 database failover, the surrounding page navigation, search filters, and footer MUST remain completely interactive while the Doctors section transitions cleanly through its state machine.

## 5.1 Doctors Section Finite State Machine

isLoading

Every data-driven section implements an explicit 6-state machine rather than ad-hoc boolean flags (,isError

) that allow impossible UI states (such as showing both an error card and skeleton cards simultaneously).READY (200 OK > 0)

Render Doctor Cards + Write Stale Cache Snapshot

User clicks "Retry"

LOADING

6x Shimmer Skeletons

(Min 220ms anti-flash)

EMPTY (200 OK, 0 items)

Honest Empty Directory Offer "Reset Filters" CTA

TIER 1: CACHED SNAPSHOT

Show last verified doctors + Amber "Last updated" & Retry

ERROR / TIMEOUT (>10s)

5xx, Network Offline, Malformed Evaluate Fallback Tier

TIER 2: RECOVERY CARD

Calm clinical outage panel + "Try Again" & Phone Fallback

*Figure** **5.1:** **Doctors** **Directory** **finite** **state** **machine** **separating** **Empty,** **Cached** **Snapshot** **Fallback,** **and** **Clinical** **Recovery** **Fallback.*

## 5.2 Exact-Geometry Skeleton Card Architecture

A common mistake in frontend skeleton engineering is rendering generic gray rectangles whose height differs from the real doctor card. When data arrives, the entire page below the Doctors grid jumps vertically, ruining

20px

236px

72px

Cumulative Layout Shift (CLS). Our Doctors skeleton shares the exact CSS grid tracks, card padding (),

12px

40px

<DoctorCard />

border radius (
), minimum height (

), circular avatar diameter (

), and action button height

(

) as the hydrated

component.

// src/features/doctors/DoctorCardSkeleton.tsx import React from 'react';

export const DoctorCardSkeleton: React.FC = () => (

<article

className="doctor-card doctor-card--skeleton" aria-hidden="true"

data-testid="doctor-card-skeleton"

>

<div className="doctor-card  header">

{/* Exact 72x72 circular avatar placeholder matching ProgressiveAvatar */}

<div className="skeleton-block skeleton-circle" style={{ width: 72, height: 72 }} />

<div className="doctor-card  meta">

<div className="skeleton-block" style={{ width: '74%', height: 18, borderRadius: 4 }} />

<div className="skeleton-block" style={{ width: '52%', height: 14, borderRadius: 4,

marginTop: 8 }} />

<div className="skeleton-block" style={{ width: '38%', height: 22, borderRadius: 999, marginTop: 10 }} />

</div>

</div>

<div className="doctor-card  body">

<div className="skeleton-block" style={{ width: '100%', height: 13, borderRadius: 4 }} />

<div className="skeleton-block" style={{ width: '86%', height: 13, borderRadius: 4, marginTop:

8 }} />

</div>

<div className="doctor-card  footer">

<div className="skeleton-block" style={{ width: '100%', height: 40, borderRadius: 8 }} />

</div>

</article>

);

The skeleton grid container wraps the six placeholder cards inside a semantic landmark declaring

role="region"

aria-label="Medical Specialists"

,"Loading available doctors…"

hidden screen-reader status string (
, and

alongside a single visually

aria-busy="true"

aria-

). Individual skeleton cards carry

hidden="true"

so assistive technologies never read empty boxes aloud.

## 5.3 Timeout Ceiling, Automatic Retries & Multi-Tier Fallbacks

AbortController

Network calls to explicit
must never hang indefinitely. Our resilient data hook enforces an

GET /api/v1/doctors

timeout of **10,000**** ****milliseconds**** **per attempt, paired with a bounded automatic retry

600ms

schedule for transient transport/5xx errors (maximum 2 retries using exponential backoff + jitter:then

1500ms

4xx

). Clientresponses (such as 400 or 404) are never retried blindly.

| **Fallback**** ****Tier** | **Trigger**** ****Condition** | **Visual Presentation ****&**** User Controls** |
| --- | --- | --- |
| **Tier**** ****0**** ****—**** ****Slow Network Hint** | Request pending > 4,000ms (initial load) | Skeleton remains visible; subtle non-intrusive caption appears: *"**Still connecting to the medical directory…**"* |
| **Tier**** ****1**** ****—** **Verified**** ****Stale Cache** | API fails (5xx / timeout / offline) AND local cache < 24h exists | Renders cached doctor cards immediately under a soft amber banner: *"**Showing** **saved** **directory** **from** **[HH:MM].** **Live** **availability** **could** **not** **be refreshed.**"** *+ inline **Refresh **button. |

| **Fallback**** ****Tier** | **Trigger**** ****Condition** | **Visual Presentation ****&**** User Controls** |
| --- | --- | --- |
| **Tier**** ****2**** ****— ****Clinical** **Recovery**** ****Panel** | API fails AND no valid local cache exists | Renders a calm bordered card matching grid container height with medical-shield SVG icon, honest headline (*"**Medical directory **temporarily unavailable**"*), actionable **Try**** ****Again **button, and clinical scheduling desk phone number fallback. |
| **Tier 3 — ****Honest**** ****Empty State** | API returns HTTP 200 with items: [] | Distinct from errors! Shows search-filter SVG, *"**No** **doctors** **match** **your current specialty filter**"*, and a **Clear Filters **button. |
| **Tier 4 — ****Runtime**** ****Error Boundary** | Unexpected JS exception during doctor card rendering | Section-scoped React Error Boundary catches crash, logs telemetry with correlation ID, and renders Tier 2 Recovery Panel without unmounting the rest of the page. |

## 5.4 Production Resilient Doctors Section Implementation

The reference component below implements the complete lifecycle: abortable fetch with runtime schema

validation, local snapshot persistence, automatic retry handling, zero-CLS skeleton rendering, and both Tier 1 (stale snapshot) and Tier 2 (clinical recovery card) fallback surfaces.

// src/features/doctors/DoctorsSection.tsx

import React, { useCallback, useEffect, useRef, useState } from 'react'; import { DoctorCard } from './DoctorCard';

import { DoctorCardSkeleton } from './DoctorCardSkeleton';

import { Doctor, DoctorsResponseSchema } from './doctors.schema';

const CACHE_KEY = 'clinical_portal:doctors_snapshot:v1'; const CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000;

const REQUEST_TIMEOUT_MS = 10_000;

interface CachedSnapshot { updatedAt: string; doctors: Doctor[];

}

type SectionState =

| { status: 'loading'; slowNotice: boolean }

| { status: 'ready'; doctors: Doctor[] }

| { status: 'empty' }

| { status: 'stale-fallback'; doctors: Doctor[]; updatedAt: string; reason: string }

| { status: 'error-fallback'; reason: string };

function readValidCache(): CachedSnapshot | null { try {

const raw = window.localStorage.getItem(CACHE_KEY); if (!raw) return null;

const parsed = JSON.parse(raw) as CachedSnapshot;

const age = Date.now() - new Date(parsed.updatedAt).getTime();

if (age > CACHE_MAX_AGE_MS || !Array.isArray(parsed.doctors) || parsed.doctors.length === 0) { return null;

}

return parsed;

} catch { return null;

}

}

export const DoctorsSection: React.FC = () => {

const [state, setState] = useState<SectionState>({ status: 'loading', slowNotice: false }); const abortRef = useRef<AbortController | null>(null);

const loadDoctors = useCallback(async () => { abortRef.current?.abort();

const controller = new AbortController(); abortRef.current = controller;

setState({ status: 'loading', slowNotice: false });

const slowTimer = window.setTimeout(() => {

setState((prev) => (prev.status === 'loading' ? { ...prev, slowNotice: true } : prev));

}, 4000);

const timeoutTimer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS); try {

const response = await fetch('/api/v1/doctors', { signal: controller.signal,

headers: { Accept: 'application/json' },

});

if (!response.ok) {

throw new Error(`HTTP_${response.status}`);

}

const json = await response.json();

const parsed = DoctorsResponseSchema.safeParse(json); if (!parsed.success) {

throw new Error('SCHEMA_VALIDATION_FAILED');

}

const doctors = parsed.data.doctors; if (doctors.length === 0) {

setState({ status: 'empty' }); return;

}

const snapshot: CachedSnapshot = { updatedAt: new Date().toISOString(), doctors }; try {

window.localStorage.setItem(CACHE_KEY, JSON.stringify(snapshot));

} catch {

// Ignore quota errors in private browsing mode

}

setState({ status: 'ready', doctors });

} catch (err) {

if ((err as Error).name === 'AbortError' && abortRef.current !== controller) { return; // Superseded by a newer fetch call

}

const reason =

(err as Error).name === 'AbortError'

? 'The medical directory request timed out.'

: 'We could not connect to the live medical directory.';

const cached = readValidCache(); if (cached) {

setState({

status: 'stale-fallback', doctors: cached.doctors, updatedAt: cached.updatedAt, reason,

});

} else {

setState({ status: 'error-fallback', reason });

}

} finally { window.clearTimeout(slowTimer); window.clearTimeout(timeoutTimer);

}

}, []);

useEffect(() => { void loadDoctors();

return () => abortRef.current?.abort();

}, [loadDoctors]);

return (

<section

aria-labelledby="doctors-heading"

aria-busy={state.status === 'loading'} data-testid="doctors-section" className="section-container"

>

<h2 id="doctors-heading">Our Medical Specialists</h2>

{state.status === 'loading' && (

<>

<span className="sr-only" role="status">Loading medical specialists…</span>

{state.slowNotice && (

<p className="slow-network-hint" role="status" data-testid="doctors-slow-hint"> Still connecting to the medical directory…

</p>

)}

<div className="doctors-grid" data-testid="doctors-skeleton-grid">

{Array.from({ length: 6 }).map((_, idx) => (

<DoctorCardSkeleton key={idx} />

))}

</div>

</>

)}

{state.status === 'ready' && (

<div className="doctors-grid" data-testid="doctors-grid">

{state.doctors.map((doc) => (

<DoctorCard key={doc.id} doctor={doc} />

))}

</div>

)}

{state.status === 'stale-fallback' && (

<>

<div className="fallback-banner fallback-banner--warn" role="status" data-testid="doctors-stale-banner">

<span>

Showing saved specialist directory (last updated {new Date(state.updatedAt).toLocaleTimeString()}). {state.reason}

</span>

<button type="button" onClick={loadDoctors} data-testid="doctors-retry-btn"> Refresh

</button>

</div>

<div className="doctors-grid" data-testid="doctors-grid">

{state.doctors.map((doc) => (

<DoctorCard key={doc.id} doctor={doc} />

))}

</div>

</>

)}

{state.status === 'empty' && (

<div className="fallback-card" role="status" data-testid="doctors-empty-state">

<h3>No specialists currently listed</h3>

<p>Adjust your search criteria or check back shortly as clinic schedules update.</p>

</div>

)}

{state.status === 'error-fallback' && (

<div className="fallback-card fallback-card--error" role="alert" data-testid="doctors-error-fallback">

<h3>Medical directory temporarily unavailable</h3>

<p>{state.reason} You can retry now or call our patient coordination desk at +1 (800) 555-0199.</p>

<button type="button" className="btn-primary" onClick={loadDoctors} data-testid="doctors-retry-btn">

Try Again

</button>

</div>

)}

</section>

);

};

| **CLINICAL**** ****TRUST**** ****GUARDRAIL**** ****—**** ****NEVER**** ****EXPOSE**** ****RAW**** ****STACK**** ****TRACES**** ****OR**** ****HTTP**** ****CODES** End users must never see raw messages such as TypeError: Cannot read properties of undefined or ECONNREFUSED 502 Bad Gateway inside the Doctors fallback panel. Technical error diagnostics belong exclusively in structured observability logs (Sentry / OpenTelemetry) accompanied by a support correlation ID. |
| --- |

**C**** ****H**** ****A**** ****P**** ****T**** ****E**** ****R**** ****6**

# Statistics & KPI Metrics Section: Integrity & Fallbacks

Clinical impact statistics—such as total board-certified physicians, active patients served, average patient satisfaction score, and median appointment wait time—anchor institutional credibility on the landing page and

dashboard. Unlike a directory list where an outage can be replaced by a single recovery card, telemetry and KPI

0

NaN%

undefined

null

metrics carry an acute risk of **data**** ****misrepresentation**. Rendering a fallback value ofwhen the metrics API

fails falsely claims the hospital has zero doctors or zero patients. Rendering destroys credibility immediately.

## 6.1 Data Integrity Rules for Clinical Telemetry

,

, or

Every KPI card inside the Statistics section enforces five strict rendering invariants:

null

0

1. **Zero-Fake-Zero Policy:**** **A missing,

,

, or non-finite metric value MUST NEVER be

undefined

coerced into
via JavaScript idioms like

. Missing values always resolve to an explicit

Number(val) || 0

—

"Data temporarily unavailable"

typographic em-dash () with an accessible screen-reader explanation ().

2. **Partial**** ****Payload**** ****Tolerance:**** **Statistics endpoints often aggregate multiple downstream microservices

null

(scheduling, EHR, patient surveys). If three of four metrics return valid numbers while the fourth returns because the survey subsystem is undergoing maintenance, the UI MUST render the three valid

—

metrics normally and isolate thefallback strictly to the single degraded tile.

3. **Fixed-Height Tile Geometry:**** **Every KPI tile enforces a locked minimum height ( 118px ) and tabular

14,820+

98.4%

numeric font metrics so transitioning from skeleton bar to live formatted figure (e.g.,or)

0.000

producesCumulative Layout Shift.

/api/v1/statistics

4. **Last-Known**** ****Verified**** ****Snapshot**** ****(Tier**** ****1**** ****Fallback):**** **When the entire	endpoint fails or

localStorage

times out past 8 seconds, the component checksfor a verified snapshot captured within thelast 12 hours. If present, it renders those verified metrics alongside an explicit muted badge: *"**Snapshot** **from Dec 16, 18:10 — Refresh**"*.

5. **Honest**** ****Unavailable**** ****Grid**** ****(Tier**** ****2**** ****Fallback):**** **When the endpoint fails and no valid snapshot exists, the four metric tiles keep their real human-readable labels (e.g., *"**Board-Certified Doctors**"*, *"**Patient Satisfaction**"*)

—

while displaying a calm em-dash () value and a compact inline status row with a single **Retry**** Metrics**action.

## 6.2 Statistics Fallback Decision Matrix

| **API**** ****Response Condition** | **Displayed**** ****Metric**** ****Value** | **Badge**** ****/**** ****Inline**** ****Notice** | **Automated**** ****Test**** ****Assertion** |
| --- | --- | --- | --- |
| **Pending**** ****(****<**** ****8s)** | Pulsing fixed-height skeleton bar ( width: 92px; height: 32px ) | None ( aria-busy="true" on grid) | Skeleton visible; zero layout jump on resolve. |
| **HTTP**** ****200**** ****Complete** | Formatted tabular number ( 142 , 98.6% , 18m ) | Optional *"**Live** **updated**"** *timestamp | All 4 tiles match mock values; no NaN / undefined . |
| **HTTP**** ****200**** ****Partial**** ****(1 null field)** | 3 live formatted numbers + 1 em-dash ( — ) | Subtle tooltip on degraded tile: *"**Updating…**"* | Valid tiles intact; null tile shows — , never 0 . |
| **HTTP**** ****500**** ****/**** ****Timeout ****(Cache Present)** | Last-verified cached numbers (< 12h old) | Amber notice: *"**Showing saved** **metrics** **from** **[time]**"* + Retry | Stale badge rendered; clicking Retry refetches live API. |
| **HTTP**** ****500**** ****/**** ****Timeout ****(No Cache)** | Em-dash ( — ) inside all 4 labeled tiles | Calm notice: *"**Live statistics** **temporarily unavailable.**"** *+ Retry | Zero fake zeroes; Retry button restores live metrics. |
| **Corrupted**** ****String ****( ****"****abc****"**** ****/**** ****NaN**** ****)** | Rejected by finite-number sanitizer → renders — | Telemetry alert emitted to error monitoring | REQ-STAT-003 : Never prints NaN in DOM text. |

## 6.3 Safe Numeric Formatter & Sanitization Layer

All incoming statistics pass through a pure TypeScript sanitizer before touching React state. This guarantees

that floating-point anomalies, negative counts for non-negative metrics, or unexpected string payloads can never leak into rendered typography.

// src/features/stats/formatStatValue.ts

export type StatFormat = 'integer' | 'integer-plus' | 'percent' | 'minutes';

export interface FormattedStat { display: string;

ariaLabel: string; isAvailable: boolean;

}

export function formatSafeStat( rawValue: unknown,

format: StatFormat, metricLabel: string

): FormattedStat {

if (typeof rawValue !== 'number' || !Number.isFinite(rawValue) || rawValue < 0) { return {

display: '—', // Typographic em-dash

ariaLabel: `${metricLabel}: temporarily unavailable`, isAvailable: false,

};

}

switch (format) { case 'integer': {

const formatted = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(rawValue);

return { display: formatted, ariaLabel: `${metricLabel}: ${formatted}`, isAvailable: true };

}

case 'integer-plus': {

const formatted = `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(rawValue)}+`;

return { display: formatted, ariaLabel: `${metricLabel}: over ${rawValue}`, isAvailable: true };

}

case 'percent': {

const bounded = Math.min(100, rawValue); const formatted = `${bounded.toFixed(1)}%`;

return { display: formatted, ariaLabel: `${metricLabel}: ${formatted}`, isAvailable: true };

}

case 'minutes': {

const formatted = `${Math.round(rawValue)} min`;

return { display: formatted, ariaLabel: `${metricLabel}: ${Math.round(rawValue)} minutes`, isAvailable: true };

}

}

}

## 6.4 Production Statistics Section Component

Notice how the Statistics grid keeps all four metric labels visible even during full outage fallback so users understand what clinical metrics the platform tracks while remaining transparently informed that live telemetry could not be retrieved.

// src/features/stats/StatisticsSection.tsx

import React, { useCallback, useEffect, useState } from 'react'; import { formatSafeStat, StatFormat } from './formatStatValue';

interface StatsPayload { doctorsCount: number | null; patientsServed: number | null; satisfactionRate: number | null; avgWaitMinutes: number | null; capturedAt?: string;

}

interface MetricDefinition {

key: keyof Omit<StatsPayload, 'capturedAt'>; label: string;

format: StatFormat;

}

const METRIC_DEFINITIONS: MetricDefinition[] = [

{ key: 'doctorsCount', label: 'Board-Certified Doctors', format: 'integer' },

{ key: 'patientsServed', label: 'Patients Cared For', format: 'integer-plus' },

{ key: 'satisfactionRate', label: 'Patient Satisfaction', format: 'percent' },

{ key: 'avgWaitMinutes', label: 'Median Wait Time', format: 'minutes' },

];

const STATS_CACHE_KEY = 'clinical_portal:stats_snapshot:v1'; const STATS_CACHE_TTL_MS = 12 * 60 * 60 * 1000;

const STATS_TIMEOUT_MS = 8_000;

type StatsUiState =

| { status: 'loading' }

| { status: 'ready'; data: StatsPayload }

| { status: 'stale'; data: StatsPayload; savedAt: string }

| { status: 'unavailable' };

export const StatisticsSection: React.FC = () => {

const [state, setState] = useState<StatsUiState>({ status: 'loading' });

const fetchStats = useCallback(async () => { const controller = new AbortController();

const timer = window.setTimeout(() => controller.abort(), STATS_TIMEOUT_MS); setState({ status: 'loading' });

try {

const res = await fetch('/api/v1/statistics', { signal: controller.signal }); if (!res.ok) throw new Error(`HTTP_${res.status}`);

const data = (await res.json()) as StatsPayload;

// Require at least one valid finite metric to treat payload as healthy const hasAnyValid = METRIC_DEFINITIONS.some(

(m) => typeof data[m.key] === 'number' && Number.isFinite(data[m.key] as number)

);

if (!hasAnyValid) throw new Error('EMPTY_OR_CORRUPT_METRICS');

const savedAt = new Date().toISOString(); try {

window.localStorage.setItem(STATS_CACHE_KEY, JSON.stringify({ data, savedAt }));

} catch {

// Ignore storage errors

}

setState({ status: 'ready', data });

} catch { try {

const cachedRaw = window.localStorage.getItem(STATS_CACHE_KEY); if (cachedRaw) {

const parsed = JSON.parse(cachedRaw) as { data: StatsPayload; savedAt: string }; if (Date.now() - new Date(parsed.savedAt).getTime() <= STATS_CACHE_TTL_MS) {

setState({ status: 'stale', data: parsed.data, savedAt: parsed.savedAt }); return;

}

}

} catch {

// Proceed to unavailable fallback

}

setState({ status: 'unavailable' });

} finally { window.clearTimeout(timer);

}

}, []);

useEffect(() => { void fetchStats();

}, [fetchStats]);

return (

<section

aria-labelledby="stats-heading"

aria-busy={state.status === 'loading'} data-testid="statistics-section" className="section-container"

>

<div className="stats-header-row">

<h2 id="stats-heading">Clinical Impact & Live Metrics</h2>

{state.status === 'stale' && (

<div className="stats-status-pill stats-status-pill--warn" role="status" data-

testid="stats-stale-notice">

Saved snapshot ({new Date(state.savedAt).toLocaleTimeString()})

<button type="button" onClick={fetchStats} data-testid="stats-retry-btn">Refresh</

button>

</div>

)}

{state.status === 'unavailable' && (

<div className="stats-status-pill stats-status-pill--muted" role="status" data-

testid="stats-unavailable-notice">

Live metrics temporarily unavailable

<button type="button" onClick={fetchStats} data-testid="stats-retry-btn">Retry</button>

</div>

)}

</div>

`}>

<div className="stats-grid">

{METRIC_DEFINITIONS.map((metric) => {

if (state.status === 'loading') { return (

<div key={metric.key} className="stat-tile" data-testid={`stat-skeleton-${metric.key}

<div className="skeleton-block" style={{ width: '58%', height: 32, borderRadius:

6 }} />

<div className="skeleton-block" style={{ width: '76%', height: 14, borderRadius: 4,

marginTop: 12 }} />

</div>

);

}

const rawVal = state.status === 'unavailable' ? null : state.data[metric.key]; const formatted = formatSafeStat(rawVal, metric.format, metric.label);

return (

<div

key={metric.key}

className={`stat-tile ${!formatted.isAvailable ? 'stat-tile--degraded' : ''}`} data-testid={`stat-tile-${metric.key}`}

aria-label={formatted.ariaLabel}

>

<span className="stat-tile value" data-testid={`stat-value-${metric.key}`}>

{formatted.display}

</span>

<span className="stat-tile  label">{metric.label}</span>

</div>

);

})}

</div>

</section>

);

};

## 6.5 Anti-Flicker Shimmer CSS & Layout Stability Verification

background-position

Both the Doctors and Statistics skeletons share a single GPU-composited shimmer primitive using a translated

pseudo-element rather than animating on low-power devices:

, which prevents continuous main-thread repaints

/* src/styles/skeletons.css */

.skeleton-block { position: relative; overflow: hidden;

background-color: var(--surface-skeleton);

}

.skeleton-circle { border-radius: 9999px; flex-shrink: 0;

}

.skeleton-block::after { content: "";

position: absolute; inset: 0;

transform: translateX(-100%); background: linear-gradient(

90deg, transparent 0%,

rgba(255, 255, 255, 0.45) 50%,

transparent 100%

);

animation: skeleton-sweep 1.5s var(--ease-standard) infinite; will-change: transform;

}

@keyframes skeleton-sweep { 100% {

transform: translateX(100%);

}

}

.stat-tile {

min-height: 118px; padding: 20px;

border-radius: var(--radius-md); background: var(--surface-card); border: 1px solid var(--border-subtle); display: flex;

flex-direction: column; justify-content: center;

}

.stat-tile value { font-size: 28px; line-height: 1.15;

font-weight: 700;

font-variant-numeric: tabular-nums; color: var(--ink-primary);

}

.stat-tile--degraded .stat-tile value { color: var(--ink-muted);

}

## 6.6 Observability & Resilience Telemetry Hooks

Fallback states are helpful to users, yet they can hide creeping backend regressions if engineering teams do not

stale-fallback

error-

monitor fallback activation rates. Whenever the Doctors or Statistics section enters,

ui.section.fallback_activated

fallback , or (
, the frontend emits a non-blocking telemetry event

unavailable

) tagging the section name, failure classification (

timeout

http_5xx

,,

network_offline

schema_mismatch

,2.0%

fallback activation exceeds
), cache hit status, and route path. Alerting rules page on-call SREs if of page views over any rolling 5-minute window.

With global boot loading and resilient section fallbacks fully specified, Part III establishes the progressive SVG-to-image profile avatar morphing engine and the clinical-grade form validation and label-free password checklist architecture.

**C**** ****H**** ****A**** ****P**** ****T**** ****E**** ****R**** ****7**

# Progressive Profile Avatar Engine: Inline SVG to Photo Morph

Physician portraits and user profile avatars sit inside the highest-visibility regions of the application: the top navigation header, doctor

<img src="..." />

directory cards, appointment confirmation panels, and clinical messaging threads. Traditionalrendering suffers fromT+0ms

three well-known defects: an empty circular hole while the raster image downloads, abrupt popping when bytes finish arriving, and an unsightly browser broken-image icon whenever a CDN URL returns HTTP 404 or times out. Our **Progressive**** ****Profile**** ****Avatar**** Engine**

solves all three defects permanently by rendering an ultra-lightweight inline default SVG immediately at into the real profile photograph only once the bitmap has completely decoded in browser memory.

## 7.1 Three-Stage Progressive Morph Choreography

and smoothly morphing it

onLoad

overflow: hidden; border-radius: 9999px

Rather than swapping DOM elements abruptly when an aspect-locked circular container (
fires, <ProgressiveAvatar /> mounts two perfectly aligned layers inside

<img>

opacity: 0

). The bottom/initial layer contains the crisp inline

scale(1.04)

blur(5px)

img.decode()

default clinical silhouette SVG. The upper layer holds the raster
element starting at

, slightly scaled up

(

), and softly softened (

). Once

resolves, a single CSS state attribute (	)

data-phase="loaded"

triggers a GPU-composited
cross-morph: the SVG scales subtly inward (

) and fades out while the portrait settles into

STAGE 1: T+0ms PAINT

STAGE 2: MORPH (320ms)

STAGE 3: SETTLED / FALLBACK

Inline Default SVG

0 network requests, 0ms paint

data-phase="placeholder"

GPU Cross-Dissolve

img.decode() resolved

scale 1.04->1, opacity 0->1

Crisp Hydrated Portrait

On 404/error: stays on clean SVG

data-phase="loaded" | "fallback"

*Figure** **7.1:** **ProgressiveAvatar** **lifecycle** **from** **instantaneous** **inline** **SVG** **silhouette** **to** **GPU-composited** **portrait** **morph** **and** **zero-broken-icon** **error** **containment.*

320ms

scale(0.95)

scale(1)

opacity: 1

crispand full.

## 7.2 Professional Default SVG Silhouette Design Decisions

#E2E8F0

#94A3B8

<clipPath>

The default inline SVG must look intentionally refined even when a doctor has not yet uploaded a photograph or a user is on an ultra-slow connection. Generic harsh black stick figures feel unpolished. Our standardized clinical avatar SVG uses soft slate-tinted geometry

(

circular backdrop with

rounded shoulders and head geometry clipped cleanly inside a

) that harmonizes

src == null

showMonogramOnFallback

effortlessly with both light and dark surface tokens. When a user's full name is known and the image permanently fails or is absent

(

), an optional

mode renders balanced two-letter initials inside a subtle teal-tinted circle while

retaining the SVG portrait for rapid pre-load morphing.

## 7.3 Memory-Cached Instant Paint for Repeat Visits

If a user navigates from the Doctors Directory to a Doctor Profile page and returns to the directory, re-running the 320ms morph animation on an image that is already decoded in memory introduces unnecessary flicker. Our engine maintains a bounded in-memory

Set<string>

decodedAvatarCache

() storing successfully decoded image URLs for the current session. When ProgressiveAvatar

loaded 

data-instant="true"

mounts with a URL already present in decodedAvatarCache , it initializes directly in phase with so

**<****ProgressiveAvatar**** ****/****>**

7.4 Production	Implementation

// src/components/ProgressiveAvatar/ProgressiveAvatar.tsx import React, { useEffect, useState } from 'react'; import './ProgressiveAvatar.css';

const decodedAvatarCache = new Set<string>();

export type AvatarPhase = 'placeholder' | 'loaded' | 'fallback'; export interface ProgressiveAvatarProps {

src?: string | null; alt: string;

size?: number; priority?: boolean; className?: string; testId?: string;

}

const DefaultClinicalSilhouetteSvg: React.FC = () => (

<svg

viewBox="0 0 80 80" fill="none"

xmlns="[http://www.w3.org/2000/svg](http://www.w3.org/2000/svg)" className="progressive-avatar svg" aria-hidden="true" focusable="false"

>

<defs>

<clipPath id="clinical-avatar-clip">

<circle cx="40" cy="40" r="40" />

</clipPath>

</defs>

<g clipPath="url(#clinical-avatar-clip)">

<rect width="80" height="80" fill="var(--avatar-bg, #E2E8F0)" />

<circle cx="40" cy="30" r="13.5" fill="var(--avatar-fg, #94A3B8)" />

<path

d="M15 74C15 58.536 26.193 48 40 48C53.807 48 65 58.536 65 74V80H15V74Z"

fill="var(--avatar-fg, #94A3B8)"

/>

</g>

</svg>

);

export const ProgressiveAvatar: React.FC<ProgressiveAvatarProps> = ({ src,

alt,

size = 72, priority = false, className = '',

testId = 'progressive-avatar',

}) => {

const normalizedSrc = src?.trim() || '';

const isCached = normalizedSrc.length > 0 && decodedAvatarCache.has(normalizedSrc);

const [phase, setPhase] = useState<AvatarPhase>(() => { if (!normalizedSrc) return 'fallback';

return isCached ? 'loaded' : 'placeholder';

});

useEffect(() => {

if (!normalizedSrc) { setPhase('fallback'); return;

}

if (decodedAvatarCache.has(normalizedSrc)) { setPhase('loaded');

return;

}

let cancelled = false; setPhase('placeholder');

const preload = new Image(); preload.decoding = 'async'; preload.src = normalizedSrc;

const finalizeLoad = async () => { try {

if (typeof preload.decode === 'function') { await preload.decode();

}

if (!cancelled) { decodedAvatarCache.add(normalizedSrc); setPhase('loaded');

}

} catch {

if (!cancelled) setPhase('fallback');

}

};

if (preload.complete && preload.naturalWidth > 0) { void finalizeLoad();

} else {

preload.onload = () => { void finalizeLoad();

};

preload.onerror = () => {

if (!cancelled) setPhase('fallback');

};

}

return () => { cancelled = true; preload.onload = null;

preload.onerror = null;

};

}, [normalizedSrc]);

return (

<div

className={`progressive-avatar ${className}`.trim()} style={{ width: size, height: size }}

data-testid={testId} data-phase={phase}

data-instant={isCached ? 'true' : 'false'} role="img"

aria-label={alt}

>

{/* Layer 1: Instant Inline SVG Silhouette */}

<div className="progressive-avatar  layer progressive-avatar  layer--svg" data-testid={`$

{testId}-svg`}>

<DefaultClinicalSilhouetteSvg />

</div>

{/* Layer 2: Hydrated Real Portrait (mounted only when valid src exists & not errored) */}

{normalizedSrc && phase !== 'fallback' && (

<img

src={normalizedSrc} alt=""

aria-hidden="true" width={size} height={size}

loading={priority ? 'eager' : 'lazy'} decoding="async"

fetchPriority={priority ? 'high' : 'auto'}

className="progressive-avatar layer progressive-avatar layer--img" data-testid={`${testId}-img`}

/>

)}

</div>

);

};

## 7.5 GPU-Accelerated Morph Stylesheet

/* src/components/ProgressiveAvatar/ProgressiveAvatar.css */

.progressive-avatar { position: relative; display: inline-block; border-radius: 9999px; overflow: hidden;

flex-shrink: 0;

background-color: var(--surface-skeleton, #E2E8F0); box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.08); contain: layout paint size;

}

.progressive-avatar layer { position: absolute;

inset: 0;

width: 100%;

height: 100%;

}

.progressive-avatar svg { display: block;

width: 100%;

height: 100%;

}

.progressive-avatar layer--svg { opacity: 1;

transform: scale(1); transition:

opacity 320ms cubic-bezier(0.22, 1, 0.36, 1),

transform 320ms cubic-bezier(0.22, 1, 0.36, 1); will-change: opacity, transform;

}

.progressive-avatar layer--img { object-fit: cover;

object-position: center 20%; /* Keeps faces framed properly */ opacity: 0;

transform: scale(1.045); filter: blur(5px); transition:

opacity 320ms cubic-bezier(0.22, 1, 0.36, 1),

transform 320ms cubic-bezier(0.22, 1, 0.36, 1),

filter 320ms cubic-bezier(0.22, 1, 0.36, 1); will-change: opacity, transform, filter;

}

/* Active Morph Settled State */

.progressive-avatar[data-phase="loaded"] .progressive-avatar layer--svg { opacity: 0;

transform: scale(0.94); pointer-events: none;

}

.progressive-avatar[data-phase="loaded"] .progressive-avatar layer--img { opacity: 1;

transform: scale(1); filter: blur(0px);

}

/* Instant navigation without redundant re-morph */

.progressive-avatar[data-instant="true"] .progressive-avatar  layer--svg,

.progressive-avatar[data-instant="true"] .progressive-avatar layer--img { transition: none !important;

}

| **ENGINEERING**** ****NOTE**** ****—**** ****FRAMING**** ****&**** ****CONTAINMENT** Setting object-position: center 20% ensures tall physician portraits never crop the top of a doctor's head inside circular avatars, while contain: layout paint size guarantees that the blur and scale morph remains strictly isolated to the avatar's compositor layer with zero neighboring repaint cost. |
| --- |

**C**** ****H**** ****A**** ****P**** ****T**** ****E**** ****R**** ****8**

# Form Validation Architecture: Required Labels & Signup Uniqueness

Authentication and onboarding forms represent the front door to patient care and clinician workflows. Sloppy validation ergonomics—such as silently ignoring a click on "Sign Up" when a required field is blank, relying on native browser tooltip bubbles that look inconsistent across operating systems, or showing an unhelpful generic *"**Something went wrong**"** *banner when a username already exists—directly causes user abandonment and

support ticket volume. This chapter specifies a deterministic, accessible, and clinically crisp form validation system.

## 8.1 Required Field Empty Validation Contract

Whenever a form is submitted (or after a touched field is blurred empty), every empty required control (including **Username**, **Email**, and **Password**) MUST display an unmistakable inline validation error label directly underneath the input control:

<form>

No Native Browser Popups: Every
element includes the

attribute so validation

noValidate

rendering is 100% controlled by our accessible clinical design system rather than inconsistent OS tooltips.

"Username is required"

"Email address is required"

"Password is

**Explicit**** ****Field-Specific**** ****Copy:**** **Error labels state exactly which required field is missing rather than generic

text. Canonical strings:

required"

.
,

, and

#CBD5E1

**Visual**** ****Clarity**** ****Without**** ****Visual**** ****Panic:**** **The input border shifts cleanly fromto clinical crimson

#DC2626

(), while a 13px medium-weight error label appears immediately below the input paired with a crisp

14px circular exclamation SVG icon.

- **Programmatic**** ****Assistive**** ****Binding:**** **The offending

<input>

receives

aria-invalid="true"

aria-

and

describedby="field-error-id"

role="alert"

. The inline error element carriesregion) so screen readers announce the exact required field error immediately.

(or sits in a polite live

- **Automatic**** ****First-Error**** ****Focus:**** **When the user clicks the submit button with one or more empty required

fields, focus automatically moves to the *first** *invalid input in DOM order so keyboard and mobile users can correct it without scrolling or hunting.

- **Instant Error Clearing on Correction: **The moment a user begins typing valid characters into a field flagged as required, its red border and required error label clear promptly without waiting for another submit click.

## 8.2 Signup Uniqueness Conflict Flow (Triggered on Click)

username

During account registration, two fields typically enforce database-level uniqueness constraints:andemail

. Checking uniqueness prematurely on every single keystroke leaks account existence rapidly, floods backend databases with unauthenticated queries, and causes distracting layout flicker while users are still

typing. Therefore, our architecture executes authoritative uniqueness validation **upon**** ****clicking**** ****the**** ****Sign**** ****Up submit button **(after local required-field and password-policy checks pass).

Show Inline Required Labels & Focus First

201 CREATED

Redirect to Onboarding

USER CLICKS

"Create Account"

1. CLIENT CHECKS

Required fields non-empty?

Email syntax valid?

All password circles green?

2. API SUBMIT

POST /auth/signup

Button disabled + spin

409 UNIQUE EXISTS

Map to username/email Keep inputs + focus field

5xx / OFFLINE

Form-level calm retry

*Figure** **8.1:** **Deterministic** **Signup** **submission** **pipeline** **separating** **client** **required** **checks,** **HTTP** **409** **uniqueness** **conflict** **mapping,*

*and** **network** **fallback.*

## 8.3 Backend 409 Conflict API Envelope Contract

POST /api/v1/auth/

To enable exact field-level conflict highlighting on the client without brittle string parsing,

signup

/docs/api-contracts/auth-signup.schema.json

returns a structured JSON contract documented in:

// HTTP 409 Conflict — Single or Multiple Unique Constraint Violations

{

"code": "UNIQUE_CONSTRAINT_VIOLATION",

"message": "One or more unique fields are already registered.", "conflicts": [

{

"field": "username",

"code": "USERNAME_ALREADY_EXISTS",

"message": "This username is already taken. Please choose another."

},

{

"field": "email",

"code": "EMAIL_ALREADY_EXISTS",

"message": "An account with this email already exists."

}

]

}

| **Conflict**** ****Field** | **Displayed**** ****Inline**** ****Field**** ****Error** | **UX**** ****Preservation ****&**** ****Recovery ****Rule** |
| --- | --- | --- |
| username | *"**This** **username** **is** **already** **taken.** **Please choose another.**"* | Preserves typed email & password; moves keyboard focus directly to the username input and selects text for rapid replacement. |

| **Conflict**** ****Field** | **Displayed**** ****Inline**** ****Field**** ****Error** | **UX**** ****Preservation ****&**** ****Recovery ****Rule** |
| --- | --- | --- |
| email | *"**An** **account** **with** **this** **email** **already exists.**"** *+ inline link **Sign**** ****in**** ****instead** | Preserves username; focuses email input; allows instant jump to login route with email pre-filled in navigation state. |
| **Both ****simultaneously** | Displays BOTH field errors simultaneously underneath their respective inputs | Focuses the first conflicting field ( username ) while keeping both error labels visible until each respective field is modified. |
| **HTTP**** ****429**** ****Rate** **Limited** | Form-level calm alert: *"**Too** **many* *attempts.** **Please** **wait** **a** **moment** **before trying again.**"* | Prevents automated credential enumeration abuse while respecting legitimate users. |

## 8.4 Production Signup Form Implementation

// src/features/auth/SignupForm.tsx

import React, { useRef, useState } from 'react'; import {

PasswordChecklist, evaluatePasswordRules, isPasswordPolicySatisfied,

} from '../../components/forms/PasswordChecklist';

interface FieldErrors { username?: string; email?: string; password?: string; form?: string;

}

interface SignupConflict { field: 'username' | 'email'; code: string;

message: string;

}

export const SignupForm: React.FC<{ onSuccess?: () => void }> = ({ onSuccess }) => { const [username, setUsername] = useState('');

const [email, setEmail] = useState('');

const [password, setPassword] = useState('');

const [errors, setErrors] = useState<FieldErrors>({}); const [hasSubmitted, setHasSubmitted] = useState(false); const [isSubmitting, setIsSubmitting] = useState(false);

const usernameRef = useRef<HTMLInputElement>(null); const emailRef = useRef<HTMLInputElement>(null); const passwordRef = useRef<HTMLInputElement>(null);

const passwordRules = evaluatePasswordRules(password);

const handleFieldChange = (field: 'username' | 'email' | 'password', value: string) => { if (field === 'username') setUsername(value);

if (field === 'email') setEmail(value);

if (field === 'password') setPassword(value);

// Clear existing field error immediately as the user edits if (errors[field] || errors.form) {

setErrors((prev) => ({ ...prev, [field]: undefined, form: undefined }));

}

};

const handleSubmit = async (event: React.FormEvent) => { event.preventDefault();

setHasSubmitted(true);

const nextErrors: FieldErrors = {}; const trimmedUser = username.trim(); const trimmedEmail = email.trim();

if (!trimmedUser) {

nextErrors.username = 'Username is required';

}

if (!trimmedEmail) {

nextErrors.email = 'Email address is required';

} else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) { nextErrors.email = 'Enter a valid email address';

}

if (!password) {

nextErrors.password = 'Password is required';

} else if (!isPasswordPolicySatisfied(password)) { nextErrors.password = 'Complete all password requirements below';

}

if (Object.keys(nextErrors).length > 0) { setErrors(nextErrors);

if (nextErrors.username) usernameRef.current?.focus(); else if (nextErrors.email) emailRef.current?.focus();

else if (nextErrors.password) passwordRef.current?.focus(); return;

}

setIsSubmitting(true); setErrors({});

try {

const response = await fetch('/api/v1/auth/signup', { method: 'POST',

headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ username: trimmedUser, email: trimmedEmail, password }),

});

if (response.status === 409) {

const body = (await response.json()) as { conflicts?: SignupConflict[]; message?: string }; const conflictErrors: FieldErrors = {};

for (const conflict of body.conflicts ?? []) {

if (conflict.field === 'username') conflictErrors.username = conflict.message; if (conflict.field === 'email') conflictErrors.email = conflict.message;

}

if (!conflictErrors.username && !conflictErrors.email) {

conflictErrors.form = body.message || 'An account with these details already exists.';

}

setErrors(conflictErrors);

if (conflictErrors.username) usernameRef.current?.focus(); else if (conflictErrors.email) emailRef.current?.focus(); return;

}

if (!response.ok) {

setErrors({ form: 'Unable to create your account right now. Please try again.' }); return;

}

onSuccess?.();

} catch {

setErrors({ form: 'Connection interrupted. Check your network and try again.' });

} finally { setIsSubmitting(false);

}

};

return (

<form onSubmit={handleSubmit} noValidate className="auth-form" data-testid="signup-form">

{errors.form && (

<div className="form-banner-error" role="alert" data-testid="signup-form-error">

{errors.form}

</div>

)}

{/* Username Field */}

<div className="form-field">

<label htmlFor="signup-username" className="form-label">Username</label>

<input

ref={usernameRef} id="signup-username" name="username" type="text" autoComplete="username" value={username}

onChange={(e) => handleFieldChange('username', e.target.value)} aria-required="true"

aria-invalid={Boolean(errors.username)}

aria-describedby={errors.username ? 'signup-username-error' : undefined} className={`form-input ${errors.username ? 'form-input--error' : ''}`} data-testid="input-username"

/>

{errors.username && (

<p id="signup-username-error" role="alert" className="form-error-label" data-testid="error-username">

{errors.username}

</p>

)}

</div>

{/* Email Field */}

<div className="form-field">

<label htmlFor="signup-email" className="form-label">Email Address</label>

<input

ref={emailRef} id="signup-email" name="email" type="email" autoComplete="email" value={email}

onChange={(e) => handleFieldChange('email', e.target.value)} aria-required="true"

aria-invalid={Boolean(errors.email)}

aria-describedby={errors.email ? 'signup-email-error' : undefined} className={`form-input ${errors.email ? 'form-input--error' : ''}`} data-testid="input-email"

/>

{errors.email && (

<p id="signup-email-error" role="alert" className="form-error-label" data-testid="error-

email">

{errors.email}

</p>

)}

</div>

{/* Password Field + Label-Free Circular Requirements Checklist */}

<div className="form-field">

<label htmlFor="signup-password" className="form-label">Password</label>

<input

ref={passwordRef} id="signup-password" name="password" type="password" autoComplete="new-password" value={password}

onChange={(e) => handleFieldChange('password', e.target.value)} aria-required="true"

aria-invalid={Boolean(errors.password)} aria-describedby={

[errors.password ? 'signup-password-error' : '', 'signup-password-rules']

.filter(Boolean)

.join(' ')

}

className={`form-input ${errors.password ? 'form-input--error' : ''}`} data-testid="input-password"

/>

{errors.password && (

<p id="signup-password-error" role="alert" className="form-error-label" data-testid="error-password">

{errors.password}

</p>

)}

<PasswordChecklist id="signup-password-rules" rules={passwordRules}

showFailureHighlight={hasSubmitted}

/>

</div>

<button type="submit"

disabled={isSubmitting} aria-busy={isSubmitting}

className="btn-primary btn-full" data-testid="signup-submit-btn"

>

{isSubmitting ? 'Creating account…' : 'Create Account'}

</button>

</form>

);

};

**C**** ****H**** ****A**** ****P**** ****T**** ****E**** ****R**** ****9**

# Password Requirements Checklist: Label-Free Green Circle UX

Password creation is one of the highest-friction moments in any web form. Legacy interfaces either hide complexity requirements until after submission fails—forcing frustrating trial-and-error loops—or clutter the form with verbose warning boxes topped by heavy headings like *"**Your password must satisfy all of the following security requirements:**"*. Our specification adopts a refined, quiet, clinical interaction model: a **compact, label-free checklist **mounted directly underneath the password input where every requirement sits beside a small circular indicator that smoothly transforms into a crisp emerald green checked circle as each criterion is

satisfied.

## 9.1 Visual Design & Ergonomic Rules

Every visual detail of the password checklist has been engineered for immediate scannability without visual clutter:

"Password requirements:"

"Must contain:"

1. **Zero**** ****Heading**** ****Label**** ****Above**** ****List**** ****(Normative):**** **There MUST be NO visible heading, caption, or label

element above the checklist (no

, no

). Positioning the

8px

structured list with antop margin directly beneath the password input visually communicates its

purpose instantaneously through Gestalt proximity.

2. **Small**** ****Circular**** ****Indicator**** ****Anatomy:**** **Each requirement row begins with a precision

16px × 16px

circular

border-radius: 9999px

indicator () aligned cleanly with the text baseline:

1.5px solid #CBD5E1

*Unmet** **Neutral** **State:** *Transparent interior with a delicatecircular ring (dark

#475569

#475569

mode:) and muted slate rule text ().

#16A34A

*Satisfied** **Green** **State:** *Smoothly fills with clinical emerald green (, dark mode: #22C55E ) and

10px

scale(0.6) -

180ms

#15803D

#0F172A

reveals a crisp whiteSVG checkmark path animating in with a subtle spring curve (

> scale(1)

over
). Adjacent rule text transitions to confirmed dark ink (

or	).

- *Unmet** **Post-Submit** **Error** **State:** *If the user clicks Submit while a rule remains unsatisfied, only the still-

#DC2626

#FEF2F2

unmet circles shift their outer ring to muted crimson () with a faint blush tint (),visually guiding the eye to the exact missing requirement without scolding.

3. **Real-Time**** ****&**** ****Click-Cycle**** ****Evaluation:**** **Rules evaluate deterministically after every character keystroke, paste event, click/blur interaction, and submit button click. Satisfying a rule turns its circle green

immediately; deleting a character that breaks a rule smoothly reverts that circle back to neutral without delay.

4. **Compact Two-Column or Tight Vertical Grid: **On desktop and tablet cards (≥ 380px wide), the five concise rules render cleanly in a balanced 2-column grid (or single clean column on compact mobile widths

6px

< 360px) withvertical rhythm so the form remains compact above the fold.

Password

••••••••••

Show

At least 8 characters

*Zero** **heading** **label** **above** **list** **(8px** **gap)*

One uppercase letter (A–Z)

One lowercase letter (a–z)

One number (0–9)

One special character (!@#$%)

Indicator States: [Green Filled + White Check = Met] | [Slate Ring = Pending] | [Crimson Ring = Unmet on Submit]

*Figure** **9.1:** **Exact** **visual** **specification** **of** **the** **label-free** **password** **checklist** **showing** **green** **circular** **check** **indicators,** **neutral** **pending*

*rings,** **and** **post-submit** **unmet** **highlights.*

## 9.2 Canonical Five-Rule Password Policy Matrix

| **Rule**** ****ID** | **Concise**** ****Checklist**** ****Copy** | **Validation**** ****Predicate** | **data-testid** |
| --- | --- | --- | --- |
| minLength | At least 8 characters | value.length >= 8 | pwd-rule-minLength |
| uppercase | One uppercase letter | /[A-Z]/.test(value) | pwd-rule-uppercase |
| lowercase | One lowercase letter | /[a-z]/.test(value) | pwd-rule-lowercase |
| number | One number | /[0-9]/.test(value) | pwd-rule-number |
| special | One special character | /[^A-Za-z0-9\s]/.test(value) | pwd-rule-special |

**<****PasswordChecklist**** ****/****>**

9.3 Production	Component

<ul>

Notice that the component strictly renders a semanticwith zero heading or paragraph label above it,

data-met="true|false"

exposes explicitattributes on both the list item and its circular indicator fordeterministic Playwright verification, and includes an accessible screen-reader summary communicating progress without interrupting typing.

// src/components/forms/PasswordChecklist.tsx import React from 'react';

import './PasswordChecklist.css';

export type PasswordRuleId = 'minLength' | 'uppercase' | 'lowercase' | 'number' | 'special'; export interface EvaluatedPasswordRule {

id: PasswordRuleId; text: string;

met: boolean;

}

const RULE_SPECS: Array<{ id: PasswordRuleId; text: string; test: (v: string) => boolean }> = [

{ id: 'minLength', text: 'At least 8 characters', test: (v) => v.length >= 8 },

{ id: 'uppercase', text: 'One uppercase letter', test: (v) => /[A-Z]/.test(v) },

{ id: 'lowercase', text: 'One lowercase letter', test: (v) => /[a-z]/.test(v) },

{ id: 'number', text: 'One number', test: (v) => /[0-9]/.test(v) },

{ id: 'special', text: 'One special character', test: (v) => /[^A-Za-z0-9\s]/.test(v) },

];

export function evaluatePasswordRules(password: string): EvaluatedPasswordRule[] { return RULE_SPECS.map((rule) => ({

id: rule.id, text: rule.text,

met: rule.test(password),

}));

}

export function isPasswordPolicySatisfied(password: string): boolean { return RULE_SPECS.every((rule) => rule.test(password));

}

export interface PasswordChecklistProps { id?: string;

rules: EvaluatedPasswordRule[]; showFailureHighlight?: boolean;

}

export const PasswordChecklist: React.FC<PasswordChecklistProps> = ({ id = 'password-checklist',

rules,

showFailureHighlight = false,

}) => {

const metCount = rules.filter((r) => r.met).length;

return (

<div id={id} className="pwd-checklist-wrap" data-testid="password-checklist">

{/* Intentionally NO visible heading/label above list per DOC-05-FORMS */}

<ul className="pwd-checklist" aria-label="Password criteria">

{rules.map((rule) => {

const state = rule.met ? 'met' : showFailureHighlight ? 'error' : 'pending'; return (

<li

key={rule.id}

className={`pwd-checklist item pwd-checklist item--${state}`} data-testid={`pwd-rule-${rule.id}`}

data-met={rule.met ? 'true' : 'false'} data-state={state}

>

<span

className="pwd-circle-indicator"

data-testid={`pwd-circle-${rule.id}`} data-met={rule.met ? 'true' : 'false'} aria-hidden="true"

>

<svg

viewBox="0 0 12 12" fill="none"

className="pwd-circle-check" focusable="false"

>

<path

d="M2.5 6.2L4.9 8.6L9.5 3.6"

stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"

/>

</svg>

</span>

<span className="pwd-checklist  text">

{rule.text}

<span className="sr-only">{rule.met ? ' (satisfied)' : ' (not yet met)'}</span>

</span>

</li>

);

})}

</ul>

<span className="sr-only" aria-live="polite">

{metCount} of {rules.length} password criteria met.

</span>

</div>

);

};

## 9.4 Refined Circular Indicator & Form Error Stylesheet

/* src/components/forms/PasswordChecklist.css */

.pwd-checklist-wrap { margin-top: 8px;

}

.pwd-checklist { list-style: none; margin: 0;

padding: 0; display: grid;

grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px 14px;

}

@media (max-width: 399px) {

.pwd-checklist {

grid-template-columns: 1fr;

}

}

.pwd-checklist item { display: flex;

align-items: center; gap: 8px;

font-size: 12.5px; line-height: 1.35;

color: var(--ink-muted, #475569);

transition: color 180ms var(--ease-standard);

}

.pwd-checklist  item--met {

color: var(--status-success-ink, #15803D); font-weight: 500;

}

.pwd-checklist  item--error {

color: var(--status-error, #DC2626);

}

/* Precision 16px Circular Indicator */

.pwd-circle-indicator { width: 16px;

height: 16px;

border-radius: 9999px; flex-shrink: 0; display: inline-flex; align-items: center;

justify-content: center;

border: 1.5px solid var(--border-strong, #CBD5E1); background-color: transparent;

color: #FFFFFF; transition:

background-color 180ms var(--ease-standard), border-color 180ms var(--ease-standard), transform 200ms var(--ease-spring);

}

.pwd-circle-check { width: 10px;

height: 10px; opacity: 0;

transform: scale(0.55); transition:

opacity 150ms ease,

transform 200ms var(--ease-spring);

}

/* Green Satisfied Circle */

.pwd-checklist item--met .pwd-circle-indicator { background-color: var(--status-success, #16A34A); border-color: var(--status-success, #16A34A); transform: scale(1.02);

}

.pwd-checklist item--met .pwd-circle-check { opacity: 1;

transform: scale(1);

}

/* Post-Submit Unmet Highlight */

.pwd-checklist item--error .pwd-circle-indicator { border-color: var(--status-error, #DC2626); background-color: var(--status-error-bg, #FEF2F2);

}

/* Shared Form Required / Conflict Error Label */

.form-error-label { display: flex;

align-items: center; gap: 6px;

margin: 6px 0 0 0; font-size: 12.5px; font-weight: 500;

line-height: 1.4;

color: var(--status-error, #DC2626);

}

.form-input--error {

border-color: var(--status-error, #DC2626); box-shadow: var(--shadow-error-focus);

}

## 9.5 Login Form Parity & Security Distinction

While the **Signup Form **displays the label-free green-circle password checklist and field-scoped 409 uniqueness conflict messages upon submission click, the **Login Form **intentionally omits the password complexity checklist (so existing users with legacy passwords are not confused and attackers do not infer policy rules from the login page). On Login, leaving Username or Password empty still enforces the exact same inline

"Username is required"

required error labels (a single unified authentication message ( enumeration.

and "Password is required" ), while invalid credentials return

"Invalid username or password"

) to prevent login-time account

## 9.6 Edge-Case Verification Matrix for Forms & Password Checklist

| **Edge**** ****Case** | **Required**** ****Runtime**** ****Behavior** |
| --- | --- |
| **Whitespace-only ****Username**** ****(**** ****"**** ****"**** ****)** | Trimmed prior to check → triggers "Username is required" inline label. |
| **Paste**** ****Strong**** ****Password ****(**** ****Ctrl+V ****)** | onChange fires once → all 5 small circles turn green simultaneously in 180ms. |
| **Backspace**** ****Breaks**** ****Rule** | Deleting the lone digit immediately reverts the One number circle from green back to neutral slate ring. |
| **Double-Click**** ****Rapid**** ****Submit** | Submit button immediately disables ( isSubmitting = true ), preventing duplicate POST calls and race conditions. |
| **Password**** ****Contains** **Leading/Trailing**** ****Space** | Spaces are NOT stripped from passwords (respecting NIST SP 800-63B passphrase ergonomics); special-char regex excludes bare spaces so spaces alone do not spoof a symbol. |
| **Colorblindness ****Accessibility** | Satisfied state changes shape AND icon (empty ring → solid filled circle with crisp checkmark) in addition to green color, plus screen-reader (satisfied) text. |

With avatar morphing, required error labels, click-triggered signup uniqueness conflicts, and the label-free green-circle password checklist fully engineered, Part IV establishes SEO sitemap generation and the complete Playwright end-to-end verification architecture.

**C**** ****H**** ****A**** ****P**** ****T**** ****E**** ****R**** ****1**** ****0**

**robots.txt**

SEO Crawlability, Dynamic Sitemap &
**Architecture**

Search engine discoverability is an architectural contract, not a post-launch marketing toggle. Patients frequently discover physicians by searching a specialist's name, clinic location, or clinical specialty directly in search engines. Without a verified, schema-valid XML sitemap,

robots.txt

clean canonical tags, and accuratedirectives, newly onboarded doctor profiles can remain unindexed for weeks while privateauthentication or patient portal routes risk accidental crawl budget waste.

## 10.1 Sitemap Delivery & Scaling Architecture

https://<domain>/sitemap.xml

Our platform provides a first-class, dynamically generated XML sitemap served atalongside an explicit

https://<domain>/robots.txt

crawler directive file at. When the total indexable URL count exceeds **40,000**** ****URLs**** **(leaving a 20% safety

/sitemap.xml

/sitemaps/doctors-1.xml

/sitemaps/

buffer beneath the Sitemaps.org 50,000-URL / 50MB uncompressed protocol limit), the rootautomatically pivots to a

<sitemapindex>

/sitemaps/static.xml

referencing partitioned child sitemaps (**Route**** ****Category**

**Included**** ****in**

**Sitemap?**

**changefreq**** ****/**** ****priority**

**Canonical**** ****&**** ****Indexing**** ****Policy**

/ (Landing & Overview)

**YES**

daily / 1.0

Self-referencing canonical; includes

MedicalOrganization JSON-LD.

/doctors & /doctors/

[slug]

**YES****  **(Dynamic)

weekly / 0.9

Published active physicians only; lastmod tracks profile

update timestamp.

/specialties/[slug]

**YES****  **(Dynamic)

weekly / 0.8

Only specialties with ≥ 1 active doctor to avoid thin-content

pages.

/about , /contact , /

privacy

**YES****  **(Static)

monthly / 0.5

Versioned lastmod from build metadata.

/login , /

signup , /reset-password

**NO**

Excluded

noindex, follow meta tag; excluded from XML sitemap.

/portal/* , /api/* , /

admin/*

**NO**

Excluded

Disallowed in robots.txt + HTTP X-Robots-Tag:

noindex, nofollow .

specialties.xml

).

,	,

**sitemap.xml**

10.2 Resilient Dynamic	Generator

Critically, the sitemap endpoint applies the exact same resilience philosophy used across our frontend sections: if the backend Doctors

/sitemap.xml

catalog database suffers a transient outage at the moment Googlebot requests, the route handler MUST NEVER returnHTTP 500 or an empty XML file (which can trigger mass de-indexing). Instead, it serves a valid XML response containing all guaranteed

Cache-Control

static routes plus the last cached edge snapshot, accompanied by a shortenedTTL so search engines retry promptly.

// src/app/sitemap.ts (Next.js App Router / Edge Compatible Generator) import type { MetadataRoute } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? '[https://portal.clinical-example.org'](https://portal.clinical-example.org/);

interface DoctorSitemapRecord { slug: string;

updatedAt: string;

}

const STATIC_ROUTES: MetadataRoute.Sitemap = [

{ url: `${SITE_URL}/`, lastModified: new Date(), changeFrequency: 'daily', priority: 1.0 },

{ url: `${SITE_URL}/doctors`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },

{ url: `${SITE_URL}/about`, lastModified: new Date('2026-12-01'), changeFrequency: 'monthly', priority: 0.6 },

{ url: `${SITE_URL}/contact`, lastModified: new Date('2026-12-01'), changeFrequency: 'monthly', priority: 0.5 },

];

async function fetchPublishedDoctorsForSitemap(): Promise<DoctorSitemapRecord[]> { const controller = new AbortController();

const timeout = setTimeout(() => controller.abort(), 5000);

try {

const res = await fetch(`${process.env.INTERNAL_API_URL}/api/v1/doctors/sitemap-index`, { signal: controller.signal,

next: { revalidate: 3600 }, // Cache 1 hour with stale-while-revalidate

});

if (!res.ok) return [];

const data = (await res.json()) as { doctors?: DoctorSitemapRecord[] }; return Array.isArray(data.doctors) ? data.doctors : [];

} catch {

// Graceful fallback: never fail sitemap.xml with 500 during backend maintenance return [];

} finally { clearTimeout(timeout);

}

}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> { const doctors = await fetchPublishedDoctorsForSitemap();

const doctorEntries: MetadataRoute.Sitemap = doctors

.filter((doc) => /^[a-z0-9-]+$/.test(doc.slug))

.map((doc) => ({

url: `${SITE_URL}/doctors/${doc.slug}`, lastModified: new Date(doc.updatedAt), changeFrequency: 'weekly',

priority: 0.85,

}));

return [...STATIC_ROUTES, ...doctorEntries];

}

**robots.txt**

10.3 Canonical	& HTTP Header Governance

Every deployment serves a deterministic /robots.txt file explicitly referencing the absolute HTTPS sitemap

URL. Staging and preview environments inject

== 'production'

APP_ENV !== 'production'

or
automatically via environment flag (

Disallow: /

VERCEL_ENV !

) so pre-release staging URLs never pollute production search

results.

# Production /robots.txt User-agent: *

Allow: / Disallow: /api/ Disallow: /portal/ Disallow: /admin/

Disallow: /auth/callback

Sitemap: [https://portal.clinical-example.org/sitemap.xml](https://portal.clinical-example.org/sitemap.xml)

scripts/generate-

For single-page Vite deployments without a Node SSR server, a build-time Node generator (sitemap.mjs

) runs during the production build pipeline, fetches active doctor slugs from the staging/production

/sitemap.xml

Cache-Control: public, max-age=300, s-maxage=3600, stale-while-revalidate=86400

read replica, writes valid XML 1.0 to upload. HTTP edge responses for and
, and validates XML well-formedness prior to CDN enforce Content-Type: application/xml; charset=utf-8

dist/sitemap.xml

.

**C**** ****H**** ****A**** ****P**** ****T**** ****E**** ****R**** ****1**** ****1**

# Playwright End-to-End Testing Framework Architecture

Manual clicking before a release cannot reliably validate transient pre-hydration SVG states, 10-second network timeout boundaries, partial null telemetry payloads, 320ms image decode morphs, HTTP 409 signup conflict

mapping, or XML sitemap schema integrity across Chromium, Firefox, WebKit, and mobile viewports. Every

/docs

behavioral requirement documented in **Suite**** **housed in the repository's top-level
is therefore enforced by a dedicated, modular **Playwright**** ****Test**

/tests

directory.

**/tests**

11.1 Dedicated	Folder Topology

Organizing tests cleanly by architectural concern prevents brittle monolithic spec files and makes failures immediately actionable for engineers:

tests/

├── playwright.config.ts

├── fixtures/

# Multi-browser, mobile, trace & webServer config

│	├── test-base.ts	# Extended Playwright test object with network helpers

│	└── accessibility.ts	# Configured axe-core WCAG 2.2 AA runner fixture

├── mocks/

│	├── doctors.mock.ts	# Valid roster, empty list, 500 error & slow payloads

│	├── statistics.mock.ts	# Healthy KPIs, partial null, NaN-poison & 500 payloads

│	├── auth.mock.ts	# 201 created, 409 username/email/both conflicts, 429

│	└── assets/

│	└── test-doctor-portrait.png	# Deterministic 160x160 local PNG for avatar morph tests

├── page-objects/

│	├── HomePage.ts	# Locators for Boot Loader, Doctors, Stats & Avatars

│	└── SignupPage.ts	# Locators for Required Labels, 409 & Password Circles

└── specs/

├── 01-boot-loader.spec.ts	# REQ-BOOT-001 .. REQ-BOOT-004

├── 02-doctors-resilience.spec.ts	# REQ-DOC-001 .. REQ-DOC-005

├── 03-statistics-resilience.spec.ts # REQ-STAT-001 .. REQ-STAT-004

├── 04-avatar-morph.spec.ts

├── 05-forms-validation.spec.ts

├── 06-sitemap-seo.spec.ts

└── 07-a11y-visual.spec.ts

# REQ-AVT-001 # REQ-FRM-001

# REQ-SEO-001

.. REQ-AVT-003

.. REQ-FRM-006

.. REQ-SEO-003

# WCAG 2.2 AA, reduced motion & visual snapshots

**playwright.config.ts**

11.2 Production

// tests/playwright.config.ts

import { defineConfig, devices } from '@playwright/test';

const IS_CI = Boolean(process.env.CI);

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? '[http://127.0.0.1:4173'](http://127.0.0.1:4173/);

export default defineConfig({ testDir: './specs', fullyParallel: true, forbidOnly: IS_CI,

retries: IS_CI ? 2 : 0, workers: IS_CI ? 4 : undefined, timeout: 30_000,

expect: { timeout: 7_500,

toHaveScreenshot: { maxDiffPixelRatio: 0.015, animations: 'disabled',

},

},

reporter: IS_CI

? [

['github'],

['html', { outputFolder: '../playwright-report', open: 'never' }], ['junit', { outputFile: '../test-results/junit.xml' }],

]

: [['list'], ['html', { outputFolder: '../playwright-report', open: 'on-failure' }]], use: {

baseURL: BASE_URL,

trace: 'on-first-retry', screenshot: 'only-on-failure', video: 'retain-on-failure', actionTimeout: 10_000, navigationTimeout: 15_000,

},

projects: [

{ name: 'chromium-desktop', use: { ...devices['Desktop Chrome'] } },

{ name: 'firefox-desktop', use: { ...devices['Desktop Firefox'] } },

{ name: 'webkit-desktop', use: { ...devices['Desktop Safari'] } },

{ name: 'mobile-chrome', use: { ...devices['Pixel 7'] } },

{ name: 'mobile-safari', use: { ...devices['iPhone 14'] } },

],

webServer: {

command: 'npm run preview -- --port 4173 --host 127.0.0.1', url: BASE_URL,

reuseExistingServer: !IS_CI, timeout: 60_000,

},

});

## 11.3 Deterministic Network Fixtures & Mock Harness

Flaky end-to-end tests almost always stem from shared mutable staging databases or arbitrary

waitForTimeout()

tests/fixtures/test-base.ts

sleeps. Our custom Playwright fixture () providesdeterministic network gates—such as a manual Promise barrier that holds an API or portrait image response open until the test explicitly inspects the skeleton or inline SVG silhouette, then releases the response cleanly.

// tests/fixtures/test-base.ts

import { test as base, expect, Page } from '@playwright/test';

export interface DeferredRoute { release: () => void; waitUntilRequested: Promise<void>;

}

export interface NetworkController {

holdJsonRoute: (urlPattern: string | RegExp, payload: unknown, status?: number) => Promise<DeferredRoute>;

holdImageRoute: (urlPattern: string | RegExp, buffer: Buffer, contentType?: string) => Promise<DeferredRoute>;

failRouteWithStatus: (urlPattern: string | RegExp, status: number, body?: unknown) => Promise<void>;

}

export const test = base.extend<{ net: NetworkController }>({ net: async ({ page }, use) => {

const controller: NetworkController = {

async holdJsonRoute(urlPattern, payload, status = 200) { let release!: () => void;

let markRequested!: () => void;

const gate = new Promise<void>((r) => { release = r; });

const waitUntilRequested = new Promise<void>((r) => { markRequested = r; });

await page.route(urlPattern, async (route) => { markRequested();

await gate;

await route.fulfill({ status,

contentType: 'application/json', body: JSON.stringify(payload),

});

});

return { release, waitUntilRequested };

},

async holdImageRoute(urlPattern, buffer, contentType = 'image/png') { let release!: () => void;

let markRequested!: () => void;

const gate = new Promise<void>((r) => { release = r; });

const waitUntilRequested = new Promise<void>((r) => { markRequested = r; });

await page.route(urlPattern, async (route) => { markRequested();

await gate;

await route.fulfill({ status: 200, contentType, body: buffer });

});

return { release, waitUntilRequested };

},

async failRouteWithStatus(urlPattern, status, body = { error: 'Simulated failure' }) { await page.route(urlPattern, async (route) => {

await route.fulfill({ status,

contentType: 'application/json',

body: JSON.stringify(body),

});

});

},

};

await use(controller);

},

});

export { expect };

**C**** ****H**** ****A**** ****P**** ****T**** ****E**** ****R**** ****1**** ****2**

/

Playwright Suites I: Boot Loader, Resilience & Avatar Morphing

This chapter contains the normative, production-ready Playwright test specifications covering the first four architectural domains: pre-hydration SVG boot loading, Doctors Directory resilience fallbacks, Statistics integrity

REQ-*

fallbacks, and Progressive Avatar SVG-to-image morphing. Every test cites its exactdocs

.
identifier from

**01-boot-loader.spec.ts**

12.1 Spec 01: Pre-Hydration Global Boot Loader (	)

// tests/specs/01-boot-loader.spec.ts

import { test, expect } from '../fixtures/test-base';

test.describe('Pre-Hydration Global SVG Boot Loader', () => {

test('REQ-BOOT-001: renders inline dual-arc SVG loader before JS bundle finishes loading', async ({ page }) => {

let releaseBundle!: () => void;

const bundleGate = new Promise<void>((resolve) => { releaseBundle = resolve; });

// Hold primary application entry bundle so we deterministically observe pre-hydration state await page.route(/\/assets\/index-.*\.js|\/src\/main\.tsx/, async (route) => {

await bundleGate;

await route.continue();

});

const navPromise = page.goto('/', { waitUntil: 'domcontentloaded' }); await navPromise;

const loader = page.getByTestId('app-boot-loader'); await expect(loader).toBeVisible();

await expect(loader).toHaveAttribute('role', 'status'); await expect(loader).toHaveAttribute('aria-busy', 'true');

// Verify inline SVG circular tracks exist and have non-zero bounding box const svg = loader.locator('svg.boot-svg');

await expect(svg).toBeVisible(); const box = await svg.boundingBox();

expect(box?.width).toBeGreaterThanOrEqual(48); expect(box?.height).toBeGreaterThanOrEqual(48);

// Release JS bundle and verify clean cross-fade detachment (REQ-BOOT-002) releaseBundle();

await expect(loader).toBeHidden({ timeout: 5000 });

await expect(page.locator('#app-boot-loader')).toHaveCount(0);

});

test('REQ-BOOT-004: honors prefers-reduced-motion without continuous spin animation', async ({ browser }) => {

const context = await browser.newContext({ reducedMotion: 'reduce' }); const page = await context.newPage();

let releaseBundle!: () => void;

const bundleGate = new Promise<void>((r) => { releaseBundle = r; });

await page.route(/\/assets\/index-.*\.js|\/src\/main\.tsx/, async (route) => { await bundleGate;

await route.continue();

});

await page.goto('/', { waitUntil: 'domcontentloaded' }); const animationName = await page

.locator('#app-boot-loader svg.boot-svg')

.evaluate((el) => getComputedStyle(el).animationName);

expect(animationName).toBe('none'); releaseBundle();

await context.close();

});

});

**02-****doctors-**

12.2 Spec 02: Doctors Directory Skeletons & Fallbacks (

**resilience.spec.ts**

**)**

// tests/specs/02-doctors-resilience.spec.ts

import { test, expect } from '../fixtures/test-base';

import { MOCK_DOCTORS_HEALTHY } from '../mocks/doctors.mock';

test.describe('Doctors Section Loading & Resilience Fallbacks', () => {

test('REQ-DOC-001: displays exact-geometry shimmer skeletons while Doctors API is pending', async ({ page, net }) => {

const gate = await net.holdJsonRoute('**/api/v1/doctors', MOCK_DOCTORS_HEALTHY);

await page.goto('/');

await gate.waitUntilRequested;

const section = page.getByTestId('doctors-section');

await expect(section).toHaveAttribute('aria-busy', 'true'); const skeletons = page.getByTestId('doctor-card-skeleton'); await expect(skeletons).toHaveCount(6);

// Measure skeleton height before releasing API response to validate zero vertical jump const skeletonHeight = (await skeletons.first().boundingBox())?.height ?? 0; expect(skeletonHeight).toBeGreaterThanOrEqual(220);

gate.release();

await expect(page.getByTestId('doctors-grid')).toBeVisible(); await expect(skeletons).toHaveCount(0);

await expect(section).toHaveAttribute('aria-busy', 'false'); await expect(page.getByText('Dr. Amira Hassan')).toBeVisible();

});

test('REQ-DOC-002: renders calm clinical recovery fallback on HTTP 500 and recovers on Retry click', async ({ page }) => {

let attempt = 0;

await page.route('**/api/v1/doctors', async (route) => { attempt += 1;

if (attempt === 1) {

await route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"DB_DOWN"}' });

} else {

await route.fulfill({ status: 200,

contentType: 'application/json',

body: JSON.stringify(MOCK_DOCTORS_HEALTHY),

});

}

});

await page.goto('/');

const fallback = page.getByTestId('doctors-error-fallback'); await expect(fallback).toBeVisible();

await expect(fallback).toContainText('Medical directory temporarily unavailable');

// Ensure raw technical stack or DB_DOWN string is never leaked to patients await expect(fallback).not.toContainText('DB_DOWN');

await expect(fallback).not.toContainText('500');

// Click Try Again and verify full recovery

await page.getByTestId('doctors-retry-btn').click();

await expect(page.getByTestId('doctors-grid')).toBeVisible(); await expect(fallback).toBeHidden();

expect(attempt).toBe(2);

});

test('REQ-DOC-003: falls back to verified stale local cache when API fails after prior successful visit', async ({ page }) => {

// Visit 1: seed verified snapshot

await page.route('**/api/v1/doctors', (route) =>

route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_DOCTORS_HEALTHY) })

);

await page.goto('/');

await expect(page.getByTestId('doctors-grid')).toBeVisible();

// Visit 2: simulate complete 503 outage await page.unroute('**/api/v1/doctors');

await page.route('**/api/v1/doctors', (route) =>

route.fulfill({ status: 503, contentType: 'application/json', body: '{}' })

);

await page.reload();

await expect(page.getByTestId('doctors-stale-banner')).toBeVisible(); await expect(page.getByTestId('doctors-grid')).toBeVisible();

await expect(page.getByText('Dr. Amira Hassan')).toBeVisible();

});

test('REQ-DOC-004: distinguishes honest empty roster (200 []) from server outage', async ({ page }) => {

await page.route('**/api/v1/doctors', (route) =>

route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ doctors: [] }) })

);

await page.goto('/');

await expect(page.getByTestId('doctors-empty-state')).toBeVisible(); await expect(page.getByTestId('doctors-error-fallback')).toHaveCount(0);

});

});

**03-statistics-**

12.3 Spec 03: Statistics Section Integrity & Fallbacks (

**resilience.spec.ts**

**)**

// tests/specs/03-statistics-resilience.spec.ts import { test, expect } from '../fixtures/test-base';

import { MOCK_STATS_HEALTHY, MOCK_STATS_PARTIAL_NULL, MOCK_STATS_POISONED } from '../mocks/

statistics.mock';

test.describe('Statistics & KPI Metrics Resilience & Data Integrity', () => {

test('REQ-STAT-001: displays fixed-height skeletons then hydrates formatted metrics', async ({ page, net }) => {

const gate = await net.holdJsonRoute('**/api/v1/statistics', MOCK_STATS_HEALTHY); await page.goto('/');

await gate.waitUntilRequested;

await expect(page.getByTestId('stat-skeleton-doctorsCount')).toBeVisible(); gate.release();

await expect(page.getByTestId('stat-value-doctorsCount')).toHaveText('142');

await expect(page.getByTestId('stat-value-patientsServed')).toHaveText('18,450+'); await expect(page.getByTestId('stat-value-satisfactionRate')).toHaveText('98.6%'); await expect(page.getByTestId('stat-value-avgWaitMinutes')).toHaveText('14 min');

});

test('REQ-STAT-002: shows em-dash fallback on HTTP 500 without spoofing zeroes or NaN', async ({ page, net }) => {

await net.failRouteWithStatus('**/api/v1/statistics', 500); await page.goto('/');

await  expect(page.getByTestId('stats-unavailable-notice')).toBeVisible();

for (const key of ['doctorsCount', 'patientsServed', 'satisfactionRate', 'avgWaitMinutes']) { const valueEl = page.getByTestId(`stat-value-${key}`);

await expect(valueEl).toHaveText('—');

await expect(valueEl).not.toContainText('0'); await expect(valueEl).not.toContainText('NaN');

await expect(valueEl).not.toContainText('undefined');

}

});

test('REQ-STAT-003: isolates null or corrupted metric fields without breaking healthy sibling tiles', async ({ page }) => {

await page.route('**/api/v1/statistics', (route) => route.fulfill({

status: 200,

contentType: 'application/json',

body: JSON.stringify(MOCK_STATS_PARTIAL_NULL),

})

);

await page.goto('/');

await expect(page.getByTestId('stat-value-doctorsCount')).toHaveText('142'); await expect(page.getByTestId('stat-value-satisfactionRate')).toHaveText('—'); await expect(page.getByTestId('statistics-section')).not.toContainText('NaN');

});

});

**04-****avatar-**

12.4 Spec 04: Progressive SVG-to-Image Profile Avatar Morph (

**morph.spec.ts**

**)**

// tests/specs/04-avatar-morph.spec.ts import fs from 'node:fs';

import path from 'node:path';

import { test, expect } from '../fixtures/test-base';

import { MOCK_DOCTORS_HEALTHY } from '../mocks/doctors.mock';

const SAMPLE_PORTRAIT = fs.readFileSync( path.resolve('tests/mocks/assets/test-doctor-portrait.png')

);

test.describe('Progressive Profile Avatar SVG -> Photo Morph', () => {

test('REQ-AVT-001 & REQ-AVT-002: paints inline SVG immediately then smoothly morphs to photo once decoded', async ({ page, net }) => {

await page.route('**/api/v1/doctors', (route) =>

route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_DOCTORS_HEALTHY) })

);

const imgGate = await net.holdImageRoute('**/media/doctors/dr-amira.jpg', SAMPLE_PORTRAIT, 'image/png');

await page.goto('/');

await imgGate.waitUntilRequested;

const avatar = page.getByTestId('doctor-avatar-dr-amira');

// Stage 1: Instant inline SVG active while raster image is still in-flight await expect(avatar).toHaveAttribute('data-phase', 'placeholder');

const svgLayer = page.getByTestId('doctor-avatar-dr-amira-svg'); await expect(svgLayer.locator('svg')).toBeVisible();

await expect(svgLayer).toHaveCSS('opacity', '1');

// Stage 2 & 3: Release raster portrait and verify morph into loaded image imgGate.release();

await expect(avatar).toHaveAttribute('data-phase', 'loaded'); const imgLayer = page.getByTestId('doctor-avatar-dr-amira-img'); await expect(imgLayer).toHaveCSS('opacity', '1');

await expect(svgLayer).toHaveCSS('opacity', '0');

// Confirm real image decoded with valid natural dimensions

const naturalWidth = await imgLayer.evaluate((el: HTMLImageElement) => el.naturalWidth); expect(naturalWidth).toBeGreaterThan(0);

});

test('REQ-AVT-003: retains clean inline SVG without broken-image icon when photo returns 404', async ({ page }) => {

await page.route('**/api/v1/doctors', (route) =>

route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_DOCTORS_HEALTHY) })

);

await page.route('**/media/doctors/dr-amira.jpg', (route) => route.fulfill({ status: 404 }));

await page.goto('/');

const avatar = page.getByTestId('doctor-avatar-dr-amira'); await expect(avatar).toHaveAttribute('data-phase', 'fallback');

await expect(page.getByTestId('doctor-avatar-dr-amira-svg')).toHaveCSS('opacity', '1');

// Verify broken <img> tag is unmounted cleanly so browser never draws broken image chrome await expect(page.getByTestId('doctor-avatar-dr-amira-img')).toHaveCount(0);

});

});

With SEO crawlability and the first four Playwright test suites fully established, Part V completes the remaining Playwright specifications (Forms, Uniqueness Conflicts, Label-Free Green-Circle Password Checklist, Sitemap XML Validation, Accessibility & Visual Snapshots), CI/CD execution pipelines, and the exhaustive Definition-of-Done (DoD) protocol required before marking any task or component finished.

**C**** ****H**** ****A**** ****P**** ****T**** ****E**** ****R**** ****1**** ****3**

# Playwright Suites II: Forms, Password Circles, Sitemap & A11y

This chapter completes the automated Playwright verification suite, encoding every normative form ergonomics rule, signup uniqueness conflict scenario, label-free circular password checklist transition, dynamic XML sitemap check, and WCAG 2.2 AA accessibility audit into deterministic executable code.

## 13.1 Spec 05: Forms, Required Labels, 409 Conflicts & Password Circles

**05-forms-validation.spec.ts**

**(****)**

// tests/specs/05-forms-validation.spec.ts

import { test, expect } from '../fixtures/test-base';

test.describe('Authentication Forms: Required Labels, Signup Uniqueness & Password Checklist', () =>

{

test('REQ-FRM-001: displays inline required labels and focuses first empty field on empty submit', async ({ page }) => {

await page.goto('/signup');

// Click Create Account with all fields blank

await page.getByTestId('signup-submit-btn').click();

await expect(page.getByTestId('error-username')).toBeVisible();

await expect(page.getByTestId('error-username')).toHaveText('Username is required'); await expect(page.getByTestId('input-username')).toHaveAttribute('aria-invalid', 'true'); await expect(page.getByTestId('input-username')).toBeFocused();

await expect(page.getByTestId('error-email')).toHaveText('Email address is required'); await expect(page.getByTestId('error-password')).toHaveText('Password is required');

// Typing into username immediately clears its required error label await page.getByTestId('input-username').fill('dr_sara');

await expect(page.getByTestId('error-username')).toHaveCount(0);

await expect(page.getByTestId('input-username')).toHaveAttribute('aria-invalid', 'false');

});

test('REQ-FRM-002: surfaces field-scoped uniqueness error on submit click when username or email exists (HTTP 409)', async ({ page }) => {

await page.route('**/api/v1/auth/signup', async (route) => { await route.fulfill({

status: 409,

contentType: 'application/json', body: JSON.stringify({

code: 'UNIQUE_CONSTRAINT_VIOLATION',

conflicts: [

{

field: 'username',

code: 'USERNAME_ALREADY_EXISTS',

message: 'This username is already taken. Please choose another.',

},

{

field: 'email',

code: 'EMAIL_ALREADY_EXISTS',

message: 'An account with this email already exists.',

},

],

}),

});

});

await page.goto('/signup');

await page.getByTestId('input-username').fill('existing_clinician'); await page.getByTestId('input-email').fill(['taken@hospital.org'](mailto:%27taken@hospital.org)); await page.getByTestId('input-password').fill('ClinicPass#2026');

// Trigger uniqueness verification on submit click await page.getByTestId('signup-submit-btn').click();

await expect(page.getByTestId('error-username')).toHaveText(

'This username is already taken. Please choose another.'

);

await expect(page.getByTestId('error-email')).toHaveText( 'An account with this email already exists.'

);

// User input values remain preserved and focus moves to first conflicting field await expect(page.getByTestId('input-username')).toHaveValue('existing_clinician'); await expect(page.getByTestId('input-email')).toHaveValue(['taken@hospital.org'](mailto:%27taken@hospital.org)); await expect(page.getByTestId('input-username')).toBeFocused();

});

test('REQ-FRM-003 & REQ-FRM-004: renders label-free password checklist underneath input with circles turning green', async ({ page }) => {

await page.goto('/signup');

const checklist = page.getByTestId('password-checklist'); await expect(checklist).toBeVisible();

// Assert NO visible heading, legend, or label exists inside the password checklist container await expect(checklist.locator('h1, h2, h3, h4, h5, h6, label, legend, p')).toHaveCount(0);

// Verify checklist sits visually below the password input field

const inputBox = await page.getByTestId('input-password').boundingBox(); const listBox = await checklist.boundingBox(); expect(listBox!.y).toBeGreaterThanOrEqual(inputBox!.y + inputBox!.height);

const pwdInput = page.getByTestId('input-password');

// Initially all 5 circular indicators are unmet (transparent neutral rings)

const ruleIds = ['minLength', 'uppercase', 'lowercase', 'number', 'special'] as const; for (const id of ruleIds) {

await expect(page.getByTestId(`pwd-circle-${id}`)).toHaveAttribute('data-met', 'false');

}

// Step 1: lowercase letters -> only lowercase circle turns green await pwdInput.fill('clinic');

await pwdInput.click();

await expect(page.getByTestId('pwd-circle-lowercase')).toHaveAttribute('data-met', 'true'); await expect(page.getByTestId('pwd-circle-lowercase')).toHaveCSS(

'background-color', 'rgb(22, 163, 74)'

);

await expect(page.getByTestId('pwd-circle-uppercase')).toHaveAttribute('data-met', 'false');

// Step 2: add uppercase + 8+ chars + number + special -> all 5 circles turn clinical green await pwdInput.fill('Clinic9!Pass');

await page.getByTestId('input-username').click(); // Trigger blur/click evaluation cycle

for (const id of ruleIds) {

const circle = page.getByTestId(`pwd-circle-${id}`); await expect(circle).toHaveAttribute('data-met', 'true');

await expect(circle).toHaveCSS('background-color', 'rgb(22, 163, 74)'); await expect(circle).toHaveCSS('border-radius', '9999px');

}

// Step 3: remove special character -> only special circle reverts cleanly to unmet await pwdInput.fill('Clinic99Pass');

await expect(page.getByTestId('pwd-circle-special')).toHaveAttribute('data-met', 'false'); await expect(page.getByTestId('pwd-circle-minLength')).toHaveAttribute('data-met', 'true');

});

});

**robots.txt**

**06-sitemap-seo.spec.ts**

13.2 Spec 06: Sitemap XML &	Verification (	)

// tests/specs/06-sitemap-seo.spec.ts

import { test, expect } from '../fixtures/test-base';

test.describe('SEO Sitemap & Crawler Governance', () => {

test('REQ-SEO-001: /sitemap.xml returns HTTP 200 valid XML including public routes and excluding auth routes', async ({ request }) => {

const res = await request.get('/sitemap.xml'); expect(res.status()).toBe(200); expect(res.headers()['content-type']).toContain('xml');

const xml = await res.text(); expect(xml).toContain('<urlset');

expect(xml).toContain('[http://www.sitemaps.org/schemas/sitemap/0.9'](http://www.sitemaps.org/schemas/sitemap/0.9%27)); expect(xml).toMatch(/<loc>https?:\/\/[^<]+\/<\/loc>/); expect(xml).toMatch(/<loc>https?:\/\/[^<]+\/doctors<\/loc>/);

// Private and authentication routes MUST NEVER appear in sitemap.xml expect(xml).not.toContain('/login</loc>'); expect(xml).not.toContain('/signup</loc>'); expect(xml).not.toContain('/portal/'); expect(xml).not.toContain('/admin/');

});

test('REQ-SEO-002: /robots.txt references canonical sitemap.xml and disallows private paths', async ({ request }) => {

const res = await request.get('/robots.txt'); expect(res.status()).toBe(200);

const body = await res.text(); expect(body).toMatch(/Sitemap:\s+https?:\/\/.+\/sitemap\.xml/i); expect(body).toContain('Disallow: /api/'); expect(body).toContain('Disallow: /portal/');

});

});

**07-****a11y-**

13.3 Spec 07: WCAG 2.2 AA Accessibility & Visual Regression (

**visual.spec.ts**

**)**

// tests/specs/07-a11y-visual.spec.ts

import AxeBuilder from '@axe-core/playwright';

import { test, expect } from '../fixtures/test-base';

import { MOCK_DOCTORS_HEALTHY } from '../mocks/doctors.mock'; import { MOCK_STATS_HEALTHY } from '../mocks/statistics.mock';

test.describe('WCAG 2.2 AA Accessibility & Visual Snapshots', () => {

test('Home page (hydrated & fallback states) has zero critical or serious axe-core violations', async ({ page }) => {

await page.route('**/api/v1/doctors', (r) =>

r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_DOCTORS_HEALTHY) })

);

await page.route('**/api/v1/statistics', (r) =>

r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MOCK_STATS_HEALTHY) })

);

await page.goto('/');

await expect(page.getByTestId('doctors-grid')).toBeVisible();

const results = await new AxeBuilder({ page })

.withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])

.analyze();

const blocking = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');

expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);

});

test('Signup form (error state + partial green circles) passes WCAG AA contrast & snapshot check', async ({ page }) => {

await page.goto('/signup');

await page.getByTestId('input-password').fill('Clinic9'); await page.getByTestId('signup-submit-btn').click();

const results = await new AxeBuilder({ page })

.include('[data-testid="signup-form"]')

.withTags(['wcag2a', 'wcag2aa'])

.analyze();

expect(results.violations).toEqual([]);

await  expect(page.getByTestId('signup-form')).toHaveScreenshot('signup-form-validation.png');

});

});

**C**** ****H**** ****A**** ****P**** ****T**** ****E**** ****R**** ****1**** ****4**

# CI/CD Execution Pipeline, Sharding & Performance Budgets

Automated tests only protect production quality when they execute on every single pull request as mandatory merge gates. Running Playwright strictly on developer laptops invites environment drift, skipped suites under deadline pressure, and subtle WebKit or mobile layout regressions. Our continuous integration architecture orchestrates five parallel quality stages that complete in under 6 minutes end-to-end.

## 14.1 Five-Stage Release Gate Workflow

# .github/workflows/ci-release-gate.yml

name: Frontend Quality, Docs Sync & Playwright Gate on:

pull_request: branches: [main]

push:

branches: [main]

jobs:

docs-and-static-checks: runs-on: ubuntu-latest steps:

- uses: actions/checkout@v4

- uses: actions/setup-node@v4

with: { node-version: 22, cache: npm }

- run: npm ci

- name: Verify /docs Single Source of Truth Sync run: node scripts/verify-docs-sync.mjs

- name: TypeScript Strict Check & ESLint run: npm run typecheck && npm run lint

- name: Production Build & Sitemap Artifact Generation run: npm run build

- uses: actions/upload-artifact@v4

with: { name: dist-bundle, path: dist/ }

playwright-e2e:

needs: docs-and-static-checks runs-on: ubuntu-latest strategy:

fail-fast: false matrix:

shardIndex: [1, 2, 3, 4]

shardTotal: [4] steps:

- uses: actions/checkout@v4

- uses: actions/setup-node@v4

with: { node-version: 22, cache: npm }

- run: npm ci

- uses: actions/download-artifact@v4

with: { name: dist-bundle, path: dist/ }

- run: npx playwright install --with-deps

- name: Execute Playwright Matrix (Shard ${{ matrix.shardIndex }}/${{ matrix.shardTotal }}) run: npx playwright test --config=tests/playwright.config.ts --shard=$

{{ matrix.shardIndex }}/${{ matrix.shardTotal }}

- uses: actions/upload-artifact@v4 if: ${{ !cancelled() }}

with:

name: playwright-report-shard-${{ matrix.shardIndex }} path: playwright-report/

retention-days: 14

## 14.2 Core Web Vitals & Asset Budgets (CI Enforced)

| **Metric**** ****/**** ****Asset Budget** | **Production ****Target** | **Hard**** ****CI**** ****Failure ****Threshold** | **Primary**** ****Architectural**** ****Protector** |
| --- | --- | --- | --- |
| **First**** ****Contentful ****Paint (FCP)** | ≤ 0.8s | > 1.2s | Inline critical CSS + Pre-hydration SVG Boot Loader |
| **Largest**** ****Contentful ****Paint (LCP)** | ≤ 2.0s | > 2.5s | Eager hero avatars ( fetchPriority="high" ) + zero blocking fonts |
| **Cumulative**** ****Layout ****Shift (CLS)** | ≤ 0.02 | > 0.05 | Exact-height Doctors/Stats skeletons + aspect-locked ProgressiveAvatar |
| **Interaction**** ****to**** ****Next ****Paint (INP)** | ≤ 120ms | > 200ms | Pure O(1) password rule evaluation + GPU-composited transitions |
| **Inline**** ****Boot**** ****Loader Payload** | ≤ 2.8 KB gzip | > 4.5 KB gzip | Vector SVG paths inline; zero external images or Lottie JSON |
| **Playwright**** ****Flake ****Rate** | < 0.5% | > 2.0% weekly | Deterministic route gates (no arbitrary waitForTimeout ) |

## 14.3 Flaky Test Quarantine & Trace Forensics Policy

npx playwright show-trace trace.zip

Any Playwright test that passes only on retry twice within a rolling 7-day window is automatically flagged by CI analytics. Teams must never silence intermittent failures by bumping timeouts arbitrarily. Engineers download the Playwright trace.zip artifact from CI, inspect exact DOM snapshots, network timing waterfalls, and

console logs via	, eliminate the underlying race condition (usually an

--repeat-each=20

unawaited transition or missing route barrier), and verify 20 consecutive local passes via before closing the defect.

**C**** ****H**** ****A**** ****P**** ****T**** ****E**** ****R**** ****1**** ****5**

# Definition of Done (DoD): Mandatory Completion Protocol

An engineering task or UI component is **NOT**** ****finished**** **when it merely renders on a developer's laptop under ideal broadband conditions. Before any engineer transitions a Jira/Linear ticket to *Done*, requests final PR

approval, or marks a frontend component production-ready, every mandatory gate in this chapter MUST be executed, verified with objective evidence, and signed off. Skipping a gate without a written Architecture Committee exception constitutes a release-blocking defect.

GATE 1

/docs Sync

& ADR Updated

GATE 2

UI & Loading

Skeleton/Morph

GATE 3

Chaos & 5xx

Fallbacks Tested

GATE 4

Forms & A11y

WCAG + Keyboard

GATE 5

Playwright

5-Browser Green

GATE 6

MARK DONE

*Figure** **15.1:** **Six** **sequential** **completion** **gates** **mandatory** **prior** **to** **marking** **any** **component** **or** **feature** **ticket** **finished.*

## 15.1 Gate 1: Documentation as Single Source of Truth

| **Check** | **Mandatory**** ****Pre-Completion**** ****Requirement** | **Objective**** ****Evidence** |
| --- | --- | --- |
| ☐ | Relevant normative markdown file inside /docs/ updated to reflect every new prop, state, fallback threshold, or error string. | Git diff in /docs/*.md |
| ☐ | New or altered architectural decisions captured in an immutable ADR under /docs/adr/ADR-NNN-*.md . | Approved ADR link in PR |
| ☐ | node scripts/verify-docs-sync.mjs exits 0 with 100% REQ-* traceability coverage across /tests/specs . | Green CI docs-and-static-checks job |

## 15.2 Gate 2: Boot Loader, Doctors & Statistics Resilience Checklist

| **Check** | **Mandatory**** ****Pre-Completion**** ****Requirement** | **Objective**** ****Evidence** |
| --- | --- | --- |
| ☐ | Pre-hydration inline circular SVG loader renders over slate backdrop (light & dark mode) when JS bundle is throttled; detaches cleanly after hydration with CLS ≤ 0.05. | 01-boot-loader.spec.ts pass |

| **Check** | **Mandatory**** ****Pre-Completion**** ****Requirement** | **Objective**** ****Evidence** |
| --- | --- | --- |
| ☐ | 12-second stalled boot watchdog exposes manual Reload button if main bundle hangs. | Verified in DevTools request block |
| ☐ | Doctors section displays 6 exact-geometry shimmer skeletons while loading, separates honest Empty state from 5xx Error state, honors Tier 1 Stale Cache & Tier 2 Recovery Card, and recovers cleanly on Retry click. | 02-doctors-resilience.spec.ts pass |
| ☐ | Statistics section renders fixed-height skeletons, isolates single-field null values to — , never outputs NaN , undefined , or fake 0 during outages, and displays timestamped stale snapshot when cached. | 03-statistics-resilience.spec.ts pass |
| ☐ | Section-level React Error Boundary isolates unexpected component crashes without white-screening sibling sections. | Unit test throwing inside card |

## 15.3 Gate 3: Progressive Profile Avatar Morphing Checklist

| **Check** | **Mandatory**** ****Pre-Completion**** ****Requirement** | **Objective**** ****Evidence** |
| --- | --- | --- |
| ☐ | Default inline clinical SVG silhouette paints immediately at T+0ms with zero network dependency and exact aspect-locked circular geometry. | 04-avatar-morph.spec.ts pass |
| ☐ | Photo waits for img.decode() before smoothly cross-morphing over 320ms using GPU-composited properties; repeat navigation uses memory cache without jarring re-morph. | data-phase="loaded" assertion |
| ☐ | Broken (404 / 500 / malformed) image URLs silently unmount the <img> layer and remain on the crisp inline SVG with zero browser broken-image icons. | REQ-AVT-003 Playwright pass |
| ☐ | prefers-reduced-motion: reduce disables scaling/blur during avatar morph and falls back to clean 150ms cross-fade. | Emulated reduced motion test |

## 15.4 Gate 4: Forms, Required Labels, 409 Conflicts & Password Checklist

| **Check** | **Mandatory**** ****Pre-Completion**** ****Requirement** | **Objective**** ****Evidence** |
| --- | --- | --- |
| ☐ | Empty required fields (Username, Email, Password) display explicit inline error labels ( "Username is required" , etc.), set aria-invalid="true" , bind aria-describedby , and focus the first invalid control on submit. | REQ-FRM-001 Playwright pass |
| ☐ | Clicking Submit on Signup when username or email already exists (HTTP 409) renders field-scoped uniqueness error directly beneath the conflicting input while preserving typed values. | REQ-FRM-002 Playwright pass |

| **Check** | **Mandatory**** ****Pre-Completion**** ****Requirement** | **Objective**** ****Evidence** |
| --- | --- | --- |
| ☐ | Password requirements checklist renders directly below the password input with **zero heading or label above the list**. | REQ-FRM-003 DOM structure check |
| ☐ | Every password criterion shows a small 16px circular indicator that transitions smoothly into clinical green ( #16A34A ) with a white checkmark when satisfied (evaluated on typing, paste, click/blur, and submit) and reverts cleanly if broken. | REQ-FRM-004 CSS & state pass |
| ☐ | Submit button disables during active network flight ( aria-busy="true" ) to eliminate duplicate account creation races. | Network double-click guard test |

## 15.5 Gate 5: SEO Sitemap, Accessibility & Browser Verification

| **Check** | **Mandatory**** ****Pre-Completion**** ****Requirement** | **Objective**** ****Evidence** |
| --- | --- | --- |
| ☐ | /sitemap.xml returns HTTP 200 valid XML listing public & doctor pages while excluding /login , /signup , /portal/* , and degrades gracefully if the DB is offline. | 06-sitemap-seo.spec.ts pass |
| ☐ | /robots.txt declares absolute HTTPS Sitemap: pointer and blocks private API/portal routes; staging builds emit Disallow: / . | REQ-SEO-002 HTTP assertion |
| ☐ | @axe-core/playwright reports **zero**** ****critical**** ****or**** ****serious**** ****WCAG**** ****2.2**** ****AA violations**** **across hydrated, fallback, and form-error screens; full keyboard Tab/Enter flow verified. | 07-a11y-visual.spec.ts pass |
| ☐ | Full Playwright matrix passes cleanly across all 5 targets: Chromium Desktop, Firefox Desktop, WebKit Desktop, Pixel 7 (Mobile Chrome), and iPhone 14 (Mobile Safari). | Green CI 4-shard matrix report |
| ☐ | Zero console errors, zero uncaught page exceptions, zero React hydration mismatch warnings, and CWV budgets (LCP ≤ 2.0s, CLS ≤ 0.05) met. | Playwright console listener + Lighthouse |

## 15.6 Local Pre-Completion Verification Command Sequence

Before pushing the final commit and requesting sign-off, engineers execute this exact local verification sequence from the repository root:

# Mandatory Pre-Done Local Verification Sequence

npm run verify:docs npm run typecheck npm run lint

npm run test:unit npm run build

npx playwright test

project=mobile-chrome

# 1. Confirm /docs links and REQ-* test traceability # 2. Zero TypeScript strict-mode errors

# 3. Zero ESLint / Stylelint / A11y lint warnings

# 4. Unit tests for formatSafeStat, evaluatePasswordRules, schemas # 5. Production bundle + static/dynamic sitemap generation

--config=tests/playwright.config.ts

--project=chromium-desktop

--

# 6. Full E2E resilience, morph, form & SEO verification

## 15.7 Formal Component / Task Release Sign-Off Record

.github/

Copy the structured sign-off block below into every pull request description (pre-populated viaPULL_REQUEST_TEMPLATE.md

). A ticket may only be marked **Finished**** ****/**** ****Done**** **once all four sign-off roles recordapproval:

| **Sign-Off**** ****Role** | **Verification**** ****Scope** | **Status** | **Reviewer**** ****/**** Date** |
| --- | --- | --- | --- |
| **Implementing ****Engineer** | All Gates 1–5 locally verified; /docs updated; Playwright green. | [ ] Verified |  |
| **Peer**** ****Code Reviewer** | No raw error leakage, zero fake zeroes, strict focus/ ARIA bindings, clean CSS tokens. | [ ] Approved |  |
| **QA**** ****Automation Lead** | New edge cases covered in /tests/specs ; zero flaky waits; visual diffs inspected. | [ ] Approved |  |
| **Design**** ****/**** ****UX ****Reviewer** | Boot SVG balance, avatar morph smoothness, label-free green password circles confirmed. | [ ] Approved |  |

| **FINAL**** ****NORMATIVE**** ****MANDATE** Speed without verification creates rework. By grounding every component in /docs , shielding users with calm vector loading and honest section fallbacks, morphing avatars seamlessly from inline SVGs, making forms unmistakably clear with inline error labels and green-circle password checks, exposing a valid sitemap, and gating every merge behind Playwright and this Definition of Done, the team delivers clinical-grade software users trust on every visit. |
| --- |

Clinical Portal Engineering Standard | Single Source of Truth (/docs)

**Page ****10**** of ****95**

Clinical Portal Engineering Standard | Single Source of Truth (/docs)

**Page ****21**** of ****95**

navigation feeCllsiniicnasl Ptaorntatal Ennegoinueesr.ing Standard

| Single Source of Truth (/docs)

**Page ****41**** of ****95**

Clinical Portal Engineering Standard | Single Source of Truth (/docs)

**Page ****42**** of ****95**

Clinical Portal Engineering Standard | Single Source of Truth (/docs)

**Page ****65**** of ****95**

Clinical Portal Engineering Standard | Single Source of Truth (/docs)

**Page ****66**** of ****95**

Clinical Portal Engineering Standard | Single Source of Truth (/docs)

**Page ****83**** of ****95**

Clinical Portal Engineering Standard | Single Source of Truth (/docs)

**Page ****84**** of ****95**
