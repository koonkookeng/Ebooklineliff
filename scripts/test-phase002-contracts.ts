// SSOT Phase 002 — infra env contract tests (happy + edge + failure)
import assert from 'node:assert';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import './support/backend-reflect';
import { backendRequire } from './support/backend-require';
import { InfrastructureEnvSchema } from '../packages/shared/src/schemas/infra-env.schema';
import { resolveRedisMode, parseRedisNodes, standaloneRedisUrl } from '../apps/backend/src/infra/redis/redis-mode';

void backendRequire;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const base = {
  POSTGRES_HOST: 'localhost',
  POSTGRES_DB: 'ebook_liff',
  POSTGRES_USER: 'ebook',
  POSTGRES_PASSWORD: 'changeme-8chars-min',
  DATABASE_URL: 'https://postgres.local/ebook_liff',
  REDIS_CLUSTER_NODES: 'localhost:6379',
  REDIS_PASSWORD: 'changeme-8chars-min',
  R2_ACCOUNT_ID: 'acc123',
  R2_ACCESS_KEY_ID: 'key123',
  R2_SECRET_ACCESS_KEY: 'secret123',
  R2_BUCKET_NAME: 'ebook-chunks',
  R2_PUBLIC_DOMAIN: 'https://media.example.com',
};

// 1. happy: defaults applied
const happy = InfrastructureEnvSchema.parse(base);
assert.equal(happy.NODE_ENV, 'development');
assert.equal(happy.POSTGRES_PORT, 5432);
assert.equal(happy.DATABASE_POOL_MIN, 10);
assert.equal(happy.DATABASE_POOL_MAX, 100);

// 2. edge: ports/pools coerced from string
const edge = InfrastructureEnvSchema.parse({
  ...base,
  POSTGRES_PORT: '5433',
  DATABASE_POOL_MIN: '5',
  DATABASE_POOL_MAX: '50',
});
assert.equal(edge.POSTGRES_PORT, 5433);
assert.equal(edge.DATABASE_POOL_MIN, 5);
assert.equal(edge.DATABASE_POOL_MAX, 50);

// 3. failure: short passwords / bad urls / empty host / bad enum / bad coercion
assert.throws(() => InfrastructureEnvSchema.parse({ ...base, POSTGRES_PASSWORD: 'short' }));
assert.throws(() => InfrastructureEnvSchema.parse({ ...base, REDIS_PASSWORD: 'short' }));
assert.throws(() => InfrastructureEnvSchema.parse({ ...base, DATABASE_URL: 'not-a-url' }));
assert.throws(() => InfrastructureEnvSchema.parse({ ...base, R2_PUBLIC_DOMAIN: 'nope' }));
assert.throws(() => InfrastructureEnvSchema.parse({ ...base, POSTGRES_HOST: '' }));
assert.throws(() => InfrastructureEnvSchema.parse({ ...base, NODE_ENV: 'nope' }));
assert.throws(() => InfrastructureEnvSchema.parse({ ...base, POSTGRES_PORT: 'not-a-number' }));
assert.throws(() => InfrastructureEnvSchema.parse({ ...base, REDIS_CLUSTER_NODES: '' }));
assert.throws(() => InfrastructureEnvSchema.parse({ ...base, R2_ACCOUNT_ID: '' }));
assert.throws(() => InfrastructureEnvSchema.parse({ ...base, DATABASE_POOL_MIN: 'not-a-number' }));

// 4. coherence: .env.example satisfies the strict schema (documents full shape)
const examplePath = path.join(ROOT, '.env.example');
const exampleVars: Record<string, string> = {};
for (const line of fs.readFileSync(examplePath, 'utf8').split('\n')) {
  const match = line.match(/^([A-Z0-9_]+)="(.*)"\s*$/);
  if (match) exampleVars[match[1]] = match[2];
}
const exampleParsed = InfrastructureEnvSchema.safeParse(exampleVars);
assert.equal(exampleParsed.success, true, '.env.example must satisfy InfrastructureEnvSchema');

// 5. topology: all six Redis nodes must be health-gated before cluster creation
const composePath = path.join(ROOT, 'docker-compose.yml');
const compose = fs.readFileSync(composePath, 'utf8');
for (let n = 1; n <= 6; n++) {
  const block =
    compose.match(new RegExp(`  redis-node-${n}:\\n([\\s\\S]*?)(?=\\n  [a-zA-Z]|$)`))?.[1] ?? '';
  assert.ok(block.length > 0, `redis-node-${n} block must exist`);
  assert.ok(block.includes('healthcheck:'), `redis-node-${n} must expose a healthcheck`);
  assert.ok(
    block.includes('redis-cli') && block.includes('ping'),
    `redis-node-${n} healthcheck must ping Redis`,
  );
  assert.ok(block.includes('allkeys-lru'), `redis-node-${n} must enforce allkeys-lru`);
}
assert.ok(compose.includes('pgvector/pgvector:pg16'), 'postgres must use pgvector pg16 image');
assert.ok(compose.includes('redis:7.2-alpine'), 'redis must use 7.2 alpine');
assert.match(compose, /172\.28\.0\.0\/16/);

// 6. init-extensions.sql: three extensions + HNSW cosine index on 1536-dim vector
const initSqlPath = path.join(ROOT, 'apps/backend/src/infra/postgres/init-extensions.sql');
const initSql = fs.readFileSync(initSqlPath, 'utf8');
for (const ext of ['uuid-ossp', 'pg_trgm', 'vector']) {
  assert.ok(initSql.includes(`CREATE EXTENSION IF NOT EXISTS "${ext}"`), `must enable ${ext}`);
}
assert.ok(initSql.includes('vector(1536)'), 'embedding must be vector(1536)');
assert.ok(initSql.includes('vector_cosine_ops'), 'HNSW must use cosine ops');
assert.ok(initSql.includes('USING hnsw'), 'must create HNSW index');

// 7. redis-mode pure helpers (real imported code)
assert.equal(resolveRedisMode(undefined), 'cluster');
assert.equal(resolveRedisMode(''), 'cluster');
assert.equal(resolveRedisMode('CLUSTER'), 'cluster');
assert.equal(resolveRedisMode('standalone'), 'standalone');
assert.equal(resolveRedisMode('  Standalone  '), 'standalone');
assert.equal(resolveRedisMode('foo'), 'cluster');

const fallbackNodes = parseRedisNodes(undefined);
assert.deepEqual(fallbackNodes, [{ host: '172.28.0.11', port: 6379 }]);
const emptyNodes = parseRedisNodes('');
assert.deepEqual(emptyNodes, [{ host: '172.28.0.11', port: 6379 }]);
const parsedNodes = parseRedisNodes('a:1,bad,c:NaN-port,hostonly');
assert.deepEqual(parsedNodes, [
  { host: 'a', port: 1 },
  { host: 'bad', port: 6379 },
  { host: 'c', port: 6379 },
  { host: 'hostonly', port: 6379 },
]);
assert.deepEqual(parseRedisNodes('x:6380', 'fallback:1'), [{ host: 'x', port: 6380 }]);
assert.deepEqual(parseRedisNodes('', 'fallback:1'), [{ host: 'fallback', port: 1 }]);

assert.equal(standaloneRedisUrl([{ host: 'h', port: 9 }], 'redis://explicit'), 'redis://explicit');
assert.equal(standaloneRedisUrl([{ host: 'h', port: 9 }], '   '), 'redis://h:9');
assert.equal(standaloneRedisUrl([], undefined), 'redis://localhost:6379');
assert.equal(standaloneRedisUrl([{ host: 'h', port: 9 }], null), 'redis://h:9');

// 8. postgresql.conf memory tuning baseline
const pgConfPath = path.join(ROOT, 'apps/backend/src/infra/postgres/postgresql.conf');
const pgConf = fs.readFileSync(pgConfPath, 'utf8');
assert.match(pgConf, /max_connections\s*=\s*300/);
assert.match(pgConf, /shared_buffers\s*=\s*1GB/);
assert.match(pgConf, /max_worker_processes\s*=\s*8/);

console.log('infra contract tests: 8/8 groups passed');