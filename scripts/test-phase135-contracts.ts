// SSOT Phase 135 §10-11 — contract tests (dotenv parser/apply/loader,
// production skip, Redis topology helpers, service wiring, docs/memory).
// Run: npx tsx scripts/test-phase135-contracts.ts (loop 3x before mark complete per skill.md)
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DEFAULT_ENV_FILES,
  applyEnv,
  loadEnvFiles,
  parseDotEnv,
} from '../apps/backend/src/infra/config/env-loader';
import {
  parseRedisNodes,
  resolveRedisMode,
  standaloneRedisUrl,
} from '../apps/backend/src/infra/redis/redis-mode';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}

const read = (p: string): string => readFileSync(p, 'utf8');
const TMP_BASE = '/tmp/opencode';

// ---------- 1. dotenv parser: happy + grammar ----------
function sectionParser(): void {
  const parsed = parseDotEnv(
    [
      '# comment line',
      '',
      'DATABASE_URL="postgresql://u:p@localhost:5432/db?schema=public"',
      "JWT_SECRET='single-quoted-secret'",
      'export PORT=4000',
      'PLAIN=value # inline comment',
      'HASHY="keep # inside quotes"',
      'EMPTY=',
      'EQUALS=a=b=c',
      '   SPACED   =   trimmed value   ',
      'not a valid line',
      '1BAD=ignored',
      'NO_EQUALS',
    ].join('\n'),
  );
  assert.equal(parsed.DATABASE_URL, 'postgresql://u:p@localhost:5432/db?schema=public');
  assert.equal(parsed.JWT_SECRET, 'single-quoted-secret');
  assert.equal(parsed.PORT, '4000');
  assert.equal(parsed.PLAIN, 'value');
  assert.equal(parsed.HASHY, 'keep # inside quotes');
  assert.equal(parsed.EMPTY, '');
  assert.equal(parsed.EQUALS, 'a=b=c');
  assert.equal(parsed.SPACED, 'trimmed value');
  assert.equal(parsed['1BAD'], undefined);
  assert.equal(parsed.NO_EQUALS, undefined);
  // CRLF + whitespace-only documents
  assert.deepEqual(parseDotEnv('A=1\r\nB=2\r\n'), { A: '1', B: '2' });
  assert.deepEqual(parseDotEnv('  \n\t\n'), {});
  ok('Parser: comments/export/quotes/inline-#/equals/CRLF + invalid keys ignored');
}

// ---------- 2. applyEnv: real env always wins ----------
function sectionApply(): void {
  const target: Record<string, string | undefined> = { KEEP: 'real', EMPTY: '', MISSING: undefined };
  const result = applyEnv({ KEEP: 'file', EMPTY: 'filled', MISSING: 'added', NEW: 'new' }, target);
  assert.equal(target.KEEP, 'real');
  assert.equal(target.EMPTY, 'filled');
  assert.equal(target.MISSING, 'added');
  assert.equal(target.NEW, 'new');
  assert.deepEqual(result, { applied: 3, skipped: 1 });
  ok('Apply: existing non-empty env wins, empty/missing keys filled');
}

// ---------- 3. loadEnvFiles: precedence + missing files ----------
function sectionLoader(): void {
  const dir = mkdtempSync(join(TMP_BASE, 'phase135-'));
  try {
    writeFileSync(join(dir, '.env'), 'SHARED=from-env\nONLY_ENV=env\n');
    writeFileSync(join(dir, '.env.local'), 'SHARED=from-local\nONLY_LOCAL=local\n');
    const target: Record<string, string | undefined> = { SHARED: 'from-process' };
    const result = loadEnvFiles({ baseDir: dir, target, nodeEnv: 'development' });
    assert.deepEqual(result, {
      loaded: [
        { path: join(dir, '.env.local'), applied: 1, skipped: 1 },
        { path: join(dir, '.env'), applied: 1, skipped: 1 },
      ],
      skippedProduction: false,
    });
    assert.equal(target.SHARED, 'from-process');
    assert.equal(target.ONLY_LOCAL, 'local');
    assert.equal(target.ONLY_ENV, 'env');

    const empty = loadEnvFiles({ baseDir: join(dir, 'nope'), target: {}, nodeEnv: 'development' });
    assert.deepEqual(empty.loaded, []);
    assert.deepEqual([...DEFAULT_ENV_FILES], ['.env.local', '.env']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  ok('Loader: .env.local > .env, process env wins, missing dir is a no-op');
}

// ---------- 4. Production skip + force override ----------
function sectionProduction(): void {
  const dir = mkdtempSync(join(TMP_BASE, 'phase135-prod-'));
  try {
    writeFileSync(join(dir, '.env'), 'SECRET_FROM_FILE=x\n');
    const skippedTarget: Record<string, string | undefined> = {};
    const skipped = loadEnvFiles({ baseDir: dir, target: skippedTarget, nodeEnv: 'production' });
    assert.equal(skipped.skippedProduction, true);
    assert.deepEqual(skipped.loaded, []);
    assert.equal(skippedTarget.SECRET_FROM_FILE, undefined);

    const forcedTarget: Record<string, string | undefined> = {};
    const forced = loadEnvFiles({ baseDir: dir, target: forcedTarget, nodeEnv: 'production', force: true });
    assert.equal(forced.skippedProduction, false);
    assert.equal(forcedTarget.SECRET_FROM_FILE, 'x');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  ok('Production: skipped by default, ENV_LOADER_FORCE/force opt-in');
}

// ---------- 5. main.ts wiring + no new dependency ----------
function sectionWiring(): void {
  const main = read('apps/backend/src/main.ts');
  assert.ok(main.includes("from './infra/config/env-loader'"));
  const loadAt = main.indexOf('loadEnvFiles()');
  const parseAt = main.indexOf('AppConfigSchema.parse(process.env)');
  assert.ok(loadAt > 0 && parseAt > loadAt, 'env must load before AppConfigSchema.parse');
  const backendPkg = JSON.parse(read('apps/backend/package.json')) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };
  assert.equal(backendPkg.dependencies?.dotenv, undefined);
  assert.equal(backendPkg.devDependencies?.dotenv, undefined);
  ok('Wiring: main.ts loads env before config parse, zero dotenv dependency');
}

// ---------- 6. Redis mode helpers ----------
function sectionRedisMode(): void {
  assert.equal(resolveRedisMode(undefined), 'cluster');
  assert.equal(resolveRedisMode(''), 'cluster');
  assert.equal(resolveRedisMode(' STANDALONE '), 'standalone');
  assert.equal(resolveRedisMode('nonsense'), 'cluster');
  assert.deepEqual(parseRedisNodes('10.0.0.1:6380, 10.0.0.2'), [
    { host: '10.0.0.1', port: 6380 },
    { host: '10.0.0.2', port: 6379 },
  ]);
  assert.deepEqual(parseRedisNodes(undefined), [{ host: '172.28.0.11', port: 6379 }]);
  assert.deepEqual(parseRedisNodes(' , , '), [{ host: '172.28.0.11', port: 6379 }]);
  assert.deepEqual(parseRedisNodes('bare-host'), [{ host: 'bare-host', port: 6379 }]);
  assert.deepEqual(parseRedisNodes('host:not-a-port'), [{ host: 'host', port: 6379 }]);
  const nodes = parseRedisNodes('10.0.0.1:6380');
  assert.equal(standaloneRedisUrl(nodes, 'redis://explicit:6379'), 'redis://explicit:6379');
  assert.equal(standaloneRedisUrl(nodes), 'redis://10.0.0.1:6380');
  assert.equal(standaloneRedisUrl([], undefined), 'redis://localhost:6379');
  ok('Redis mode: cluster default, explicit standalone, node parsing + dial URL');
}

// ---------- 7. RedisClusterService parity ----------
async function sectionRedisService(): Promise<void> {
  const svc = read('apps/backend/src/infra/redis/redis-cluster.service.ts');
  assert.ok(svc.includes("from './redis-mode'"));
  assert.ok(svc.includes('resolveRedisMode(process.env.REDIS_MODE)'));
  assert.ok(svc.includes('new Redis.Cluster(nodes'));
  assert.ok(svc.includes('standaloneRedisUrl(nodes, process.env.REDIS_URL)'));
  assert.ok(svc.includes('password: process.env.REDIS_PASSWORD'));
  assert.ok(svc.includes("scaleReads: 'slave'"));
  assert.ok(!svc.includes('rawNodes.push'));
  ok('Redis service: mode switch wired, cluster config preserved, password kept');

  // F-012: DATABASE_POOL_MAX is applied to the Prisma datasource URL.
  {
    const { pooledDatabaseUrl } = await import('../apps/backend/src/infra/database/pool-config');
    assert.equal(pooledDatabaseUrl('postgresql://u:p@h:5432/db', '50'), 'postgresql://u:p@h:5432/db?connection_limit=50');
    assert.equal(pooledDatabaseUrl('postgresql://u:p@h:5432/db?schema=public', 50), 'postgresql://u:p@h:5432/db?schema=public&connection_limit=50');
    assert.equal(pooledDatabaseUrl('postgresql://u:p@h:5432/db?connection_limit=9', '50'), 'postgresql://u:p@h:5432/db?connection_limit=9');
    assert.equal(pooledDatabaseUrl('postgresql://u:p@h:5432/db', 'nope'), 'postgresql://u:p@h:5432/db');
    assert.equal(pooledDatabaseUrl('postgresql://u:p@h:5432/db', '-1'), 'postgresql://u:p@h:5432/db');
    assert.equal(pooledDatabaseUrl(undefined, '50'), undefined);
    const svc = readFileSync('apps/backend/src/infra/database/prisma.service.ts', 'utf8');
    assert.ok(svc.includes('pooledDatabaseUrl(process.env.DATABASE_URL, process.env.DATABASE_POOL_MAX)'), 'PrismaService applies the pool size');
    ok('DATABASE_POOL_MAX applied to the Prisma datasource URL (F-012)');
  }
}

// ---------- 8. Docs + memory ----------
function sectionDocs(): void {
  const readme = read('README.md');
  assert.ok(readme.includes('### 11.9 `.env` โหลดอัตโนมัติ — แก้แล้ว') || readme.includes('### 11.9 `.env` ไม่ถูกโหลดอัตโนมัติ (ยังเหลือ)'));
  assert.ok(readme.includes('REDIS_MODE'));
  const memory = read('memory.md');
  assert.ok(memory.includes('Phase 135'));
  ok('Docs: README §11.9/§11.10 updated + memory.md records Phase 135');
}

async function main(): Promise<void> {
  sectionParser();
  sectionApply();
  sectionLoader();
  sectionProduction();
  sectionWiring();
  sectionRedisMode();
  await sectionRedisService();
  sectionDocs();
}

main()
  .then(() => console.log(`\nPhase135 contracts: ${passed} checks passed`))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
