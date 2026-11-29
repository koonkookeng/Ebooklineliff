// SSOT Phase 118 Task 4 §8.1 — R2 WORM vault adapter (batch NDJSON sink)
// Canonical: apps/backend/src/modules/audit-log/infrastructure/r2-worm-vault.adapter.ts
// (legacy src/backend/modules/audit-log/infrastructure/r2-worm-vault.adapter.ts)
// - Serializes a block window to NDJSON and sinks it via R2StorageService
//   (zero egress) under audit-worm/YYYY/MM/<head-seq>.ndjson. Object-Lock
//   Compliance (7y) is bucket policy owned by infra — the adapter records
//   the retention tag alongside the key (documented, asserted in tests).
// - Best-effort: vault failures never break the DB commit (sync state stays
//   behind → next sweep retries). Zero new deps.
import { Injectable, Logger } from '@nestjs/common';
import { AUDIT_WORM_BATCH_SIZE, AUDIT_WORM_RETENTION_DAYS, auditVaultKey } from '@repo/shared';
import { R2StorageService } from '../../../infra/cloudflare/r2-storage.service';
import { R2WormVaultService } from '../../../infra/cloudflare/r2-worm-vault.service';

export interface WormBatchResult {
  r2ObjectKey: string;
  blocks: number;
  retentionDays: number;
  eTag: string;
}

@Injectable()
export class R2WormVaultAdapter {
  private readonly logger = new Logger(R2WormVaultAdapter.name);

  constructor(private readonly r2: R2StorageService | R2WormVaultService) {}

  batchKey(headSequence: number | bigint, at: Date | string): string {
    void AUDIT_WORM_BATCH_SIZE;
    return auditVaultKey(headSequence, at);
  }

  toNdjson(blocks: Array<Record<string, unknown>>): string {
    return blocks.map((b) => JSON.stringify(b)).join('\n');
  }

  async sinkBatch(blocks: Array<Record<string, unknown>>, headSequence: number | bigint, at: Date | string): Promise<WormBatchResult | null> {
    if (blocks.length === 0) return null;
    const key = this.batchKey(headSequence, at);
    try {
      // Prefer the registered WORM vault service; a bare R2 client (tests /
      // legacy wiring) still works through the direct put path.
      const stream = (this.r2 as R2WormVaultService).streamWindow;
      if (typeof stream === 'function') {
        const sunk = await stream.call(this.r2, blocks, headSequence, at);
        return { r2ObjectKey: sunk.r2ObjectKey, blocks: sunk.blocks, retentionDays: sunk.retentionDays, eTag: sunk.eTag };
      }
      const { eTag } = await (this.r2 as R2StorageService).putObjectBuffer(key, Buffer.from(this.toNdjson(blocks), 'utf8'), 'application/x-ndjson');
      return { r2ObjectKey: key, blocks: blocks.length, retentionDays: AUDIT_WORM_RETENTION_DAYS, eTag };
    } catch (err) {
      this.logger.warn(`WORM sink failed for ${key}: ${(err as Error).message}`);
      return null;
    }
  }
}
