---
doc_id: SEO-06
title: SEO, Sitemap & robots.txt
version: 1.0.0
status: draft
owners:
  - Agent-01
source_paths:
  - scripts/generate-sitemap.mjs
  - public/robots.txt
  - public/sitemap.xml
  - index.html
test_paths:
  - tests/specs/06-sitemap-seo.spec.ts
requirements:
  - REQ-SEO-001
  - REQ-SEO-002
  - REQ-SEO-003
---

# 06 — SEO, Sitemap & `robots.txt`

- Public indexable routes: `/`, `/doctors`, `/doctors/[slug]`, `/specialties/[slug]` (≥1 active doctor), `/about`, `/contact`, `/privacy`.
- Excluded routes: `/login`, `/signup`, `/reset-password` (`noindex, follow`) and `/portal/*`, `/api/*`, `/admin/*` (`X-Robots-Tag: noindex, nofollow`).
- `robots.txt`: `Allow: /`, `Disallow` for `/api/`, `/portal/`, `/admin/`, `/auth/callback`, absolute HTTPS `Sitemap` line (staging blocks all).
- Sitemap fetches dynamic slugs with a 5s timeout; on backend failure it still returns `200` with static routes and the last cached snapshot (`REQ-SEO-003`).
