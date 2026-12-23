// SSOT Phase 161 §6 (Task 6) — entitlement gate for social reading.
// Canonical: apps/backend/src/modules/social-reading/domain/entitlement.port.ts
// A reader may only see or write margin notes for content they own (or hold a
// live license for). `hasAccess` is injected from Prisma at the module boundary.
export interface EntitlementPort {
  hasAccess(userId: string, productId: string): Promise<boolean>;
}
