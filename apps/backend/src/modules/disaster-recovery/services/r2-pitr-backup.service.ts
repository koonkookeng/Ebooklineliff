// SSOT Phase 127 §8.2 — R2 PITR backup service (WAL archive every 60s, RPO < 1 min)
// Canonical: apps/backend/src/modules/disaster-recovery/services/r2-pitr-backup.service.ts
// (legacy src/backend/modules/disaster-recovery/services/r2-pitr-backup.service.ts)
// - archiveWal() checksums the WAL payload (SHA-256), uploads it to the R2
//   vault (zero-egress), and ledgers a DisasterRecoverySnapshot row so the
//   verifier job can prove restorability. Pure snapshotPath exported.
// - Ports-based (tsx-importable); R2StorageService.putObjectBuffer is the
//   production vault port. Zero new deps.
// - Ledger durability: a create() failure is retried with bounded backoff, then
//   parked on a pending-ledger queue that is drained by the next archive beat
//   using the SAME snapshotId (no fresh UUID each beat / no orphaned R2 object).
import { Injectable, Optional } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { WAL_ARCHIVE_SEC } from '@repo/shared';

export interface PitrVaultPort {
  putObjectBuffer(objectKey: string, body: Buffer, contentType: string): Promise<{ eTag: string }>;
  getObjectBuffer?(objectKey: string): Promise<Buffer>;
}

export interface PitrDbPort {
  disasterRecoverySnapshot: {
    create(args: { data: Record<string, unknown> }): Promise<unknown>;
    findMany?(args: Record<string, unknown>): Promise<Array<Record<string, unknown>>>;
    update?(args: Record<string, unknown>): Promise<unknown>;
  };
}

export function snapshotPath(node: string, kind: 'FULL' | 'WAL_LOG' | 'INCREMENTAL', at = new Date()): string {
  const day = at.toISOString().slice(0, 10);
  const stamp = at.toISOString().replace(/[:.]/g, '-');
  return `dr-vault/${node}/${day}/${kind.toLowerCase()}-${stamp}.wal`;
}

export function sha256hex(body: Buffer): string {
  return createHash('sha256').update(body).digest('hex');
}

const LEDGER_MAX_ATTEMPTS = 3;
const LEDGER_BACKOFF_MS = [10, 25, 50];

interface PendingLedgerRow {
  snapshotId: string;
  data: Record<string, unknown>;
}

@Injectable()
export class R2PitrBackupService {
  /** Failed ledger rows keep their original snapshotId across beats. */
  private readonly pendingLedger: PendingLedgerRow[] = [];

  constructor(
    private readonly vault: PitrVaultPort,
    private readonly db: PitrDbPort,
    @Optional() private readonly nodeName = 'db-primary',
  ) {}

  async archiveWal(walPayload: Buffer, kind: 'FULL' | 'WAL_LOG' | 'INCREMENTAL' = 'WAL_LOG'): Promise<{ snapshotId: string; r2Path: string; bytes: number; sha256: string }> {
    await this.drainPendingLedger();
    const snapshotId = randomUUID();
    const r2Path = snapshotPath(this.nodeName, kind);
    const sha256 = sha256hex(walPayload);
    await this.vault.putObjectBuffer(r2Path, walPayload, 'application/octet-stream');
    const data: Record<string, unknown> = {
      snapshotId,
      backupType: kind,
      r2StoragePath: r2Path,
      fileSizeBytes: BigInt(walPayload.byteLength),
      checksumSha256: sha256,
    };
    if (!(await this.writeLedger(data))) {
      // Vault object is durable but the ledger is not: park this exact row for
      // the next beat instead of losing it (or minting a second snapshotId).
      this.pendingLedger.push({ snapshotId, data });
    }
    return { snapshotId, r2Path, bytes: walPayload.byteLength, sha256 };
  }

  /** Bounded retry with backoff; true when the ledger row is durable. */
  private async writeLedger(data: Record<string, unknown>): Promise<boolean> {
    for (let attempt = 0; attempt < LEDGER_MAX_ATTEMPTS; attempt++) {
      try {
        await this.db.disasterRecoverySnapshot.create({ data });
        return true;
      } catch {
        if (attempt < LEDGER_MAX_ATTEMPTS - 1) {
          await new Promise<void>((resolve) => setTimeout(resolve, LEDGER_BACKOFF_MS[attempt]));
        }
      }
    }
    return false;
  }

  /** Drain oldest-first; stop at the first still-failing row (FIFO ordering). */
  private async drainPendingLedger(): Promise<void> {
    while (this.pendingLedger.length > 0) {
      const head = this.pendingLedger[0];
      if (!(await this.writeLedger(head.data))) return;
      this.pendingLedger.shift();
    }
  }
}

/** Compat alias for the scaffold stub name (no behavior change). */
export const R2PitrBackupServiceService = R2PitrBackupService;

export { WAL_ARCHIVE_SEC };
