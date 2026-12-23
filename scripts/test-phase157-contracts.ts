// SSOT Phase 157 §10.1 — LINE Mini App native contracts.
// Run: npx tsx scripts/test-phase157-contracts.ts
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ServiceMessageDeliveryStatusSchema, ServiceMessageDispatchPayloadSchema } from '../packages/shared/src/index';
import { resolvePlatformCapabilities } from '../apps/frontend/platform/domain/capabilities';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

function main(): void {
  // 1. Native helpers are capability-gated and stay on the single SDK site.
  {
    const adapter = readFileSync('apps/frontend/platform/infrastructure/liff-adapter.ts', 'utf8');
    for (const helper of ['shareViaLine', 'pickImageViaLine', 'scanCodeViaLine', 'closeLineWindowIfSupported']) {
      assert.ok(adapter.includes(helper), `adapter missing ${helper}`);
    }
    assert.ok(adapter.includes('canShareViaLine'), 'share is gated');
    assert.ok(adapter.includes('canPickImageNatively'), 'image picker is gated');
    assert.ok(adapter.includes('canUseLiffSdk'), 'scan/close are gated');
    assert.ok(adapter.includes('lib/liff/liff-sdk'), 'single LIFF import site');
    assert.ok(!/from\s+['"]@line\/liff['"]/.test(adapter), 'no static LINE SDK import');

    const sdk = readFileSync('apps/frontend/lib/liff/liff-sdk.ts', 'utf8');
    for (const fn of ['shareMessages', 'chooseImageFromDevice', 'scanCodeFromCamera', 'closeLineWindow']) {
      assert.ok(sdk.includes(fn), `sdk missing ${fn}`);
    }
    ok('liff adapter: share/chooseImage/scan/close gated by capabilities');
  }

  // 2. LIFF shell mounts SafeArea and gates keep-alive; Web never does.
  {
    const liffShell = readFileSync('apps/frontend/platform/presentation/liff-shell.tsx', 'utf8');
    assert.ok(liffShell.includes('SafeAreaProvider'), 'safe-area provider mounted in LIFF shell');
    assert.ok(liffShell.includes("useCapability('needsKeepAlive')"), 'keep-alive gated');
    const webShell = readFileSync('apps/frontend/platform/presentation/web-shell.tsx', 'utf8');
    assert.ok(!webShell.includes('SafeAreaProvider'), 'web shell has no LINE safe-area provider');
    assert.ok(!webShell.includes('KeepAliveProvider'), 'web shell has no keep-alive');
    const safeArea = readFileSync('apps/frontend/providers/SafeAreaProvider.tsx', 'utf8');
    assert.ok(!safeArea.includes('safe-area-skeleton'), 'no skeleton flash while detecting');
    ok('shells: safe-area only in LIFF, no skeleton flash, keep-alive gated');
  }

  // 3. Capability matrix matches the phase §2.3.
  {
    const liff = resolvePlatformCapabilities('LINE_LIFF_MOBILE');
    assert.equal(liff.canShareViaLine, true);
    assert.equal(liff.canPickImageNatively, true);
    assert.equal(liff.needsKeepAlive, true);
    const web = resolvePlatformCapabilities('WEB_DESKTOP_WORKSPACE');
    assert.equal(web.canShareViaLine, false, 'web uses Web Share/clipboard');
    assert.equal(web.canPickImageNatively, false, 'web uses file input');
    assert.equal(web.needsKeepAlive, false);
    ok('capability matrix: LIFF native vs Web fallback');
  }

  // 4. Service message contract (server-composed, idempotent, zero broadcast).
  {
    const payload = ServiceMessageDispatchPayloadSchema.parse({
      tenantId: 'default',
      userId: 'u1',
      lineUserId: 'U123',
      messageType: 'PAYMENT_RECEIPT',
      parameters: { orderNumber: 'ORD-1' },
      idempotencyKey: 'order:ORD-1:receipt',
    });
    assert.equal(payload.messageType, 'PAYMENT_RECEIPT');
    assert.equal(
      ServiceMessageDispatchPayloadSchema.safeParse({ ...payload, idempotencyKey: 'short' }).success,
      false,
      'idempotency key must be at least 8 chars when present',
    );
    assert.equal(
      ServiceMessageDispatchPayloadSchema.safeParse({ ...payload, messageType: 'BROADCAST' }).success,
      false,
      'unknown type rejected',
    );
    assert.equal(
      ServiceMessageDispatchPayloadSchema.safeParse({ ...payload, lineUserId: '' }).success,
      false,
      'line user id required',
    );
    const delivery = ServiceMessageDeliveryStatusSchema.parse({
      jobId: 'job-1',
      status: 'DELIVERED',
      costIncurred: 0,
    });
    assert.equal(delivery.costIncurred, 0, 'zero-broadcast rule');
    ok('service message contract: typed, idempotent, zero broadcast cost');
  }

  // 5. Docs.
  {
    assert.ok(existsSync('docs/adr/ADR-157-line-miniapp-native.md'), 'ADR-157 exists');
    assert.ok(existsSync('Phases/phase_157:lineminiapp-native.md'), 'phase document exists');
    ok('docs: ADR + phase document');
  }

  console.log(`\nPhase157 contracts: ${passed} groups passed`);
}

main();
