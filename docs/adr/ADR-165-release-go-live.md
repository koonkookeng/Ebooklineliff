# ADR-165 — NFR Baseline, Release Engineering & LINE Mini App Go-Live

- Status: Accepted
- Phase: PHASE-165-REL
- Date: 2026-12-23
- Extends: ADR-130 (go-live rollout), ADR-141 (dual shell), ADR-157 (LINE Mini App native), ADR-129 (LINE/PDPA)

## Context
Phases 156–164 delivered the Web workspace, the LINE native surface, content,
commerce, creator economy, AI/social/B2B, live classroom, security/DRM and
observability/load proof. What was still missing was the closing evidence
package: a measurable NFR baseline, a release manifest shared by CI and the
client build stamp, accessible root error/404 surfaces, named Playwright
projects for both shells, and a documented canary/rollback procedure that ends
in a LINE Mini App review and production go-live checklist.

The repository already had `quality-gate.yml`, `deploy-production.yml`,
`e2e/a11y.spec.ts`, `e2e/visual-regression.spec.ts`,
`docs/operations-runbook.md` and `docs/on-call-rotation.md`. This phase wires
them together and closes the remaining gaps instead of duplicating them.

## Decision

### 1. Release manifest is a shared contract
`ReleaseManifestSchema` (and the inferred `ReleaseManifest` type) is additive in
`packages/shared/src/schemas/version-contract.ts` and exported through the
`packages/shared/src/index.ts` barrel:

```ts
ReleaseManifestSchema = z.object({
  version: z.string().min(1),
  buildHash: z.string().min(8),
  releasedAt: z.string().datetime(),
  targets: z.array(z.enum(['LINE_MINI_APP', 'WEB_APP'])).min(1),
  rollbackFlag: z.string().min(1),
  notesUrl: z.string().url().optional(),
});
```

The version/hash rendered in the client must come from the same build
environment as this manifest (SSOT), so the artifact submitted to LINE review
can be matched to the deployed build. Release metadata lives in the CI artifact,
not in the database (no Prisma change).

### 2. Root error and 404 surfaces
`apps/frontend/app/global-error.tsx` is a client component (Next.js requires it)
that renders its own `<html>/<body>` and offers the `ERROR → RETRY | GO_HOME |
CONTACT_SUPPORT` state machine. `RETRY` calls `reset()`. `not-found.tsx` reuses
the same tokens for 404 with a search entry point. Both are trilingual
(Thai/English/Chinese), use only tenant theme CSS variables (no hardcoded tenant
colors), expose `role="alert"`/`aria-labelledby`, move focus to the heading on
the error boundary and keep every target at least 44px.

### 3. Playwright projects name the two shells
The projects are `web-desktop`, `web-mobile`, `Mobile Safari` and `liff-mock`.
`liff-mock` appends a LINE user-agent suffix so runtime detection resolves the
LIFF shell without a real LINE client.

### 4. NFR baseline is documented and gate-backed
`docs/nfr-baseline.md` records availability 99.9%, API p95 < 300 ms, error rate
< 0.1%, LCP <= 2.5 s, LIFF initial JS <= 180 KB, Web initial JS <= 250 KB gzip,
LIFF RAM < 30 MB, R2 egress 0 THB, axe critical/serious = 0 and coverage
80%/90%. Each target names its gate (health probes, OTel/k6, RUM, Lighthouse CI,
bundle guard, RAM guard, zero-egress policy, a11y spec, CI coverage).

### 5. Release engineering
- **Quality gate:** `.github/workflows/quality-gate.yml` runs `pnpm verify:all`
  (Prisma validate, backend/frontend tsc, bundle guard, contract suites) and
  `pnpm test:e2e:list` on every push/PR, so merge is blocked on failure.
- **Production lane:** `.github/workflows/deploy-production.yml` is tag-gated
  (`v1.130.0-<sha>`) or manual dispatch, single-flight, runs the go-live gates,
  then flips the k8s blue/green selector (when `KUBE_CONFIG` exists) and
  promotes the edge Worker.
- **Feature flag:** `rollbackFlag` in the release manifest names the kill switch;
  flipping it (or reverting to the previous manifest) is the instant rollback.

## Rollout (canary)
1. CI green + artifact signed; `ReleaseManifest` generated and archived.
2. Staging: `liff-mock` project + LINE sandbox channel; axe and budget checks.
3. Canary tenant `default`: Web + LINE review channel, canary window 7 days.
4. Watch error rate, LCP, p95 and readiness against the NFR baseline; promote
   only while all stay inside SLO.
5. Promote all tenants + publish the LINE production channel.
6. Notify on-call with release notes and the manifest hash.

## Rollback
1. Flip `rollbackFlag` (feature off) — no rebuild, no database change.
2. If the build is bad, restore the previous `ReleaseManifest` artifact and
   redeploy that build (Pages/Worker rollback, k8s selector back to `blue`).
3. Verify `/api/v1/healthz/readiness` and the main LIFF/Web smoke paths.
4. Record the incident, the manifest hashes involved and the reason in the
   postmortem.

## Verification
- `npx tsx scripts/test-phase165-contracts.ts` asserts the manifest contract
  (valid manifest accepted; bad datetime, empty targets, short build hash and
  unknown target rejected), the NFR table, the three required Playwright
  projects, the CI workflows, both error pages (trilingual copy, `reset()`),
  the a11y/visual specs, the runbook/on-call docs and this ADR + phase document.
- `npx tsc --noEmit -p apps/frontend/tsconfig.json` typechecks the new error
  surfaces.
- `pnpm verify:all` remains the full repository gate.

## Consequences
- Release identity is one typed contract instead of ad-hoc strings in CI.
- Users never white-screen on a root error: they always get a retry, a way home
  and a support path in their language.
- NFR targets are documented next to their gates, so a regression fails CI
  rather than being discovered after go-live.
- The manifest and LINE review package are evidence, not database state, so a
  rollback needs no migration.
- Known limit: 99.9% availability, p95 and the 7-day canary window are SLO
  definitions measured in production; the k6/Lighthouse scripts define the
  proof and must still be run against the real environment.

## Alternatives considered
- **Store release metadata in the database:** rejected (adds a migration and a
  runtime dependency for data that belongs to the CI artifact).
- **A single-language error page:** rejected (the app is Thai-first but serves
  English and Chinese users; three short blocks cost almost nothing).
- **Rely on the browser default 404/error screen:** rejected (no token styling,
  no support path, no retry, poor accessibility).
- **Add axe as a dependency for the a11y gate:** rejected (the zero-dependency
  Playwright audit already covers the high-signal WCAG rules).
