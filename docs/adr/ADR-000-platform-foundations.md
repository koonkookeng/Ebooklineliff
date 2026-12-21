# ADR-000: Platform Foundations — SSOT, Tenant Model, Reader Memory Budget, Slip SLA

- Status: Accepted (Atomic Phase 000, PHASE-144-XZ-EXTENDED)
- Date: 2026-12-22 (recorded retrospectively during review pass 4)
- SSOT: `packages/db/prisma/schema.prisma` + `packages/shared/src/schemas/sdid-contract.ts`

## Context

Phase 000 is the root phase: it fixes the cross-cutting decisions every later phase
inherits — the single source of truth for domain types, the multi-tenant boundary, the
LIFF reader memory budget, the payment verification SLA, and the storage egress rule.
Later phases (001–152) extend these decisions but are not allowed to fork them.

## Decision

1. **Schema-driven single source of truth.** Domain enums and payloads are declared once
   in Zod (`packages/shared/src/schemas/sdid-contract.ts`:
   `ContentAccessTypeEnum`, `ProductTypeEnum`, `OrderStatusEnum`,
   `SlipVerificationPayloadSchema`, `EbookChunkPayloadSchema`) and once in Prisma
   (`packages/db/prisma/schema.prisma`). GraphQL SDL, REST DTOs and UI types derive from
   those two; a mismatch is a build/contract failure, not a review opinion.
2. **Multi-tenant by row, not by database.** Tenant is a first-class model with per-tenant
   branding injected as CSS variables at the root layout, so one deployment serves many
   brands without a per-tenant build.
3. **Reader memory budget < 30MB (hard).** The Canvas reader keeps exactly the window
   `[N-1, N, N+1]` and evicts `N-2` by `URL.revokeObjectURL()` + `clearRect()`.
   Heavy UI libraries are banned in the LIFF surface because the LINE WebView crashes
   before a desktop browser would.
4. **Slip verification < 1s, atomic.** Provider verification is budgeted at 800ms of the
   1000ms SLA, leaving 200ms for the database transaction that flips the order to
   `COMPLETED` and grants the entitlement. Grant and status change commit together or not
   at all, and the operation is idempotent on `transRef`.
5. **Zero-egress media.** E-book chunks and HLS segments are served from Cloudflare R2
   (and Redis edge cache in front of it). No media is proxied through the application in a
   way that bills egress.
6. **Entitlement gatekeeper before bytes.** Chunk/HLS delivery checks the entitlement
   (purchase, subscription, corporate licence, or unexpired rental) before any content is
   returned; preview pages are the only unentitled exception and are capped by
   `EbookDetail.previewPages`.
7. **Forensic watermark.** Every rendered page carries a per-user watermark (user hash,
   display name, timestamp) so a leak can be traced to the account that produced it.

## Consequences

- Every later phase must add contracts in Zod first and mirror them in Prisma; ad-hoc
  DTOs are rejected in review.
- Reader features that grow the retained window must justify the RAM cost against the
  bundle/RAM guard (`scripts/check-bundle-size.ts`).
- Payment features may add providers, but the atomic grant and the 1s budget are fixed.
- Media features must stay on R2/presigned URLs; application-side streaming is a defect.

## Verification

- `pnpm verify:phase000` (archived at `scripts/legacy/verify-phase000.ts`) — Gate 1 SSOT parity.
- `scripts/test-phase000-contracts.ts` — hermetic contract suite added in review pass 4.
- `pnpm verify:all` — typecheck, prisma validate, bundle guard, every phase contract.
