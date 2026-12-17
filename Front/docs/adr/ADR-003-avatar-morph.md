# ADR-003: Progressive Avatar Morphing & Session Cache

- **Status:** Accepted
- **Context:** Doctor photos can load slowly or fail (`404`), and naïve cache checks on every render cancel the first-load morph transition (K3), while fixed SVG `clipPath` IDs collide across cards (K4).
- **Decision:** Render an inline silhouette SVG immediately using React `useId()` for unique `clipPath` IDs, wait for `img.decode()` before cross-fading/morphing (`320ms`, or `150ms` opacity-only under reduced motion), and capture the "was cached" flag once per `src` at mount.
- **Consequences:** Zero layout shift (`contain: layout paint size`), no broken-image icons, and smooth progressive loading.
