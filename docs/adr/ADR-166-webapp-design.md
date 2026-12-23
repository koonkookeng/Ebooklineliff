# ADR-166 — Web App Design System (Tokens, Shell Layout, Bottom Navigation)

- Status: Accepted
- Phase: PHASE-166-DES
- Date: 2026-12-23
- Extends: ADR-141/155 (dual shell), ADR-156 (web workspace), ADR-157 (LINE native)

## Context
The frontend had tenant theme variables but no complete design system: status
colors, surfaces, typography scale, motion and z-index tokens were ad hoc, and
the mobile experience had no bottom navigation component even though the LIFF
specification calls for a five-tab bar. Components also had no shared contract
for navigation or breakpoints.

## Decision
- **CSS is the runtime SSOT, Zod is the parity mirror.**
  `apps/frontend/styles/globals.css` keeps the real values;
  `DesignTokenSetSchema` in `@repo/shared` mirrors the required subset so a
  contract test fails when a token is removed or renamed.
- **One navigation contract.** `NavTabSchema` defines a tab; the five default
  tabs live only in `components/navigation/nav-tabs.ts`; `BottomTabNav` renders
  them, marks the active tab with `aria-current`, and reserves safe-area space.
- **Bottom nav is LIFF-only.** It reads `useCapability('platform')` and renders
  nothing unless the platform is `LINE_LIFF`; the Web shell keeps the sidebar /
  mega menu. This avoids two navigation models on one page.
- **Breakpoints are shared.** `BreakpointEnum` mirrors the 480/768/1024/1280/1440
  scale documented in `design.md`.
- **`design.md` is the design SSOT** for tokens, components, page patterns
  A1–A9, accessibility and performance budgets; implementation paths map back
  to it.

## Consequences
- A missing or renamed token fails CI instead of silently falling back.
- Adding a tab is a one-line change in the contract file, not five pages.
- The bottom nav never appears on desktop or on immersive LIFF pages that do
  not mount it; expanding it to more pages is a per-page decision.
- The design system stays framework-light (plain CSS modules, no Tailwind
  dependency), matching the existing hand-written stylesheet.

## Alternatives considered
- **Adopting Tailwind/shadcn wholesale:** rejected for now (large migration,
  the current CSS system is hand-written and working; `design.md` maps to it).
- **Fixed bottom nav in the root layout:** rejected (it would overlap reader,
  player and checkout controls).
- **Hardcoding tabs in each page:** rejected (drift and duplicated labels).
