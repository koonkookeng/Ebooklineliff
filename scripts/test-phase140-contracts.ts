// SSOT Phase 140 §10-11 — operations runbook + DR script static verification
// (runbook coverage, referenced assets exist, bash syntax, fail-closed secrets,
// no secret echo, error-code cross-check, docs/memory).
// Run: npx tsx scripts/test-phase140-contracts.ts (loop 3x before mark complete per skill.md)
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}

const read = (p: string): string => readFileSync(p, 'utf8');
const RUNBOOK = 'docs/operations-runbook.md';
const DR_FAILOVER = 'apps/backend/src/infra/scripts/dr-failover.sh';
const BACKUP = 'apps/backend/src/infra/scripts/backup-r2-vault.sh';

// ---------- 1. Runbook coverage ----------
function sectionCoverage(): void {
  const doc = read(RUNBOOK);
  for (const heading of [
    '## 1. Ownership & escalation',
    '## 2. Severity matrix',
    '## 3. Signals & dashboards',
    '## 4. Incident lifecycle',
    '## 5. Playbooks',
    '## 6. Secret rotation',
    '## 7. Error codes quick reference',
    '## 8. Communication templates',
    '## 9. Postmortem template',
    '## 10. Drills & verification',
  ]) {
    assert.ok(doc.includes(heading), `runbook missing: ${heading}`);
  }
  for (const sev of ['SEV1', 'SEV2', 'SEV3', 'SEV4']) assert.ok(doc.includes(sev), `missing ${sev}`);
  for (const playbook of ['5.1 API unavailable', '5.2 Blue/green rollback', '5.3 Database outage', '5.4 PITR restore', '5.5 Redis', '5.6 R2', '5.7 Payment', '5.8 Security incident']) {
    assert.ok(doc.includes(playbook), `missing playbook: ${playbook}`);
  }
  ok('Coverage: 10 sections, SEV1-4, 8 playbooks');
}

// ---------- 2. Referenced assets are real ----------
function sectionReferences(): void {
  const doc = read(RUNBOOK);
  for (const path of [
    DR_FAILOVER,
    BACKUP,
    'apps/backend/src/infra/k8s/backend-deployment.yaml',
    'apps/backend/src/infra/k8s/backend-network-policy.yaml',
    'scripts/test-phase140-contracts.ts',
  ]) {
    assert.ok(doc.includes(path), `runbook must reference ${path}`);
    assert.ok(existsSync(path), `referenced path does not exist: ${path}`);
  }
  for (const signal of ['/api/v1/healthz/live', '/api/v1/healthz/readiness', '/api/v1/health', 'stream:infra-alerts', 'JWT_SECRET_PREV', 'verify:all']) {
    assert.ok(doc.includes(signal), `runbook missing signal: ${signal}`);
  }
  ok('References: every script/manifest/signal in the runbook exists in the repo');
}

// ---------- 3. DR scripts: syntax + shell discipline ----------
function sectionScripts(): void {
  for (const script of [DR_FAILOVER, BACKUP]) {
    execFileSync('bash', ['-n', script], { stdio: 'pipe' }); // throws on syntax error
    const src = read(script);
    assert.ok(src.includes('set -euo pipefail'), `${script} must use set -euo pipefail`);
    assert.ok(src.startsWith('#!/usr/bin/env bash'), `${script} needs a bash shebang`);
  }
  ok('Scripts: bash -n clean + set -euo pipefail on both DR scripts');
}

// ---------- 4. Fail-closed secrets + no secret echo ----------
function sectionSecrets(): void {
  const failover = read(DR_FAILOVER);
  const backup = read(BACKUP);
  assert.ok(failover.includes('PG_REPL_PASSWORD:?'), 'failover must fail closed on the DB password');
  assert.ok(backup.includes('R2_VAULT_BUCKET:?'), 'backup must fail closed on the R2 bucket');
  assert.ok(backup.includes('PGPASSWORD:?'), 'backup must fail closed on PGPASSWORD');
  assert.ok(backup.includes('R2_ENDPOINT_URL:?'), 'backup must fail closed on the R2 endpoint');
  // Secrets travel in env/headers only: never echoed or hardcoded.
  const secretEcho = /echo[^\n]*\$\{?(PGPASSWORD|PG_REPL_PASSWORD|CF_API_TOKEN|CLOUDFLARE_API_TOKEN|LINE_TOKEN|LINE_BOT_CHANNEL_TOKEN|R2_SECRET)/;
  for (const script of [DR_FAILOVER, BACKUP]) {
    assert.ok(!secretEcho.test(read(script)), `${script} must not echo secrets`);
  }
  const hardcoded = /(Bearer\s+[A-Za-z0-9_-]{20,}|password\s*=\s*['"][^'"$]{6,}['"])/;
  for (const script of [DR_FAILOVER, BACKUP]) {
    assert.ok(!hardcoded.test(read(script)), `${script} must not hardcode credentials`);
  }
  ok('Secrets: required values fail closed, no echo, no hardcoded credentials');
}

// ---------- 5. Error-code cross-check (runbook <-> code) ----------
function sectionErrorCodes(): void {
  const doc = read(RUNBOOK);
  const codes = ['EDGE_ORIGIN_UNCONFIGURED', 'EDGE_UPSTREAM_UNAVAILABLE', 'EDGE_UPSTREAM_TIMEOUT', 'SLIP_ALREADY_USED', 'OUT_OF_STOCK', 'PREVIEW_LIMIT_EXCEEDED'];
  for (const code of codes) {
    assert.ok(doc.includes(code), `runbook missing error code ${code}`);
    const found = execFileSync('bash', ['-lc', `grep -rl "${code}" apps/backend/src | head -n 1`], { encoding: 'utf8' }).trim();
    assert.ok(found.length > 0, `error code ${code} is documented but not implemented`);
  }
  ok(`Error codes: ${codes.length} documented codes all exist in the backend`);
}

// ---------- 6. Docs + memory ----------
function sectionDocs(): void {
  const readme = read('README.md');
  assert.ok(readme.includes('docs/operations-runbook.md'));
  assert.ok(readme.includes('Phase 140'));
  const memory = read('memory.md');
  assert.ok(memory.includes('Phase 140'));
  ok('Docs: README §11.14 links the runbook + memory.md records Phase 140');
}

function main(): void {
  sectionCoverage();
  sectionReferences();
  sectionScripts();
  sectionSecrets();
  sectionErrorCodes();
  sectionDocs();
}

try {
  main();
  console.log(`\nPhase140 contracts: ${passed} checks passed`);
} catch (e) {
  console.error(e);
  process.exit(1);
}
