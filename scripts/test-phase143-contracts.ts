// SSOT Phase 143 §10-11 — admin role matrix contracts (generator determinism,
// full controller coverage, allow-list roles, draft/sign-off status, docs).
// Run: npx tsx scripts/test-phase143-contracts.ts (loop 3x before mark complete per skill.md)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ADMIN_CONSOLE_ROLES } from '../packages/shared/src/schemas/admin-user.schema';
import { MATRIX_PATH, buildMatrix, collectControllers } from './ops/admin-role-matrix';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}

const read = (p: string): string => readFileSync(p, 'utf8');

// ---------- 1. Document is generated from the code (no drift) ----------
function sectionFresh(): void {
  const rendered = buildMatrix(collectControllers());
  const current = read(MATRIX_PATH);
  assert.equal(current, rendered, 'docs/admin-role-matrix.md is stale: regenerate with scripts/ops/admin-role-matrix.ts');
  ok('Freshness: committed matrix equals a fresh render of the controllers');
}

// ---------- 2. Full admin surface coverage ----------
function sectionCoverage(): void {
  const rows = collectControllers();
  assert.equal(rows.length, 15, `expected 15 admin controllers, got ${rows.length}`);
  const routes = rows.map((r) => r.route);
  for (const route of ['admin/analytics', 'admin/users', 'super-admin/tenants', 'admin/finance/receiving-banks', 'admin/finance/slips']) {
    assert.ok(routes.includes(route), `matrix missing /${route}`);
  }
  const unique = new Set(routes);
  assert.equal(unique.size, routes.length, 'routes must be unique');
  for (const row of rows) {
    assert.ok(row.classRoles !== null || row.methodOverrides.length > 0, `${row.route} has no role source`);
  }
  ok(`Coverage: ${rows.length} admin routes, unique, each with class or method roles`);
}

// ---------- 3. Every declared role is in the console allow-list ----------
function sectionRoles(): void {
  const allowed = new Set<string>(ADMIN_CONSOLE_ROLES);
  const doc = read(MATRIX_PATH);
  const declared = new Set<string>();
  for (const m of doc.matchAll(/\b([A-Z][A-Z_]{3,})\b/g)) {
    const token = m[1];
    if (token.startsWith('SEV') || token.startsWith('GET') || token.startsWith('POST')) continue;
    if (['SSOT', 'ADR', 'REST', 'HMAC', 'JWT'].includes(token)) continue;
    if (allowed.has(token)) declared.add(token);
  }
  assert.deepEqual([...declared].sort(), [...allowed].sort(), 'matrix should exercise the full allow-list');
  for (const row of collectControllers()) {
    for (const role of row.classRoles ?? []) assert.ok(allowed.has(role), `${row.route}: ${role} not allowed`);
    for (const o of row.methodOverrides) for (const role of o.roles) assert.ok(allowed.has(role), `${row.route}: ${role} not allowed`);
  }
  ok('Roles: all declared roles inside ADMIN_CONSOLE_ROLES, full allow-list exercised');
}

// ---------- 4. Review status is honest ----------
function sectionStatus(): void {
  const doc = read(MATRIX_PATH);
  assert.ok(doc.includes('CONFIRMED by the business owner (2026-12-22)'));
  assert.ok(doc.includes('## Sign-off'));
  assert.ok(doc.includes('JwtAuthGuard` → `AdminRbacGuard'));
  assert.ok(!doc.includes('DRAFT'), 'confirmed matrix must not keep the draft marker');
  ok('Status: business-confirmed + guard-order documented');
}

// ---------- 5. Generator discipline ----------
function sectionGenerator(): void {
  const src = read('scripts/ops/admin-role-matrix.ts');
  assert.ok(src.includes('--check'), 'generator must support a drift check');
  assert.ok(src.includes('process.argv[1]'), 'generator must guard direct execution');
  assert.ok(src.includes('export function buildMatrix') && src.includes('export function collectControllers'));
  assert.ok(!src.includes('writeFileSync') || src.includes('if (check)'), 'check mode must not write');
  ok('Generator: pure exports + --check drift mode + direct-run guard');
}

// ---------- 6. Docs + memory ----------
function sectionDocs(): void {
  const readme = read('README.md');
  assert.ok(readme.includes('docs/admin-role-matrix.md'), 'README must link the role matrix');
  assert.ok(read('memory.md').includes('Phase 143'));
  ok('Docs: README links the matrix + memory.md records Phase 143');
}

function main(): void {
  sectionFresh();
  sectionCoverage();
  sectionRoles();
  sectionStatus();
  sectionGenerator();
  sectionDocs();
}

try {
  main();
  console.log(`\nPhase143 contracts: ${passed} checks passed`);
} catch (e) {
  console.error(e);
  process.exit(1);
}
