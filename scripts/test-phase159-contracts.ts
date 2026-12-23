// SSOT Phase 159 §10.1 — commerce/payment contracts.
// Run: npx tsx scripts/test-phase159-contracts.ts
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import {
  EntitlementGrantResultSchema,
  PaymentIntentStateEnum,
  promptPayExpiry,
} from '../packages/shared/src/index';
import { EntitlementGrantService } from '../apps/backend/src/modules/entitlement/services/entitlement-grant.service';
import { PromptpayExpiryServiceService } from '../apps/backend/src/modules/payment/services/promptpay-expiry.service';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

async function main(): Promise<void> {
  // 1. Payment intent lifecycle is server-owned and exhaustive.
  {
    for (const state of [
      'CREATED',
      'AWAITING_PAYMENT',
      'VERIFYING',
      'PAID',
      'NEEDS_REVIEW',
      'FAILED',
      'REFUNDED',
    ]) {
      assert.equal(PaymentIntentStateEnum.safeParse(state).success, true, state);
    }
    assert.equal(PaymentIntentStateEnum.safeParse('SUCCESS').success, false, 'unknown state rejected');
    ok('payment intent: 7 states, unknown rejected');
  }

  // 2. Detailed grant is idempotent and reports skipped products.
  {
    const rows = new Set<string>();
    const tx = {
      entitlement: {
        findUnique: async (args: { where: { userId_productId: { productId: string } } }) =>
          rows.has(args.where.userId_productId.productId) ? { id: 'e1' } : null,
        upsert: async (args: { where: { userId_productId: { productId: string } } }) => {
          const productId = args.where.userId_productId.productId;
          rows.add(productId);
          return { productId };
        },
      },
    };
    const redis = { del: async () => 1, publish: async () => 1 };
    const service = new EntitlementGrantService(redis as never);

    const first = await service.grantForOrderDetailed(tx as never, {
      orderId: 'order-1',
      userId: 'u1',
      productIds: ['p1', 'p2', 'p1'],
    });
    assert.deepEqual(first, { orderId: 'order-1', granted: ['p1', 'p2'], skipped: [], idempotent: false });
    assert.equal(EntitlementGrantResultSchema.safeParse(first).success, true);

    const replay = await service.grantForOrderDetailed(tx as never, {
      orderId: 'order-1',
      userId: 'u1',
      productIds: ['p1', 'p2'],
    });
    assert.deepEqual(replay, { orderId: 'order-1', granted: [], skipped: ['p1', 'p2'], idempotent: true });

    // Legacy API keeps its old semantics (returns every product id).
    const legacy = await service.grantForOrder(tx as never, 'u1', ['p1', 'p2']);
    assert.deepEqual(legacy, ['p1', 'p2']);
    ok('entitlement grant: first run grants, replay skips, legacy API unchanged');
  }

  // 3. PromptPay expiry has one 15-minute source.
  {
    const service = new PromptpayExpiryServiceService();
    const base = new Date('2026-12-23T10:00:00.000Z');
    const expiresAt = service.expiryFrom(base);
    assert.equal(expiresAt, promptPayExpiry(base));
    assert.equal(new Date(expiresAt).getTime() - base.getTime(), 15 * 60_000);
    assert.equal(service.remainingMs(expiresAt, base), 15 * 60_000);
    assert.equal(service.isExpired(expiresAt, base), false);
    assert.equal(service.isExpired(expiresAt, new Date(base.getTime() + 16 * 60_000)), true);
    assert.equal(service.isExpired('not-a-date', base), true, 'invalid timestamp fails closed');
    ok('promptpay expiry: 15-minute window, fails closed');
  }

  // 4. Docs.
  {
    assert.ok(existsSync('docs/adr/ADR-159-commerce-payment-hardening.md'), 'ADR-159 exists');
    assert.ok(existsSync('Phases/phase_159:commercepayment.md'), 'phase document exists');
    ok('docs: ADR + phase document');
  }

  console.log(`\nPhase159 contracts: ${passed} groups passed`);
}

void main();
