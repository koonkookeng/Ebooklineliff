// SSOT Phase 164 §10 / §12 Task 10 — observability, resilience, chaos & load.
// Run: npx tsx scripts/test-phase164-contracts.ts
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  ChaosFaultTypeEnum,
  CircuitStateEnum,
  LOAD_TARGET_CCU,
  PerformanceMetricReportSchema,
  SloTargetSchema,
  SystemMetricsTelemetrySchema,
  TelemetryIngestSchema,
  TraceSpanSchema,
} from '../packages/shared/src/index';
import { GoLiveAuditService } from '../apps/backend/src/modules/health/go-live-audit.service';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

async function main(): Promise<void> {
  // 1. SLO contract (§3.2): bounded target + closed metric/window vocabulary.
  {
    const target = SloTargetSchema.parse({
      name: 'api-availability',
      target: 0.999,
      window: '30d',
      metric: 'AVAILABILITY',
    });
    assert.equal(target.target, 0.999);
    for (const metric of ['AVAILABILITY', 'LATENCY_P95', 'ERROR_RATE']) {
      assert.equal(SloTargetSchema.safeParse({ ...target, metric }).success, true, metric);
    }
    assert.equal(SloTargetSchema.safeParse({ ...target, target: 1.5 }).success, false, 'target > 1 rejected');
    assert.equal(SloTargetSchema.safeParse({ ...target, target: -0.1 }).success, false, 'target < 0 rejected');
    assert.equal(SloTargetSchema.safeParse({ ...target, metric: 'THROUGHPUT' }).success, false, 'bad metric');
    assert.equal(SloTargetSchema.safeParse({ ...target, window: '90d' }).success, false, 'bad window');
    assert.equal(SloTargetSchema.safeParse({ ...target, name: '' }).success, false, 'name required');
    ok('SloTarget: valid accepted; target>1, bad metric/window/name rejected');
  }

  // 2. Trace span contract (§3.2): W3C-ish id lengths + platform/status enums.
  {
    const span = TraceSpanSchema.parse({
      traceId: '0123456789abcdef0123456789abcdef',
      spanId: '0123456789abcdef',
      name: 'reader.chunk',
      durationMs: 12.5,
      platform: 'LINE_LIFF',
      status: 'OK',
    });
    assert.equal(span.platform, 'LINE_LIFF');
    assert.equal(TraceSpanSchema.safeParse({ ...span, traceId: 'short' }).success, false, 'traceId >= 16');
    assert.equal(TraceSpanSchema.safeParse({ ...span, spanId: 'short' }).success, false, 'spanId >= 8');
    assert.equal(TraceSpanSchema.safeParse({ ...span, durationMs: -1 }).success, false, 'duration non-negative');
    assert.equal(TraceSpanSchema.safeParse({ ...span, platform: 'IOS' }).success, false, 'bad platform');
    assert.equal(TraceSpanSchema.safeParse({ ...span, status: 'TIMEOUT' }).success, false, 'bad status');
    for (const platform of ['LINE_LIFF', 'WEB', 'BACKEND']) {
      assert.equal(TraceSpanSchema.safeParse({ ...span, platform }).success, true, platform);
    }
    for (const status of ['OK', 'ERROR']) {
      assert.equal(TraceSpanSchema.safeParse({ ...span, status }).success, true, status);
    }
    ok('TraceSpan: id lengths + platform/status enums enforced');
  }

  // 3. Telemetry payloads stay PII/token/slip-free (§8).
  {
    const forbidden = ['password', 'token', 'slipimage', 'phone', 'email', 'bankaccount', 'idcard'];
    const payloads: Record<string, { shape: Record<string, unknown> }> = {
      TelemetryIngestSchema,
      TraceSpanSchema,
      SloTargetSchema,
      SystemMetricsTelemetrySchema,
      PerformanceMetricReportSchema,
    };
    for (const [name, schema] of Object.entries(payloads)) {
      const keys = Object.keys(schema.shape).map((k) => k.toLowerCase());
      for (const bad of forbidden) {
        assert.ok(
          !keys.some((k) => k === bad || k.includes(bad)),
          `${name} leaks forbidden field ${bad}`,
        );
      }
    }
    // The RUM ingest body carries numbers + route only; nothing personal.
    const ingest = TelemetryIngestSchema.parse({
      metricType: 'LARGEST_CONTENTFUL_PAINT',
      value: 1200,
      route: '/reader/42',
      effectiveType: '4g',
    });
    assert.deepEqual(Object.keys(ingest).sort(), ['effectiveType', 'metricType', 'route', 'value']);
    const perfSource = readFileSync('packages/shared/src/schemas/performance.schema.ts', 'utf8');
    for (const bad of ['password', 'slipImageUrl', 'phone', 'email']) {
      assert.ok(!perfSource.toLowerCase().includes(bad.toLowerCase()), `performance schema mentions ${bad}`);
    }
    ok('Telemetry/performance payload contracts carry no PII/token/slip fields');
  }

  // 4. Chaos matrix: Redis-down, provider-timeout, R2-error (§12 tasks 5-7).
  {
    for (const fault of ['REDIS_DOWN', 'EASYSLIP_TIMEOUT', 'R2_STORAGE_LATENCY']) {
      assert.equal(ChaosFaultTypeEnum.safeParse(fault).success, true, fault);
    }
    const redis = readFileSync('apps/backend/src/modules/chaos/interceptors/redis-fault.interceptor.ts', 'utf8');
    assert.ok(redis.includes('REDIS_DOWN') && redis.includes('CHAOS_REDIS_DOWN'), 'Redis-down scenario');
    const slip = readFileSync('apps/backend/src/modules/chaos/interceptors/easyslip-chaos.proxy.ts', 'utf8');
    assert.ok(slip.includes('EASYSLIP_TIMEOUT') && slip.includes('EASYSLIP_500_ERROR'), 'provider-timeout scenario');
    const r2 = readFileSync('apps/backend/src/modules/chaos/interceptors/r2-fault.interceptor.ts', 'utf8');
    assert.ok(r2.includes('R2_STORAGE_LATENCY') && r2.includes('CHAOS_R2_ERROR'), 'R2-error scenario');
    const injector = readFileSync('apps/backend/src/modules/chaos/chaos-injector.service.ts', 'utf8');
    assert.ok(injector.includes('CHAOS_ENABLED') && injector.includes('drillsEnabled'), 'fail-closed drill gate');
    ok('Chaos: Redis-down + provider-timeout + R2-error behind the drill gate');
  }

  // 5. Circuit breaker exposes OPEN/HALF_OPEN recovery (§5 resilience).
  {
    for (const state of ['CLOSED', 'OPEN', 'HALF_OPEN']) {
      assert.equal(CircuitStateEnum.safeParse(state).success, true, state);
    }
    const breaker = readFileSync('apps/backend/src/modules/resilience/services/circuit-breaker.service.ts', 'utf8');
    assert.ok(breaker.includes('tryPromoteToHalfOpen'), 'OPEN -> HALF_OPEN promotion');
    assert.ok(breaker.includes("'HALF_OPEN'") && breaker.includes("'OPEN'"), 'both states written');
    assert.ok(breaker.includes('fallbackAction'), 'degraded fallback path');
    ok('Circuit breaker: CLOSED/OPEN/HALF_OPEN with probe promotion + fallback');
  }

  // 6. k6 has a 100k-capable profile and a smoke profile (§6.2).
  {
    assert.equal(LOAD_TARGET_CCU, 100000);
    const mixed = readFileSync('test/k6/phase126-mixed-peak.js', 'utf8');
    assert.ok(/target:\s*100000/.test(mixed), '100k ramp target');
    const smoke = readFileSync('test/k6/smoke-local.js', 'utf8');
    assert.ok(smoke.includes('vus') && smoke.includes('duration'), 'smoke profile');
    assert.ok(existsSync('test/k6/phase130-go-live.js'), 'go-live profile present');
    ok('k6: 100k mixed-peak profile + smoke profile');
  }

  // 7. Readiness probes DB, Redis and R2 (§6.2 / Phase 164 defect fix).
  {
    const svc = new GoLiveAuditService(
      { queryRaw: async () => [{ ok: 1 }] },
      { get: async () => null },
      { probe: async () => true },
      { probe: async () => true },
    );
    const ready = await svc.readiness();
    assert.equal(ready.status, 'HEALTHY');
    assert.equal(ready.database.up, true);
    assert.equal(ready.redis.up, true);
    assert.equal(ready.r2.up, true);
    assert.ok(!JSON.stringify(ready).match(/postgres:\/\/|SECRET|PASSWORD/i), 'redacted envelope');

    const dbDown = new GoLiveAuditService({ queryRaw: async () => { throw new Error('down'); } }, { get: async () => null });
    assert.equal((await dbDown.readiness()).status, 'CRITICAL_FAILURE');

    const redisDown = new GoLiveAuditService({ queryRaw: async () => [{}] }, { get: async () => { throw new Error('cluster down'); } });
    assert.equal((await redisDown.readiness()).status, 'DEGRADED');

    const r2Down = new GoLiveAuditService(
      { queryRaw: async () => [{}] },
      { get: async () => null },
      { probe: async () => true },
      { probe: async () => false },
    );
    const r2Probe = await r2Down.readiness();
    assert.equal(r2Probe.r2.up, false, 'R2 outage surfaces');
    assert.equal(r2Probe.status, 'DEGRADED', 'R2 outage degrades, not critical');

    const module = readFileSync('apps/backend/src/modules/health/health.module.ts', 'utf8');
    assert.ok(module.includes('R2StorageService') && module.includes('r2.probe()'), 'readiness wires the R2 vault');
    ok('Readiness: DB + Redis + R2 (critical/maintenance/degraded matrix)');
  }

  // 8. DR runbook + drill/load evidence docs exist and state RTO/RPO (§12 task 9).
  {
    for (const doc of ['docs/operations-runbook.md', 'docs/dr-drill-2026-12-22.md', 'docs/load-test-2026-12-22.md']) {
      assert.ok(existsSync(doc), `${doc} exists`);
    }
    const runbook = readFileSync('docs/operations-runbook.md', 'utf8');
    assert.ok(runbook.includes('RTO') && runbook.includes('RPO'), 'runbook states RTO/RPO');
    const drill = readFileSync('docs/dr-drill-2026-12-22.md', 'utf8');
    assert.ok(/RTO/.test(drill) && /RPO/.test(drill), 'drill records RTO/RPO');
    assert.ok(existsSync('scripts/ops/db-restore-drill.sh'), 'restore drill script');
    ok('DR: runbook + restore drill evidence (RTO/RPO) + load report');
  }

  // 9. ADR + phase document (§11 Gate 9).
  {
    assert.ok(existsSync('docs/adr/ADR-164-observability-load.md'), 'ADR-164 exists');
    assert.ok(existsSync('Phases/phase_164:observabilityload.md'), 'phase document exists');
    ok('docs: ADR-164 + phase document');
  }

  console.log(`\nPhase164 contracts: ${passed} groups passed`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
