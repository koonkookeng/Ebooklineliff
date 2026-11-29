// SSOT Phase 124 Task 4 §5.1 — slip outbox async worker (BDD-2 drain lane)
// Canonical: apps/backend/src/modules/payment/resilience/slip-outbox-worker.service.ts
// (legacy src/backend/modules/payment/resilience/slip-outbox-worker.service.ts)
// - enqueue(): idempotent PENDING row (P2002 → existing row, never a dup).
// - drain(): claims PENDING rows (single-worker claim key), verifies via
//   the EasySlip port, and hands success to the onVerified hook (the
//   012/015 atomic grant lane owns entitlements — this worker never writes
//   money tables directly). Failures back off jittered (1s/2s/4s/8s) and
//   flip FAILED past OUTBOX_MAX_RETRIES. Zero data loss: rows only leave
//   PENDING/PROCESSING via RESOLVED or FAILED.
// - Zero new deps.
import { Injectable, Logger, Optional } from '@nestjs/common';
import {
  OUTBOX_EVENT_STREAM,
  OUTBOX_MAX_RETRIES,
  outboxBackoffMs,
  outboxClaimKey,
  type OutboxPaymentStatus,
} from '@repo/shared';

/** Redis claim TTL (seconds) — a PROCESSING row older than this was stranded. */
const CLAIM_TTL_SEC = 120;
const STALE_PROCESSING_MS = CLAIM_TTL_SEC * 1000;

/**
 * Drain outcome vocabulary: the Prisma OutboxStatus lane resolves rows as
 * RESOLVED while the §3.1 Zod queue vocabulary completes them as
 * COMPLETED (spec dual-vocabulary; both mean drained-success).
 */
export type OutboxDrainStatus = OutboxPaymentStatus | 'RESOLVED';

export interface OutboxRow {
  orderId: string;
  slipImageUrl: string;
  retryCount: number;
  lastError: string | null;
  status: string;
  /** Set by Prisma (@updatedAt); used to detect a stale PROCESSING claim. */
  updatedAt?: Date | string | null;
}

export interface OutboxPrismaPort {
  paymentOutboxQueue: {
    upsert(args: unknown): Promise<OutboxRow>;
    findMany(args: unknown): Promise<OutboxRow[]>;
    update(args: unknown): Promise<OutboxRow>;
    /** Guarded bulk write (Prisma updateMany). Optional for minimal test ports. */
    updateMany?(args: unknown): Promise<{ count: number }>;
  };
}

export interface OutboxLockPort {
  setnx(key: string, value: string, ttlSeconds: number): Promise<boolean>;
  del(...keys: string[]): Promise<void>;
  xaddPipeline?(streamKey: string, batch: Array<Record<string, string | number>>): Promise<void>;
}

export interface OutboxVerifyPort {
  verify(slipUrl: string): Promise<{ transRef: string; amount: number; receiverAccount: string }>;
}

@Injectable()
export class SlipOutboxWorkerService {
  private readonly logger = new Logger(SlipOutboxWorkerService.name);
  /** Grants already applied in this process — a RESOLVED write failure must
   *  not re-run onVerified (which owns entitlement side effects) on re-drain. */
  private readonly verifiedOrders = new Set<string>();

  constructor(
    private readonly prisma: OutboxPrismaPort,
    private readonly locks: OutboxLockPort,
    private readonly easyslip: OutboxVerifyPort,
    @Optional() private readonly onVerified?: (row: OutboxRow, slip: { transRef: string; amount: number; receiverAccount: string }) => Promise<void>,
  ) {}

  /** Idempotent enqueue (duplicate orderId returns the existing row). */
  async enqueue(orderId: string, slipImageUrl: string): Promise<OutboxRow> {
    try {
      const row = await this.prisma.paymentOutboxQueue.upsert({
        where: { orderId },
        create: { orderId, slipImageUrl, status: 'PENDING' },
        // Prisma cannot branch on the current status inside upsert.update;
        // the guarded retryFailed below resurrects FAILED rows atomically.
        update: {},
      });
      if (row?.status === 'FAILED') {
        await this.retryFailed(orderId);
        return { ...row, status: 'PENDING', retryCount: 0, lastError: null };
      }
      return row;
    } catch (err) {
      if (/unique|P2002/i.test((err as Error).message)) {
        const rows = await this.prisma.paymentOutboxQueue.findMany({ where: { orderId } });
        const found = rows[0];
        if (found) {
          if (found.status === 'FAILED') {
            await this.retryFailed(orderId);
            return { ...found, status: 'PENDING', retryCount: 0, lastError: null };
          }
          return found;
        }
      }
      throw err;
    }
  }

  /**
   * Requeue one terminal FAILED row with a single guarded updateMany — no
   * read/modify/write TOCTOU, and a no-op when the row is no longer FAILED.
   */
  async retryFailed(orderId: string): Promise<boolean> {
    const result = await this.prisma.paymentOutboxQueue.updateMany?.({
      where: { orderId, status: 'FAILED' },
      data: { status: 'PENDING', retryCount: 0, lastError: null },
    });
    if (result) return result.count > 0;
    // Minimal ports without bulk writes: status-filtered read + guarded update.
    const rows = await this.prisma.paymentOutboxQueue
      .findMany({ where: { orderId, status: 'FAILED' } })
      .catch(() => []);
    if (!rows[0]) return false;
    await this.prisma.paymentOutboxQueue.update({
      where: { orderId },
      data: { status: 'PENDING', retryCount: 0, lastError: null },
    });
    return true;
  }

  /**
   * Drain PENDING rows (self-healing lane; callers own the cadence). Rows
   * stranded in PROCESSING by a crash/failure are re-claimed back to PENDING
   * once their claim TTL elapsed. Returns per-row outcomes; never throws on
   * row faults.
   */
  async drain(limit = 25): Promise<Array<{ orderId: string; status: OutboxDrainStatus; attempts: number }>> {
    const out: Array<{ orderId: string; status: OutboxDrainStatus; attempts: number }> = [];
    // Re-claim stale PROCESSING rows. updateMany's status+updatedAt guard is
    // atomic: a live worker refreshed updatedAt when it claimed the row, so
    // it is never requeued under a concurrent drain.
    const staleBefore = new Date(Date.now() - STALE_PROCESSING_MS);
    try {
      const reclaimed = await this.prisma.paymentOutboxQueue.updateMany?.({
        where: { status: 'PROCESSING', updatedAt: { lt: staleBefore } },
        data: { status: 'PENDING', lastError: 'reclaimed: claim TTL elapsed' },
      });
      if (reclaimed?.count) this.logger.warn(`Outbox reclaimed ${reclaimed.count} stale PROCESSING row(s)`);
    } catch (err) {
      this.logger.warn(`Outbox stale-claim sweep fail-open: ${(err as Error).message}`);
    }
    let rows: OutboxRow[] = [];
    try {
      rows = await this.prisma.paymentOutboxQueue.findMany({
        where: { status: 'PENDING' },
        orderBy: { createdAt: 'asc' },
        take: limit,
      });
    } catch (err) {
      this.logger.warn(`Outbox drain read fail-open: ${(err as Error).message}`);
      return out;
    }
    for (const row of rows) {
      const claimKey = outboxClaimKey(row.orderId);
      let claimed = false;
      try {
        claimed = await this.locks.setnx(claimKey, 'WORKER', CLAIM_TTL_SEC);
      } catch {
        claimed = false;
      }
      if (!claimed) continue;
      try {
        // Atomic DB status guard: a row already taken/terminal by another
        // worker yields count 0 and is skipped (no TOCTOU, no double grant).
        const guard = await this.prisma.paymentOutboxQueue.updateMany?.({
          where: { orderId: row.orderId, status: 'PENDING' },
          data: { status: 'PROCESSING' },
        });
        if (guard && guard.count !== 1) continue;
        const slip = await this.easyslip.verify(row.slipImageUrl);
        // onVerified owns entitlement side effects: apply it at most once
        // per order even if the RESOLVED write fails and the row is re-driven.
        if (!this.verifiedOrders.has(row.orderId)) {
          await this.onVerified?.(row, slip);
          this.verifiedOrders.add(row.orderId);
        }
        await this.prisma.paymentOutboxQueue.update({
          where: { orderId: row.orderId },
          data: { status: 'RESOLVED', lastError: null },
        });
        await this.locks.xaddPipeline?.(OUTBOX_EVENT_STREAM, [
          { event: 'outbox.resolved', orderId: row.orderId, transRef: slip.transRef, at: Date.now() },
        ]);
        out.push({ orderId: row.orderId, status: 'RESOLVED', attempts: row.retryCount + 1 });
      } catch (err) {
        const attempts = row.retryCount + 1;
        const terminal = attempts >= OUTBOX_MAX_RETRIES;
        try {
          await this.prisma.paymentOutboxQueue.update({
            where: { orderId: row.orderId },
            data: {
              status: terminal ? 'FAILED' : 'PENDING',
              retryCount: attempts,
              lastError: String((err as Error).message).slice(0, 2000),
            },
          });
        } catch {
          // Row state writes are best-effort; the claim TTL bounds rework.
        }
        if (!terminal) {
          const wait = outboxBackoffMs(row.retryCount);
          this.logger.warn(`Outbox retry ${row.orderId} in ~${wait}ms (attempt ${attempts})`);
        }
        out.push({ orderId: row.orderId, status: terminal ? 'FAILED' : 'PENDING', attempts });
      } finally {
        try {
          await this.locks.del(claimKey);
        } catch {
          // Claim TTL bounds orphan claims.
        }
      }
    }
    return out;
  }
}

/** Backward-compat alias for the Phase-000 auto-scaffold name. */
export { SlipOutboxWorkerService as SlipOutboxWorkerServiceService };
