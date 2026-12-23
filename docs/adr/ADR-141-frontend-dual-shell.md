# ADR-141 — Dual-Shell Frontend (LINE MINI App / LIFF + Web App)

- Status: Accepted
- Phase: PHASE-141-WLF
- Date: 2026-12-22
- Supersedes: none (extends Phase 021 LIFF provider and Phase 056 viewport router)

## Context
The frontend is a single Next.js app with `(liff)`, `(web)`, `(admin)`, `(dashboard)`,
`(creator)` and `(studio)` route groups. The LIFF segment layout mounts LINE-specific
providers for every page it owns, including pages opened from a normal browser. This
causes two problems:

1. `@line/liff` is imported and `liff.init()` is retried even outside LINE, wasting
   bandwidth/RAM and delaying first paint.
2. Route groups can silently shadow each other when they resolve to the same URL
   (`/` was owned by both `app/page.tsx` and `(liff)/page.tsx`).

At the same time the LINE MINI App needs a lean, touch-first shell while the Web App
can afford a workspace layout with tables, charts, printing and keyboard shortcuts.

## Decision
- Keep **one frontend, one business core**. Share contracts (`@repo/shared`), hooks,
  design tokens and feature components. Split only the presentation shell.
- Add a Zod SSOT contract `frontend-platform.schema.ts`: `PlatformKindEnum`,
  `CapabilityFlagsSchema`, `PlatformContextSchema`, JS budgets and
  `platformKindForEnvironment()`. `RuntimeEnvironmentEnum` is reused from the
  Phase 056 viewport contract (no duplicate enum).
- Capabilities are produced by a pure resolver (`platform/domain/capabilities.ts`)
  using the existing `detectRuntimeEnvironment()` and `ramBudgetFor()` helpers.
  Components branch on capability flags, never on `navigator.userAgent` or
  `window.liff`.
- Raw user-agent access lives only in
  `platform/infrastructure/platform-detector.ts`; `@line/liff` keeps a single
  dynamic import site (`lib/liff/liff-sdk.ts`) and is reached through
  `platform/infrastructure/liff-adapter.ts`.
- `hooks/use-liff.ts` short-circuits outside LINE: it sets `EXTERNAL_BROWSER` ready
  state without importing the SDK or attempting `liff.init()`.
- Route ownership is exclusive: route groups are layout concerns, not URL owners.
  The storefront home moved from `/` to `/storefront` so the root hub owns `/`.
- Budgets: LIFF initial JS ≤ 180KB, Web ≤ 250KB; RAM budget stays 30MB (LIFF) and
  512MB (Web) from the Phase 056 SSOT.

## Consequences
- Web visitors no longer pay for the LIFF SDK or see LIFF retry errors.
- LINE users keep the LIFF auth/keep-alive flow; web users get the workspace shell.
- Two shells share the same domain logic, so a business fix lands once.
- The capability contract becomes an extra gate: new UI must declare which
  capabilities it needs instead of assuming a platform.
- Route moves are breaking for any hard-coded URL; `/storefront` is linked from the
  root hub and the public QR verification URL is unchanged.
- Rollout is behind `NEXT_PUBLIC_PLATFORM_SHELL_V2` with a flag-off rollback.

## Implementation notes (shells, adapters, analytics)
- **Shell ownership:** `platform/presentation/liff-shell.tsx` owns every LIFF-only
  provider (auth → network → router → tenant theme → company theme → reading theme →
  keep-alive → production gate). `platform/presentation/web-shell.tsx` owns the Web
  providers (company theme → production gate → RUM) and deliberately excludes LIFF
  auth, keep-alive and the LINE SDK. `app/(liff)/layout.tsx` and `app/(web)/layout.tsx`
  only resolve tenant parameters and delegate to the shell.
- **Capability gating:** `KeepAliveGate` reads
  `useCapability('needsKeepAlive')`, so the keep-alive vault only mounts in a LINE
  runtime. Null-render hosts (prefetch, RUM, auto-update) are `next/dynamic` imports
  with `ssr: false` to keep the LIFF initial bundle lean.
- **Adapters:** `platform/infrastructure/web-adapter.ts` provides capability-gated
  Web Share / Clipboard / file-picker helpers (no LINE API), while
  `platform/infrastructure/liff-adapter.ts` remains the only path to `@line/liff`.
- **Analytics:** `platform/infrastructure/platform-analytics.ts` implements the §7.1
  events (`platform_shell_selected`, `liff_init_duration`, `web_vitals`,
  `liff_memory_sample`, `capability_denied`), each carrying the `platform` dimension.
  Events are dispatched on the `platform:analytics` channel; web vitals also ride the
  existing public RUM beacon. Persisting the platform dimension is a later backend
  migration (phase §4), so no schema change happens here.
- **Memory guard:** the LIFF shell samples `verifyMemoryUsage()` every 15s while
  visible and reports against `maxRamBudgetMB` (30MB LIFF).

## Alternatives considered
- **Two separate frontends** (LIFF and Web): rejected — duplicates business logic,
  doubles maintenance and drifts contracts.
- **User-agent branching inside components**: rejected — untestable, leaks platform
  details everywhere, and breaks SSR/hydration determinism.
- **Keeping `/` for both pages**: rejected — Next.js shadowing makes one page
  unreachable and breaks the "one URL, one owner" gate.
