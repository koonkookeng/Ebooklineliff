// SSOT Phase 145 §10-11 — audit chain drill contracts (canonical hashing,
// persisted timestamp, drill safety, evidence, runbook wiring, memory).
// Run: npx tsx scripts/test-phase145-contracts.ts (loop 3x before mark complete per skill.md)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { auditBlockHash } from '../packages/shared/src/schemas/audit-log.schema';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}

const read = (p: string): string => readFileSync(p, 'utf8');
const DRILL = 'scripts/ops/audit-chain-drill.ts';
const REPORT = 'docs/audit-chain-drill-2026-12-22.md';

const base = {
  sequenceNumber: 0,
  actorId: 'drill-admin',
  actionName: 'DRILL_EVENT_ONE',
  previousHash: '0'.repeat(64),
  timestamp: '2026-12-22T00:00:00.000Z',
};

// ---------- 1. Canonical (key-order independent) hashing ----------
function sectionCanonical(): void {
  const a = auditBlockHash({ ...base, payloadBefore: null, payloadAfter: { action: 'x', at: 1 } });
  const b = auditBlockHash({ ...base, payloadBefore: null, payloadAfter: { at: 1, action: 'x' } });
  assert.equal(a, b, 'key order must not change the hash (JSONB reorders keys)');
  const nestedA = auditBlockHash({ ...base, payloadBefore: { z: [{ b: 2, a: 1 }] }, payloadAfter: null });
  const nestedB = auditBlockHash({ ...base, payloadBefore: { z: [{ a: 1, b: 2 }] }, payloadAfter: null });
  assert.equal(nestedA, nestedB, 'nested objects/arrays must be canonical too');
  // Top-level null keeps the legacy "{}" form.
  assert.equal(
    auditBlockHash({ ...base, payloadBefore: null, payloadAfter: null }),
    auditBlockHash({ ...base, payloadBefore: {}, payloadAfter: {} }),
  );
  // Distinct payloads still differ.
  assert.notEqual(
    auditBlockHash({ ...base, payloadBefore: null, payloadAfter: { n: 1 } }),
    auditBlockHash({ ...base, payloadBefore: null, payloadAfter: { n: 2 } }),
  );
  // Array order is significant.
  assert.notEqual(
    auditBlockHash({ ...base, payloadBefore: null, payloadAfter: [1, 2] }),
    auditBlockHash({ ...base, payloadBefore: null, payloadAfter: [2, 1] }),
  );
  ok('Canonical hash: key-order independent (nested), array order significant, null legacy form');
}

// ---------- 2. Append persists the hashed timestamp ----------
function sectionTimestamp(): void {
  const service = read('apps/backend/src/modules/audit-log/application/audit-log.service.ts');
  assert.ok(service.includes('const timestamp = new Date().toISOString()'));
  assert.ok(service.includes('createdAt: new Date(timestamp)'), 'the hashed timestamp must be persisted');
  ok('Timestamp: append persists the exact createdAt used in the hash');
}

// ---------- 3. Drill safety ----------
function sectionSafety(): void {
  const drill = read(DRILL);
  assert.ok(drill.includes('TRUNCATE TABLE "AuditLog"'));
  assert.ok(drill.includes('DATABASE_URL is required'));
  assert.ok(drill.includes('Refusing to truncate a non-drill database'));
  assert.ok(drill.includes('DRILL_ALLOW_MAIN_DB'), 'override must be explicit');
  assert.ok(drill.indexOf('Refusing to truncate') < drill.indexOf('TRUNCATE TABLE'), 'guard must run before the truncate');
  assert.ok(!/192\.168\.|api\.omnichannel/.test(drill), 'drill must not hardcode production hosts');
  ok('Safety: scratch-DB guard runs before the truncate, explicit override only');
}

// ---------- 4. Evidence ----------
function sectionEvidence(): void {
  const report = read(REPORT);
  for (const marker of [
    'clean verify: valid=true checked=3',
    'tampered verify: valid=false brokenAt=1 flagged=1',
    'PASS: append -> verify -> tamper -> detected',
    'Unpersisted hash timestamp',
    'Key-order-dependent hash',
    'Not covered',
  ]) {
    assert.ok(report.includes(marker), `report missing: ${marker}`);
  }
  ok('Evidence: real run output recorded, both fixed bugs documented, gaps listed');
}

// ---------- 5. Runbook wiring ----------
function sectionRunbook(): void {
  const runbook = read('docs/operations-runbook.md');
  assert.ok(runbook.includes(DRILL), 'runbook must reference the audit drill');
  assert.ok(runbook.includes(REPORT), 'runbook must link the audit evidence');
  ok('Runbook: §5.8/§10 reference the audit drill and its report');
}

// ---------- 6. Memory ----------
function sectionMemory(): void {
  assert.ok(read('memory.md').includes('Phase 145'));
  ok('Memory: Phase 145 recorded');
}

function main(): void {
  sectionCanonical();
  sectionTimestamp();
  sectionSafety();
  sectionEvidence();
  sectionRunbook();
  sectionMemory();
}

try {
  main();
  console.log(`\nPhase145 contracts: ${passed} checks passed`);
} catch (e) {
  console.error(e);
  process.exit(1);
}
