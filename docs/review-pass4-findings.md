# Review Pass 4 — Open Findings Register

> Started 2026-12-22 with Phase 000. One row per verified defect that is **not**
> fixed in the phase where it was found (usually because it belongs to a later
> phase's surface). Each owning phase's review closes its rows.
>
> Severity: P0 = content/keys extractable without authorization; P1 = authz or
> integrity gap reachable by a normal attacker; P2 = correctness/budget; P3 = hygiene.

## Open

| ID | Sev | File | Finding (verified) | Owner phase | Status |
|---|---|---|---|---|---|
| F-001 | P0 | `apps/backend/src/modules/reader/controllers/reader-chunk.controller.ts:38` + `apps/backend/src/modules/reader/cache/services/chunk-warmer.service.ts` + `apps/frontend/app/api/reader/chunk/route.ts` | `GET /api/v1/reader/edge/chunk` is unauthenticated and returns the full R2 SVG for any `productId`+`page`; the Next proxy forwards anonymously. Any visitor can pull every page of any published book. Must require identity + live entitlement, and cap anonymous callers at `EbookDetail.previewPages`. | Phase 039 (re-check 040) | open |
| F-002 | P0 | `apps/backend/src/modules/stream/controllers/hls-stream.controller.ts:55` + `apps/backend/src/modules/stream/services/video-session.service.ts:49` | `POST /api/v1/hls/:lessonId/session` is JWT-only; it signs a `MANIFEST_ACCESS` token without checking any entitlement for the lesson's product. Any logged-in user can then fetch the playlist, segments and AES key. | Phase 050 | open |
| F-003 | P1 | `apps/backend/src/modules/reader/controllers/retina-reader.controller.ts:23` | `GET /api/v1/api/reader/retina-chunk` is public for any product/page, and the forensic watermark identity is read from the client header `x-user-id`. Anonymous content theft + watermark forgery. | Phase 060 | open |
| F-004 | P1 | `apps/backend/src/modules/order/services/slip-verify.service.ts:111` + `apps/backend/src/modules/wallet/application/wallet-topup.controller.ts:42` | Recipient-account check is skipped when `COMPANY_PROMPTPAY_ACCOUNT` is unset (fail-open; the var is not in the validated app config). A configured deployment is safe; an unset one accepts any recipient account. | Phase 014 / 020 | open |
| F-005 | P2 | `apps/backend/src/modules/affiliate/services/commission-engine.service.ts:48` + `packages/db/prisma/schema.prisma` (`CommissionLog`) | `hasCommissionForOrder` runs outside the transaction and `CommissionLog` has no unique on `(orderId, beneficiaryId, tierLevel)`, so concurrent or at-least-once processing double-credits wallets. | Phase 079 | open |
| F-006 | P2 | `apps/frontend/providers/TenantThemeProvider.tsx:57` | Tenant CSS variables are applied after hydration (cache→fetch) rather than in the root HTML, so first paint can flash an unbranded theme (§2.1). | Phase 000 follow-up / theme phase | open |
| F-007 | P2 | `apps/frontend/app/(liff)/reader/[productId]/page.tsx:44` | Canonical reader derives the forensic hash from `productId` instead of the authenticated user and calls the legacy `/api/reader/chunk`, so the per-user §8.2 watermark payload never reaches the canonical route. Depends on F-001/F-003. | Phase 000 follow-up (after 039/040) | open |
| F-008 | P3 | `apps/frontend/components/reader/LineLiffCanvasReader.tsx`, `apps/frontend/components/reader/canvas-reader.tsx` | Empty `return null` scaffolds, unreferenced. Kept per dead-scaffold decision (2026-12-22). | — | accepted |
| F-009 | P3 | `apps/frontend/app/(liff)/player/[lessonId]/page.tsx:122` | `new Date().toISOString()` during render → hydration mismatch in the forensic overlay (cosmetic). | Phase 050 area | open |
| F-010 | P2 | `apps/frontend/app/(liff)/layout.tsx:40` | Per-tenant LIFF ID is resolved with a dynamic `process.env[\`NEXT_PUBLIC_LIFF_ID_${tenant}\`]` lookup, which Next does not inline in client bundles; the `x-liff-id` response header set by middleware is never read. Every tenant falls back to the default LIFF ID. Fix: resolve tenant→LIFF ID server-side and pass it into the layout (static env access only). | Phase 021 | open |
| F-011 | P3 | `apps/frontend/components/providers/liff-provider.tsx` | Unreferenced duplicate `LiffProvider` (phase 001 scaffold) with `profile: any`; the running layout uses `app/(liff)/providers/liff-provider.tsx` → `providers/liff-provider.tsx`. Kept per dead-scaffold decision. | — | accepted |
| F-012 | P2 | `packages/shared/src/schemas/infra-env.schema.ts` / `apps/backend/src/config/configuration.ts` / `apps/backend/src/infra/database/prisma.service.ts` | `InfrastructureEnvSchema` is never parsed at boot (only `AppConfigSchema` is), so `POSTGRES_*`, `REDIS_CLUSTER_NODES`, `REDIS_PASSWORD`, `R2_*`, `DATABASE_POOL_*` are unvalidated; `DATABASE_POOL_MIN/MAX` are not applied to the Prisma client. Compose currently does not pass `POSTGRES_HOST/DB/USER/PASSWORD` or R2 vars to the backend, so wiring the strict schema requires extending the compose env in the same change. | Phase 130/135 env program | open |
| F-013 | P3 | `docker-compose.yml` (postgres ports/listen) | Postgres is published on `0.0.0.0:5432` with `listen_addresses='*'` in the base compose (dev convenience; auth still required). | later infra hardening | open |

## Closed in pass 4

| ID | Sev | File | Fix |
|---|---|---|---|
| C-001 | P1 | `apps/frontend/components/reader/CanvasReader.tsx` | Canvas never received page N (only `clearRect`): added `drawPage()` via per-window blob URL → `Image` → `drawImage`, staleness guard, eviction/unmount revoke. |
| C-002 | P2 | `apps/backend/src/api/graphql/resolvers/ebook-reader.resolver.ts` | Entitlement lookup used `findUnique`, so an expired rental/subscription still unlocked content. Now filters `expiresAt` (null or future). |
| C-003 | P2 | `apps/backend/src/modules/reader/drm/canvas-shuffling.service.ts` | Same expiry blind spot in the DRM service's `entitled()`. |
| C-004 | P2 | `apps/backend/src/modules/order/services/slip-verify.service.ts`, `apps/backend/src/modules/payment/services/slip-verification.service.ts` | Recipient account compared with `!==` (timing-unsafe, no digit normalisation); now digit-normalised + `timingSafeEqual` with length guard. 0.01 THB band retained (documented fractional-satang QR allocation). |
| C-005 | P2 | `docker-compose.yml` (redis-cluster-init, redis-node-1..6) | One-shot cluster create depended on `service_started` + `sleep 5` and passed the password via `redis-cli -a`. Now `depends_on: service_healthy` for all six nodes, 10 retries + `restart: on-failure`, and `REDISCLI_AUTH` env; node healthchecks use `REDISCLI_AUTH` too. |
| C-006 | P3 | `apps/backend/src/infra/redis/generate-cluster-config.sh` | Hard-coded fallback password (`RedisSecure144XZ`) and unescaped `sed` substitution. Now `${REDIS_PASSWORD:?}`, sed metacharacters escaped, `chmod 600` on rendered configs. |
| C-007 | P3 | `apps/backend/src/infra/redis/redis-cluster.service.ts` | `onModuleDestroy` disconnected only the main client, leaking the duplicated subscriber connection; now disconnects both. |
| C-008 | P2 | `apps/backend/src/infra/postgres/init-extensions.sql`, `apps/backend/src/infra/database/prisma.service.ts` | `content_vector_embeddings` had no tenant column and `searchSimilarEbookChapters` queried across all tenants. Added `tenant_id UUID NOT NULL` + index; method now requires `tenantId` and filters on it. |
