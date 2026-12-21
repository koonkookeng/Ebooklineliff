// SSOT Phase 133 §10-11 — known-limits reconciliation contracts
// (README §11 truth vs code: prefixes, probes, login/BFF, role guard,
// docker/seed, compose env coherence, worker proxy, memory record).
// Run: npx tsx scripts/test-phase133-contracts.ts (loop 3x before mark complete per skill.md)
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}

const read = (p: string): string => readFileSync(p, 'utf8');

// ---------- 1. README no longer claims resolved gaps ----------
function sectionReadme(): void {
  const readme = read('README.md');
  const stale = [
    '### 11.1 Backend boot ไม่ขึ้น (DI error)\n',
    '### 11.2 Global prefix ซ้ำกับ controller path\n',
    '### 11.3 k8s probe path ไม่ตรง\n',
    '### 11.4 หน้า `/login` ยังไม่มี\n',
    '### 11.5 BFF `/api/graphql` ยังไม่มี\n',
    '### 11.7 Super-admin API ขาด role guard\n',
    'Worker เป็น stub',
  ];
  for (const marker of stale) assert.ok(!readme.includes(marker), `README still claims: ${marker}`);
  for (const marker of [
    '### 11.1 Backend boot (DI error) — แก้แล้ว',
    '### 11.2 Global prefix ซ้ำกับ controller path — แก้แล้ว',
    '### 11.3 k8s probe path — แก้แล้ว',
    '### 11.4 หน้า `/login` — มีแล้ว',
    '### 11.5 BFF `/api/graphql` — มีแล้ว',
    '### 11.6 Cloudflare backend Worker = Edge API Proxy',
    '### 11.7 Super-admin API role guard — แก้แล้ว',
  ]) {
    assert.ok(readme.includes(marker), `README missing: ${marker}`);
  }
  ok('README §11: resolved gaps rewritten, no stale claims');
}

// ---------- 2. Route prefix single source ----------
function sectionPrefix(): void {
  const main = read('apps/backend/src/main.ts');
  assert.ok(main.includes("app.setGlobalPrefix('api/v1')"));
  // No controller may re-declare the global prefix (would double it).
  const hits = execSync("grep -rn \"@Controller('api/v1\\|@Controller(\\\"api/v1\" apps/backend/src || true", {
    encoding: 'utf8',
  }).trim();
  assert.equal(hits, '', `controllers re-declaring api/v1:\n${hits}`);
  ok('Prefix: setGlobalPrefix is the single source, zero controller duplicates');
}

// ---------- 3. k8s probes match healthz controller ----------
function sectionProbes(): void {
  const controller = read('apps/backend/src/modules/health/go-live.controller.ts');
  assert.ok(controller.includes("@Controller('healthz')"));
  assert.ok(controller.includes("@Get('live')"));
  assert.ok(controller.includes("@Get('readiness')"));
  const k8s = read('apps/backend/src/infra/k8s/backend-deployment.yaml');
  assert.ok(k8s.includes('path: /api/v1/healthz/live'));
  assert.ok(k8s.includes('path: /api/v1/healthz/readiness'));
  ok('Probes: k8s paths match GoLiveController healthz/live+readiness');
}

// ---------- 4. login + BFF exist ----------
function sectionFrontend(): void {
  for (const p of [
    'apps/frontend/app/login/page.tsx',
    'apps/frontend/app/login/success/page.tsx',
    'apps/frontend/app/api/graphql/route.ts',
  ]) {
    assert.ok(existsSync(p), `missing ${p}`);
  }
  const bff = read('apps/frontend/app/api/graphql/route.ts');
  assert.ok(bff.includes('/graphql'));
  ok('Frontend: /login (incl. success) + BFF /api/graphql present');
}

// ---------- 5. Super-admin guard ----------
function sectionGuard(): void {
  const ctrl = read('apps/backend/src/modules/tenant-orchestration/controllers/tenant-orchestration.controller.ts');
  assert.ok(ctrl.includes('JwtAuthGuard'));
  assert.ok(ctrl.includes('AdminRbacGuard'));
  assert.ok(ctrl.includes("@RequireAdminRoles('SUPER_ADMIN')"));
  const guard = read('apps/backend/src/modules/admin/user-management/guards/admin-rbac.guard.ts');
  assert.ok(guard.includes('SUPER_ADMIN'));
  ok('Guard: tenant orchestration requires JWT + AdminRbacGuard(SUPER_ADMIN)');
}

// ---------- 6. Docker / bootstrap admin / seed status ----------
function sectionDeployAssets(): void {
  for (const p of ['apps/backend/Dockerfile', 'apps/frontend/Dockerfile', 'scripts/bootstrap-admin.ts']) {
    assert.ok(existsSync(p), `missing ${p}`);
  }
  const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
  assert.ok(pkg.scripts['bootstrap:admin']?.includes('bootstrap-admin.ts'));
  // Seed content is owned by Phase 134; 133 pins only that the file exists
  // and the README documents its status honestly.
  assert.ok(existsSync('packages/db/prisma/seed.ts'));
  assert.ok(read('README.md').includes('seed engine มีแล้ว'));
  ok('Deploy assets: Dockerfiles + bootstrap-admin + seed engine documented');
}

// ---------- 7. Compose env coherence with .env.example ----------
function sectionEnvCoherence(): void {
  const compose = read('docker-compose.yml');
  const example = read('.env.example');
  const declared = new Set(
    example
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#') && l.includes('='))
      .map((l) => l.slice(0, l.indexOf('='))),
  );
  const required = new Set<string>();
  for (const m of compose.matchAll(/\$\{([A-Z0-9_]+)([:?][^}]*)?\}/g)) {
    if (m[2]?.startsWith(':-')) continue; // has a compose default
    required.add(m[1]);
  }
  const missing = [...required].filter((k) => !declared.has(k));
  assert.deepEqual(missing, [], `.env.example missing compose vars: ${missing.join(', ')}`);
  assert.ok(required.has('POSTGRES_PASSWORD') && required.has('JWT_SECRET') && required.has('REDIS_PASSWORD'));
  ok(`Env: all ${required.size} required compose vars are documented in .env.example`);
}

// ---------- 8. Worker proxy cross-check + memory record ----------
function sectionWorkerAndMemory(): void {
  const worker = read('apps/backend/src/worker.ts');
  assert.ok(worker.includes('handleEdgeRequest'));
  const wrangler = read('apps/backend/wrangler.toml');
  assert.ok(wrangler.includes('API_ORIGIN') && wrangler.includes('EDGE_REPLICA_ORIGINS'));
  const proxy = read('apps/backend/src/edge/cloudflare-workers/api-edge-proxy.ts');
  for (const t of ['EDGE_ORIGIN_UNCONFIGURED', 'EDGE_UPSTREAM_TIMEOUT', 'shouldFailoverStatus', 'sanitizeForwardHeaders']) {
    assert.ok(proxy.includes(t), `proxy missing ${t}`);
  }
  const memory = read('memory.md');
  assert.ok(memory.includes('Phase 133'), 'memory.md must record Phase 133');
  ok('Worker proxy wired + memory.md records Phase 133');
}

function main(): void {
  sectionReadme();
  sectionPrefix();
  sectionProbes();
  sectionFrontend();
  sectionGuard();
  sectionDeployAssets();
  sectionEnvCoherence();
  sectionWorkerAndMemory();
}

try {
  main();
  console.log(`\nPhase133 contracts: ${passed} checks passed`);
} catch (e) {
  console.error(e);
  process.exit(1);
}
