// SSOT Phase 148 §10-11 — R2 signed-URL drill contracts (scheme handling,
// drill discipline, evidence, runbook, memory).
// Run: npx tsx scripts/test-phase148-contracts.ts (loop 3x before mark complete per skill.md)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}

const read = (p: string): string => readFileSync(p, 'utf8');
const DRILL = 'scripts/ops/r2-signed-url-drill.ts';
const REPORT = 'docs/r2-signed-url-drill-2026-12-22.md';
const SERVICE = 'apps/backend/src/infra/cloudflare/r2-storage.service.ts';

// ---------- 1. Presigned URLs keep the endpoint scheme ----------
function sectionScheme(): void {
  const service = read(SERVICE);
  assert.ok(service.includes('private presignHost('));
  assert.ok(service.includes('baseUrl: `${url.protocol}//${url.host}`'));
  assert.ok(!service.includes('return `https://${host}/'), 'no hardcoded https in presigned builders');
  assert.equal((service.match(/\$\{baseUrl\}\/\$\{cfg\.bucket\}/g) ?? []).length, 2, 'both presign builders use baseUrl');
  const endpoint = service.match(/endpointFor\(accountId: string\): string \{[\s\S]*?\n  \}/)?.[0] ?? '';
  assert.ok(endpoint.includes('https://${accountId}.r2.cloudflarestorage.com'), 'production default stays HTTPS');
  ok('Scheme: presigned GET/PUT derive from the endpoint, production default HTTPS');
}

// ---------- 2. Drill discipline ----------
function sectionDrill(): void {
  const drill = read(DRILL);
  for (const guard of ['R2_ENDPOINT is required', 'R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY are required']) {
    assert.ok(drill.includes(guard), `drill must fail closed: ${guard}`);
  }
  assert.ok(drill.includes('putObjectBuffer') && drill.includes('getObjectText'));
  assert.ok(drill.includes('presignedGetUrl') && drill.includes('presignedPutUrl'));
  assert.ok(!/AKIA[0-9A-Z]{16}/.test(drill), 'no hardcoded credentials');
  assert.ok(drill.includes('LINE Login + EasySlip sandbox are not covered'), 'limits must stay explicit');
  ok('Drill: fail-closed env, exercises the real signed + presigned paths, no secrets');
}

// ---------- 3. Evidence ----------
function sectionEvidence(): void {
  const report = read(REPORT);
  for (const marker of [
    'signed PUT/GET ok',
    'presigned GET ok',
    'presigned PUT ok',
    'PASS elapsedMs=157',
    'hardcoded `https://${host}`',
    'Not covered',
    'EasySlip',
  ]) {
    assert.ok(report.includes(marker), `report missing: ${marker}`);
  }
  ok('Evidence: real output recorded, scheme bug documented, external-credential gaps listed');
}

// ---------- 4. Runbook wiring ----------
function sectionRunbook(): void {
  const runbook = read('docs/operations-runbook.md');
  assert.ok(runbook.includes(DRILL), 'runbook must reference the R2 drill');
  assert.ok(runbook.includes(REPORT), 'runbook must link the R2 evidence');
  ok('Runbook: §5.6/§10 reference the R2 drill and its report');
}

// ---------- 5. Memory ----------
function sectionMemory(): void {
  assert.ok(read('memory.md').includes('Phase 148'));
  ok('Memory: Phase 148 recorded');
}

function main(): void {
  sectionScheme();
  sectionDrill();
  sectionEvidence();
  sectionRunbook();
  sectionMemory();
}

try {
  main();
  console.log(`\nPhase148 contracts: ${passed} checks passed`);
} catch (e) {
  console.error(e);
  process.exit(1);
}
