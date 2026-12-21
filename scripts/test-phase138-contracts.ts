// SSOT Phase 138 §10-11 — admin surface authorization audit
// (every admin/super-admin REST controller: JWT before RBAC, explicit roles
// from the console allow-list, resolvable guard import, impersonation ban).
// Run: npx tsx scripts/test-phase138-contracts.ts (loop 3x before mark complete per skill.md)
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { ADMIN_CONSOLE_ROLES } from '../packages/shared/src/schemas/admin-user.schema';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}

const read = (p: string): string => readFileSync(p, 'utf8');

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (full.endsWith('.ts')) out.push(full);
  }
  return out;
}

/** Every REST controller mounted under the admin consoles. */
function adminControllers(): Array<{ path: string; source: string; routes: string[] }> {
  const found: Array<{ path: string; source: string; routes: string[] }> = [];
  for (const path of walk('apps/backend/src')) {
    const source = read(path);
    const routes = [...source.matchAll(/@Controller\((['"])([^'"]+)\1\)/g)]
      .map((m) => m[2])
      .filter((r) => r.startsWith('admin') || r.startsWith('super-admin'));
    if (routes.length > 0) found.push({ path, source, routes });
  }
  return found;
}

// ---------- 1. Every admin controller is guarded ----------
function sectionGuarded(): void {
  const controllers = adminControllers();
  assert.ok(controllers.length >= 12, `expected >=12 admin controllers, got ${controllers.length}`);
  for (const { path, source, routes } of controllers) {
    assert.ok(source.includes('AdminRbacGuard'), `${path} (${routes.join(',')}) missing AdminRbacGuard`);
    assert.ok(source.includes('JwtAuthGuard'), `${path} missing JwtAuthGuard`);
    assert.match(source, /@RequireAdminRoles\(/, `${path} missing @RequireAdminRoles`);
  }
  ok(`Guarded: ${controllers.length} admin/super-admin controllers carry JWT + RBAC + roles`);
}

// ---------- 2. Guard order: auth before authorization ----------
function sectionOrder(): void {
  let checked = 0;
  for (const { path, source } of adminControllers()) {
    for (const match of source.matchAll(/@UseGuards\(([^)]*)\)/g)) {
      const guards = match[1];
      if (!guards.includes('AdminRbacGuard')) continue;
      checked++;
      assert.ok(
        guards.indexOf('JwtAuthGuard') >= 0 && guards.indexOf('JwtAuthGuard') < guards.indexOf('AdminRbacGuard'),
        `${path}: JwtAuthGuard must run before AdminRbacGuard (${guards})`,
      );
    }
  }
  assert.ok(checked >= 12, `expected >=12 guarded decorators, got ${checked}`);
  ok(`Order: JwtAuthGuard precedes AdminRbacGuard in all ${checked} @UseGuards decorators`);
}

// ---------- 3. Roles come from the console allow-list ----------
function sectionRoles(): void {
  const allowed = new Set<string>(ADMIN_CONSOLE_ROLES);
  let declared = 0;
  for (const { path, source } of adminControllers()) {
    for (const match of source.matchAll(/@RequireAdminRoles\(([^)]*)\)/g)) {
      const roles = [...match[1].matchAll(/'([A-Z_]+)'/g)].map((m) => m[1]);
      assert.ok(roles.length > 0, `${path}: empty role list`);
      for (const role of roles) {
        declared++;
        assert.ok(allowed.has(role), `${path}: role ${role} is not in ADMIN_CONSOLE_ROLES`);
      }
    }
  }
  assert.ok(declared > 0);
  ok(`Roles: ${declared} declared roles all inside ADMIN_CONSOLE_ROLES (${ADMIN_CONSOLE_ROLES.join('/')})`);
}

// ---------- 4. Guard behaviour intact ----------
function sectionGuardBehaviour(): void {
  const guardPath = 'apps/backend/src/modules/admin/user-management/guards/admin-rbac.guard.ts';
  const guard = read(guardPath);
  for (const t of ['isImpersonated', 'ADMIN_CONSOLE_ROLES', 'ADMIN_ROLES_KEY', 'getAllAndOverride', 'ForbiddenException']) {
    assert.ok(guard.includes(t), `guard missing ${t}`);
  }
  // Every import of the guard from the admin controllers resolves on disk.
  for (const { path, source } of adminControllers()) {
    const match = source.match(/from '(\.[^']*admin-rbac\.guard)'/);
    assert.ok(match, `${path}: guard imported via a non-relative specifier`);
    const target = resolve(dirname(path), match[1]);
    assert.ok(existsSync(`${target}.ts`), `${path}: unresolved guard import ${match[1]}`);
  }
  ok('Behaviour: impersonation ban + default allow-list intact, imports resolve');
}

// ---------- 5. Tenant orchestration regression ----------
function sectionTenantRegression(): void {
  const ctrl = read('apps/backend/src/modules/tenant-orchestration/controllers/tenant-orchestration.controller.ts');
  assert.ok(ctrl.includes('@UseGuards(JwtAuthGuard, AdminRbacGuard)'));
  assert.ok(ctrl.includes("@RequireAdminRoles('SUPER_ADMIN')"));
  ok('Regression: super-admin tenant console keeps JWT + RBAC(SUPER_ADMIN)');
}

// ---------- 6. Docs + memory ----------
function sectionDocs(): void {
  const readme = read('README.md');
  assert.ok(readme.includes('Phase 138'));
  const memory = read('memory.md');
  assert.ok(memory.includes('Phase 138'));
  ok('Docs: README §11.7 updated + memory.md records Phase 138');
}

function main(): void {
  sectionGuarded();
  sectionOrder();
  sectionRoles();
  sectionGuardBehaviour();
  sectionTenantRegression();
  sectionDocs();
}

try {
  main();
  console.log(`\nPhase138 contracts: ${passed} checks passed`);
} catch (e) {
  console.error(e);
  process.exit(1);
}
