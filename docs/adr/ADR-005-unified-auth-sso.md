# ADR-005: Unified Auth, Session Lifecycle & Cross-Platform SSO

- Status: Accepted (Atomic Phase 005, PHASE-144-XZ-005; reviewed pass 4)
- Date: 2026-12-22 (recorded retrospectively during review pass 4)
- SSOT: `packages/shared/src/schemas/auth-contract.ts`, `apps/backend/src/modules/auth/**`, `apps/backend/src/guards/jwt-auth.guard.ts`, `apps/backend/src/modules/auth/strategies/jwt.strategy.ts`, `apps/frontend/middleware.ts`, `apps/frontend/hooks/useLineAuth.ts`, `apps/frontend/lib/auth-session.ts`, `packages/db/prisma/schema.prisma` (User/Session/AuthAuditLog)

## Context

Phase 005 is the identity backbone: LINE LIFF / LINE Login / Google / Email SSO,
dual-token issuance, refresh rotation, account linking, and the edge/backend
guards every later module reuses. Phase 006 added GraphQL auth intents and
Phase 131 the OAuth state/PKCE engine; by pass 4 the runtime code had to be
reconciled with the phase's original sketches and gate claims.

## Decision

1. **One token engine.** `TokenService` signs and verifies the access JWT with
   `JwtPayloadSchema` (`sub`, `role`, `tenantId`, `sessionId`, `iat`, `exp`) and
   supports key rotation via `JWT_SECRET_PREV`. `JwtTokenService` is a naming
   facade over it (no second implementation).
2. **Symmetric HS256 ships today.** Header `alg: HS256` with `node:crypto`
   HMAC-SHA256 and timing-safe verification. The spec's RS256/JWKS target is a
   documented deviation: zero new dependencies, key rotation supported. The edge
   middleware verifies the same HS256 token with WebCrypto.
3. **Production never falls back to the dev secret.** `TokenService` throws
   when `JWT_SECRET` is absent in production; the edge middleware fails closed
   (401 for `/api/*`, redirect to `/login` for pages) when the secret is missing.
4. **Dual tokens, single-use refresh rotation.** Access TTL is 15 minutes; the
   refresh token is rotated atomically with
   `session.updateMany({ where: { id, refreshToken, isRevoked: false } })`.
   A concurrent duplicate sees `count === 0`, is treated as reuse, leaves a
   tombstone and triggers breach recovery (all sessions revoked).
5. **Session validation is Redis-first with PostgreSQL fallback.**
   `JwtStrategy` verifies the signature and payload, checks the Redis session
   whitelist (<1ms), falls back to the `Session` row (revocation/expiry), and
   re-warms Redis when the connection is back.
6. **One backend checkpoint.** `JwtAuthGuard` accepts a Bearer token or the
   `__Host-` session cookie, validates it through `JwtStrategy`, and attaches
   `req.user { id, role, tenantId, sessionId, ... }`. `RolesGuard` /
   `LineLiffGuard` authorize after it.
7. **Cookies are `__Host-` prefixed and locked down.** Session and refresh
   cookies are `Path=/; HttpOnly; Secure; SameSite=Strict` with no `Domain`
   attribute, so only the owning origin can set/read them.
8. **Edge middleware is a routing gate, not the authority.** It verifies the
   token, fails closed in production, and injects `x-user-id`/`x-user-role` and
   the verified `tenantId` (claim over hint) downstream; the backend still
   re-validates every request.
9. **Tenant context precedence is claim-first.** `AuthContextMiddleware` sets
   `req.tenantId` from the verified user, then the `x-tenant-id` hint, then
   `default`, with no I/O on the hot path.
10. **The frontend keeps no tokens in storage.** `auth-session.ts` holds the user
    in memory only; tokens live in HttpOnly cookies. `useLineAuth` implements
    the five-state machine (`LIFF_INIT → AUTH_PENDING → [ACCOUNT_LINKING] →
    AUTH_SUCCESS | AUTH_ERROR`), dynamically imports the LIFF SDK (bundle/RAM
    budget), and performs at most one redirect hop.

## Deviations / follow-ups

- HS256 instead of the gate's RS256/JWKS claim (**F-020**, auth hardening).
- `POST /api/v1/auth/logout` revokes the `sessionId` from the request body with
  no caller binding (**F-019**, Phase 006/131).
- Fastify registers no Cookie parser, and the `/api/graphql` BFF forwards the
  HttpOnly cookie rather than a Bearer header (**F-016**, Phase 005/006/131).
- The presence-only `GqlAuthGuard` is still used by several modules outside the
  004 resolvers; in production it fails closed but cannot authenticate
  (**F-021**, Phase 006).
- `apps/backend/src/modules/auth/jwt-session.strategy.ts` is an unreferenced
  AUTO-SCAFFOLD placeholder kept as dead scaffold (same policy as Phase 000).
- `tests/` Jest specs named in §10.1 are supplemented by the executable
  `scripts/test-phase005-contracts.ts` (18 groups after pass 4).

## Consequences

- Any new auth surface must reuse `JwtAuthGuard`/`JwtStrategy`/`TokenService`
  and the `__Host-` cookie contract; no module may mint its own token format.
- Moving to RS256 later only changes the sign/verify primitives in
  `TokenService` and the middleware verifier; payload and session contracts stay.
