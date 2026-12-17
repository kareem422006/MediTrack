---
doc_id: DOD-08
title: Definition of Done & Release Gates
version: 1.0.0
status: draft
owners:
  - Agent-01
source_paths: []
test_paths: []
requirements: []
---

# 08 — Definition of Done & Release Gates

1. **Gate 1 — Docs & ADRs:** All `docs/*.md` frontmatter `source_paths` and `test_paths` exist and `npm run verify:docs` exits `0`.
2. **Gate 2 — Resilience:** Boot loader, Doctors 5-state FSM + retries + snapshot, Statistics `formatSafeStat` + snapshot, and `SectionErrorBoundary` pass.
3. **Gate 3 — Progressive Visuals:** `ProgressiveAvatar` SVG-first, `img.decode()` morph, 404 fallback, and reduced-motion pass.
4. **Gate 4 — Forms:** Signup/Login validation, 409 conflicts, 5-rule password checklist, and double-submit guard pass.
5. **Gate 5 — SEO, A11y & Budgets:** Sitemap/robots, 0 critical/serious axe violations, keyboard walkthrough, all 5 Playwright projects, and performance budgets (`FCP ≤ 0.8s`, `LCP ≤ 2.0s`, `CLS ≤ 0.02`, `INP ≤ 120ms`, boot payload `≤ 2.8KB` gzip) pass.
6. **Human Sign-offs:** Engineer, Code Reviewer, QA Lead, UX Reviewer (ticked by humans only).
