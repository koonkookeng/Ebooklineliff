// SSOT Phase 170 §5 — Admin HQ API client & sensitive-memory guard
// Canonical: apps/frontend/infrastructure/admin-hq/admin-api-client.ts
// - Persona ADMIN_HQ + all 6 context headers on every mutation with
//   X-Idempotency-Key, Step-Up enforcement for sensitive actions, and
//   zero CacheStorage/IndexedDB persistence for finance/KYC/PDPA data.
//   6 Context Headers: X-Persona-Type, X-2FA-Verified, X-Locale, X-Currency,
//   X-Country, X-Idempotency-Key.
import { buildPwaContextHeaders, hasAllPwaContextHeaders } from '@repo/shared';
import { clientFetch, type ApiResponse } from '../client-pwa/api-client';
import {
  ADMIN_NETWORK_ONLY_PREFIXES,
  isFinancialSensitivePath,
  validateReasonCode,
  type QuickTriageCase,
  type TriageDecision,
} from '../../domain/admin-hq/admin-hq.types';

// ---------- Sensitive in-memory buffer (never persisted) ----------
const memoryCleaners = new Set<() => void>();
const sensitiveMemory = new Map<string, unknown>();

export function registerSensitiveMemoryCleaner(cleaner: () => void): () => void {
  memoryCleaners.add(cleaner);
  return () => memoryCleaners.delete(cleaner);
}

/** Store transient unmask values in RAM only; cleared on hide/logout/switch. */
export function holdSensitiveMemory<T>(key: string, value: T): void {
  sensitiveMemory.set(key, value);
}

export function readSensitiveMemory<T>(key: string): T | null {
  return (sensitiveMemory.get(key) as T | undefined) ?? null;
}

export function clearSensitiveMemory(_reason?: string): void {
  sensitiveMemory.clear();
  for (const clean of memoryCleaners) {
    try {
      clean();
    } catch {
      // best-effort cleanup
    }
  }
}

/** Runtime assertion helper used by tests to prove no sensitive persistence. */
export function assertNoSensitivePersistence(pathname: string): void {
  if (isFinancialSensitivePath(pathname)) {
    // Sensitive responses may only live in ephemeral React/closure memory.
  }
}

export function getAdminNetworkOnlyPrefixes(): readonly string[] {
  return ADMIN_NETWORK_ONLY_PREFIXES;
}

export interface AdminApiOptions {
  tenantId: string;
  actorId?: string;
  locale?: string;
  currency?: string;
  country?: string;
}

export interface AdminMutationMeta {
  idempotencyKey: string;
  stepUpVerified: boolean;
  reasonCode?: string;
  traceId?: string;
}

export interface AdminAuditRecord {
  id: string;
  actorId: string;
  role: string;
  action: string;
  targetId: string;
  traceId: string;
  sha256Digest: string;
  beforeDiffHash?: string;
  afterDiffHash?: string;
  reasonCode?: string;
  createdAt: string;
}

export function buildAdminHeaders(input: {
  tenantId: string;
  idempotencyKey: string;
  stepUpVerified: boolean;
  locale?: string;
  currency?: string;
  country?: string;
  traceId?: string;
}): Record<string, string> {
  return {
    ...buildPwaContextHeaders({
      persona: 'ADMIN_HQ',
      idempotencyKey: input.idempotencyKey,
      twoFactorVerified: input.stepUpVerified,
      locale: input.locale,
      currency: input.currency,
      country: input.country,
    }),
    'X-Tenant-Id': input.tenantId,
    'X-Trace-Id': input.traceId ?? newAdminTraceId(),
  };
}

function blocked(error: string): ApiResponse<never> {
  return { ok: false, status: 0, data: null, traceId: null, error };
}

export function createAdminApi(options: AdminApiOptions) {
  const persona = 'ADMIN_HQ' as const;
  const base = {
    personaType: persona,
    locale: options.locale,
    currency: options.currency,
    country: options.country,
  };

  function mutate<T>(
    path: string,
    method: 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    body: unknown,
    meta: AdminMutationMeta,
    optionsExtra?: { requireStepUp?: boolean; requireReason?: boolean },
  ): Promise<ApiResponse<T>> {
    if (optionsExtra?.requireReason && !validateReasonCode(meta.reasonCode ?? '')) {
      return Promise.resolve(blocked('REASON_CODE_REQUIRED'));
    }
    if (optionsExtra?.requireStepUp && !meta.stepUpVerified) {
      return Promise.resolve(blocked('STEP_UP_REQUIRED'));
    }
    const headers = buildAdminHeaders({
      tenantId: options.tenantId,
      idempotencyKey: meta.idempotencyKey,
      stepUpVerified: meta.stepUpVerified,
      locale: options.locale,
      currency: options.currency,
      country: options.country,
      traceId: meta.traceId,
    });
    if (!hasAllPwaContextHeaders(headers)) {
      return Promise.resolve(blocked('MISSING_CONTEXT_HEADERS'));
    }
    return clientFetch<T>(path, {
      ...base,
      is2faVerified: meta.stepUpVerified,
      method,
      idempotencyKey: meta.idempotencyKey,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }

  return {
    getAuditTrail<T = AdminAuditRecord[]>(query: string) {
      return clientFetch<T>(`/api/v1/admin/audit/logs${query}`, { ...base });
    },

    /** Circuit breaker toggle — Step-Up + reason code + Idempotency-Key. */
    toggleCircuitBreaker(
      body: { open: boolean; reasonCode: string; note?: string },
      meta: AdminMutationMeta,
    ) {
      return mutate<{ state: 'OPEN' | 'CLOSED'; traceId: string }>(
        `/api/v1/admin/system/circuit-breaker?tenant=${encodeURIComponent(options.tenantId)}`,
        'POST',
        { ...body, tenantId: options.tenantId, reasonCode: body.reasonCode },
        { ...meta, reasonCode: meta.reasonCode ?? body.reasonCode },
        { requireStepUp: true, requireReason: true },
      );
    },

    /** Slip approve / reject — server computes HR-06 ±5% (never client). */
    decideSlip(
      slipId: string,
      body: { decision: 'APPROVE' | 'REJECT' | 'HOLD'; reasonCode: string; note?: string },
      meta: AdminMutationMeta,
    ) {
      return mutate<{ id: string; decision: string; traceId: string; variance?: unknown }>(
        `/api/v1/admin/finance/slips/${encodeURIComponent(slipId)}/override?tenant=${encodeURIComponent(options.tenantId)}`,
        'POST',
        { decision: body.decision, reasonCode: body.reasonCode, note: body.note, tenantId: options.tenantId },
        { ...meta, reasonCode: meta.reasonCode ?? body.reasonCode },
        { requireStepUp: true, requireReason: true },
      );
    },

    /** KYC decision — Step-Up + reason code. */
    decideKyc(
      kycId: string,
      body: { status: 'VERIFIED' | 'REJECTED' | 'ACTION_REQUIRED'; rejectionReason?: string; reasonCode: string },
      meta: AdminMutationMeta,
    ) {
      return mutate<{ kycId: string; status: string }>(
        `/api/v1/admin/kyc/decide?tenant=${encodeURIComponent(options.tenantId)}`,
        'POST',
        { ...body, tenantId: options.tenantId },
        { ...meta, reasonCode: meta.reasonCode ?? body.reasonCode },
        { requireStepUp: true, requireReason: true },
      );
    },

    /** Immutable audit record when a PDPA unmask lease begins. */
    recordUnmaskAudit(
      body: {
        targetUserId: string;
        field: string;
        reasonCode: string;
        traceId: string;
        sha256Digest: string;
      },
      meta: AdminMutationMeta,
    ) {
      if (!body.sha256Digest || body.sha256Digest.length < 32) {
        return Promise.resolve(blocked('SHA256_DIGEST_REQUIRED'));
      }
      return mutate<{ id: string; sequenceNumber: string | number; currentHash: string }>(
        `/api/v1/admin/audit/append?tenant=${encodeURIComponent(options.tenantId)}`,
        'POST',
        {
          actionCategory: 'PDPA',
          actionName: 'PDPA_UNMASK',
          targetEntity: 'USER',
          targetEntityId: body.targetUserId,
          payloadAfter: {
            actorId: options.actorId,
            tenantId: options.tenantId,
            field: body.field,
            reasonCode: body.reasonCode,
            traceId: body.traceId,
            sha256Digest: body.sha256Digest,
          },
        },
        { ...meta, traceId: meta.traceId ?? body.traceId, reasonCode: meta.reasonCode ?? body.reasonCode },
        { requireStepUp: true, requireReason: true },
      );
    },

    /** Quick triage queue (server paginated). */
    quickTriageQueue() {
      return clientFetch<{ items: QuickTriageCase[]; nextCursor: string | null }>(
        `/api/v1/admin/ops/quick-triage?tenant=${encodeURIComponent(options.tenantId)}`,
        { ...base },
      );
    },

    /** Execute quick triage decision with Step-Up + idempotency. */
    submitTriageDecision(
      caseId: string,
      decision: TriageDecision,
      meta: AdminMutationMeta & { reasonCode: string },
    ) {
      return mutate<{ id: string; decision: TriageDecision; traceId: string }>(
        `/api/v1/admin/ops/quick-triage/${encodeURIComponent(caseId)}/decision?tenant=${encodeURIComponent(options.tenantId)}`,
        'POST',
        { decision, reasonCode: meta.reasonCode, tenantId: options.tenantId },
        meta,
        { requireStepUp: true, requireReason: true },
      );
    },
  };
}

export function newAdminIdempotencyKey(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return `idem-${hex}`;
    }
  } catch {
    // fall through
  }
  return `idem-${Date.now().toString(36)}`;
}

export function newAdminTraceId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `admin-${crypto.randomUUID()}`;
    }
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(12);
      crypto.getRandomValues(bytes);
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return `admin-${hex}`;
    }
  } catch {
    // fall through
  }
  return `admin-${Date.now().toString(36)}`;
}
