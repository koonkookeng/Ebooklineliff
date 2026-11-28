// SSOT Phase 001 — Zod contract tests (happy + edge + failure)
import assert from 'node:assert';
import fs from 'node:fs';
import { AppConfigSchema, HealthCheckResponseSchema } from '../packages/shared/src/index';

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

// 2. edge: PORT coerced from string, staging env
const edge = AppConfigSchema.parse({ ...baseEnv, PORT: '3001', NODE_ENV: 'staging' });
assert.equal(edge.PORT, 3001);

// 3. failure: missing DATABASE_URL / short JWT_SECRET / bad URL
assert.throws(() => AppConfigSchema.parse({ ...baseEnv, DATABASE_URL: '' }));
assert.throws(() => AppConfigSchema.parse({ ...baseEnv, JWT_SECRET: 'short' }));
assert.throws(() => AppConfigSchema.parse({ ...baseEnv, FRONTEND_URL: 'not-a-url' }));

// 4. health response happy + tenant optional
const health = HealthCheckResponseSchema.parse({
  status: 'ok',
  timestamp: new Date().toISOString(),
  uptime: 1.5,
  engine: 'Fastify Engine',
  version: '1.0.0',
});
assert.equal(health.status, 'ok');
const withTenant = HealthCheckResponseSchema.parse({ ...health, tenantContext: 'acme' });
assert.equal(withTenant.tenantContext, 'acme');

// 5. health failure: wrong engine literal / bad timestamp
assert.throws(() =>
  HealthCheckResponseSchema.parse({ ...health, engine: 'Express' }),
);
assert.throws(() => HealthCheckResponseSchema.parse({ ...health, timestamp: 'yesterday' }));

// 6. SSOT wiring + Turborepo cache hygiene (regression guards)
const healthServiceSrc = fs.readFileSync(
  new URL('../apps/backend/src/modules/health/health.service.ts', import.meta.url),
  'utf8',
);
assert.ok(
  healthServiceSrc.includes('HealthCheckResponseSchema.parse'),
  'health response must be validated against the SSOT Zod schema',
);
const turbo = JSON.parse(
  fs.readFileSync(new URL('../turbo.json', import.meta.url), 'utf8'),
) as { tasks: { build: { outputs: string[] } } };
assert.ok(
  turbo.tasks.build.outputs.includes('!.next/cache/**'),
  'Turborepo build outputs must exclude .next/cache',
);

console.log('contract tests: 6/6 groups passed');
