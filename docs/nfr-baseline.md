# NFR Baseline (Phase 165)

> Non-functional requirements for the LINE Mini App and Web App. Every row is
> measurable and has an owning gate; a target without a gate is not a target.
> Budgets mirror the SSOT constants (`frontend-platform.schema.ts`,
> `performance.schema.ts`, `telemetry.ts`) so docs and code cannot drift apart.

## 1. Service level targets

| Pillar | Metric | Target | Evidence / gate |
|---|---|---|---|
| Availability | Monthly uptime (API + frontend) | >= 99.9% | readiness probes, SLO dashboard, incident log |
| Performance | API latency p95 | < 300 ms | OTel traces, k6 load profile |
| Reliability | Error rate (5xx + failed client requests) | < 0.1% | RUM (`web_vitals`), edge logs, Sentry |
| Web performance | LCP (p75, mobile) | <= 2.5 s | Lighthouse CI budget |
| LIFF bundle | Initial JS | <= 180 KB | `pnpm check:bundle`, `FRONTEND_INITIAL_JS_BUDGET_KB.LINE_LIFF` |
| Web bundle | Initial JS | <= 250 KB gzip | `pnpm check:bundle`, `FRONTEND_INITIAL_JS_BUDGET_KB.WEB` |
| Memory | LIFF canvas RAM | < 30 MB | RAM guard (Phase 141), reader window budget |
| Cost | R2 egress | 0 THB | zero-egress policy (signed URLs + CDN) |
| Accessibility | axe critical/serious on main pages | 0 | `e2e/a11y.spec.ts` (WCAG 2.1 AA) |
| Test coverage | Overall / critical path | >= 80% / >= 90% | CI coverage report |

## 2. Measurement notes

- Availability, p95 and error rate are SLOs measured on production traffic; the
  k6 profile and health probes define how they are proven before go-live.
- LCP and bundle budgets are enforced in CI, not aspirational: a regression
  fails the quality gate.
- LIFF and Web share the same design tokens and the same smoke suite; the
  `liff-mock` Playwright project exercises the LINE shell without a LINE client.
- Accessibility is checked by a zero-dependency audit (`e2e/a11y.spec.ts`) plus
  manual keyboard review; no new dependency is added for axe.

## 3. Release evidence

- A release is identified by `ReleaseManifest` (`version`, `buildHash`,
  `releasedAt`, `targets`, `rollbackFlag`, `notesUrl`) from
  `packages/shared/src/schemas/version-contract.ts`.
- The manifest hash must match the artifact submitted to LINE review and the
  hash shown in the client build stamp.
- Rollout, canary and rollback steps live in
  `docs/adr/ADR-165-release-go-live.md` and `docs/operations-runbook.md`.
