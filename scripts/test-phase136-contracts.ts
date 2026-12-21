// SSOT Phase 136 §10-11 — contract tests (pipeline composition, exhaustive
// run, summary exit codes, real exec runner, wiring, docs/memory).
// Run: npx tsx scripts/test-phase136-contracts.ts (loop 3x before mark complete per skill.md)
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  TSX,
  TSC,
  PRISMA,
  VALIDATE_DATABASE_URL,
  buildSteps,
  contractScripts,
  execRunner,
  runAll,
  summarize,
  type StepResult,
  type VerifyStep,
} from './verify-all';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}

const read = (p: string): string => readFileSync(p, 'utf8');

// ---------- 1. Contract suite discovery ----------
function sectionDiscovery(): void {
  const scripts = contractSuites();
  assert.ok(scripts.length >= 135, `expected >=135 contract suites, got ${scripts.length}`);
  assert.deepEqual(scripts, [...scripts].sort(), 'suites must be sorted');
  assert.ok(scripts.includes('scripts/test-phase001-contracts.ts'));
  assert.ok(scripts.includes('scripts/test-phase003-004-contracts.ts'));
  assert.ok(scripts.includes('scripts/test-phase131-web-auth-contracts.ts'));
  assert.ok(scripts.includes('scripts/test-phase136-contracts.ts'));
  assert.ok(!scripts.some((s) => s.includes('support/')), 'support helpers are not suites');
  for (const script of scripts) assert.ok(existsSync(script), `missing ${script}`);
  ok(`Discovery: ${scripts.length} contract suites sorted, all exist, support excluded`);
}

// Keep the section readable while using the exported function.
function contractSuites(): string[] {
  return contractScripts();
}

// ---------- 2. Deterministic gate composition ----------
function sectionComposition(): void {
  const steps = buildSteps();
  assert.equal(steps.length, 4 + contractSuites().length);
  assert.deepEqual(
    steps.slice(0, 4).map((s) => s.name),
    ['prisma-validate', 'tsc-backend', 'tsc-frontend', 'bundle-guard'],
  );
  const prisma = steps[0];
  assert.deepEqual(prisma.args, [PRISMA, 'validate', '--schema', 'packages/db/prisma/schema.prisma']);
  assert.equal(prisma.env?.DATABASE_URL, VALIDATE_DATABASE_URL);
  assert.deepEqual(steps[1].args, [TSC, '--noEmit', '-p', 'apps/backend/tsconfig.json']);
  assert.deepEqual(steps[2].args, [TSC, '--noEmit', '-p', 'apps/frontend/tsconfig.json']);
  assert.deepEqual(steps[3].args, [TSX, 'scripts/check-bundle-size.ts']);
  const names = steps.map((s) => s.name);
  assert.equal(new Set(names).size, names.length, 'step names must be unique');
  assert.ok(names.includes('test-phase001-contracts'));
  ok('Composition: static gates first, then every suite, unique names');
}

// ---------- 3. Exhaustive run (no fail-fast) ----------
function sectionRunAll(): void {
  const steps: VerifyStep[] = [
    { name: 'a', command: 'x', args: [] },
    { name: 'b', command: 'x', args: [] },
    { name: 'c', command: 'x', args: [] },
  ];
  const seen: string[] = [];
  const results = runAll(steps, (step) => {
    seen.push(step.name);
    if (step.name === 'b') return { status: 'FAIL', output: 'boom', durationMs: 7 };
    return { status: 'PASS', durationMs: 3 };
  });
  assert.deepEqual(seen, ['a', 'b', 'c'], 'must keep going after a failure');
  assert.deepEqual(results.map((r) => r.status), ['PASS', 'FAIL', 'PASS']);
  assert.equal(results[1].output, 'boom');
  assert.equal(results[1].durationMs, 7);
  assert.equal(results[0].durationMs, 3);
  ok('runAll: every gate executed, injected results preserved');
}

// ---------- 4. Summary + exit code ----------
function sectionSummary(): void {
  const base: StepResult = { name: 's', status: 'PASS', durationMs: 1 };
  const allPass = summarize([base, { ...base, name: 't' }]);
  assert.equal(allPass.exitCode, 0);
  assert.equal(allPass.passed, 2);
  assert.equal(allPass.failed, 0);
  assert.ok(allPass.text.includes('Total: 2 | Passed: 2 | Failed: 0'));
  const mixed = summarize([base, { ...base, name: 'broken', status: 'FAIL' }]);
  assert.equal(mixed.exitCode, 1);
  assert.deepEqual(mixed.failedNames, ['broken']);
  assert.ok(mixed.text.includes('Failed gates: broken'));
  assert.equal(summarize([]).exitCode, 0);
  ok('Summary: exit 0 only when every gate passes, failed names reported');
}

// ---------- 5. Real exec runner (fast subprocesses) ----------
function sectionExecRunner(): void {
  const pass = execRunner({ name: 'ok', command: process.execPath, args: ['-e', 'console.log("ok")'] });
  assert.equal(pass.status, 'PASS');
  const fail = execRunner({ name: 'bad', command: process.execPath, args: ['-e', 'console.error("kaboom"); process.exit(3)'] });
  assert.equal(fail.status, 'FAIL');
  assert.ok((fail.output ?? '').includes('kaboom'));
  ok('execRunner: real subprocess pass/fail with captured output tail');
}

// ---------------------------------------------------------------------------
function sectionWiring(): void {
  const src = read('scripts/verify-all.ts');
  assert.ok(src.includes('verify-all'));
  assert.ok(src.includes('process.argv[1]'), 'must guard direct execution');
  const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
  assert.equal(pkg.scripts['verify:all'], 'tsx scripts/verify-all.ts');
  const readme = read('README.md');
  assert.ok(readme.includes('verify:all'));
  const memory = read('memory.md');
  assert.ok(memory.includes('Phase 136'));
  // Zero new deps: only node builtins imported.
  const imports = [...src.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
  for (const mod of imports) assert.ok(mod.startsWith('node:'), `unexpected dependency import: ${mod}`);
  ok('Wiring: verify:all script + README + memory, node builtins only');
}

function main(): void {
  sectionDiscovery();
  sectionComposition();
  sectionRunAll();
  sectionSummary();
  sectionExecRunner();
  sectionWiring();
}

try {
  main();
  console.log(`\nPhase136 contracts: ${passed} checks passed`);
} catch (e) {
  console.error(e);
  process.exit(1);
}
