# ADR-002: Section-Level Fallback Hierarchy & Error Boundaries

- **Status:** Accepted
- **Context:** A single failing API call or uncaught component render error must not blank the entire clinical portal.
- **Decision:** Implement a 5-state FSM (`loading`, `ready`, `empty`, `stale`, `error`) for Doctors (with 2 retries on network/5xx and 24h `localStorage` snapshot) and `formatSafeStat` + 12h snapshot for Statistics, isolating each section inside `SectionErrorBoundary` (Tier 4) with non-blocking `ui.section.fallback_activated` telemetry.
- **Consequences:** Honest, localized recovery UIs without raw HTTP codes, stack traces, or fake `0`/`NaN` values.
