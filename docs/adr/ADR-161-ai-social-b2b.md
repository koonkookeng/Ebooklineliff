# ADR-161 — Social Reading Entitlement Gate

- Status: Accepted
- Phase: PHASE-161-AIS
- Date: 2026-12-23
- Extends: ADR-095 (social reading), ADR-012 (entitlement), ADR-092 (AI companion)

## Context
Margin notes, likes and the shared-note feed were protected only by
`JwtAuthGuard` + `TenantGuard`. Any authenticated user could read notes (and
write likes) for an `ebookId` they never bought, and a note's cache is keyed by
book/page rather than by reader. The AI layer also calls external providers but
does not yet mask PII (tracked separately).

## Decision
- **Entitlement port.** `social-reading/domain/entitlement.port.ts` defines
  `hasAccess(userId, productId)`.
- **Gate before cache/DB.** `FetchPageNotesUsecase`, `CreateNoteUsecase` and
  `ToggleLikeNoteUsecase` call the port before reading the cache, writing a note
  or toggling a like, and throw `ForbiddenException` on denial.
- **Wired at the module boundary.** `SocialReadingModule` builds the port from
  `PrismaService.entitlement.findFirst` with the same expiry filter as the
  grant gatekeeper (`expiresAt: null` OR `> now`), so subscriptions/rentals that
  lapsed are denied.
- **Optional in tests only.** The constructor parameter is optional so existing
  port-based unit tests keep compiling; the production module always passes it.
  The Phase 161 contract test exercises both the deny and allow paths.

## Consequences
- Notes are scoped to content ownership; a leaked `ebookId` no longer exposes
  other readers' annotations.
- Expired licenses lose access immediately at read time.
- A future change could make the port mandatory in the constructors once all
  test doubles are updated.

## Alternatives considered
- **Guard in the controller only:** rejected (the GraphQL resolver and internal
  callers would bypass it).
- **Filter notes by entitlement in the cache payload:** rejected (the cache is
  per book/page, not per user; the check must run per reader).
- **Fail open when the port is missing:** kept only for legacy tests; the module
  wiring is asserted by the contract test.
