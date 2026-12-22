// SSOT Phase 001 — Zod contract tests (happy + edge + failure)
import assert from 'node:assert';
import fs from 'node:fs';
import './support/backend-reflect';
import { backendRequire } from './support/backend-require';
import { AppConfigSchema, HealthCheckResponseSchema, NodeEnvEnum } from '../packages/shared/src/index';
import { HealthService } from '../apps/backend/src/modules/health/health.service';

void backendRequire;

const baseEnv = {
  DATABASE_URL: 'postgresql://ebook:ebook@localhost:5432/ebook_liff',
  REDIS_URL: 'redis://localhost:6379',
  JWT_SECRET: 'x'.repeat(32),
};

// 1. happy: defaults applied
const happy = AppConfigSchema.parse(baseEnv);
assert.equal(happy.NODE_ENV, 'development');
assert.equal(happy.PORT, 4000);
assert.equal(happy.FRONTEND_URL, 'http://localhost:3000');
assert.equal(happy.DATABASE_URL, baseEnv.DATABASE_URL);
assert.equal(happy.REDIS_URL, baseEnv.REDIS_URL);

// 2. edge: PORT coerced from string, staging env
const edge = AppConfigSchema.parse({ ...baseEnv, PORT: '3001', NODE_ENV: 'staging' });
assert.equal(edge.PORT, 3001);
assert.equal(edge.NODE_ENV, 'staging');

// 3. failure: missing/empty/bad inputs
assert.throws(() => AppConfigSchema.parse({ ...baseEnv, DATABASE_URL: '' }));
assert.throws(() => AppConfigSchema.parse({ ...baseEnv, REDIS_URL: '' }));
assert.throws(() => AppConfigSchema.parse({ ...baseEnv, JWT_SECRET: 'short' }));
assert.throws(() => AppConfigSchema.parse({ ...baseEnv, JWT_SECRET: 'x'.repeat(31) }));
assert.throws(() => AppConfigSchema.parse({ ...baseEnv, FRONTEND_URL: 'not-a-url' }));
assert.throws(() => AppConfigSchema.parse({ ...baseEnv, NODE_ENV: 'nope' }));
assert.throws(() => AppConfigSchema.parse({ ...baseEnv, PORT: 'not-a-number' }));

// 4. NodeEnv enum SSOT
assert.deepEqual([...NodeEnvEnum.options], ['development', 'production', 'test', 'staging']);

// 5. health response via real HealthService (drives implementation, not strings)
const svc = new HealthService();
const health = svc.check();
const parsed = HealthCheckResponseSchema.safeParse(health);
assert.equal(parsed.success, true, 'health service output must satisfy SSOT schema');
assert.equal(health.status, 'ok');
assert.equal(health.engine, 'Fastify Engine');
assert.equal(typeof health.uptime, 'number');
assert.equal(typeof health.version, 'string');
assert.equal(health.tenantContext, undefined);

const withTenant = svc.check('acme');
assert.equal(withTenant.tenantContext, 'acme');
assert.equal(HealthCheckResponseSchema.safeParse(withTenant).success, true);

// 6. health failure: wrong literals / bad types
assert.throws(() => HealthCheckResponseSchema.parse({ ...health, status: 'error' }));
assert.throws(() => HealthCheckResponseSchema.parse({ ...health, engine: 'Express' }));
assert.throws(() => HealthCheckResponseSchema.parse({ ...health, timestamp: 'yesterday' }));
assert.throws(() => HealthCheckResponseSchema.parse({ ...health, uptime: 'slow' }));
assert.throws(() => HealthCheckResponseSchema.parse({ ...health, version: 42 }));
assert.throws(() => HealthCheckResponseSchema.parse({ ...health, tenantContext: 7 }));

// 7. backend bootstrap contract (structural, runtime not hermetic)
const mainSrc = fs.readFileSync(new URL('../apps/backend/src/main.ts', import.meta.url), 'utf8');
assert.ok(mainSrc.includes('AppConfigSchema.parse(process.env)'), 'main must validate env via SSOT schema');
assert.ok(mainSrc.includes('FastifyAdapter'), 'main must use FastifyAdapter');
assert.ok(mainSrc.includes("app.setGlobalPrefix('api/v1')"), 'global prefix must be api/v1');

// 8. Turborepo cache hygiene
const turbo = JSON.parse(fs.readFileSync(new URL('../turbo.json', import.meta.url), 'utf8')) as {
  tasks: Record<string, { cache?: boolean; outputs?: string[] }>;
};
assert.ok(
  Array.isArray(turbo.tasks.build.outputs) && turbo.tasks.build.outputs.includes('!.next/cache/**'),
  'Turborepo build outputs must exclude .next/cache',
);
assert.equal(turbo.tasks.dev?.cache, false, 'dev task must disable cache');
assert.equal(turbo.tasks['db:generate']?.cache, false, 'db:generate must disable cache');

// 9. monorepo workspace contract
const workspace = fs.readFileSync(new URL('../pnpm-workspace.yaml', import.meta.url), 'utf8');
assert.match(workspace, /apps\/\*/);
assert.match(workspace, /packages\/\*/);
const rootPkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
  scripts: Record<string, string>;
};
for (const script of ['build', 'dev', 'lint', 'test']) {
  assert.ok(typeof rootPkg.scripts[script] === 'string', `root package.json must define ${script} script`);
}

console.log('contract tests: 9/9 groups passed');