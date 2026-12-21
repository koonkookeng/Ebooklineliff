// SSOT Phase 145 §11.14 item 6 — audit chain drill against real infra
// Canonical: scripts/ops/audit-chain-drill.ts
// - Uses the real PostgreSQL (scratch DB) and Redis container, the real
//   AuditLogService/Repository/CryptoSignerEngine and the real append lock.
// - 1) appends 3 audited events, 2) verifies the chain, 3) tampers a row
//   directly in the DB, 4) proves verifyChain flags the tampered block.
// - The caller owns the scratch database (never point this at production).
import { PrismaClient } from '@prisma/client';
import { RedisClusterService } from '../../apps/backend/src/infra/redis/redis-cluster.service';
import { AuditLogRepository } from '../../apps/backend/src/modules/audit-log/infrastructure/audit-log.repository';
import { AuditLogService } from '../../apps/backend/src/modules/audit-log/application/audit-log.service';
import { CryptoSignerEngine } from '../../apps/backend/src/modules/audit-log/domain/crypto-signer.engine';
import { calculateBlockHash } from '../../apps/backend/src/modules/audit-log/domain/hash-chain.engine';
import { AUDIT_GENESIS_HASH } from '@repo/shared';

const ACTOR = {
  id: 'drill-admin',
  role: 'SUPER_ADMIN',
  email: 'drill@example.com',
  ipAddress: '127.0.0.1',
  userAgent: 'audit-chain-drill',
};

interface AuditRow {
  id: string;
  sequenceNumber: number | bigint;
  currentHash: string;
  payloadAfter: unknown;
}

async function main(): Promise<void> {
  // Safety: this drill TRUNCATEs the audit chain. Only scratch drill databases
  // are allowed unless the operator explicitly overrides.
  const databaseUrl = process.env.DATABASE_URL ?? '';
  if (!databaseUrl) throw new Error('DATABASE_URL is required');
  if (!/drill/i.test(databaseUrl) && process.env.DRILL_ALLOW_MAIN_DB !== '1') {
    throw new Error('Refusing to truncate a non-drill database (set DRILL_ALLOW_MAIN_DB=1 to override)');
  }
  const prisma = new PrismaClient();
  const redis = new RedisClusterService();
  const started = Date.now();
  try {
    // Scratch drill database only: start from an empty audit chain.
    await prisma.$executeRawUnsafe('TRUNCATE TABLE "AuditLog" RESTART IDENTITY CASCADE');
    // The audit row carries a userId FK: the drill actor must exist.
    await prisma.user.upsert({
      where: { id: ACTOR.id },
      update: {},
      create: {
        id: ACTOR.id,
        email: ACTOR.email,
        displayName: 'Audit Drill Admin',
        role: 'SUPER_ADMIN',
      },
    });
    redis.onModuleInit();
    for (let i = 0; i < 50; i++) {
      try {
        await redis.setex('drill:ping', 5, '1');
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 200));
      }
    }

    const repo = new AuditLogRepository(prisma as never);
    const signer = new CryptoSignerEngine('drill-audit-secret-32-characters-min');
    const audit = new AuditLogService(redis, repo, signer);

    const appended: Array<{ id: string; sequenceNumber: number | bigint; currentHash: string }> = [];
    for (const action of ['DRILL_EVENT_ONE', 'DRILL_EVENT_TWO', 'DRILL_EVENT_THREE']) {
      appended.push(
        await audit.append(ACTOR, {
          actionCategory: 'SYSTEM_CONFIGURATION',
          actionName: action,
          targetEntity: 'AuditChainDrill',
          targetEntityId: 'drill-target',
          payloadBefore: null,
          payloadAfter: { action, at: Date.now() },
        }),
      );
    }
    console.log(`[audit-drill] appended ${appended.length} chained events`);

    const clean = await audit.verifyChain(0, 100);
    console.log(`[audit-drill] clean verify: valid=${clean.valid} checked=${clean.checked}`);
    if (!clean.valid) {
      // Diagnostic: which invariant broke (link / hash / signature)?
      const rows = await prisma.auditLog.findMany({ orderBy: { sequenceNumber: 'asc' } });
      let prev = AUDIT_GENESIS_HASH;
      for (const r of rows) {
        const expect = calculateBlockHash({
          sequenceNumber: 0,
          actorId: r.actorId ?? '',
          actionName: r.actionName ?? '',
          payloadBefore: r.payloadBeforeJson ?? null,
          payloadAfter: r.payloadAfterJson ?? null,
          previousHash: r.previousHash ?? '',
          timestamp: r.createdAt.toISOString(),
        });
        console.log(
          `[audit-drill] diag seq=${String(r.sequenceNumber)} link=${r.previousHash === prev} hash=${expect === r.currentHash} sig=${signer.verify(r.currentHash ?? '', r.signature ?? '')} ts=${r.createdAt.toISOString()} cur=${(r.currentHash ?? '').slice(0, 12)} exp=${expect.slice(0, 12)}`,
        );
        prev = r.currentHash ?? '';
      }
      throw new Error('fresh chain must verify');
    }

    // Tamper with the first appended row (drill DB only).
    const first = appended[0];
    await prisma.auditLog.update({
      where: { id: first.id },
      data: { payloadAfterJson: { tampered: true } },
    });
    console.log('[audit-drill] tampered payloadAfter of the first block');

    const tampered = await audit.verifyChain(0, 100);
    console.log(
      `[audit-drill] tampered verify: valid=${tampered.valid} brokenAt=${String(tampered.brokenAt)} flagged=${tampered.tamperedBlockSequences.length}`,
    );
    if (tampered.valid) throw new Error('tampered chain must not verify');
    if (tampered.tamperedBlockSequences.length === 0) throw new Error('tampered block must be flagged');

    const rows = (await prisma.auditLog.findMany({ orderBy: { sequenceNumber: 'asc' } })) as unknown as AuditRow[];
    console.log(`[audit-drill] rows=${rows.length} elapsedMs=${Date.now() - started}`);
    console.log('[audit-drill] PASS: append -> verify -> tamper -> detected');
  } finally {
    try {
      await redis.onModuleDestroy();
    } catch {
      // teardown is best-effort
    }
    await prisma.$disconnect();
  }
}

void main().catch((err: unknown) => {
  console.error('[audit-drill] FAIL:', err instanceof Error ? (process.env.DRILL_DEBUG ? err.stack : err.message) : err);
  process.exit(1);
});
