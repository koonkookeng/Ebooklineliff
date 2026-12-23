# ADR-164 — Observability, Resilience, Chaos Engineering & 100k Load Validation

- Status: Accepted
- Phase: PHASE-164-OBS
- Date: 2026-12-23
- Extends: ADR-121 (OTel/Sentry/logs), ADR-122 (circuit breaker/idempotency), ADR-124 (chaos/resilience), ADR-126 (100k stress test), ADR-127 (pentest/DR)

## Context
The platform already ships the primitives this phase depends on: W3C trace
propagation and PII scrubbing (Phase 121), the Redis-backed circuit breaker
with `CLOSED`/`OPEN`/`HALF_OPEN` (Phase 122), the chaos injector and fault
interceptors (Phase 124), k6 load profiles (Phase 126), and a readiness probe
with a DR runbook (Phase 130/140). What was missing was a single SLO/trace
vocabulary shared by dashboards and alerts, an R2 chaos scenario, and R2 in the
readiness probe. This phase is additive: no Prisma schema or migration changes.

## Decision
- **One SLO and span contract.** `SloTargetSchema` (name, target 0..1, window
  `1d|7d|30d`, metric `AVAILABILITY|LATENCY_P95|ERROR_RATE`) and
  `TraceSpanSchema` (traceId ≥16, spanId ≥8, name, non-negative durationMs,
  platform `LINE_LIFF|WEB|BACKEND`, status `OK|ERROR`) live in
  `packages/shared/src/schemas/performance.schema.ts`. Dashboards and alerts
  reference the contract instead of re-declaring metric names.
- **Reuse the resilience primitives.** The Phase 122 breaker owns
  `OPEN`/`HALF_OPEN` recovery (single-flight probe claim); the Phase 124 chaos
  registry owns fault arming behind the fail-closed `CHAOS_ENABLED=1` gate.
  Nothing is re-implemented here.
- **Complete the chaos matrix.** Redis-down (`RedisFaultInterceptor`) and
  provider-timeout/500 (`EasySlipChaosProxy`) already existed; this phase adds
  `R2FaultInterceptor`, which short-circuits sampled `R2_STORAGE_LATENCY`
  faults with a typed `CHAOS_R2_ERROR` so the media lane exercises its error
  state instead of hanging on the origin.
- **Readiness covers the real dependencies.** `/api/v1/healthz/readiness`
  now probes DB, Redis **and R2** (`R2StorageService.probe()`: bounded signed
  HEAD; unconfigured R2 is treated as "no signal"). DB failure stays
  `CRITICAL_FAILURE` (503); payment circuit stays `MAINTENANCE`; Redis/R2
  outages degrade to `DEGRADED` because cached reads still serve.
- **Scale is a profile, not a claim.** `test/k6/phase126-mixed-peak.js` ramps
  to 100k VUs; `test/k6/smoke-local.js` is the runnable smoke.

## Consequences
- SLO names, span fields and platform dimensions cannot drift between the
  frontend RUM lane and the backend dashboards.
- An R2 fault is now drillable without touching the vault, and a broken R2
  origin shows up in readiness instead of only in reader errors.
- Telemetry payload contracts stay PII-free: metric payloads carry no
  password/token/slip/phone/email fields; the shared PII denylist remains the
  scrubber.
- The 100k profile still needs a load-generator fleet; running it is an
  environment capability, not a code change.

## Verification
- `scripts/test-phase164-contracts.ts` (zero deps, `node:assert/strict`):
  SLO bounds/enums, span id lengths + platform/status enums, no PII keys in
  metric payloads, chaos scenarios (Redis-down, provider-timeout, R2-error),
  breaker states, k6 100k + smoke profiles, DB/Redis/R2 readiness, DR +
  load evidence docs, ADR-164 + phase doc.
- `npx tsc --noEmit -p apps/backend/tsconfig.json`
- `npx tsc --noEmit -p apps/frontend/tsconfig.json`

## Evidence
- Load: `docs/load-test-2026-12-22.md` — k6 smoke on the dev desktop
  (20 VUs, 2,513 req/s, p95 13.4 ms, 0% failed after the health rate-limit
  exemption fix). The 100k-VU gate remains a staging-fleet run.
- DR: `docs/dr-drill-2026-12-22.md` — real Docker restore drill, RTO 109 s
  (target 300 s), 275/275 tables and identical row counts; WAL replay/PITR and
  standby promotion are honestly unmeasured.
- Runbook: `docs/operations-runbook.md` (§5.3 DR failover, §5.4 PITR,
  §5.5 Redis, §5.6 R2, §10 drills).

## Alternatives considered
- **Per-dashboard metric constants:** rejected (drift; the phase requires one
  SSOT for metric names and SLOs).
- **A new `R2_STORAGE_ERROR` fault type:** rejected (the 124-owned enum already
  carries `R2_STORAGE_LATENCY`; adding vocabulary would fork the chaos contract).
- **Treating R2 in readiness as CRITICAL:** rejected (the edge cache keeps
  serving; misclassifying it would drain healthy pods during an origin blip).
