---
doc_id: AVATAR-04
title: Progressive Avatar & Morphing
version: 1.0.0
status: draft
owners:
  - Agent-01
source_paths:
  - src/components/ProgressiveAvatar/ProgressiveAvatar.tsx
  - src/components/ProgressiveAvatar/ProgressiveAvatar.css
  - src/components/ProgressiveAvatar/index.ts
test_paths:
  - tests/specs/04-avatar-morph.spec.ts
requirements:
  - REQ-AVT-001
  - REQ-AVT-002
  - REQ-AVT-003
---

# 04 — Progressive Avatar & Morphing

- Inline silhouette SVG (`viewBox="0 0 80 80"`) renders immediately with unique `useId()` clipPath IDs (K4).
- Wrapper has `role="img"`, `aria-label={alt}`, `data-phase="placeholder" | "loaded" | "fallback"`, `data-instant`.
- `data-instant` is captured once per `src` at mount from the session cache (K3), so first-load morphing is never cancelled.
- Image layer waits for `img.decode()` before transitioning from `opacity: 0; transform: scale(1.045); filter: blur(5px)` to `opacity: 1; scale(1); blur(0)` over 320ms (150ms opacity cross-fade under `prefers-reduced-motion: reduce`).
- Missing or failed `src` stays on SVG (`data-phase="fallback"`) and unmounts `<img>`.
