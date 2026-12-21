// SSOT Phase 000 — contract tests (happy + edge + failure)
import assert from 'node:assert';
import fs from 'node:fs';
import './support/backend-reflect';
import { backendRequire } from './support/backend-require';

import {
  ContentAccessTypeEnum,
  ProductTypeEnum,
  OrderStatusEnum,
  SlipVerificationPayloadSchema,
  EbookChunkPayloadSchema,
  RAM_GUARD_MB,
  SLIP_VERIFY_SLA_MS,
} from '../packages/shared/src/schemas/sdid-contract';

import {
  READER_WINDOW_RADIUS,
  readerWindowPages,
  readerEvictedPages,
  READER_RAM_BUDGET_MB,
} from '../packages/shared/src/schemas/reader.schema';

import { EntitlementGrantService } from '../apps/backend/src/modules/entitlement/services/entitlement-grant.service';
import { SlipVerificationService } from '../apps/backend/src/modules/payment/services/slip-verification.service';

void (async () => {
let checks = 0;
function ok(name: string): void {
  checks++;
  console.log(`  ✓ ${name}`);
}

const castR = (v: unknown): any => v;

const schemaSrc = fs.readFileSync(
  new URL('../packages/db/prisma/schema.prisma', import.meta.url),
  'utf8',
);
function prismaEnum(name: string): string[] {
  const m = schemaSrc.match(new RegExp(`enum ${name} \\{([^}]*)\\}`, 'm'));
  if (!m) throw new Error(`prisma enum ${name} not found`);
  return m[1]
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('//'));
}

assert.deepEqual([...ContentAccessTypeEnum.options], prismaEnum('ContentAccessType'));
ok('ContentAccessType enum matches Prisma');
assert.deepEqual([...ProductTypeEnum.options], prismaEnum('ProductType'));
ok('ProductType enum matches Prisma');
assert.deepEqual([...OrderStatusEnum.options], prismaEnum('OrderStatus'));
ok('OrderStatus enum matches Prisma');

const slipPayload = SlipVerificationPayloadSchema.parse({
  success: true,
  message: 'verified',
  orderStatus: 'COMPLETED',
  entitlementGranted: true,
});
assert.equal(slipPayload.orderStatus, 'COMPLETED');
assert.throws(() => SlipVerificationPayloadSchema.parse({ success: true, message: 'x', orderStatus: 'NOPE', entitlementGranted: true }));
ok('SlipVerificationPayload schema validates');

const chunkPayload = EbookChunkPayloadSchema.parse({
  pageNumber: 2,
  vectorSvgContent: '<svg/>',
  forensicWatermarkData: { watermarkText: 'wm', userIdHash: 'h', timestamp: '2026-01-01T00:00:00.000Z' },
  hasPrevious: true,
  hasNext: true,
});
assert.equal(chunkPayload.pageNumber, 2);
assert.throws(() => EbookChunkPayloadSchema.parse({ ...chunkPayload, pageNumber: 0 }));
assert.throws(() => EbookChunkPayloadSchema.parse({ ...chunkPayload, pageNumber: 1.5 }));
ok('EbookChunkPayload schema validates');

for (const model of ['User', 'Product', 'PhysicalDetail', 'EbookDetail', 'CourseDetail', 'Entitlement', 'Order', 'OrderItem', 'PaymentSlip', 'EbookReadingProgress', 'CourseLearningProgress']) {
  assert.match(schemaSrc, new RegExp(`^model ${model} \\{`, 'm'), `model ${model} missing`);
}
ok('phase 000 core models exist');

assert.match(schemaSrc, /model Entitlement \{[\s\S]*@@unique\(\[userId, productId\]\)/);
assert.match(schemaSrc, /model Entitlement \{[\s\S]*@@index\(\[userId\]\)/);
assert.match(schemaSrc, /model Product \{[\s\S]*@@index\(\[sellerId\]\)/);
assert.match(schemaSrc, /model Product \{[\s\S]*@@index\(\[productType\]\)/);
assert.match(schemaSrc, /model User \{[\s\S]*@@index\(\[lineUserId\]\)/);
ok('required indexes present');

const fakeRedis: any = {
  del: async () => undefined,
  publish: async () => undefined,
};
const svc = new EntitlementGrantService(castR(fakeRedis));

const unentitledPrisma: any = { entitlement: { findFirst: async () => null, findUnique: async () => null } };
assert.equal(await svc.hasAccess(unentitledPrisma, 'u1', 'p1'), false);
ok('unentitled access denied');

const entitledPrisma: any = { entitlement: { findFirst: async () => ({ id: 'e1' }), findUnique: async () => ({ id: 'e1' }) } };
assert.equal(await svc.hasAccess(entitledPrisma, 'u1', 'p1'), true);
ok('entitled access allowed');

const expiredPrisma: any = { entitlement: { findFirst: async () => null, findUnique: async () => ({ id: 'e1', expiresAt: new Date(Date.now() - 1000) }) } };
assert.equal(await svc.hasAccess(expiredPrisma, 'u1', 'p1'), false);
ok('expired access denied');

const fallbackPrisma: any = { entitlement: { findUnique: async () => ({ id: 'e1', expiresAt: new Date(Date.now() + 100000) }) } };
assert.equal(await svc.hasAccess(fallbackPrisma, 'u1', 'p1'), true);
const fallbackExpired: any = { entitlement: { findUnique: async () => ({ id: 'e1', expiresAt: new Date(Date.now() - 1000) }) } };
assert.equal(await svc.hasAccess(fallbackExpired, 'u1', 'p1'), false);
ok('gatekeeper expiry fallback works');

const granted: string[] = [];
const txCalls: string[] = [];
const txClient: any = {
  order: {
    findUnique: async () => ({ userId: 'u1' }),
    update: async (args: any) => { txCalls.push('order.update'); return { id: 'o1' }; },
  },
  paymentSlip: { update: async () => { txCalls.push('paymentSlip.update'); } },
  orderItem: { findMany: async () => [{ productId: 'p1' }, { productId: 'p2' }] },
  entitlement: {
    upsert: async (args: any) => {
      txCalls.push('entitlement.upsert');
      granted.push(args.create.productId);
      return { productId: args.create.productId };
    },
  },
};
const prismaFake: any = {
  $transaction: async (fn: any) => fn(txClient),
};
const easyslipFake = { verify: async () => ({ transRef: 'TR-1', amount: 100, receiverAccount: '12345' }) };

const slipSvc = new SlipVerificationService(prismaFake, easyslipFake);
const r1 = await slipSvc.verifyAndGrant('o1', 'http://x/slip.png', 100, '12345');
assert.equal((r1 as any).elapsedMs >= 0, true);
assert.ok(txCalls.includes('order.update'));
assert.ok(txCalls.includes('entitlement.upsert'));
assert.deepEqual([...new Set(granted)], ['p1', 'p2']);
ok('slip verification atomic grant');

const grantedSet = new Set<string>();
const tx2: any = {
  entitlement: {
    upsert: async (args: any) => {
      const pid = args.create.productId;
      grantedSet.add(pid);
      return { productId: pid };
    },
    findUnique: async () => null,
  },
};
const grantsSvc = new EntitlementGrantService(castR(fakeRedis));
const g1 = await grantsSvc.grantForOrder(tx2, 'u1', ['p1', 'p2']);
const g2 = await grantsSvc.grantForOrder(tx2, 'u1', ['p1', 'p2']);
assert.deepEqual(g1.sort(), ['p1', 'p2']);
assert.deepEqual(g2.sort(), ['p1', 'p2']);
assert.equal(grantedSet.size, 2, 'no duplicate entitlement rows');
ok('slip/entitlement idempotent re-grant');

const validChunk = EbookChunkPayloadSchema.parse({
  pageNumber: 1,
  vectorSvgContent: '<svg/>',
  forensicWatermarkData: { watermarkText: 'wm', userIdHash: 'h', timestamp: '2026-01-01T00:00:00.000Z' },
  hasPrevious: false,
  hasNext: true,
});
assert.equal(validChunk.hasPrevious, false);
assert.equal(validChunk.hasNext, true);
// first page / last page boundary still parses, but pageNumber must stay positive
assert.throws(() => EbookChunkPayloadSchema.parse({ ...validChunk, pageNumber: -1 }));
assert.throws(() => EbookChunkPayloadSchema.parse({ ...validChunk, forensicWatermarkData: { watermarkText: 'wm', userIdHash: 'h' } }));
ok('reader chunk contract');

assert.equal(RAM_GUARD_MB, 30);
assert.equal(SLIP_VERIFY_SLA_MS, 1000);
assert.equal(READER_RAM_BUDGET_MB, 30);
assert.equal(READER_WINDOW_RADIUS, 1);
const window = readerWindowPages(5);
assert.equal(window.length, 3);
assert.deepEqual(window, [4, 5, 6]);
const evicted = readerEvictedPages([4, 5, 6], [5, 6, 7]);
assert.deepEqual(evicted, [4]);
ok('memory protocol constants enforced');

console.log(`Phase000 contracts: ${checks} checks passed`);

})().catch((e) => { console.error(e); process.exit(1); });