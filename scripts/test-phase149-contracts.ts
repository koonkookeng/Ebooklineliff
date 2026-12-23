// SSOT Phase 149 §10-11 — e2e harness contracts (dependency, scripts, config,
// specs, CI wiring, runtime isolation, real --list run, memory).
// Run: npx tsx scripts/test-phase149-contracts.ts (loop 3x before mark complete per skill.md)
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}

const read = (p: string): string => readFileSync(p, 'utf8');

// ---------- 1. Dependency + scripts ----------
function sectionDependency(): void {
  const pkg = JSON.parse(read('package.json')) as {
    scripts: Record<string, string>;
    devDependencies: Record<string, string>;
  };
  assert.match(pkg.devDependencies['@playwright/test'] ?? '', /^\^?1\./);
  assert.equal(pkg.scripts['test:e2e'], 'playwright test');
  assert.equal(pkg.scripts['test:e2e:list'], 'playwright test --list');
  assert.ok(read('pnpm-lock.yaml').includes('@playwright/test'));
  ok('Dependency: @playwright/test (dev) + test:e2e/list scripts + lockfile');
}

// ---------- 2. Playwright config ----------
function sectionConfig(): void {
  const config = read('playwright.config.ts');
  assert.ok(config.includes("testDir: './e2e'"));
  assert.ok(config.includes("baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:3000'"));
  assert.ok(config.includes("trace: 'on-first-retry'"));
  assert.ok(config.includes('forbidOnly: !!process.env.CI'));
  assert.ok(config.includes('retries: process.env.CI ? 2 : 0'));
  assert.ok(config.includes("command: 'pnpm run dev'"));
  assert.ok(config.includes("url: 'http://localhost:3000'"));
  assert.equal((config.match(/name: '(web-desktop|web-mobile|Mobile Safari|liff-mock)'/g) ?? []).length, 4);
  ok('Config: e2e dir, env baseURL, CI retries/forbidOnly, webServer, 4 projects');
}

// ---------- 3. Specs are real Playwright specs ----------
function sectionSpecs(): void {
  const specs = ['e2e/checkout-flow.spec.ts', 'e2e/low-network-throttling.spec.ts'];
  for (const spec of specs) {
    const src = read(spec);
    assert.ok(src.includes("import { test, expect } from '@playwright/test'"), `${spec} must import Playwright`);
    assert.ok(src.includes('test.describe('));
    assert.ok(!/localhost:\d+/.test(src), `${spec} must use env/baseURL, not hardcoded hosts`);
  }
  assert.ok(read('e2e/checkout-flow.spec.ts').includes('SLIP_ALREADY_USED'));
  assert.ok(read('e2e/low-network-throttling.spec.ts').includes('30MB') || read('e2e/low-network-throttling.spec.ts').includes('<30MB'));
  ok('Specs: 2 Playwright specs, env-driven URLs, real business scenarios');
}

// ---------- 4. Quality gate compiles the specs on every push ----------
function sectionQualityGate(): void {
  const yml = read('.github/workflows/quality-gate.yml');
  assert.ok(yml.includes('pnpm test:e2e:list'), 'quality gate must list e2e specs');
  assert.ok(!yml.includes('playwright install'), 'browser install stays in the e2e workflow');
  ok('Quality gate: spec compilation enforced without pulling browsers');
}

// ---------- 5. Full e2e workflow ----------
function sectionWorkflow(): void {
  const yml = read('.github/workflows/e2e.yml');
  assert.ok(!yml.includes('\t'), 'YAML must not contain tabs');
  assert.ok(yml.includes('workflow_dispatch: {}'));
  assert.ok(yml.includes('types: [labeled]'));
  assert.ok(yml.includes("github.event.label.name == 'e2e'"), 'full run must be gated');
  assert.ok(yml.includes('permissions:\n  contents: read'));
  assert.ok(yml.includes('image: pgvector/pgvector:pg16'));
  assert.ok(yml.includes('image: redis:7-alpine'));
  for (const env of ['DATABASE_URL:', 'REDIS_MODE: standalone', 'E2E_BASE_URL:', 'E2E_USER_JWT:', 'EASYSLIP_API_KEY:']) {
    assert.ok(yml.includes(env), `workflow missing env ${env}`);
  }
  const steps = [
    'pnpm install --frozen-lockfile',
    'pnpm db:generate',
    'prisma db push',
    'pnpm db:seed -- --demo',
    'playwright install --with-deps chromium',
    'pnpm test:e2e --project=web-desktop',
  ];
  let last = -1;
  for (const step of steps) {
    const at = yml.indexOf(step);
    assert.ok(at > last, `workflow step missing or out of order: ${step}`);
    last = at;
  }
  const guardAt = yml.indexOf('Check E2E prerequisites');
  assert.ok(guardAt > 0 && guardAt < yml.indexOf('pnpm test:e2e --project=web-desktop'), 'prerequisites must be guarded before running');
  assert.ok(yml.includes('actions/upload-artifact@v4') && yml.includes('if: failure()'), 'failure report must be uploaded');
  assert.ok(!/ghp_[A-Za-z0-9]{20,}|Bearer [A-Za-z0-9]{20,}/.test(yml), 'no hardcoded credentials');
  ok('Workflow: gated, pgvector+redis services, seeded env, ordered steps, prerequisite guard');
}

// ---------- 6. Runtime isolation (LIFF bundle stays Playwright-free) ----------
function sectionIsolation(): void {
  const runtimeSources = ['apps/frontend/package.json', 'packages/shared/package.json', 'apps/backend/package.json'];
  for (const pkg of runtimeSources) {
    assert.ok(!read(pkg).includes('@playwright'), `${pkg} must not depend on Playwright at runtime`);
  }
  ok('Isolation: Playwright is a root devDependency only');
}

// ---------- 7. Real spec discovery ----------
function sectionList(): void {
  const out = execFileSync(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', '--list'], { encoding: 'utf8' });
  assert.ok(out.includes('Total: 96 tests in 4 files'), `unexpected discovery output:\n${out.slice(-300)}`);
  for (const project of ['[web-desktop]', '[web-mobile]', '[Mobile Safari]', '[liff-mock]']) assert.ok(out.includes(project));
  ok('Real run: 96 tests in 4 files across 4 projects');
}

// ---------- 8. Memory ----------
function sectionMemory(): void {
  assert.ok(read('memory.md').includes('Phase 149'));
  ok('Memory: Phase 149 recorded');
}

function main(): void {
  sectionDependency();
  sectionConfig();
  sectionSpecs();
  sectionQualityGate();
  sectionWorkflow();
  sectionIsolation();
  sectionList();
  sectionMemory();
}

try {
  main();
  console.log(`\nPhase149 contracts: ${passed} checks passed`);
} catch (e) {
  console.error(e);
  process.exit(1);
}
