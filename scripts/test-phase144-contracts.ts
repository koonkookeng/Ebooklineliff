// SSOT Phase 144 §10-11 — health-probe rate-limit exemption + k6 smoke contracts
// (exempt paths, guard ordering, smoke profile shape, measured report honesty,
// memory).
// Run: npx tsx scripts/test-phase144-contracts.ts (loop 3x before mark complete per skill.md)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isRateLimitExemptPath } from '../apps/backend/src/modules/security/guards/rate-limiter.guard';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}

const read = (p: string): string => readFileSync(p, 'utf8');

// ---------- 1. Exempt path classifier ----------
function sectionExempt(): void {
  for (const path of [
    '/health',
    '/healthz',
    '/healthz/live',
    '/healthz/readiness',
    '/api/v1/health',
    '/api/v1/healthz/live',
    '/api/v1/healthz/readiness?probe=1',
  ]) {
    assert.equal(isRateLimitExemptPath(path), true, `${path} must be exempt`);
  }
  for (const path of [
    undefined,
    null,
    '',
    '/',
    '/graphql',
    '/api/v1/orders',
    '/api/v1/healthcheck',
    '/api/v1/healthz-evil',
    '/api/v1/admin/users',
  ]) {
    assert.equal(isRateLimitExemptPath(path), false, `${String(path)} must stay limited`);
  }
  ok('Exempt: health/healthz (with global prefix + query) only, no prefix-confusion');
}

// ---------- 2. Guard applies the bypass before counting ----------
function sectionGuard(): void {
  const guard = read('apps/backend/src/modules/security/guards/rate-limiter.guard.ts');
  const bypass = guard.indexOf('if (isRateLimitExemptPath(');
  const blockGet = guard.indexOf("await this.redis.get(attackerBlockKey");
  const incr = guard.indexOf('await this.redis.incr(');
  assert.ok(bypass >= 0, 'guard must call the exempt helper');
  assert.ok(bypass < blockGet && bypass < incr, 'bypass must run before block-list/counter');
  assert.ok(guard.includes("from '@repo/shared'"), 'rules stay in the shared SSOT');
  assert.ok(read('apps/backend/src/modules/security/security.module.ts').includes('{ provide: APP_GUARD, useExisting: RateLimiterGuard }'));
  ok('Guard: exemption precedes Redis get/incr, still registered as APP_GUARD');
}

// ---------- 3. k6 smoke profile ----------
function sectionK6(): void {
  const script = read('test/k6/smoke-local.js');
  assert.ok(script.includes("from 'k6/http'"));
  assert.ok(script.includes("http_req_duration: ['p(95)<200', 'p(99)<500']"));
  assert.ok(script.includes("http_req_failed: ['rate<0.01']"));
  assert.ok(script.includes("__ENV.VUS") && script.includes("__ENV.DURATION"));
  assert.ok(script.includes('/api/v1/health') && script.includes('/api/v1/healthz/live'));
  assert.ok(!script.includes('target: 100000'), 'smoke must not pretend to be the 100k profile');
  ok('k6: env-driven VUs/duration, p95/p99 + error thresholds, health surface only');
}

// ---------- 4. Report is honest and evidence-backed ----------
function sectionReport(): void {
  const report = read('docs/load-test-2026-12-22.md');
  for (const marker of ['61,480', '3,072 req/s', '8.95 ms', '66.68 ms', '99.95%', '429', 'What this does NOT prove', '50,000 VUs']) {
    assert.ok(report.includes(marker), `report missing ${marker}`);
  }
  assert.ok(report.includes('Fixed:'), 'report must record the fix status');
  assert.ok(report.includes('Nest application successfully started'), 'report must cite the real boot evidence');
  ok('Report: real numbers recorded, scale limits and fix status explicit');
}

// ---------- 5. No regression in the global limit rule ----------
function sectionRule(): void {
  const guard = read('apps/backend/src/modules/security/guards/rate-limiter.guard.ts');
  assert.ok(guard.includes('maxRequestsPerMinute: 30'));
  assert.ok(guard.includes('return true; // fail-open'), 'Redis outage must stay fail-open');
  assert.ok(guard.includes('ForbiddenException'), 'blocked IPs must still be rejected');
  ok('Rule: 30/min default, blocked-IP rejection and fail-open preserved');
}

// ---------- 6. Memory ----------
function sectionMemory(): void {
  assert.ok(read('memory.md').includes('Phase 144'));
  ok('Memory: Phase 144 recorded');
}

function main(): void {
  sectionExempt();
  sectionGuard();
  sectionK6();
  sectionReport();
  sectionRule();
  sectionMemory();
}

try {
  main();
  console.log(`\nPhase144 contracts: ${passed} checks passed`);
} catch (e) {
  console.error(e);
  process.exit(1);
}
