# ADR-004: GraphQL Primary API & Webhook Adapters

- Status: Accepted (Atomic Phase 004, PHASE-144-XZ-004; reviewed pass 4)
- Date: 2026-12-22 (recorded retrospectively during review pass 4)
- SSOT: `apps/backend/src/infra/apollo/apollo-server.module.ts`, `apps/backend/src/api/graphql/**`, `apps/backend/src/api/webhooks/**`, `packages/shared/src/schemas/zod-graphql-contracts.ts`, `apps/frontend/lib/apollo-client.ts`

## Context

Phase 004 is the API gateway phase: one Apollo GraphQL endpoint on NestJS +
Fastify for LIFF/web clients, plus REST webhook adapters for payment (EasySlip),
logistics and LINE Messaging. Later phases (005 auth, 036 reader vault, 129 LINE
signature, 130 security hardening) evolved the same surfaces, so review pass 4
had to reconcile the original sketches with the runtime code.

## Decision

1. **Schema-first Apollo on Fastify.** `ApolloServerGatewayModule`
   (`apps/backend/src/infra/apollo/apollo-server.module.ts`) registers
   `GraphQLModule.forRoot<ApolloDriverConfig>({ driver: ApolloDriver,
   typePaths: [join(__dirname, '../../../**/*.graphql')] })`. Resolvers are
   string-named (`@Query('getEbookPageChunk')`), so code-first generation is not
   used. `resolverValidationOptions.requireResolversToMatchSchema = 'ignore'`
   tolerates resolvers whose SDL has not landed yet (they stay unreachable).
   `apps/backend/src/api/graphql/apollo-server.module.ts` is a two-line
   re-export of the canonical module.
2. **Production schema disclosure is closed.** `playground` and
   `introspection` are `!IS_PRODUCTION` (`NODE_ENV` evaluated at module load) to
   remove the OWASP A05 reconnaissance surface. A per-IP GraphQL rate limit
   (`GraphqlRateLimitGuard`, Redis fixed window, default 100 req/min) is bound
   as `APP_GUARD`; it no-ops outside GraphQL and fails open on Redis outage.
3. **Tenant claim beats tenant hint.** `buildGraphQLContext` derives
   `tenantId = req.user?.tenantId ?? req.headers['x-tenant-id'] ?? 'default'`.
   A verified JWT claim always wins; the header is a pre-auth routing hint only.
   The Apollo context bridge is strictly typed (no `any`) and accepts the
   Fastify/Express/native request envelopes.
4. **Single auth checkpoint.** `JwtAuthGuard` (`apps/backend/src/guards/`)
   validates Bearer or `__Host-` session token through `JwtStrategy` (signature,
   session whitelist in Redis, PostgreSQL fallback) and attaches
   `req.user { id, role, tenantId, sessionId }`. Phase 004's resolvers use it;
   the older presence-only `GqlAuthGuard` is dev-convenience only and fails
   closed in production.
5. **Webhook signatures verify delivery bytes.** `HmacSignatureGuard`
   (EasySlip) and the canonical LINE guard (Phase 129, re-exported at the 004
   path) compare `timingSafeEqual` HMAC-SHA256 with a length pre-check. Nest is
   bootstrapped with `rawBody: true`, and guards read `req.rawBody` through the
   single Phase 129 `extractRawBody` helper; a JSON re-serialization would
   reject valid deliveries whose key order/whitespace differs. Missing secret
   or signature fails closed (401).
6. **Payment webhook is atomic and idempotent.** The EasySlip controller
   Zod-validates the payload, then inside one `prisma.$transaction` looks up the
   order by `transRef`, rejects a short payment, claims completion with
   `order.updateMany({ where: { id, orderStatus: { not: 'COMPLETED' } } })`
   and grants entitlements only when `claimed.count === 1`. Concurrent
   duplicate deliveries cannot double-grant.
7. **Reader serving is entitlement-first.** `getEbookPageChunk` validates
   `productId/pageNumber` with `GetEbookChunkInputSchema`, checks the Redis
   entitlement flag, falls back to Prisma filtering `expiresAt` (`null` or
   future) so lapsed rentals/subscriptions stay locked, then serves the SVG
   chunk from the sliding-window edge cache with an R2 vault fallback and
   returns the forensic watermark fields.
8. **Frontend client is SSR-safe and storage-free.** `apps/frontend/lib/apollo-client.ts`
   sends requests to the `/api/graphql` BFF with same-origin credentials, never
   keeps tokens in `localStorage`, resolves the tenant through the canonical
   `resolveTenantIdentifier` (query > subdomain > custom domain > default), and
   normalizes every error to a `UI_ACTION` (`TOAST` | `MODAL` | `RETRY`) for the
   5-state UI machine.

## Deviations / follow-ups

- The EasySlip guard originally signed `JSON.stringify(request.body)`; fixed in
  pass 4 together with `rawBody: true`. Any future webhook must use
  `extractRawBody`, not a re-encode.
- `apps/frontend/app/api/graphql/route.ts` forwards the HttpOnly session cookie,
  but the Fastify app registers no Cookie parser and guards prefer a Bearer
  token: end-to-end cookie auth needs the BFF to translate the cookie into an
  `Authorization` header (or a cookie parser). Tracked as **F-016** (Phase
  005/006/131).
- The GraphQL server does not yet emit `UI_ACTION` extensions itself; the
  frontend derives them. Tracked as **F-018**.
- The reader's `hasNext` is always `true` and there is no upper page bound yet;
  the R2 chunk fetch is a stub until Phase 036. Tracked as **F-017**.
- The Phase 004 spec sketch `schema/type-defs.ts` is unreferenced; real SDL is
  per-domain `*.graphql`.
- The phase doc's Jest/Supertest example never materialised; the executable gate
  is `scripts/test-phase003-004-contracts.ts`.

## Consequences

- Every webhook and GraphQL resolver added later must reuse these guards,
  context precedence and cache keys rather than opening a second path.
- `rawBody` keeps a copy of JSON request bodies in memory; bounded by the
  Fastify body limit and required for HMAC correctness.
