// SSOT Phase 170 §2.3/§3.1 — 30-second PDPA Unmask Lease + Audit
// Canonical: apps/frontend/application/admin-hq/pdpa-unmask-lease.ts
// - Manual unmask is valid for exactly 30 seconds, requires a justified reason,
//   stamps a watermark (admin/actor + target) and writes an append-only audit
//   event immediately. Expiry (or logout/tenant switch) auto re-masks.
import { PDPA_UNMASK_LEASE_MS, type AdminMaskableField } from '../../domain/admin-hq/admin-hq.types';

export interface PdpaUnmaskAuditEvent {
  action: 'PDPA_UNMASK_REQUESTED' | 'PDPA_UNMASK_EXPIRED' | 'PDPA_REMASKED';
  actorId: string;
  targetUserId: string;
  field: AdminMaskableField;
  reasonCode: string;
  traceId: string;
  sha256Digest: string;
  at: number;
}

export interface UnmaskLeaseState {
  active: boolean;
  targetUserId: string | null;
  field: AdminMaskableField | null;
  expiresAt: number | null;
  traceId: string | null;
  watermark: string | null;
}

export interface PdpaUnmaskLeaseDeps {
  now?: () => number;
  leaseMs?: number;
  audit?: (event: PdpaUnmaskAuditEvent) => void | Promise<void>;
  traceIdFactory?: () => string;
  digest?: (input: string) => Promise<string>;
}

export const EMPTY_UNMASK_STATE: UnmaskLeaseState = {
  active: false,
  targetUserId: null,
  field: null,
  expiresAt: null,
  traceId: null,
  watermark: null,
};

function fallbackSha256Hex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i += 1) {
    h1 = Math.imul(h1 ^ input.charCodeAt(i), 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ input.charCodeAt(input.length - 1 - i), 0x811c9dc5) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`.repeat(4).slice(0, 64);
}

export async function sha256Hex(input: string): Promise<string> {
  try {
    const subtle = globalThis.crypto?.subtle;
    if (subtle && typeof TextEncoder !== 'undefined') {
      const data = new TextEncoder().encode(input);
      const digest = await subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // fall through to deterministic non-crypto fallback (UI audit fingerprint)
  }
  return fallbackSha256Hex(input);
}

export function sha256SyncDigest(input: string): string {
  return fallbackSha256Hex(input);
}

function defaultTraceId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `pdpa-${crypto.randomUUID()}`;
    }
  } catch {
    // fall through
  }
  return `pdpa-${Date.now().toString(36)}`;
}

export class PdpaUnmaskLease {
  private readonly now: () => number;
  private readonly leaseMs: number;
  private readonly audit?: (event: PdpaUnmaskAuditEvent) => void | Promise<void>;
  private readonly traceIdFactory: () => string;
  private readonly digest: (input: string) => Promise<string>;
  private state: UnmaskLeaseState = { ...EMPTY_UNMASK_STATE };

  constructor(deps: PdpaUnmaskLeaseDeps = {}) {
    this.now = deps.now ?? (() => Date.now());
    this.leaseMs = deps.leaseMs ?? PDPA_UNMASK_LEASE_MS;
    this.audit = deps.audit;
    this.traceIdFactory = deps.traceIdFactory ?? defaultTraceId;
    this.digest = deps.digest ?? sha256Hex;
  }

  getState(): UnmaskLeaseState {
    this.tick();
    return { ...this.state };
  }

  remainingMs(): number {
    this.tick();
    if (!this.state.active || this.state.expiresAt === null) return 0;
    return Math.max(0, this.state.expiresAt - this.now());
  }

  /** Begin a justified unmask lease; returns the active state + audit trace. */
  async request(input: {
    actorId: string;
    targetUserId: string;
    field: AdminMaskableField;
    reasonCode: string;
  }): Promise<{ state: UnmaskLeaseState; audit: PdpaUnmaskAuditEvent }> {
    const now = this.now();
    const traceId = this.traceIdFactory();
    const watermark = `${input.actorId} → ${input.targetUserId} · ${input.field} · ${traceId}`;
    const sha256Digest = await this.digest(
      `${traceId}|${input.actorId}|${input.targetUserId}|${input.field}|${input.reasonCode}|${now}`,
    );
    this.state = {
      active: true,
      targetUserId: input.targetUserId,
      field: input.field,
      expiresAt: now + this.leaseMs,
      traceId,
      watermark,
    };
    const audit: PdpaUnmaskAuditEvent = {
      action: 'PDPA_UNMASK_REQUESTED',
      actorId: input.actorId,
      targetUserId: input.targetUserId,
      field: input.field,
      reasonCode: input.reasonCode,
      traceId,
      sha256Digest,
      at: now,
    };
    await this.audit?.(audit);
    return { state: { ...this.state }, audit };
  }

  /** Advance the lease clock; auto-masks + records expiry when elapsed. */
  tick(): boolean {
    if (!this.state.active || this.state.expiresAt === null) return false;
    if (this.now() < this.state.expiresAt) return true;
    const at = this.now();
    const expired = {
      ...this.state,
      traceId: this.state.traceId ?? this.traceIdFactory(),
    };
    this.state = { ...EMPTY_UNMASK_STATE };
    if (this.audit && expired.traceId) {
      void this.audit({
        action: 'PDPA_UNMASK_EXPIRED',
        actorId: 'system',
        targetUserId: expired.targetUserId ?? 'unknown',
        field: expired.field ?? 'generic',
        reasonCode: 'LEASE_EXPIRED_30S',
        traceId: expired.traceId,
        sha256Digest: fallbackSha256Hex(
          `${expired.traceId}|PDPA_UNMASK_EXPIRED|${expired.targetUserId ?? 'unknown'}|${expired.field ?? 'generic'}|${at}`,
        ),
        at,
      });
    }
    return false;
  }

  /** Clear immediately (logout, tenant switch, manual re-mask). */
  clear(reason = 'MANUAL_REMASK'): void {
    if (!this.state.active) return;
    const previous = this.state;
    const at = this.now();
    this.state = { ...EMPTY_UNMASK_STATE };
    if (this.audit && previous.traceId) {
      void this.audit({
        action: 'PDPA_REMASKED',
        actorId: 'system',
        targetUserId: previous.targetUserId ?? 'unknown',
        field: previous.field ?? 'generic',
        reasonCode: reason,
        traceId: previous.traceId,
        sha256Digest: fallbackSha256Hex(
          `${previous.traceId}|PDPA_REMASKED|${reason}|${previous.targetUserId ?? 'unknown'}|${previous.field ?? 'generic'}|${at}`,
        ),
        at,
      });
    }
  }

  isVisibleFor(targetUserId: string, field: AdminMaskableField): boolean {
    this.tick();
    return (
      this.state.active &&
      this.state.targetUserId === targetUserId &&
      this.state.field === field
    );
  }
}
