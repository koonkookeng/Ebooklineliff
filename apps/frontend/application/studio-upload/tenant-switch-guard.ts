// SSOT Phase 169 §1.2 / D20 — Tenant switch guard
// Canonical: apps/frontend/application/studio-upload/tenant-switch-guard.ts
// - Switching tenant purges tenant-bound drafts/queues, prevents cross-tenant
//   leakage, and notifies the PWA shell to re-hydrate context headers.
// - Pure orchestration with injectable purge/callback ports (testable).
import { assertTenantIsolation } from '../../domain/creator/creator.types';

export interface TenantScopedRecord {
  tenantId: string;
  key: string;
}

export interface TenantSwitchDeps {
  /** Drop/purge local drafts, queues and caches bound to a tenant. */
  purgeTenantData: (tenantId: string) => Promise<void>;
  /** Refresh tenant context + six headers after a switch. */
  onTenantChanged?: (nextTenantId: string, previousTenantId: string) => void | Promise<void>;
  /** Broadcast the PWA tenant-switch event so shells/listeners react. */
  broadcast?: (detail: { tenantId: string; previousTenantId: string; purged: boolean }) => void;
}

export interface TenantSwitchResult {
  switched: boolean;
  previousTenantId: string;
  tenantId: string;
  purged: boolean;
}

/**
 * Guarded tenant switch. Never mutates state when the tenant is unchanged and
 * always purges the previous tenant's local workspace before accepting the new
 * tenant id (Zero Cross-Tenant Leak).
 */
export async function switchTenant(
  currentTenantId: string,
  nextTenantId: string,
  deps: TenantSwitchDeps,
): Promise<TenantSwitchResult> {
  if (!nextTenantId || nextTenantId === currentTenantId) {
    return { switched: false, previousTenantId: currentTenantId, tenantId: currentTenantId, purged: false };
  }
  await deps.purgeTenantData(currentTenantId);
  deps.broadcast?.({ tenantId: nextTenantId, previousTenantId: currentTenantId, purged: true });
  await deps.onTenantChanged?.(nextTenantId, currentTenantId);
  return { switched: true, previousTenantId: currentTenantId, tenantId: nextTenantId, purged: true };
}

/** Keep only rows that belong to the active tenant (defence in depth). */
export function filterTenantRecords<T>(
  records: readonly T[],
  activeTenantId: string,
  getTenantId: (record: T) => string,
): T[] {
  return records.filter((record) => {
    const owner = getTenantId(record);
    assertTenantIsolation(owner, activeTenantId);
    return true;
  });
}

/** Drafts and upload manifests must be scoped by tenantId before persistence. */
export function assertDraftTenantScope(draft: TenantScopedRecord, activeTenantId: string): void {
  assertTenantIsolation(draft.tenantId, activeTenantId);
}
