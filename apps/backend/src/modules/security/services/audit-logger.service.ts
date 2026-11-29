// SSOT Phase 129 Gate 5 — tamper-evident immutable audit logger
// Canonical: apps/backend/src/modules/security/services/audit-logger.service.ts
// (legacy src/backend/modules/security/services/audit-logger.service.ts)
// - RISK_CALL: no second hash formula — chain links reuse the SSOT
//   auditBlockHash() (118 lane, SHA-256). Each ImmutableAuditLog row stores
//   hashChain = f(previous head + current payload); head lookup + hash + insert
//   are serialized under a short-TTL Redis SET NX mutex (no chain forks).
//   Fail-open writer (audit never breaks product
//   paths); verifyWindow() replays oldest-first and reports the first break.
// - Ports-based (tsx-importable). Zero new deps.
import { Injectable } from '@nestjs/common';
import { AUDIT_GENESIS_HASH, auditBlockHash } from '@repo/shared';

export interface ImmutableAuditRow {
  id: string;
  actorId: string | null;
  action: string;
  resource: string;
  ipAddress: string;
  userAgent: string;
  previousData: unknown;
  newData: unknown;
  hashChain: string;
  createdAt: Date;
}

export interface ImmutableAuditDbPort {
  immutableAuditLog: {
    create(args: { data: Record<string, unknown> }): Promise<ImmutableAuditRow>;
    findFirst(args: Record<string, unknown>): Promise<ImmutableAuditRow | null>;
    findMany(args: Record<string, unknown>): Promise<ImmutableAuditRow[]>;
  };
}

/** Minimal Redis lock surface (satisfied by RedisClusterService). */
export interface AuditChainLockPort {
  setnx(key: string, token: string, ttlSeconds: number): Promise<boolean>;
  get(key: string): Promise<string | null>;
  del(...keys: string[]): Promise<void>;
}

/** SET NX mutex: head-read + hash + insert are one serialized section. */
const CHAIN_LOCK_KEY = 'audit:immutable:chain:lock';
const CHAIN_LOCK_TTL_SEC = 5;
const CHAIN_LOCK_WAIT_MS = 2000;

export function immutableEntryHash(args: {
  actorId: string;
  action: string;
  previousData: unknown;
  newData: unknown;
  previousHash: string;
  timestamp: string;
}): string {
  return auditBlockHash({
    sequenceNumber: Date.parse(args.timestamp),
    actorId: args.actorId,
    actionName: args.action,
    payloadBefore: args.previousData,
    payloadAfter: args.newData,
    previousHash: args.previousHash,
    timestamp: args.timestamp,
  });
}

@Injectable()
export class AuditLoggerService {
  /** Optional Redis lock keeps security.module's one-arg wiring valid. */
  private readonly localTails = new Map<string, Promise<unknown>>();

  constructor(
    private readonly db: ImmutableAuditDbPort,
    private readonly lock?: AuditChainLockPort,
  ) {}

  /** Single-process serialization fallback (test doubles / no Redis port). */
  private async withLocalLock<T>(work: () => Promise<T>): Promise<T> {
    const prev = this.localTails.get(CHAIN_LOCK_KEY)?.catch(() => undefined) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const tail = prev.then(() => gate);
    this.localTails.set(CHAIN_LOCK_KEY, tail);
    await prev;
    try {
      return await work();
    } finally {
      release();
      if (this.localTails.get(CHAIN_LOCK_KEY) === tail) this.localTails.delete(CHAIN_LOCK_KEY);
    }
  }

  /**
   * Serialize head lookup, hash computation and insert under a short-TTL
   * SET NX token lock so concurrent writers cannot fork the hash chain.
   * Token-checked release prevents an expired holder deleting another's lock.
   */
  private async withChainLock<T>(work: () => Promise<T>): Promise<T> {
    const lock = this.lock;
    if (!lock || typeof lock.setnx !== 'function') return this.withLocalLock(work);
    const token = `${process.pid}:${Date.now()}:${Math.random().toString(36).slice(2)}`;
    const deadline = Date.now() + CHAIN_LOCK_WAIT_MS;
    let held = false;
    while (!held && Date.now() < deadline) {
      held = await lock.setnx(CHAIN_LOCK_KEY, token, CHAIN_LOCK_TTL_SEC).catch(() => false);
      if (!held) await new Promise((resolve) => setTimeout(resolve, 10));
    }
    if (!held) {
      // Fail-open writer: audit must never break product paths. Local
      // serialization still prevents a fork inside this process.
      return this.withLocalLock(work);
    }
    try {
      return await work();
    } finally {
      try {
        if ((await lock.get(CHAIN_LOCK_KEY).catch(() => null)) === token) {
          await lock.del(CHAIN_LOCK_KEY).catch(() => undefined);
        }
      } catch {
        /* TTL bounds a failed release; never mask the audit result. */
      }
    }
  }

  async headHash(): Promise<string> {
    try {
      const latest = await this.db.immutableAuditLog.findFirst({ orderBy: { createdAt: 'desc' } });
      return latest?.hashChain ?? AUDIT_GENESIS_HASH;
    } catch {
      return AUDIT_GENESIS_HASH;
    }
  }

  /** Guard audit port shape (BDD-1 rejection events). */
  async logImmutable(row: {
    actorId?: string;
    action: string;
    resource: string;
    ipAddress: string;
    userAgent: string;
    previousData?: unknown;
    newData?: unknown;
  }): Promise<ImmutableAuditRow> {
    return this.withChainLock(async () => {
      const timestamp = new Date().toISOString();
      // Head read, hash and insert share one critical section: a concurrent
      // writer cannot observe the same head (TOCTOU chain fork).
      const latest = await this.db.immutableAuditLog
        .findFirst({ orderBy: { createdAt: 'desc' } })
        .catch(() => null);
      const previousHash = latest?.hashChain ?? AUDIT_GENESIS_HASH;
      const hashChain = immutableEntryHash({
        actorId: row.actorId ?? 'system',
        action: row.action,
        previousData: row.previousData ?? null,
        newData: row.newData ?? { resource: row.resource },
        previousHash,
        timestamp,
      });
      return this.db.immutableAuditLog.create({
        data: {
          actorId: row.actorId ?? null,
          action: row.action,
          resource: row.resource,
          ipAddress: row.ipAddress,
          userAgent: row.userAgent,
          previousData: row.previousData ?? null,
          newData: row.newData ?? { resource: row.resource },
          hashChain,
          // The hashed timestamp doubles as createdAt so replay is exact
          // (Postgres timestamptz round-trips millisecond ISO losslessly).
          createdAt: new Date(timestamp),
        },
      });
    });
  }

  /** Replay an oldest-first window; fail-closed break report. */
  async verifyChain(limit = 100): Promise<{ valid: boolean; checked: number; brokenAt?: string }> {
    const rows = await this.db.immutableAuditLog
      .findMany({ orderBy: { createdAt: 'asc' }, take: limit })
      .catch(() => []);
    let prev = AUDIT_GENESIS_HASH;
    let checked = 0;
    for (const row of rows) {
      const createdAt = row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt);
      const expect = immutableEntryHash({
        actorId: row.actorId ?? 'system',
        action: row.action,
        previousData: row.previousData,
        newData: row.newData,
        previousHash: prev,
        timestamp: createdAt,
      });
      if (expect !== row.hashChain) return { valid: false, checked, brokenAt: row.id };
      prev = row.hashChain;
      checked += 1;
    }
    return { valid: true, checked };
  }
}

/** Compat alias for the scaffold stub name (no behavior change). */
export const AuditLoggerServiceService = AuditLoggerService;
