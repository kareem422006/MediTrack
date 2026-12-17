# ADR-001: Inline Pre-Hydration Boot SVG & Watchdog

- **Status:** Accepted
- **Context:** A Vite SPA renders an empty `#root` until JS bundles download, parse, and hydrate, risking a blank white/dark screen on slow networks.
- **Decision:** Inline a lightweight critical-CSS + 56px dual-arc SVG `#app-boot-loader` directly in `index.html` with a 12s `window.__BOOT_WATCHDOG__` recovery prompt, `<noscript>` fallback, and `dismissBootLoader()` called after React mounts. Apply both `.boot-spinner-arc` and `.boot-svg` classes for reduced-motion consistency (S3).
- **Consequences:** Immediate FCP before JS execution (`≤ 2.8KB` gzip), zero CLS on exit, and a deterministic recovery path if scripts stall.
