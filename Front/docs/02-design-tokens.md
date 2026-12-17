---
doc_id: TOKENS-02
title: Design Tokens, Typography, Motion & Focus
version: 1.0.0
status: draft
owners:
  - Agent-01
source_paths:
  - src/styles/tokens.css
  - src/index.css
  - vite.config.ts
test_paths: []
requirements: []
---

# 02 — Design Tokens, Typography, Motion & Focus

## Color Tokens (Light / Dark)
- `surface-canvas`: `#F7FAFB` / `#071A21`
- `surface-card`: `#FFFFFF` / `#0D2630`
- `surface-skeleton`: `#E2EEF1` / `#183E4C`
- `border-subtle` / `border-strong`: `#E2EEF1` / `#C5DCE2` (dark: `#193E4D` / `#275668`)
- `brand-solid` / `brand-primary`: `#0B3C49` / `#0E7490` (dark: `#0F766E` / `#2DD4BF`)
- `ink-primary` / `ink-muted`: `#0B252E` / `#4E6B75` (dark: `#F0FDFA` / `#93B5C0`)
- `status-success` / `status-success-ink`: `#16A34A` / `#15803D` (dark: `#22C55E` / `#4ADE80`)
- `status-error` / `status-warn`: `#DC2626` / `#D97706` (dark: `#F87171` / `#FBBF24`)

## Typography & Tabular Numerals
- Inter / system sans-serif; `font-variant-numeric: tabular-nums` on KPI/stat values.
- Scale: display `32/700`, kpi `28/700`, section `20/700`, card title `16/600`, body `14.5/400`, caption `13/500`.

## Motion, Radii & Focus
- Easing: `ease` `cubic-bezier(.22,1,.36,1)`, `spring` `cubic-bezier(.34,1.56,.64,1)`.
- Durations: `fast` 160ms, `medium` 280ms, `morph` 320ms, `exit` 240ms.
- Radii: `6px`, `10px`, `14px`, `9999px`.
- Focus: `2px solid var(--brand-primary)` with `2px` offset; invalid inputs use `0 0 0 3px rgba(220,38,38,.2)`.
- Touch targets: minimum `44×44px` on interactive mobile controls.
