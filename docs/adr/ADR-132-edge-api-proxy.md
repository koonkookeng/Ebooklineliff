# ADR-132: Edge API Proxy Worker (Cloudflare Worker in front of the NestJS API)

## Status
Accepted — Phase 132 (review-phase continuation after pass 3).

## Context
`apps/backend/src/worker.ts` was a stub that answered `{ ok: true }` for every path (README §11.6), while `wrangler.toml` and the `cloudflare-deploy` workflow already deployed it. The NestJS/Fastify core needs Node APIs (`node:net`, `fs`, Prisma engine sockets) that Cloudflare Workers do not provide, so running the full API inside the Worker is not viable. The documented alternatives were a NestJS Workers adapter or "run the API on containers and use the Worker as edge proxy/router".

## Decision
- **Worker = edge router, API = containers.** `apps/backend/src/worker.ts` is now a thin entry delegating to `handleEdgeRequest` in `apps/backend/src/edge/cloudflare-workers/api-edge-proxy.ts`.
- **Local edge duties:** `/health` (liveness, always 200) and `/ready` (readiness, 200 only when an origin is configured) answer without touching the origin, with `Cache-Control: no-store`.
- **Origin proxy:** every other request is forwarded to `API_ORIGIN`, with `EDGE_REPLICA_ORIGINS` as a failover walk. 5xx/408, network errors and per-attempt timeouts (800ms attempt, 2000ms total budget) move to the next origin; 4xx business errors are relayed unchanged. Exhaustion returns a typed envelope (`EDGE_ORIGIN_UNCONFIGURED` 503 / `EDGE_UPSTREAM_UNAVAILABLE` 502 / `EDGE_UPSTREAM_TIMEOUT` 502).
- **Header hygiene:** RFC 7230 hop-by-hop headers are stripped in both directions; inbound `x-forwarded-*`/`x-real-ip`/`x-edge-region`/`x-request-id` are never trusted. The edge stamps `x-forwarded-for`/`x-real-ip` from `CF-Connecting-IP`, `x-forwarded-proto: https`, `x-forwarded-host`, the region and a validated-or-minted `x-request-id` (echoed on the response for traceability).
- **Contract SSOT:** `packages/shared/src/schemas/edge-worker.schema.ts` owns the env shape, health/error payloads, budgets, origin parsing, URL join and header-sanitising helpers; exported through the shared barrel.
- **Config:** `wrangler.toml` declares `API_ORIGIN` and `EDGE_REPLICA_ORIGINS` as vars (no secrets). Empty `API_ORIGIN` keeps `/health` green while `/ready` and proxied paths return 503 until an origin is set per environment.

## Consequences
- **9 Golden Gatekeepers:**
  1. SSOT Schema Sync: Zod contract ↔ Worker entry ↔ wrangler vars ↔ README agree.
  2. Zero Type Violations: backend/frontend `tsc --noEmit` clean.
  3. UI/UX State Machine: error envelope is explicit (`EDGE_*` codes) instead of a fake `ok`.
  4. Security Audit: hop-by-hop stripping, no forwarding-header trust, no secrets in `wrangler.toml`.
  5. LIFF Canvas Memory: the Worker never renders; LIFF RAM path untouched.
  6. Zero-Egress Routing: media stays on R2/CDN; the Worker only routes API calls.
  7. Database Transaction Guard: no DB writes added at the edge.
  8. Data Pipeline Verification: request ids propagate edge → origin for tracing.
  9. Automated ADR Generation: this document.
- The Worker remains HTTP-only (no WebSocket upgrade): realtime features already use SSE, which streams through the proxy.
- Edge-only workers (`hls-auth-gatekeeper`, `video-event-router`) are unchanged and stay separate from this entry.
