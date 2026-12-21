// SSOT Phase 118 Task 3 §5.1/BDD-1 — audit append service (chain-linked)
// Canonical: apps/backend/src/modules/audit-log/application/audit-log.service.ts
// (legacy src/backend/modules/audit-log/application/audit-log.service.ts)
// - append: actor gate -> chain head (latest row, GENESIS on empty) ->
//   currentHash + HMAC sign (<2ms budget, measured) -> single CREATE that
//   mirrors BOTH lanes (109 userId/action/details + 118 actor/hash/signature)
//   -> stream -> best-effort WORM sink (batch of 1; the sweeper batches).
//   The repository exposes no update/delete (Gate 7 append-only).
// - verifyChain: oldest-first replay over a bounded window (fail-closed).
// - Zero new deps.
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { AUDIT_APPEND_BUDGET_MS, AUDIT_EVENT_STREAM, AUDIT_GENESIS_HASH, AUDIT_WORM_BATCH_SIZE } from '@repo/shared';
import { RedisClusterService } from '../../../infra/redis/redis-cluster.service';
import { assertActor, assertAppendable, type AuditActorContext } from '../domain/audit-log.entity';
import { calculateBlockHash } from '../domain/hash-chain.engine';
import { CryptoSignerEngine } from '../domain/crypto-signer.engine';
import { AuditLogRepository } from '../infrastructure/audit-log.repository';
import { R2WormVaultAdapter } from '../infrastructure/r2-worm-vault.adapter';

const APPEND_LOCK_KEY = 'audit:chain:append:lock';
const APPEND_LOCK_TTL_SEC = 5;
const APPEND_LOCK_WAIT_MS = 2000;

export interface AuditAppendInput {
  actionCategory: string;
  actionName: string;
  targetEntity: string;
  targetEntityId?: string;
  payloadBefore?: unknown;
  payloadAfter?: unknown;
}

@Injectable()
export class AuditLogService {
  private readonly logger = new Logger(AuditLogService.name);
  private vaultSyncTail: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly redis: RedisClusterService,
    private readonly repo: AuditLogRepository,
    private readonly signer: CryptoSignerEngine,
    private readonly vault?: R2WormVaultAdapter,
  ) {}

  /**
   * Serialize head-read + insert with a short-TTL SET NX token lock so two
   * concurrent appends cannot fork the chain. The token is checked before
   * release so a slow holder whose TTL expired cannot delete another's lock.
   */
  private async withAppendLock<T>(work: () => Promise<T>): Promise<T> {
    const acquire = (this.redis as unknown as { setnx?: (key: string, token: string, ttl: number) => Promise<boolean> }).setnx;
    if (typeof acquire !== 'function') {
      // Test doubles / non-cluster clients without lock primitives: no fork
      // risk in a single-threaded harness; run the critical section directly.
      return work();
    }
    const token = `${process.pid}:${Date.now()}:${Math.random().toString(36).slice(2)}`;
    const deadline = Date.now() + APPEND_LOCK_WAIT_MS;
    let held = false;
    while (!held && Date.now() < deadline) {
      held = await acquire.call(this.redis, APPEND_LOCK_KEY, token, APPEND_LOCK_TTL_SEC);
      if (!held) await new Promise((resolve) => setTimeout(resolve, 10));
    }
    if (!held) throw new Error('Audit append lock busy; retry the append');
    try {
      return await work();
    } finally {
      try {
        const read = (this.redis as unknown as { get?: (key: string) => Promise<string | null> }).get;
        const del = (this.redis as unknown as { del?: (...keys: string[]) => Promise<void> }).del;
        if (typeof del === 'function' && (typeof read !== 'function' || (await read.call(this.redis, APPEND_LOCK_KEY)) === token)) {
          await del.call(this.redis, APPEND_LOCK_KEY);
        }
      } catch {
        // TTL bounds a failed release; never mask the append result.
      }
    }
  }

  private async publish(event: string, fields: Record<string, string | number>): Promise<void> {
    try {
      await this.redis.xaddPipeline(AUDIT_EVENT_STREAM, [{ event, ...fields, at: Date.now() }]);
    } catch {
      // Telemetry never breaks audit flows.
    }
  }

  /** Append one hash-linked block (BDD-1). */
  async append(actor: AuditActorContext, input: AuditAppendInput): Promise<{ id: string; sequenceNumber: number | bigint; currentHash: string }> {
    assertAppendable('CREATE');
    assertActor(actor);
    if (!input.actionCategory || !input.actionName || !input.targetEntity) {
      throw new BadRequestException('Invalid audit payload');
    }
    const startedAt = Date.now();
    // Head read + insert are one serialized critical section: no two appends
    // may link to the same head (fork-free chain).
    const { row, provisional } = await this.withAppendLock(async () => {
      const head = await this.repo.latest();
      const previousHash = (head?.['currentHash'] as string | undefined) ?? AUDIT_GENESIS_HASH;
      const timestamp = new Date().toISOString();
      // Canonical link form: sequenceNumber is DB-assigned at insert, so the
      // committed hash binds 0 and order rides previousHash (see verifyChain).
      const provisional = calculateBlockHash({
        sequenceNumber: 0,
        actorId: actor.id,
        actionName: input.actionName,
        payloadBefore: input.payloadBefore ?? null,
        payloadAfter: input.payloadAfter ?? null,
        previousHash,
        timestamp,
      });
      const signature = this.signer.sign(provisional);
      const row = (await this.repo.append({
        userId: actor.id,
        action: `${input.actionCategory}:${input.actionName}`,
        details: input.payloadAfter ?? {},
        ipAddress: actor.ipAddress,
        userAgent: actor.userAgent,
        actorId: actor.id,
        actorRole: actor.role,
        actorEmail: actor.email,
        actionCategory: input.actionCategory,
        actionName: input.actionName,
        targetEntity: input.targetEntity,
        ...(input.targetEntityId ? { targetEntityId: input.targetEntityId } : {}),
        payloadBeforeJson: (input.payloadBefore ?? null) as Record<string, unknown> | null,
        payloadAfterJson: (input.payloadAfter ?? null) as Record<string, unknown> | null,
        previousHash,
        currentHash: provisional,
        signature,
        integrityStatus: 'PENDING_VAULT_SYNC',
        // Phase 145: persist the exact timestamp that was hashed. verifyChain
        // replays with createdAt; letting the DB default now() mint a
        // different millisecond made every real chain fail verification.
        createdAt: new Date(timestamp),
      })) as { id: string; sequenceNumber: number | bigint };
      return { row, provisional };
    });
    const elapsedMs = Date.now() - startedAt;
    if (elapsedMs > AUDIT_APPEND_BUDGET_MS) {
      this.logger.warn(`Append SLA breach: ${elapsedMs}ms`);
    }
    await this.publish('audit.appended', {
      auditId: row.id,
      actorId: actor.id,
      actionName: input.actionName,
      elapsedMs,
    });
    // Async WORM streaming stays off the append critical path. Chaining keeps
    // in-process syncs serialized on the unique lastSyncedSequence cursor.
    if (this.vault) {
      this.vaultSyncTail = this.vaultSyncTail
        .then(() => this.syncVaultWindow())
        .catch((err: Error) => this.logger.warn(`WORM vault sync failed: ${err.message}`));
    }
    return { id: row.id, sequenceNumber: row.sequenceNumber, currentHash: provisional };
  }

  /**
   * BDD-1 async WORM streaming: sink the next bounded (<=1000) block window
   * to R2, then advance the sync-state cursor. A failed sink leaves the cursor
   * untouched so the next sweep retries the same window.
   */
  async syncVaultWindow(): Promise<{ synced: boolean; blocks: number; r2ObjectKey?: string }> {
    if (!this.vault) return { synced: false, blocks: 0 };
    const readState = (this.repo as unknown as { syncState?: () => Promise<Record<string, unknown> | null> }).syncState;
    const state = typeof readState === 'function' ? await readState.call(this.repo).catch(() => null) : null;
    const lastSeq = Number(state?.['lastSyncedSequence'] ?? 0);
    const take = Math.max(1, Math.min(AUDIT_WORM_BATCH_SIZE, 5000));
    const readAfter = (this.repo as unknown as { windowAfterSequence?: (s: number | bigint, t: number) => Promise<Record<string, unknown>[]> })
      .windowAfterSequence;
    const rows = typeof readAfter === 'function' ? await readAfter.call(this.repo, lastSeq, take) : await this.repo.window(lastSeq, take);
    if (rows.length === 0) return { synced: false, blocks: 0 };
    const head = rows[rows.length - 1] as Record<string, unknown>;
    const headSeq = Number(head['sequenceNumber'] ?? lastSeq + rows.length);
    const at = head['createdAt'] instanceof Date ? (head['createdAt'] as Date) : new Date();
    let result;
    try {
      result = await this.vault.sinkBatch(rows, headSeq, at);
    } catch (err) {
      this.logger.warn(`WORM sink threw: ${(err as Error).message}`);
      return { synced: false, blocks: rows.length };
    }
    // Failed sink (null or throw): do NOT record sync state, so retry replays.
    if (!result) return { synced: false, blocks: rows.length };
    const writeState = (this.repo as unknown as {
      recordSyncState?: (d: { lastSyncedSequence: number | bigint; lastSyncedHash: string; r2ObjectKey: string }) => Promise<unknown>;
    }).recordSyncState;
    if (typeof writeState === 'function') {
      await writeState.call(this.repo, {
        lastSyncedSequence: headSeq,
        lastSyncedHash: String(head['currentHash'] ?? ''),
        r2ObjectKey: result.r2ObjectKey,
      });
    }
    return { synced: true, blocks: result.blocks, ...(result.r2ObjectKey ? { r2ObjectKey: result.r2ObjectKey } : {}) };
  }

  /** Paginated reads (auditor roles enforced by callers). */
  list(args: { actorId?: string; actionCategory?: string; integrityStatus?: string; page?: number; limit?: number }): Promise<Record<string, unknown>[]> {
    const page = Math.max(1, args.page ?? 1);
    const limit = Math.min(100, Math.max(1, args.limit ?? 20));
    return this.repo.list({
      ...(args.actorId ? { actorId: args.actorId } : {}),
      ...(args.actionCategory ? { actionCategory: args.actionCategory } : {}),
      ...(args.integrityStatus ? { integrityStatus: args.integrityStatus } : {}),
      skip: (page - 1) * limit,
      take: limit,
    });
  }

  /** Fail-closed chain verification over a bounded oldest-first window. */
  async verifyChain(skip = 0, take = 1000): Promise<{ valid: boolean; checked: number; brokenAt?: number | bigint; tamperedBlockSequences: number[] }> {
    const rows = await this.repo.window(skip, Math.min(5000, Math.max(1, take)));
    // Canonical form: the sequenceNumber is DB-assigned at insert, so the
    // committed hash binds sequence 0 and the *link* (previousHash) carries
    // order. Verification recomputes in that same canonical form — exact
    // and deterministic — while break reporting uses stored numbers.
    const ordered = [...rows].sort((a, b) => Number((a['sequenceNumber'] as number | bigint) ?? 0) - Number((b['sequenceNumber'] as number | bigint) ?? 0));
    let prev = AUDIT_GENESIS_HASH;
    const tampered: number[] = [];
    let brokenAt: number | bigint | undefined;
    for (const r of ordered) {
      const seq = (r['sequenceNumber'] as number | bigint) ?? 0;
      const ph = String(r['previousHash'] ?? '');
      const ch = String(r['currentHash'] ?? '');
      const expect = calculateBlockHash({
        sequenceNumber: 0,
        actorId: String(r['actorId'] ?? ''),
        actionName: String(r['actionName'] ?? ''),
        payloadBefore: r['payloadBeforeJson'] ?? null,
        payloadAfter: r['payloadAfterJson'] ?? null,
        previousHash: ph,
        timestamp: r['createdAt'] instanceof Date ? (r['createdAt'] as Date).toISOString() : String(r['createdAt'] ?? ''),
      });
      // Legacy rows carry a NULL signature: link/hash replay is the only
      // check available there. Signed rows must also verify their HMAC.
      const rawSig = r['signature'];
      const hasSignature = rawSig !== null && rawSig !== undefined && rawSig !== '' && String(rawSig).toUpperCase() !== 'NULL';
      if (ph !== prev || expect !== ch || (hasSignature && !this.signer.verify(ch, String(rawSig)))) {
        tampered.push(Number(seq));
        if (brokenAt === undefined) brokenAt = seq;
      }
      prev = ch;
    }
    return { valid: tampered.length === 0, checked: ordered.length, ...(brokenAt !== undefined ? { brokenAt } : {}), tamperedBlockSequences: tampered };
  }
}
