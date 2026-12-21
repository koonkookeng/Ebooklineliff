// SSOT Phase 137 §10-11 — contract tests (CI quality gate workflow
// structure, single-source pipeline, YAML hygiene, .env.example coherence,
// README/memory records, no deploy/secrets in the gate).
// Run: npx tsx scripts/test-phase137-contracts.ts (loop 3x before mark complete per skill.md)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}

const read = (p: string): string => readFileSync(p, 'utf8');
const WORKFLOW = '.github/workflows/quality-gate.yml';

// ---------- 1. Workflow structure ----------
function sectionWorkflow(): void {
  const yml = read(WORKFLOW);
  assert.ok(yml.startsWith('name: Quality Gate'));
  assert.equal(yml.match(/branches: \[main, master\]/g)?.length, 2, 'push + pull_request branches');
  assert.ok(/^on:\n/m.test(yml) && yml.includes('  push:') && yml.includes('  pull_request:'));
  assert.ok(yml.includes('workflow_dispatch: {}'));
  assert.ok(yml.includes('permissions:\n  contents: read'));
  assert.ok(yml.includes('concurrency:'));
  assert.ok(yml.includes('cancel-in-progress: true'));
  assert.ok(yml.includes('runs-on: ubuntu-latest'));
  assert.ok(yml.includes('timeout-minutes: 30'));
  assert.ok(yml.includes('node-version: 20'));
  assert.ok(yml.includes('version: 9.0.0'));
  assert.ok(yml.includes('cache: pnpm'));
  ok('Workflow: name/triggers/permissions/concurrency/runner/node+pnpm versions');
}

// ---------- 2. Single-source pipeline + no deploy/secrets ----------
function sectionPipeline(): void {
  const yml = read(WORKFLOW);
  const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
  assert.equal(pkg.scripts['verify:all'], 'tsx scripts/verify-all.ts');
  assert.ok(yml.includes('pnpm install --frozen-lockfile'));
  assert.ok(yml.includes('pnpm db:generate'));
  assert.ok(yml.includes('pnpm verify:all'));
  const runLines = yml.split('\n').filter((l) => l.trim().startsWith('- run:') || l.trim().startsWith('run:'));
  assert.equal(runLines.length, 4, 'exactly install + generate + verify:all + e2e spec listing');
  assert.ok(!yml.includes('secrets.'), 'quality gate must not consume secrets');
  for (const forbidden of ['wrangler', 'pages deploy', 'docker push', 'kubectl', 'terraform apply']) {
    assert.ok(!yml.includes(forbidden), `quality gate must not deploy (${forbidden})`);
  }
  assert.ok(!yml.includes('pnpm add'), 'no ad-hoc dependency installs in CI');
  ok('Pipeline: install -> db:generate -> verify:all only, no secrets/deploy');
}

// ---------- 3. YAML hygiene ----------
function sectionYamlHygiene(): void {
  const yml = read(WORKFLOW);
  assert.ok(!yml.includes('\t'), 'YAML must not contain tabs');
  const stepLines = yml.split('\n').filter((l) => /^\s+- (uses|run):/.test(l));
  assert.equal(stepLines.length, 7, 'checkout + pnpm + node + 4 run steps');
  assert.deepEqual(
    stepLines.map((l) => l.trim().split(':')[0]),
    ['- uses', '- uses', '- uses', '- run', '- run', '- run', '- run'],
  );
  ok('YAML: no tabs, 7 well-formed steps (3 actions + 4 commands)');
}

// ---------- 4. .env.example coherence ----------
function sectionEnvExample(): void {
  const example = read('.env.example');
  const values = new Map<string, string>();
  for (const line of example.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
    const i = trimmed.indexOf('=');
    values.set(trimmed.slice(0, i), trimmed.slice(i + 1).replace(/^"|"$/g, ''));
  }
  const dbUrl = values.get('DATABASE_URL');
  const pgPassword = values.get('POSTGRES_PASSWORD');
  assert.ok(dbUrl && pgPassword);
  assert.equal(new URL(dbUrl).password, pgPassword, 'DATABASE_URL password must match POSTGRES_PASSWORD');
  assert.equal(new URL(dbUrl).username, values.get('POSTGRES_USER'));
  const lines = example.split('\n');
  const redisIdx = lines.findIndex((l) => l.startsWith('REDIS_CLUSTER_NODES='));
  assert.ok(redisIdx > 0);
  assert.ok(lines[redisIdx - 1].trim().startsWith('#'), 'REDIS_CLUSTER_NODES must be documented');
  ok('Env example: DATABASE_URL credentials match POSTGRES_* defaults + Redis note');
}

// ---------- 5. README + memory ----------
function sectionDocs(): void {
  const readme = read('README.md');
  assert.ok(!readme.includes('**ยังเหลือ:** `DATABASE_URL`'));
  assert.ok(readme.includes('`DATABASE_URL` ใช้รหัสเดียวกับ default `POSTGRES_PASSWORD` แล้ว'));
  assert.ok(readme.includes('CI quality gate'));
  assert.ok(readme.includes('quality-gate.yml'));
  const memory = read('memory.md');
  assert.ok(memory.includes('Phase 137'));
  ok('Docs: README §11.13/§11.14 updated + memory.md records Phase 137');
}

// ---------- 6. Phase 136 pipeline untouched ----------
function sectionRegression(): void {
  const verify = read('scripts/verify-all.ts');
  assert.ok(verify.includes('export function buildSteps'));
  assert.ok(verify.includes('export function summarize'));
  const test136 = read('scripts/test-phase136-contracts.ts');
  assert.ok(test136.includes('verify-all'));
  ok('Regression: Phase 136 verify-all contract intact');
}

function main(): void {
  sectionWorkflow();
  sectionPipeline();
  sectionYamlHygiene();
  sectionEnvExample();
  sectionDocs();
  sectionRegression();
}

try {
  main();
  console.log(`\nPhase137 contracts: ${passed} checks passed`);
} catch (e) {
  console.error(e);
  process.exit(1);
}
