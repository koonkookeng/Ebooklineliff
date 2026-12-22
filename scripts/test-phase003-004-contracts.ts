// SSOT Phase 003+004 — contract tests (happy + edge + failure)
import assert from 'node:assert';
import fs from 'node:fs';
import './support/backend-reflect';
import { backendRequire } from './support/backend-require';
const { UnauthorizedException, BadRequestException } = backendRequire('@nestjs/common') as {
  UnauthorizedException: new (message?: string) => Error;
  BadRequestException: new (message?: string) => Error;
};
const { GqlExecutionContext } = backendRequire('@nestjs/graphql') as {
  GqlExecutionContext: { create: (ctx: unknown) => unknown };
};
import { GqlAuthGuard } from '../apps/backend/src/modules/auth/guards/gql-auth.guard';
import {
  AuthenticateLineLiffInputSchema,
  GetEbookChunkInputSchema,
  CreateOrderInputSchema,
  EasySlipWebhookPayloadSchema,
} from '../packages/shared/src/index';
import {
  UserRoleEnum,
  KYCStatusEnum,
  thaiIdChecksum,
  UserAddressSchema,
  CreatorKYCSchema,
  UserProfileSchema,
} from '../packages/shared/src/schemas/identity.zod';

// ---- Phase 003: identity ----
assert.deepEqual(UserRoleEnum.options, [
  'SUPER_ADMIN',
  'FINANCE_ADMIN',
  'CONTENT_MODERATOR',
  'SUPPORT_STAFF',
  'INSTRUCTOR',
  'SELLER',
  'MEMBER',
]);
assert.deepEqual(KYCStatusEnum.options, ['NOT_SUBMITTED', 'PENDING', 'VERIFIED', 'REJECTED']);

// Thai ID checksum: valid fixture '1100400123450' (spec), invalid variants
assert.equal(thaiIdChecksum('1100400123450'), true);
assert.equal(thaiIdChecksum('1100400123451'), false);
assert.equal(thaiIdChecksum('123'), false);
assert.equal(thaiIdChecksum('abcdefghijklm'), false);
assert.equal(thaiIdChecksum('0000000000000'), false);
assert.equal(thaiIdChecksum(''), false);

const address = {
  recipient: 'สมชาย ใจดี',
  phoneNumber: '0812345678',
  addressLine1: '123/45 ถนนสุขุมวิท แขวงคลองเตย',
  subdistrict: 'คลองเตย',
  district: 'คลองเตย',
  province: 'กรุงเทพมหานคร',
  postalCode: '10110',
};
const parsedAddress = UserAddressSchema.parse(address);
assert.equal(parsedAddress.isDefault, false);
assert.doesNotThrow(() => UserAddressSchema.parse(address));
assert.throws(() => UserAddressSchema.parse({ ...address, phoneNumber: '123' }));
assert.throws(() => UserAddressSchema.parse({ ...address, postalCode: '1011' }));
assert.throws(() => UserAddressSchema.parse({ ...address, recipient: 'A' }));
assert.throws(() => UserAddressSchema.parse({ ...address, addressLine1: 'sho' }));
assert.throws(() => UserAddressSchema.parse({ ...address, postalCode: 'abcde' }));

const kyc = {
  idCardNumber: '1100400123450',
  idCardImageUrl: 'https://r2.vault/kyc/test.png',
  bankName: 'Kasikorn Bank',
  bankAccountNumber: '1234567890',
  bankAccountName: 'Test User',
};
assert.doesNotThrow(() => CreatorKYCSchema.parse(kyc));
assert.throws(() => CreatorKYCSchema.parse({ ...kyc, idCardNumber: '1100400123451' }));
assert.throws(() => CreatorKYCSchema.parse({ ...kyc, idCardImageUrl: 'not-a-url' }));
assert.throws(() => CreatorKYCSchema.parse({ ...kyc, bankName: 'A' }));
assert.throws(() => CreatorKYCSchema.parse({ ...kyc, bankAccountNumber: '123' }));
assert.throws(() => CreatorKYCSchema.parse({ ...kyc, bankAccountName: 'A' }));
assert.doesNotThrow(() => CreatorKYCSchema.parse({ ...kyc, taxId: undefined }));

assert.doesNotThrow(() =>
  UserProfileSchema.parse({
    id: '123e4567-e89b-12d3-a456-426614174000',
    lineUserId: 'U123',
    email: 'a@b.co',
    phone: '0812345678',
    displayName: 'Test',
    avatarUrl: null,
    role: 'MEMBER',
    kycStatus: 'NOT_SUBMITTED',
    walletBalance: 0,
    rewardPoints: 0,
    affiliateCode: 'AFF-1',
  }),
);
assert.throws(() =>
  UserProfileSchema.parse({
    id: 'not-uuid',
    lineUserId: 'U123',
    email: 'a@b.co',
    phone: '0812345678',
    displayName: 'Test',
    avatarUrl: null,
    role: 'MEMBER',
    kycStatus: 'NOT_SUBMITTED',
    walletBalance: 0,
    rewardPoints: 0,
    affiliateCode: 'AFF-1',
  }),
);
assert.throws(() =>
  UserProfileSchema.parse({
    id: '123e4567-e89b-12d3-a456-426614174000',
    lineUserId: 'U123',
    email: 'not-email',
    phone: '0812345678',
    displayName: 'Test',
    avatarUrl: null,
    role: 'MEMBER',
    kycStatus: 'NOT_SUBMITTED',
    walletBalance: 0,
    rewardPoints: 0,
    affiliateCode: 'AFF-1',
  }),
);
assert.throws(() =>
  UserProfileSchema.parse({
    id: '123e4567-e89b-12d3-a456-426614174000',
    lineUserId: 'U123',
    email: 'a@b.co',
    phone: '0812345678',
    displayName: 'Test',
    avatarUrl: 'not-a-url',
    role: 'MEMBER',
    kycStatus: 'NOT_SUBMITTED',
    walletBalance: 0,
    rewardPoints: 1.5,
    affiliateCode: 'AFF-1',
  }),
);

// ---- Phase 004: graphql + webhook ----
AuthenticateLineLiffInputSchema.parse({
  accessToken: 'line-access-token-123',
  tenantId: '123e4567-e89b-12d3-a456-426614174000',
});
assert.throws(() =>
  AuthenticateLineLiffInputSchema.parse({ accessToken: 'short', tenantId: 'not-uuid' }),
);
GetEbookChunkInputSchema.parse({
  productId: '123e4567-e89b-12d3-a456-426614174000',
  pageNumber: 3,
});
assert.throws(() =>
  GetEbookChunkInputSchema.parse({
    productId: '123e4567-e89b-12d3-a456-426614174000',
    pageNumber: 0,
  }),
);
CreateOrderInputSchema.parse({
  tenantId: '123e4567-e89b-12d3-a456-426614174000',
  items: [{ productId: '123e4567-e89b-12d3-a456-426614174000', quantity: 2 }],
});
assert.throws(() => CreateOrderInputSchema.parse({ items: [] }));

const slip = {
  event: 'slip.verify',
  transRef: 'ORD-1',
  date: '2026-01-01',
  amount: { value: 199.5 },
  sender: { bank: { id: '004', name: 'KBANK' }, account: { name: 'A', value: '123' } },
  receiver: { bank: { id: '004', name: 'KBANK' }, account: { name: 'Shop', value: '456' } },
};
EasySlipWebhookPayloadSchema.parse(slip);
assert.throws(() => EasySlipWebhookPayloadSchema.parse({ ...slip, amount: { value: -5 } }));

// ---- Phase 003 REVIEW: address-book service (default-flip + ownership) ----
import { IdentityService } from '../apps/backend/src/modules/identity/application/identity.service';

// ---- Phase 004 REVIEW: GQL guard fails closed in production ----
{
  const guard = new GqlAuthGuard();
  const origCreate = GqlExecutionContext.create;
  const prevEnv = process.env.NODE_ENV;
  const withReq = (req: Record<string, unknown>): boolean => {
    (GqlExecutionContext as unknown as { create: (c: unknown) => unknown }).create =
      () => ({ getContext: () => ({ req }) });
    return guard.canActivate({} as never);
  };
  try {
    process.env.NODE_ENV = 'test';
    const devReq: Record<string, unknown> = { headers: { authorization: 'Bearer abcdefghij' } };
    assert.equal(withReq(devReq), true);
    assert.deepEqual(devReq['user'], { id: 'anonymous' });
    assert.throws(() => withReq({ headers: {} }), UnauthorizedException);
    process.env.NODE_ENV = 'production';
    const authed: Record<string, unknown> = {
      headers: { authorization: 'Bearer abcdefghij' },
      user: { id: 'u1' },
    };
    assert.equal(withReq(authed), true);
    assert.deepEqual(authed['user'], { id: 'u1' });
    assert.throws(
      () => withReq({ headers: { authorization: 'Bearer abcdefghij' } }),
      UnauthorizedException,
    );
  } finally {
    (GqlExecutionContext as unknown as { create: unknown }).create = origCreate;
    process.env.NODE_ENV = prevEnv;
  }
}

async function runProvisionGroup(): Promise<void> {
  const prismaMock = {
    user: {
      async upsert(args: { create: Record<string, unknown> }) {
        return { id: 'u-prov', ...args.create };
      },
    },
  };
  const svc = new IdentityService(prismaMock as never);
  const u = (await svc.provisionFromLineLogin('LINE_X', 'Tester', 'https://a/b.png')) as Record<string, unknown>;
  assert.equal(u['lineUserId'], 'LINE_X');
  assert.equal(u['displayName'], 'Tester');
  assert.equal(u['avatarUrl'], 'https://a/b.png');
}

async function runAddressGroups(): Promise<void> {
const A_OLD = '123e4567-e89b-12d3-a456-426614174001';
const addressRows: Array<Record<string, unknown>> = [
  { id: A_OLD, userId: 'u1', recipient: 'Old', phoneNumber: '0812345678', addressLine1: '12345 Long street', subdistrict: 'Klong', district: 'Klong', province: 'Bangkok', postalCode: '10110', isDefault: true },
];
const addressDb = {
  $transaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => fn(addressDb),
  userAddress: {
    async updateMany(a: { where: Record<string, unknown>; data: Record<string, unknown> }) {
      let count = 0;
      for (const row of addressRows) {
        if (row['userId'] === a.where['userId'] && row['isDefault'] === true) {
          Object.assign(row, a.data);
          count += 1;
        }
      }
      return { count };
    },
    async findFirst(a: { where: { id: string; userId: string } }) {
      return (
        addressRows.find(
          (r) => r['id'] === a.where.id && r['userId'] === a.where.userId,
        ) ?? null
      );
    },
    async update(a: { where: { id: string }; data: Record<string, unknown> }) {
      const row = addressRows.find((r) => r['id'] === a.where.id);
      if (!row) throw new Error('not found');
      Object.assign(row, a.data);
      return row;
    },
    async create(a: { data: Record<string, unknown> }) {
      const row = { id: '123e4567-e89b-12d3-a456-426614174002', ...a.data };
      addressRows.push(row);
      return row;
    },
    async deleteMany(a: { where: Record<string, unknown> }) {
      const before = addressRows.length;
      for (let i = addressRows.length - 1; i >= 0; i--) {
        if (addressRows[i]['id'] === a.where['id'] && addressRows[i]['userId'] === a.where['userId']) {
          addressRows.splice(i, 1);
        }
      }
      return { count: before - addressRows.length };
    },
  },
};
const identitySvc = new IdentityService(addressDb as never);

const created = (await identitySvc.upsertAddress('u1', {
  recipient: 'สมชาย ใจดี',
  phoneNumber: '0812345678',
  addressLine1: '123/45 ถนนสุขุมวิท แขวงคลองเตย',
  subdistrict: 'คลองเตย',
  district: 'คลองเตย',
  province: 'กรุงเทพมหานคร',
  postalCode: '10110',
  isDefault: true,
})) as Record<string, unknown>;
// Default flip: the previous default row must be unset.
assert.equal(addressRows.find((r) => r['id'] === A_OLD)?.['isDefault'], false);
assert.equal(created['isDefault'], true);
assert.throws(() =>
  UserAddressSchema.parse({
    recipient: 'A',
    phoneNumber: '123',
    addressLine1: 'x',
    subdistrict: 'K',
    district: 'K',
    province: 'BKK',
    postalCode: '1011',
  }),
);
const updated = (await identitySvc.upsertAddress('u1', {
  id: created['id'] as string,
  recipient: 'สมชาย ใจดี',
  phoneNumber: '0812345678',
  addressLine1: '999/9 ถนนยาวกว่าห้าตัวอักษร',
  subdistrict: 'คลองเตย',
  district: 'คลองเตย',
  province: 'กรุงเทพมหานคร',
  postalCode: '10110',
  isDefault: false,
})) as Record<string, unknown>;
assert.equal(updated['addressLine1'], '999/9 ถนนยาวกว่าห้าตัวอักษร');
// IDOR guard: another user must not take over the address row, and ownership
// must not be transferable through the update payload.
await assert.rejects(
  () =>
    identitySvc.upsertAddress('intruder', {
      id: created['id'] as string,
      recipient: 'ผู้บุกรุก',
      phoneNumber: '0812345678',
      addressLine1: '999/9 ถนนยาวกว่าห้าตัวอักษร',
      subdistrict: 'คลองเตย',
      district: 'คลองเตย',
      province: 'กรุงเทพมหานคร',
      postalCode: '10110',
      isDefault: false,
    }),
  /Address not found/,
);
assert.equal(addressRows.find((r) => r['id'] === created['id'])?.['recipient'], 'สมชาย ใจดี');
assert.deepEqual(await identitySvc.deleteAddress('u1', created['id'] as string), { count: 1 });
assert.deepEqual(await identitySvc.deleteAddress('u1', A_OLD), { count: 1 });
assert.deepEqual(await identitySvc.deleteAddress('intruder', A_OLD), { count: 0 });
}

// Phase 004 SSOT hygiene: the Apollo context bridge must stay strictly typed.
assert.ok(
  !fs.readFileSync('apps/backend/src/infra/apollo/apollo-server.module.ts', 'utf8').includes('(arg: any)'),
  'Apollo context factory must not leak any',
);

// Phase 004 REVIEW: Apollo module/context strict typing + production
// playground/introspection expectations (source-level: module config is
// evaluated at import time from NODE_ENV).
{
  const apolloSource = fs.readFileSync(
    'apps/backend/src/infra/apollo/apollo-server.module.ts',
    'utf8',
  );
  const contextSource = fs.readFileSync(
    'apps/backend/src/api/graphql/context/graphql-context.factory.ts',
    'utf8',
  );
  assert.ok(!/\bany\b/.test(apolloSource), 'Apollo module must not leak any');
  assert.ok(!/\bany\b/.test(contextSource), 'GraphQL context factory must not leak any');
  assert.match(
    apolloSource,
    /const IS_PRODUCTION = process\.env\.NODE_ENV === 'production'/,
    'Apollo config derives production flag from NODE_ENV',
  );
  assert.match(apolloSource, /playground:\s*!IS_PRODUCTION/, 'playground disabled in production');
  assert.match(
    apolloSource,
    /introspection:\s*!IS_PRODUCTION/,
    'introspection disabled in production',
  );
  assert.ok(!/playground:\s*true/.test(apolloSource), 'no unconditional playground');
  assert.ok(!/introspection:\s*true/.test(apolloSource), 'no unconditional introspection');
  assert.ok(
    apolloSource.includes('buildGraphQLContext({ req })'),
    'Apollo module delegates context building to shared factory',
  );
}

// Phase 004 REVIEW: HMAC signature guard (valid/forged/malformed/missing secret).
async function runHmacGuardGroup(): Promise<void> {
  const crypto = await import('node:crypto');
  const { HmacSignatureGuard } = await import(
    '../apps/backend/src/api/webhooks/guards/hmac-signature.guard'
  );
  const guard = new HmacSignatureGuard();
  const contextFor = (request: Record<string, unknown>) =>
    ({
      switchToHttp: () => ({ getRequest: () => request }),
    }) as never;
  const prevSecret = process.env.EASYSLIP_WEBHOOK_SECRET;
  const secret = 'test-easyslip-webhook-secret';
  const body = { event: 'slip.verify', transRef: 'ORD-1', amount: { value: 199.5 } };
  const sign = (payload: unknown, key: string) =>
    crypto.createHmac('sha256', key).update(JSON.stringify(payload)).digest('hex');
  const expectUnauthorized = (fn: () => unknown, label: string): void => {
    let caught: unknown;
    try {
      fn();
    } catch (err) {
      caught = err;
    }
    assert.ok(
      caught instanceof UnauthorizedException,
      `${label}: expected UnauthorizedException, got ${String(caught)}`,
    );
  };
  try {
    process.env.EASYSLIP_WEBHOOK_SECRET = secret;
    const validSignature = sign(body, secret);
    assert.equal(
      guard.canActivate(
        contextFor({ headers: { 'x-easyslip-signature': validSignature }, body }),
      ),
      true,
      'valid HMAC passes',
    );

    const forgedSignature = sign(body, 'wrong-secret');
    expectUnauthorized(
      () =>
        guard.canActivate(
          contextFor({ headers: { 'x-easyslip-signature': forgedSignature }, body }),
        ),
      'forged same-length signature',
    );
    expectUnauthorized(
      () =>
        guard.canActivate(
          contextFor({
            headers: { 'x-easyslip-signature': validSignature },
            body: { ...body, amount: { value: 1 } },
          }),
        ),
      'tampered body',
    );
    expectUnauthorized(
      () => guard.canActivate(contextFor({ headers: {}, body })),
      'missing signature',
    );

    // Malformed short signature: length mismatch must reject as
    // UnauthorizedException, never throw RangeError from timingSafeEqual.
    let malformedError: unknown;
    try {
      guard.canActivate(contextFor({ headers: { 'x-easyslip-signature': 'abc' }, body }));
    } catch (err) {
      malformedError = err;
    }
    assert.ok(
      malformedError instanceof UnauthorizedException,
      'malformed short signature rejects with UnauthorizedException',
    );
    assert.ok(!(malformedError instanceof RangeError), 'timing-safe length mismatch must not throw');
    expectUnauthorized(
      () =>
        guard.canActivate(
          contextFor({ headers: { 'x-easyslip-signature': 'z'.repeat(64) }, body }),
        ),
      'malformed same-length signature',
    );

    // Raw delivery bytes win over a JSON re-serialization: EasySlip signs the
    // bytes it sent (different key order/whitespace), so a signature over the
    // raw body must pass even when JSON.stringify(body) differs.
    const rawBody = Buffer.from('{"amount":{"value":199.5},"event":"slip.verify","transRef":"ORD-1"}', 'utf8');
    const rawSignature = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    assert.equal(
      guard.canActivate(
        contextFor({ headers: { 'x-easyslip-signature': rawSignature }, body, rawBody }),
      ),
      true,
      'signature over raw delivery bytes passes',
    );
    expectUnauthorized(
      () =>
        guard.canActivate(
          contextFor({ headers: { 'x-easyslip-signature': validSignature }, body, rawBody }),
        ),
      're-serialized signature rejected when raw body present',
    );

    delete process.env.EASYSLIP_WEBHOOK_SECRET;
    expectUnauthorized(
      () =>
        guard.canActivate(
          contextFor({ headers: { 'x-easyslip-signature': validSignature }, body }),
        ),
      'missing secret fails closed',
    );
  } finally {
    if (prevSecret === undefined) delete process.env.EASYSLIP_WEBHOOK_SECRET;
    else process.env.EASYSLIP_WEBHOOK_SECRET = prevSecret;
  }
}

// Phase 004 REVIEW: EasySlip payload Zod strictness + webhook controller
// semantics (amount mismatch, negative, duplicate, order-not-found) via stubs.
async function runEasySlipWebhookGroup(): Promise<void> {
  const { EasySlipWebhookController } = await import(
    '../apps/backend/src/api/webhooks/controllers/easyslip-webhook.controller'
  );
  const validPayload = {
    event: 'slip.verify',
    transRef: 'ORD-1',
    date: '2026-01-01',
    amount: { value: 100 },
    sender: { bank: { id: '004', name: 'KBANK' }, account: { name: 'A', value: '123' } },
    receiver: { bank: { id: '004', name: 'KBANK' }, account: { name: 'Shop', value: '456' } },
  };

  // Zod rejects malformed sender / receiver structures.
  assert.throws(() =>
    EasySlipWebhookPayloadSchema.parse({
      ...validPayload,
      sender: { bank: { id: '004', name: 'KBANK' } },
    }),
  );
  assert.throws(() =>
    EasySlipWebhookPayloadSchema.parse({
      ...validPayload,
      sender: { bank: { id: '004', name: 'KBANK' }, account: { name: 'A' } },
    }),
  );
  assert.throws(() =>
    EasySlipWebhookPayloadSchema.parse({
      ...validPayload,
      sender: { bank: { id: 4, name: 'KBANK' }, account: { name: 'A', value: '123' } },
    }),
  );
  assert.throws(() =>
    EasySlipWebhookPayloadSchema.parse({
      ...validPayload,
      receiver: { account: { name: 'Shop', value: '456' } },
    }),
  );
  assert.throws(() =>
    EasySlipWebhookPayloadSchema.parse({
      ...validPayload,
      receiver: { bank: { id: '004', name: 'KBANK' }, account: { name: 'Shop' } },
    }),
  );
  assert.throws(() =>
    EasySlipWebhookPayloadSchema.parse({ ...validPayload, receiver: null }),
  );
  assert.throws(() =>
    EasySlipWebhookPayloadSchema.parse({ ...validPayload, amount: { value: 0 } }),
  );

  const baseOrder = {
    id: 'order-1',
    orderNumber: 'ORD-1',
    orderStatus: 'PENDING',
    paymentStatus: 'PENDING',
    userId: 'u1',
    netAmount: 100,
    orderItems: [{ productId: 'p1' }, { productId: 'p2' }],
  };
  const makeHarness = (opts: { order: Record<string, unknown> | null; claimCount?: number }) => {
    const calls = {
      transactions: 0,
      findUnique: 0,
      updateMany: 0,
      orderUpdate: 0,
      entitlementUpsert: 0,
    };
    const updateManyArgs: Array<Record<string, unknown>> = [];
    const upserts: Array<Record<string, unknown>> = [];
    const tx = {
      order: {
        async findUnique() {
          calls.findUnique += 1;
          return opts.order;
        },
        async updateMany(args: Record<string, unknown>) {
          calls.updateMany += 1;
          updateManyArgs.push(args);
          return { count: opts.claimCount ?? 1 };
        },
        async update() {
          calls.orderUpdate += 1;
          return {};
        },
      },
      entitlement: {
        async upsert(args: Record<string, unknown>) {
          calls.entitlementUpsert += 1;
          upserts.push(args);
          return {};
        },
      },
    };
    const prisma = {
      $transaction: async (fn: (t: unknown) => Promise<unknown>) => {
        calls.transactions += 1;
        return fn(tx);
      },
    };
    return { ctrl: new EasySlipWebhookController(prisma as never), calls, updateManyArgs, upserts };
  };
  const expectBadRequest = async (promise: Promise<unknown>, pattern: RegExp): Promise<void> => {
    let caught: unknown;
    try {
      await promise;
    } catch (err) {
      caught = err;
    }
    assert.ok(
      caught instanceof BadRequestException,
      `expected BadRequestException, got ${String(caught)}`,
    );
    assert.match((caught as Error).message, pattern);
  };
  const alreadyProcessed = {
    status: 'SUCCESS',
    data: { success: false, message: 'Order already processed or not found' },
  };

  // Happy path: atomic claim + entitlement upserts.
  {
    const h = makeHarness({ order: baseOrder });
    const res = await h.ctrl.handleSlipWebhook(validPayload);
    assert.deepEqual(res, { status: 'SUCCESS', data: { success: true, orderId: 'order-1' } });
    assert.equal(h.calls.transactions, 1);
    assert.equal(h.calls.findUnique, 1);
    assert.equal(h.calls.updateMany, 1);
    assert.equal(h.calls.orderUpdate, 0, 'completion must use atomic claim updateMany');
    assert.equal(h.calls.entitlementUpsert, 2);
    const claimWhere = h.updateManyArgs[0]?.['where'] as Record<string, unknown>;
    const claimData = h.updateManyArgs[0]?.['data'] as Record<string, unknown>;
    assert.equal(claimWhere['id'], 'order-1');
    assert.deepEqual(claimWhere['orderStatus'], { not: 'COMPLETED' });
    assert.equal(claimData['orderStatus'], 'COMPLETED');
    assert.equal(claimData['paymentStatus'], 'VERIFIED');
    for (const u of h.upserts) {
      const update = u['update'] as Record<string, unknown>;
      const create = u['create'] as Record<string, unknown>;
      assert.equal(update['accessType'], 'FULL_PURCHASE');
      assert.equal(create['accessType'], 'FULL_PURCHASE');
      assert.equal(create['userId'], 'u1');
    }
  }

  // Amount mismatch: order netAmount > paid amount rejects, no grant.
  {
    const h = makeHarness({ order: { ...baseOrder, netAmount: 150 } });
    await expectBadRequest(
      h.ctrl.handleSlipWebhook({ ...validPayload, amount: { value: 100 } }),
      /Payment Amount Mismatch/,
    );
    assert.equal(h.calls.transactions, 1);
    assert.equal(h.calls.updateMany, 0);
    assert.equal(h.calls.entitlementUpsert, 0);
  }

  // Negative amount rejected by Zod before any DB transaction.
  {
    const h = makeHarness({ order: baseOrder });
    await expectBadRequest(
      h.ctrl.handleSlipWebhook({ ...validPayload, amount: { value: -1 } }),
      /Invalid Webhook Payload Structure/,
    );
    assert.equal(h.calls.transactions, 0);
    assert.equal(h.calls.updateMany, 0);
    assert.equal(h.calls.entitlementUpsert, 0);
  }

  // Order not found: idempotent no-op response, no mutation.
  {
    const h = makeHarness({ order: null });
    const res = await h.ctrl.handleSlipWebhook(validPayload);
    assert.deepEqual(res, alreadyProcessed);
    assert.equal(h.calls.transactions, 1);
    assert.equal(h.calls.updateMany, 0);
    assert.equal(h.calls.entitlementUpsert, 0);
  }

  // Duplicate already-COMPLETED order: short-circuit, zero grants.
  {
    const h = makeHarness({
      order: { ...baseOrder, orderStatus: 'COMPLETED', paymentStatus: 'VERIFIED' },
    });
    const res = await h.ctrl.handleSlipWebhook(validPayload);
    assert.deepEqual(res, alreadyProcessed);
    assert.equal(h.calls.updateMany, 0);
    assert.equal(h.calls.entitlementUpsert, 0);
  }

  // Concurrent duplicate race: claim returns count 0 => no entitlement grant.
  {
    const h = makeHarness({ order: baseOrder, claimCount: 0 });
    const res = await h.ctrl.handleSlipWebhook(validPayload);
    assert.deepEqual(res, alreadyProcessed);
    assert.equal(h.calls.updateMany, 1);
    assert.equal(h.calls.entitlementUpsert, 0);
  }
}

// Phase 004 REVIEW: GraphQL context tenant precedence + passthrough.
async function runGraphQlContextGroup(): Promise<void> {
  const { buildGraphQLContext } = await import(
    '../apps/backend/src/api/graphql/context/graphql-context.factory'
  );
  const headers = { 'x-tenant-id': 'client-header-tenant', authorization: 'Bearer tok' };
  const user = { id: 'u1', tenantId: 'verified-tenant' };
  const verifiedReq = { headers, user };
  const verified = buildGraphQLContext({ req: verifiedReq });
  assert.equal(
    verified.tenantId,
    'verified-tenant',
    'verified user tenantId overrides client x-tenant-id header',
  );
  assert.equal(verified.headers, headers, 'headers passthrough by reference');
  assert.equal(verified.user, user, 'user passthrough by reference');
  assert.equal(verified.req, verifiedReq, 'req passthrough by reference');

  const preAuthReq = { headers: { 'x-tenant-id': 'preauth-header-tenant' } };
  const preAuth = buildGraphQLContext({ req: preAuthReq });
  assert.equal(preAuth.tenantId, 'preauth-header-tenant', 'pre-auth header fallback');
  assert.equal(preAuth.user, undefined);
  assert.equal(preAuth.req, preAuthReq);

  const defaultCtx = buildGraphQLContext({ req: { headers: {} } });
  assert.equal(defaultCtx.tenantId, 'default');

  const noTenantUser = buildGraphQLContext({
    req: { headers: { 'x-tenant-id': 'hint-tenant' }, user: { id: 'u2' } },
  });
  assert.equal(noTenantUser.tenantId, 'hint-tenant');
}

// Phase 004 REVIEW: webhook controllers registered, guards attached, no duplicate routes.
async function runWebhookWiringGroup(): Promise<void> {
  const constants = backendRequire('@nestjs/common/constants') as {
    MODULE_METADATA: { CONTROLLERS: string };
    PATH_METADATA: string;
    GUARDS_METADATA: string;
    METHOD_METADATA: string;
    HTTP_CODE_METADATA: string;
  };
  const { WebhooksModule } = await import('../apps/backend/src/api/webhooks/webhooks.module');
  const { EasySlipWebhookController } = await import(
    '../apps/backend/src/api/webhooks/controllers/easyslip-webhook.controller'
  );
  const { LogisticsWebhookController } = await import(
    '../apps/backend/src/api/webhooks/controllers/logistics-webhook.controller'
  );
  const { LineMessagingWebhookController } = await import(
    '../apps/backend/src/api/webhooks/controllers/line-messaging-webhook.controller'
  );
  const { HmacSignatureGuard } = await import(
    '../apps/backend/src/api/webhooks/guards/hmac-signature.guard'
  );
  const { LineSignatureGuard } = await import(
    '../apps/backend/src/api/webhooks/guards/line-signature.guard'
  );

  const controllers = (Reflect.getMetadata(constants.MODULE_METADATA.CONTROLLERS, WebhooksModule) ??
    []) as Array<new (...args: never[]) => unknown>;
  for (const expected of [
    EasySlipWebhookController,
    LogisticsWebhookController,
    LineMessagingWebhookController,
  ]) {
    assert.ok(controllers.includes(expected), `${expected.name} registered in WebhooksModule`);
  }

  const routes: string[] = [];
  for (const ControllerClass of controllers) {
    const base = String(Reflect.getMetadata(constants.PATH_METADATA, ControllerClass) ?? '');
    const proto = ControllerClass.prototype as Record<string, unknown>;
    for (const key of Object.getOwnPropertyNames(proto)) {
      if (key === 'constructor') continue;
      const handler = proto[key];
      if (typeof handler !== 'function') continue;
      const methodPath = Reflect.getMetadata(constants.PATH_METADATA, handler) as
        | string
        | undefined;
      if (methodPath === undefined) continue;
      const httpMethod = Reflect.getMetadata(constants.METHOD_METADATA, handler);
      const fullPath = `${base}/${methodPath}`
        .replace(/^\/+|\/+$/g, '')
        .replace(/\/+/g, '/');
      routes.push(`${String(httpMethod)} ${fullPath}`);
      if (ControllerClass === EasySlipWebhookController && key === 'handleSlipWebhook') {
        assert.equal(fullPath, 'webhooks/payment/easyslip');
        assert.equal(
          Reflect.getMetadata(constants.HTTP_CODE_METADATA, handler),
          200,
          'EasySlip webhook responds 200',
        );
      }
    }
  }
  assert.equal(
    new Set(routes).size,
    routes.length,
    `duplicate webhook route detected: ${routes.join(' | ')}`,
  );
  assert.ok(
    routes.some((r) => r.endsWith(' webhooks/payment/easyslip')),
    'EasySlip route present',
  );
  assert.ok(
    routes.some((r) => r.endsWith(' webhooks/line/messaging')),
    'LINE messaging route present',
  );

  const slipGuards = (Reflect.getMetadata(
    constants.GUARDS_METADATA,
    EasySlipWebhookController.prototype.handleSlipWebhook,
  ) ?? []) as unknown[];
  assert.ok(
    slipGuards.includes(HmacSignatureGuard),
    'EasySlip webhook protected by HmacSignatureGuard',
  );
  const lineGuards = (Reflect.getMetadata(
    constants.GUARDS_METADATA,
    LineMessagingWebhookController.prototype.handleMessaging,
  ) ?? []) as unknown[];
  assert.ok(
    lineGuards.includes(LineSignatureGuard),
    'LINE messaging webhook protected by LineSignatureGuard',
  );

  const appModuleSource = fs.readFileSync('apps/backend/src/app.module.ts', 'utf8');
  assert.match(
    appModuleSource,
    /import\s*\{\s*WebhooksModule\s*\}\s*from\s*'\.\/api\/webhooks\/webhooks\.module'/,
  );
  assert.match(
    appModuleSource,
    /import\s*\{\s*ApolloServerGatewayModule\s*\}\s*from\s*'\.\/infra\/apollo\/apollo-server\.module'/,
  );
  assert.ok(
    /imports:\s*\[[^\n]*ApolloServerGatewayModule[^\n]*WebhooksModule/.test(appModuleSource),
    'Apollo gateway + WebhooksModule wired into AppModule imports',
  );
}

// Phase 004 REVIEW: canonical auth on the 004 resolvers + rawBody bootstrap.
{
  const mainSrc = fs.readFileSync('apps/backend/src/main.ts', 'utf8');
  assert.ok(mainSrc.includes('rawBody: true'), 'Fastify bootstrap enables rawBody for HMAC guards');
  for (const f of [
    'apps/backend/src/api/graphql/resolvers/ebook-reader.resolver.ts',
    'apps/backend/src/api/graphql/resolvers/order-payment.resolver.ts',
  ]) {
    const src = fs.readFileSync(f, 'utf8');
    assert.ok(src.includes('JwtAuthGuard'), `${f} uses the validating JwtAuthGuard`);
    assert.ok(!src.includes('GqlAuthGuard'), `${f} no longer trusts the presence-only GqlAuthGuard`);
    assert.ok(src.includes('ctx.req?.user ?? ctx.user'), `${f} reads the live guarded request user`);
  }
}

// Phase 003 REVIEW: KYC writer/reader cipher parity, upload-key binding,
// payout relation mapping (pass-4 fixes) — all hermetic.
async function runKycSecurityGroup(): Promise<void> {
  const prevKey = process.env.KYC_ENC_KEY;
  const prevLegacyKey = process.env.KYC_ENCRYPTION_KEY;
  process.env.KYC_ENC_KEY = 'ab'.repeat(32);
  delete process.env.KYC_ENCRYPTION_KEY;
  try {
    const { CryptoService } = await import('../apps/backend/src/modules/identity/infrastructure/encryption/crypto.service');
    const { KycEncryptionService } = await import('../apps/backend/src/modules/kyc/services/kyc-encryption.service');
    const { maskBankAccountNumber, PiiCryptoService } = await import('../apps/backend/src/modules/kyc/services/pii-crypto.service');
    const writer = new CryptoService();
    const reader = new KycEncryptionService();
    const envelope = writer.encrypt('1100400123450');
    assert.equal(envelope.split(':').length, 3, 'canonical iv:tag:ct envelope');
    assert.equal(reader.decrypt(envelope), '1100400123450', 'legacy writer decrypts with 085 reader');
    assert.equal(writer.decrypt(reader.encrypt('1234567890')), '1234567890', '085 writer decrypts with legacy reader');
    const pii = new PiiCryptoService(reader);
    assert.equal(maskBankAccountNumber(pii.decrypt(writer.encrypt('1234567890'))), 'XXX-X-X6789-X');

    const { KycSubmissionController } = await import('../apps/backend/src/modules/kyc/controllers/kyc-submission.controller');
    let viewed: string | null = null;
    const ctrl = new KycSubmissionController(
      {} as never,
      { viewUrl: (key: string) => { viewed = key; return { url: 'https://vault.local/x', expiresInSec: 180 }; } } as never,
    );
    const req = { user: { id: 'u1' } };
    await ctrl.viewUrl(req, 'tenants/kyc/u1/id-card-123.jpg');
    assert.equal(viewed, 'tenants/kyc/u1/id-card-123.jpg', 'own upload presigns');
    await assert.rejects(async () => ctrl.viewUrl(req, 'tenants/kyc/u2/id-card-123.jpg'), /not owned/);
    await assert.rejects(async () => ctrl.viewUrl(req, 'tenants/kyc/u1/../u2/x.jpg'), /not owned/);
    await assert.rejects(async () => ctrl.viewUrl(req, undefined), /not owned/);

    const { PrismaKycStore } = await import('../apps/backend/src/modules/kyc/services/kyc-verification.service');
    let payoutArgs: Record<string, unknown> | null = null;
    const store = new PrismaKycStore({
      creatorPayoutAccount: {
        async upsert(a: Record<string, unknown>) { payoutArgs = a; return {}; },
      },
    } as never);
    await store.upsertPayoutAccount({
      kycId: 'kyc-1',
      userId: 'u1',
      bankCode: 'KBANK',
      bankAccountNumberEnc: envelope,
      bankAccountName: 'Test User',
      nameMatchScore: 1,
    });
    assert.ok(payoutArgs, 'payout upsert called');
    const pa = payoutArgs as unknown as { where: Record<string, unknown>; update: Record<string, unknown>; create: Record<string, unknown> };
    assert.equal(pa.where['creatorKycId'], 'kyc-1');
    assert.equal(pa.create['creatorKycId'], 'kyc-1');
    assert.ok(!('kycId' in pa.update) && !('kycId' in pa.create), 'no unknown kycId argument');
  } finally {
    if (prevKey === undefined) delete process.env.KYC_ENC_KEY;
    else process.env.KYC_ENC_KEY = prevKey;
    if (prevLegacyKey === undefined) delete process.env.KYC_ENCRYPTION_KEY;
    else process.env.KYC_ENCRYPTION_KEY = prevLegacyKey;
  }
}

runProvisionGroup()
  .then(() => runAddressGroups())
  .then(() => runHmacGuardGroup())
  .then(() => runEasySlipWebhookGroup())
  .then(() => runGraphQlContextGroup())
  .then(() => runWebhookWiringGroup())
  .then(() => runKycSecurityGroup())
  .then(() => console.log('phase003+004 contract tests: all groups passed'))
  .catch((err) => {
    console.error('phase003+004 contract tests FAILED:', err);
    process.exit(1);
  });