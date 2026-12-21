// SSOT Phase 142 §10-11 — DB restore drill contracts (script discipline,
// runbook/report wiring, measured evidence within budget).
// Run: npx tsx scripts/test-phase142-contracts.ts (loop 3x before mark complete per skill.md)
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}

const read = (p: string): string => readFileSync(p, 'utf8');
const DRILL = 'scripts/ops/db-restore-drill.sh';
const REPORT = 'docs/dr-drill-2026-12-22.md';

// ---------- 1. Script discipline ----------
function sectionScript(): void {
  execFileSync('bash', ['-n', DRILL], { stdio: 'pipe' });
  const src = read(DRILL);
  assert.ok(src.startsWith('#!/usr/bin/env bash'));
  assert.ok(src.includes('set -euo pipefail'));
  for (const required of [
    'SOURCE_CONTAINER:?',
    'SOURCE_DB:?',
    'SOURCE_USER:?',
    'SOURCE_PASSWORD:?',
  ]) {
    assert.ok(src.includes(required), `drill must fail closed on ${required}`);
  }
  assert.ok(src.includes('trap cleanup EXIT'), 'restore container must be cleaned up');
  assert.ok(src.includes('KEEP_RESTORE'), 'cleanup must be opt-out only');
  assert.ok(src.includes('pg_dump') && src.includes('pg_restore') && src.includes('pg_isready'));
  assert.ok(src.includes('fingerprint'), 'drill must verify data, not only exit codes');
  const secretEcho = /echo[^\n]*\$\{?(SOURCE_PASSWORD|PGPASSWORD)/;
  assert.ok(!secretEcho.test(src), 'drill must never echo the password');
  ok('Script: bash -n clean, fail-closed env, trap cleanup, dump/restore/fingerprint');
}

// ---------- 2. Report evidence ----------
function sectionReport(): void {
  const report = read(REPORT);
  const match = report.match(/\|\s*\*\*Restore time \(RTO proxy\)\*\*\s*\|\s*\*\*(\d+) s\*\*\s*\|\s*≤ (\d+) s\s*\|\s*✅ PASS/);
  assert.ok(match, 'report must record a measured restore time with PASS verdict');
  const measured = Number(match[1]);
  const target = Number(match[2]);
  assert.ok(measured > 0 && measured <= target, `measured ${measured}s must fit the ${target}s RTO target`);
  for (const marker of ['275 / 275', '64 / 64', 'identical', 'What it does NOT prove']) {
    assert.ok(report.includes(marker), `report missing ${marker}`);
  }
  assert.ok(report.includes('WAL replay'), 'honest gap: PITR/WAL replay not exercised');
  assert.ok(report.includes('Standby promotion'), 'honest gap: failover not exercised');
  ok(`Report: measured RTO ${measured}s <= ${target}s target, data verified, gaps documented`);
}

// ---------- 3. Runbook wiring ----------
function sectionRunbook(): void {
  const runbook = read('docs/operations-runbook.md');
  assert.ok(runbook.includes('scripts/ops/db-restore-drill.sh'), 'runbook must reference the drill');
  assert.ok(runbook.includes('docs/dr-drill-2026-12-22.md'), 'runbook must link the latest drill evidence');
  assert.ok(runbook.includes('109'), 'runbook must quote the measured RTO');
  ok('Runbook: §5.4/§10 link the drill script and the latest measured evidence');
}

// ---------- 4. Source DB parity (drill targets the real SSOT) ----------
function sectionParity(): void {
  const script = read(DRILL);
  assert.ok(script.includes('SOURCE_CONTAINER=ebook-postgres') || script.includes('SOURCE_CONTAINER="${SOURCE_CONTAINER:?'));
  assert.ok(script.includes('pgvector/pgvector:pg16') || script.includes('RESTORE_IMAGE="${RESTORE_IMAGE:-pgvector/pgvector:pg16}"'));
  const prisma = read('packages/db/prisma/schema.prisma');
  assert.ok(prisma.includes('provider   = "postgresql"'));
  ok('Parity: PostgreSQL 16 + pgvector target matches the Prisma datasource');
}

// ---------- 5. Memory ----------
function sectionMemory(): void {
  assert.ok(read('memory.md').includes('Phase 142'));
  ok('Memory: Phase 142 recorded');
}

function main(): void {
  sectionScript();
  sectionReport();
  sectionRunbook();
  sectionParity();
  sectionMemory();
}

try {
  main();
  console.log(`\nPhase142 contracts: ${passed} checks passed`);
} catch (e) {
  console.error(e);
  process.exit(1);
}
