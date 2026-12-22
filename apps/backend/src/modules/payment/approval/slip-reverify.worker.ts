// SSOT Phase 153 §4.2/§10 — Silent background re-verification worker.
// Canonical: apps/backend/src/modules/payment/approval/slip-reverify.worker.ts
// Grace approvals unlock the buyer immediately; this worker re-checks them
// against the primary API when quota returns and flags mismatches for finance.
import { Injectable } from '@nestjs/common';
import type { PrimarySlipPort } from './hybrid-slip-router.service';

export interface ReverifyQueueRow {
  id: string;
  verificationId: string;
  orderId: string;
  attempts: number;
}

export interface ReverifyQueuePort {
  findMany(args: unknown): Promise<ReverifyQueueRow[]>;
  update(args: unknown): Promise<unknown>;
}

export interface ReverifyLogRow {
  id: string;
  transRef: string | null;
  slipAmount: unknown;
  rawPayload: unknown;
  reverifyStatus: string;
}

export interface ReverifyLogPort {
  findUnique(args: unknown): Promise<ReverifyLogRow | null>;
  update(args: unknown): Promise<unknown>;
}

export interface ReverifySummary {
  processed: number;
  verified: number;
  mismatch: number;
  retry: number;
}

const MAX_ATTEMPTS = 5;
const RETRY_BASE_MS = 5 * 60_000;

function numeric(value: unknown): number {
  if (typeof value === 'number') return value;
  if (value !== null && typeof value === 'object' && 'toNumber' in value) {
    try {
      return (value as { toNumber(): number }).toNumber();
    } catch {
      return 0;
    }
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function imageUrlOf(rawPayload: unknown): string | null {
  if (rawPayload === null || typeof rawPayload !== 'object') return null;
  const url = (rawPayload as { imageUrl?: unknown }).imageUrl;
  return typeof url === 'string' && url.startsWith('http') ? url : null;
}

@Injectable()
export class SlipReverifyWorker {
  constructor(
    private readonly queue: ReverifyQueuePort,
    private readonly logs: ReverifyLogPort,
    private readonly primary: PrimarySlipPort,
  ) {}

  async runOnce(limit = 20, now = new Date()): Promise<ReverifySummary> {
    const rows = await this.queue.findMany({
      where: {
        status: { in: ['PENDING', 'RETRY'] },
        OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: now } }],
      },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });
    const summary: ReverifySummary = { processed: 0, verified: 0, mismatch: 0, retry: 0 };
    for (const row of rows) {
      summary.processed++;
      const log = await this.logs.findUnique({ where: { id: row.verificationId } });
      const imageUrl = imageUrlOf(log?.rawPayload);
      if (!log || !imageUrl) {
        await this.finish(row, log?.id ?? null, 'MISMATCH');
        summary.mismatch++;
        continue;
      }
      try {
        const slip = await this.primary.verify(imageUrl);
        const transRefMatches = !log.transRef || log.transRef === slip.transRef;
        const amountMatches = Math.abs(numeric(log.slipAmount) - slip.amount) <= 0.01;
        const status = transRefMatches && amountMatches ? 'VERIFIED' : 'MISMATCH';
        await this.finish(row, log.id, status);
        if (status === 'VERIFIED') summary.verified++;
        else summary.mismatch++;
      } catch {
        const attempts = row.attempts + 1;
        if (attempts >= MAX_ATTEMPTS) {
          await this.finish(row, log.id, 'MISMATCH');
          summary.mismatch++;
        } else {
          await this.queue.update({
            where: { id: row.id },
            data: {
              status: 'RETRY',
              attempts,
              nextRetryAt: new Date(now.getTime() + RETRY_BASE_MS * attempts),
            },
          });
          summary.retry++;
        }
      }
    }
    return summary;
  }

  private async finish(row: ReverifyQueueRow, logId: string | null, status: 'VERIFIED' | 'MISMATCH'): Promise<void> {
    await this.queue.update({
      where: { id: row.id },
      data: { status: 'RESOLVED', resolvedAt: new Date() },
    });
    if (logId) {
      await this.logs.update({ where: { id: logId }, data: { reverifyStatus: status } });
    }
  }
}
