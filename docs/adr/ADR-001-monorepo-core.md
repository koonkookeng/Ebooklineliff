# ADR-001: Monorepo Core — pnpm Workspaces + Turborepo, Next.js 15 + NestJS/Fastify

- Status: Accepted (Atomic Phase 001, PHASE-144-XZ-EXTENDED)
- Date: 2026-12-22 (recorded retrospectively during review pass 4)
- SSOT: `pnpm-workspace.yaml`, `turbo.json`, `package.json`, `packages/shared/src/index.ts`

## Context

Phase 001 lays down the repository skeleton every later phase builds on: the package
manager/workspace layout, the task graph, the shared config and contract packages, the
database package, and the two runnable applications (API + web/LIFF frontend). A wrong
choice here is expensive to reverse, so the decisions are recorded.

## Decision

1. **One workspace, two apps, three shared packages.**
   `pnpm-workspace.yaml` globs `apps/*` and `packages/*`. `apps/backend` (NestJS 11 on the
   Fastify adapter) and `apps/frontend` (Next.js 15 App Router) are the only deployables;
   `packages/shared` (Zod contracts + barrel), `packages/db` (Prisma schema + client),
   `packages/tsconfig` and `packages/eslint-config` are consumed, never deployed.
2. **Turborepo is the task graph, not a second build system.** `build` depends on
   `^build` and `db:generate`; Next's `.next/cache` is explicitly excluded from outputs
   so the build cache is not polluted with `.next/cache` artifacts.
3. **`@repo/shared` is the only cross-app import door.** Both apps import Zod schemas
   through the barrel; no app reaches into another app's source tree.
4. **PostgreSQL 16 (pgvector) + Redis 7.2 via Docker Compose** are the single local
   infrastructure; production topology is added later (Phases 002, 130, 132, 139) without
   changing this contract.
5. **Health surface is a real contract.** `AppConfigSchema` (env) and
   `HealthCheckResponseSchema` (wire) live in `@repo/shared`; the health controller
   validates its response against the schema so config/wire drift fails tests.
6. **Zero extra runtime dependencies for infrastructure glue.** Health, config and
   contracts are hand-rolled on Node 20 built-ins (global `fetch`, `node:crypto`) rather
   than adding frameworks.

## Deviations from the Phase 001 text (review pass 4)

- **No Tailwind v4 / Shadcn dependency.** The phase text names Tailwind + Shadcn, but the
  repo's zero-new-dependency and LIFF `<30MB` rules win: the UI ships plain CSS tokens
  (`apps/frontend/app/globals.css`). `apps/frontend/postcss.config.mjs` is still the
  auto-scaffold placeholder (harmless, unreferenced) — kept per the dead-scaffold
  decision of 2026-12-22.
- **No `packages/ui`.** Primitives live in `apps/frontend/components/**`; a shared UI
  package was never needed because only the frontend renders.
- **No `apps/backend/test/`.** Tests are hermetic scripts under `scripts/test-phase*-contracts.ts`
  run by `pnpm verify:all`; there is no separate unit-test runner to host a spec.
- **No `apps/frontend/app/(liff)/page.tsx`.** It would collide with `app/page.tsx` at `/`;
  the root page already renders the LIFF entry and the route inventory stays unique.
- **Legacy verifier.** `scripts/verify-phase001.ts` is archived at
  `scripts/legacy/verify-phase001.ts` (Phase 150); `package.json` only exposes
  `verify:phase000` as the archive entry point.

## Consequences

- Every new package must be added to `pnpm-workspace.yaml` and, if it ships code, to the
  `@repo/*` naming convention.
- `pnpm verify:all` is the single quality gate (prisma validate, both typechecks, bundle
  guard, every contract suite); CI (Phase 137) runs exactly that.
- Phase 001's original `scripts/verify-phase001.ts` is archived at
  `scripts/legacy/verify-phase001.ts` (Phase 150); the live contract suite is
  `scripts/test-phase001-contracts.ts`.
