// SSOT Phase 153 §10-11 — internal slip approval contracts.
// - HR-06 matrix (overpaid / 4.9% / 5.1% / missing), Thai amount normalization.
// - EMVCo TLV + CRC-16, pre-flight window, 100-point scorer, hard rejects.
// - ReceivingBankService with fakes: AES envelope, blind index, audit log and
//   <500ms whitelist cache invalidation.
// - Hybrid router failover + circuit breaker + quota.
// - End-to-end SlipApprovalService decisions with a fake Prisma transaction:
//   auto, grace (+ audit queue), HR-06/HR-02 rejects, unlimited slip age, Layer-2 failover.
// Run: npx tsx scripts/test-phase153-contracts.ts (loop 3x per skill.md)
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  ReceivingBankService,
  type ReceivingBankCachePort,
  type ReceivingBankCryptoPort,
  type ReceivingBankPrismaPort,
  type ReceivingBankRow,
  type ReceivingBankTxPort,
} from '../apps/backend/src/modules/bank-account/receiving-bank.service';
import {
  HybridSlipRouter,
  circuitState,
  classifyPrimaryError,
  withTimeout,
  type InternalEngineEvidence,
  type InternalSlipPort,
  type PrimarySlipPort,
  type SlipRouterCachePort,
} from '../apps/backend/src/modules/payment/approval/hybrid-slip-router.service';
import {
  InternalSlipEngine,
  crossSourceConsistency,
  type SlipVisionPort,
} from '../apps/backend/src/modules/payment/approval/internal-slip-engine.service';
import {
  SlipApprovalService,
  type SlipApprovalCachePort,
  type SlipApprovalPrismaPort,
  type SlipApprovalTxPort,
  type SlipOrderRow,
} from '../apps/backend/src/modules/payment/approval/slip-approval.service';
import { SlipReverifyWorker } from '../apps/backend/src/modules/payment/approval/slip-reverify.worker';
import {
  amountSplit,
  crc16CcittFalse,
  decideSlip,
  detectHardRejects,
  detectImageMimeType,
  evaluateAmountHr06,
  evaluateSlipPreflight,
  maskAccountNumber,
  maskedNameMatches,
  normalizeBankCode,
  normalizeThaiAmount,
  receivingBanksCacheKey,
  scoreSlip,
  validateEmvCoPayload,
  type ReceivingBankWhitelist,
  type SlipEvidence,
} from '@repo/shared';

let passed = 0;
function ok(name: string): void {
  passed++;
  console.log(`  ✓ ${name}`);
}
const read = (path: string): string => readFileSync(path, 'utf8');

const ORDER_ID = '11111111-1111-4111-8111-111111111111';
const USER_ID = '22222222-2222-4222-8222-222222222222';
const PRODUCT_ID = '33333333-3333-4333-8333-333333333333';
const BANK_ID = '44444444-4444-4444-8444-444444444444';

// ---------------------------------------------------------------------------
// 1. HR-06 amount policy
// ---------------------------------------------------------------------------
function sectionHr06(): void {
  const exact = evaluateAmountHr06(1000, 1000);
  assert.equal(exact.passed, true);
  assert.equal(exact.isOverpaid, false);
  assert.equal(exact.isWithinShortfallTolerance, false);
  assert.equal(exact.varianceAmount, 0);

  const over = evaluateAmountHr06(1000, 1200);
  assert.equal(over.passed, true, 'overpayment must approve');
  assert.equal(over.isOverpaid, true);
  assert.equal(over.varianceAmount, 200);
  assert.deepEqual(amountSplit(1000, over), { overpaidAmount: 200, shortfallAmount: 0 });

  const short49 = evaluateAmountHr06(1000, 951); // 4.9%
  assert.equal(short49.passed, true, '4.9% shortfall must approve');
  assert.equal(short49.isWithinShortfallTolerance, true);
  assert.equal(short49.shortfallToleranceAmount, 50);
  assert.deepEqual(amountSplit(1000, short49), { overpaidAmount: 0, shortfallAmount: 49 });

  const at5 = evaluateAmountHr06(1000, 950);
  assert.equal(at5.passed, true, 'exactly 5% shortfall is inclusive');

  const short51 = evaluateAmountHr06(1000, 949); // 5.1%
  assert.equal(short51.passed, false);
  assert.equal(short51.code, 'HR-06_UNDERPAID_EXCEEDS_5_PCT');

  for (const missing of [null, undefined, 0, Number.NaN]) {
    const result = evaluateAmountHr06(1000, missing as number | null | undefined);
    assert.equal(result.passed, false);
    assert.equal(result.code, 'HR-06_MISSING_AMOUNT');
  }

  const tightened = evaluateAmountHr06(1000, 970, 0.02);
  assert.equal(tightened.passed, false, 'per-account ratio can only tighten');
  const floatSafety = evaluateAmountHr06(0.3, 0.29);
  assert.equal(floatSafety.passed, true, 'satang rounding must not reject 0.29 of 0.30');
  ok('HR-06: exact, overpaid, 4.9%, 5%, 5.1%, missing and satang rounding');
}

// ---------------------------------------------------------------------------
// 2. AR-08 amount normalization + bank code normalization
// ---------------------------------------------------------------------------
function sectionNormalization(): void {
  assert.equal(normalizeThaiAmount('1,250.00'), 1250);
  assert.equal(normalizeThaiAmount('๑,๒๕๐.๐๐ บาท'), 1250);
  assert.equal(normalizeThaiAmount(' 999 '), 999);
  assert.equal(normalizeThaiAmount('฿1,000.50 THB'), 1000.5);
  assert.equal(normalizeThaiAmount('not money'), null);
  assert.equal(normalizeThaiAmount('1.2.3'), null);
  assert.equal(normalizeThaiAmount(null), null);
  assert.equal(normalizeBankCode('ธนาคารกสิกรไทย'), 'KBANK');
  assert.equal(normalizeBankCode('SCB'), 'SCB');
  assert.equal(normalizeBankCode('Krungsri Bank'), 'BAY');
  assert.equal(normalizeBankCode('unknown bank'), null);
  ok('AR-08: Thai digits/บาท/commas normalized; provider bank names mapped');
}

// ---------------------------------------------------------------------------
// 3. AR-02 EMVCo TLV + CRC-16
// ---------------------------------------------------------------------------
function tlv(tag: string, value: string): string {
  return `${tag}${String(value.length).padStart(2, '0')}${value}`;
}
function emvPayload(amount: string): string {
  const body =
    tlv('00', '01') +
    tlv('29', tlv('00', 'A000000677010111') + tlv('01', '0812345678')) +
    tlv('54', amount) +
    '6304';
  return body + crc16CcittFalse(body);
}

function sectionEmvco(): void {
  const payload = emvPayload('950.00');
  const valid = validateEmvCoPayload(payload);
  assert.equal(valid.valid, true, valid.reason);
  assert.equal(valid.tags['54'], '950.00');

  const tampered = payload.replace('950.00', '999.00');
  const bad = validateEmvCoPayload(tampered);
  assert.equal(bad.valid, false);
  assert.equal(bad.reason, 'CRC_MISMATCH');

  assert.equal(validateEmvCoPayload('0002AB').valid, false);
  assert.equal(validateEmvCoPayload(tlv('00', '01')).reason, 'MISSING_CRC');
  ok('AR-02: valid QR, tampered amount rejected, malformed TLV and missing CRC');
}

// ---------------------------------------------------------------------------
// 4. Layer 0 pre-flight (structural) + unlimited slip age
// ---------------------------------------------------------------------------
function sectionPreflight(): void {
  const now = new Date('2026-12-23T10:10:00.000Z');
  const orderCreatedAt = new Date('2026-12-23T10:00:00.000Z');
  const base = { mimeType: 'image/png', byteSize: 120_000, orderCreatedAt, now, width: 800, height: 1200 };

  assert.equal(evaluateSlipPreflight(base).passed, true);
  const pngMagic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const jpegMagic = [0xff, 0xd8, 0xff, 0xe0];
  const zipMagic = [0x50, 0x4b, 0x03, 0x04];
  assert.equal(detectImageMimeType(pngMagic), 'image/png');
  assert.equal(detectImageMimeType(jpegMagic), 'image/jpeg');
  assert.equal(detectImageMimeType(zipMagic), null);
  assert.equal(evaluateSlipPreflight({ ...base, magicBytes: pngMagic }).passed, true);
  assert.equal(
    evaluateSlipPreflight({ ...base, magicBytes: jpegMagic }).code,
    'PREFLIGHT_BAD_MIME',
    'declared MIME must match the magic bytes',
  );
  assert.equal(
    evaluateSlipPreflight({ ...base, magicBytes: zipMagic }).code,
    'PREFLIGHT_BAD_MIME',
    'zip/polyglot containers are rejected',
  );
  assert.equal(evaluateSlipPreflight({ ...base, mimeType: 'application/pdf' }).code, 'PREFLIGHT_BAD_MIME');
  assert.equal(evaluateSlipPreflight({ ...base, byteSize: 6 * 1024 * 1024 }).code, 'PREFLIGHT_FILE_TOO_LARGE');
  assert.equal(evaluateSlipPreflight({ ...base, width: 100 }).code, 'PREFLIGHT_LOW_RESOLUTION');
  // Owner directive: age never rejects. 16 minutes, a year, or a slip that
  // predates the order are all accepted when the rest is genuine.
  const sixteenMinutes = evaluateSlipPreflight({ ...base, now: new Date('2026-12-23T10:17:01.000Z') });
  assert.equal(sixteenMinutes.passed, true, '16 minutes old must pass');
  assert.equal(sixteenMinutes.agePolicy, 'UNLIMITED');
  const oneYearOld = evaluateSlipPreflight({
    ...base,
    now: new Date('2027-12-23T10:10:00.000Z'),
    slipTimestamp: new Date('2026-12-23T09:00:00.000Z'),
  });
  assert.equal(oneYearOld.passed, true, 'a genuine slip never expires');
  assert.ok((oneYearOld.ageMinutes ?? 0) > 500_000);
  assert.equal(
    evaluateSlipPreflight({ ...base, slipTimestamp: new Date('2026-12-23T09:58:00.000Z') }).passed,
    true,
    'timestamp before order creation is informational, not a reject',
  );
  ok('Layer 0: MIME/magic/size/resolution; slip age unlimited (no HR-07)');
}

// ---------------------------------------------------------------------------
// 5. 100-point scorer, hard rejects, grace policy
// ---------------------------------------------------------------------------
function fullEvidence(amount = evaluateAmountHr06(1000, 1000)): SlipEvidence {
  return {
    qrValid: true,
    thaiKeywords: true,
    layoutMatched: true,
    bankCodeMatched: true,
    accountMatched: true,
    nameMatched: true,
    amount,
    transRefUnique: true,
    qrHashUnique: true,
    phashUnique: true,
    metadataClean: true,
    elaNormal: true,
    baselineAligned: true,
    timestampTrusted: true,
  };
}

function sectionScoring(): void {
  const perfect = scoreSlip(fullEvidence());
  assert.equal(perfect.score, 100);
  assert.deepEqual(perfect.breakdown, {
    authenticity: 25,
    receivingAccount: 25,
    amountConsistency: 20,
    uniqueness: 15,
    antiTampering: 10,
    timestampSanity: 5,
  });
  assert.equal(decideSlip(perfect.score), 'AUTO_APPROVED');
  assert.equal(decideSlip(84), 'APPROVED_BY_GRACE');
  assert.equal(decideSlip(64), 'REJECTED');
  assert.equal(decideSlip(84, [], { graceRiskCapExceeded: true }), 'REJECTED');
  assert.equal(decideSlip(84, [], { abuseHistory: true }), 'REJECTED');
  assert.equal(decideSlip(95, ['HR-06']), 'REJECTED', 'hard reject wins over score');

  const short = scoreSlip(fullEvidence(evaluateAmountHr06(1000, 951)));
  assert.equal(short.breakdown.amountConsistency, 19, 'shortfall score is proportional');

  const noHard = detectHardRejects({
    isSlip: true,
    duplicate: false,
    forged: false,
    accountMismatch: false,
    bankMismatch: false,
    amount: evaluateAmountHr06(1000, 1000),
  });
  assert.deepEqual(noHard, []);
  assert.deepEqual(
    detectHardRejects({
      isSlip: false,
      duplicate: true,
      forged: true,
      accountMismatch: true,
      bankMismatch: true,
      amount: evaluateAmountHr06(1000, 900),
    }),
    ['HR-01', 'HR-02', 'HR-03', 'HR-04', 'HR-05', 'HR-06'],
  );
  assert.equal(
    detectHardRejects({
      isSlip: true,
      duplicate: false,
      forged: false,
      accountMismatch: false,
      bankMismatch: false,
      amount: evaluateAmountHr06(1000, 1000),
    }).includes('HR-07'),
    false,
    'HR-07 is retired: age never rejects',
  );
  ok('Scoring: 100-point breakdown, 85/65 thresholds, risk cap and HR precedence');
}

// ---------------------------------------------------------------------------
// 6. AR-01 masking
// ---------------------------------------------------------------------------
function sectionMasking(): void {
  const masked = maskAccountNumber('123-4-56789-0');
  assert.equal(masked.endsWith('7890'), true);
  assert.equal(masked.includes('1234'), false);
  assert.equal(maskedNameMatches('บริษัท * จำกัด', 'บริษัท ทดสอบ จำกัด'), true);
  assert.equal(maskedNameMatches('บจก. xxx', 'บจก. ทดสอบ'), true);
  assert.equal(maskedNameMatches('บริษัท * จำกัด', 'ห้างหุ้นส่วน จำกัด'), false);
  ok('AR-01: account masking + wildcard masked-name matching');
}

// ---------------------------------------------------------------------------
// 7. ReceivingBankService (fakes, no Postgres)
// ---------------------------------------------------------------------------
class FakeBankPrisma implements ReceivingBankPrismaPort {
  rows: ReceivingBankRow[] = [];
  audits: Array<Record<string, unknown>> = [];
  findManyCalls = 0;

  receivingBankAccount = {
    findMany: async (args: unknown): Promise<ReceivingBankRow[]> => {
      this.findManyCalls++;
      const where = ((args as { where?: Record<string, unknown> }).where ?? {}) as Record<string, unknown>;
      return this.rows.filter((row) =>
        Object.entries(where).every(([key, value]) => {
          const record = row as unknown as Record<string, unknown>;
          if (key === 'id' && value !== null && typeof value === 'object' && 'not' in value) {
            return row.id !== (value as { not: string }).not;
          }
          return record[key] === value;
        }),
      );
    },
    findUnique: async (args: unknown): Promise<ReceivingBankRow | null> => {
      const id = (args as { where: { id: string } }).where.id;
      return this.rows.find((row) => row.id === id) ?? null;
    },
    upsert: async (args: unknown): Promise<ReceivingBankRow> => {
      const data = args as { where: { id: string }; create: Record<string, unknown>; update: Record<string, unknown> };
      const index = this.rows.findIndex((row) => row.id === data.where.id);
      if (index >= 0) {
        this.rows[index] = { ...this.rows[index], ...data.update, updatedAt: new Date() } as ReceivingBankRow;
        return this.rows[index]!;
      }
      const row = { ...data.create, createdAt: new Date(), updatedAt: new Date() } as unknown as ReceivingBankRow;
      this.rows.push(row);
      return row;
    },
    update: async (args: unknown): Promise<ReceivingBankRow> => {
      const data = args as { where: { id: string }; data: Record<string, unknown> };
      const row = this.rows.find((item) => item.id === data.where.id);
      if (!row) throw new Error('not found');
      Object.assign(row, data.data, { updatedAt: new Date() });
      return row;
    },
    updateMany: async (args: unknown): Promise<{ count: number }> => {
      const data = args as { where: Record<string, unknown>; data: Record<string, unknown> };
      let count = 0;
      for (const row of this.rows) {
        const record = row as unknown as Record<string, unknown>;
        if (Object.entries(data.where).every(([key, value]) => record[key] === value)) {
          Object.assign(row, data.data);
          count++;
        }
      }
      return { count };
    },
  };

  bankAccountChangeAudit = {
    create: async (args: unknown): Promise<unknown> => {
      this.audits.push((args as { data: Record<string, unknown> }).data);
      return args;
    },
  };

  async $transaction<T>(fn: (tx: ReceivingBankTxPort) => Promise<T>): Promise<T> {
    return fn(this);
  }
}

class FakeBankCache implements ReceivingBankCachePort {
  data = new Map<string, string>();
  deleted: string[] = [];
  async get(key: string): Promise<string | null> {
    return this.data.get(key) ?? null;
  }
  async setex(key: string, _ttl: number, value: string): Promise<void> {
    this.data.set(key, value);
  }
  async del(...keys: string[]): Promise<void> {
    this.deleted.push(...keys);
    for (const key of keys) this.data.delete(key);
  }
}

class FakeBankCrypto implements ReceivingBankCryptoPort {
  private readonly store = new Map<string, string>();
  encrypt(plainText: string) {
    const ciphertext = Buffer.from(plainText, 'utf8').toString('base64');
    this.store.set(ciphertext, plainText);
    return { ciphertext, iv: 'iv', authTag: 'tag', keyVersion: 1 };
  }
  decrypt(envelope: unknown): string {
    const ciphertext = (envelope as { ciphertext: string }).ciphertext;
    const value = this.store.get(ciphertext);
    if (value === undefined) throw new Error('cannot decrypt');
    return value;
  }
  blindIndex(value: string): string {
    return `hash:${value}`;
  }
}

async function sectionReceivingBankService(): Promise<void> {
  const prisma = new FakeBankPrisma();
  const cache = new FakeBankCache();
  const service = new ReceivingBankService(prisma, cache, new FakeBankCrypto());
  const actor = { adminId: 'admin-1', role: 'FINANCE_ADMIN', mfaVerified: false };

  const view = await service.upsert(
    {
      tenantId: 'tenant-a',
      bankCode: 'KBANK',
      accountNumber: '123-4-56789-0',
      accountNameTh: 'บริษัท ทดสอบ จำกัด',
      promptPayId: '0812345678',
    },
    actor,
  );
  assert.equal(view.accountNumberLast4, '7890');
  assert.equal(view.maskedAccountNumber, '****7890');
  const row = prisma.rows[0]!;
  assert.equal(row.accountNumberHash, 'hash:1234567890');
  assert.equal(row.accountNumberEnc.includes('1234567890'), false, 'plain account never stored');
  assert.equal(prisma.audits[0]!['action'], 'CREATED');
  assert.deepEqual(cache.deleted, [receivingBanksCacheKey('tenant-a')], 'cache busted on write');

  await assert.rejects(
    () =>
      service.upsert(
        { tenantId: 'tenant-a', bankCode: 'KBANK', accountNumber: '999-9-99999-9', accountNameTh: 'อีกบัญชี', isPrimary: true },
        actor,
      ),
    /MFA/,
  );

  const whitelist = await service.resolveWhitelist('tenant-a');
  assert.equal(whitelist.accounts.length, 1);
  const dbReads = prisma.findManyCalls;
  await service.resolveWhitelist('tenant-a');
  assert.equal(prisma.findManyCalls, dbReads, 'second read is served from Redis cache');

  await service.upsert(
    { id: row.id, tenantId: 'tenant-a', bankCode: 'SCB', accountNumber: '123-4-56789-0', accountNameTh: 'บริษัท ทดสอบ จำกัด' },
    actor,
  );
  const updated = await service.resolveWhitelist('tenant-a');
  assert.equal(updated.accounts[0]!.bankCode, 'SCB', 'admin edit is visible immediately');

  const dry = await service.dryRunMatch('tenant-a', {
    bankCode: 'SCB',
    accountNumber: '1234567890',
    accountName: 'บริษัท ทดสอบ จำกัด',
  });
  assert.equal(dry.matched, true);
  assert.equal(dry.nameMatched, true);

  await assert.rejects(() => service.revealAccount(row.id, actor), /MASK_REVEAL/);
  const revealed = await service.revealAccount(row.id, { ...actor, role: 'SUPER_ADMIN' });
  assert.equal(revealed.accountNumber, '1234567890');
  ok('ReceivingBankService: encrypted SSOT, audit, cache invalidation, dry-run, RBAC reveal');
}

// ---------------------------------------------------------------------------
// 8. Hybrid router: failover, circuit, quota
// ---------------------------------------------------------------------------
class FakeRouterCache implements SlipRouterCachePort {
  data = new Map<string, string>();
  async get(key: string): Promise<string | null> {
    return this.data.get(key) ?? null;
  }
  async setex(key: string, _ttl: number, value: string): Promise<void> {
    this.data.set(key, value);
  }
  async incr(key: string): Promise<number> {
    const next = Number(this.data.get(key) ?? '0') + 1;
    this.data.set(key, String(next));
    return next;
  }
  async expire(): Promise<void> {}
  async del(...keys: string[]): Promise<void> {
    for (const key of keys) this.data.delete(key);
  }
}

const internalEvidence: InternalEngineEvidence = {
  isSlip: true,
  qrPayload: null,
  qrValid: true,
  qrAmount: 1000,
  ocrAmount: 1000,
  amount: 1000,
  thaiKeywords: true,
  layoutMatched: true,
  transRef: 'INT-1',
  imagePhash: 'phash-int',
  elaAnomaly: false,
  metadataSoftware: null,
  receivingBankCode: 'KBANK',
  receivingAccount: '1234567890',
  receivingName: 'บริษัท ทดสอบ จำกัด',
  baselineAligned: true,
  slipTimestamp: new Date(),
  crossSourceConsistent: true,
};

const routeContext = { tenantId: 'tenant-a', expectedAmount: 1000, whitelistHashes: [], whitelistBankCodes: [] };

async function sectionRouter(): Promise<void> {
  let primaryCalls = 0;
  const successPrimary: PrimarySlipPort = {
    verify: async () => {
      primaryCalls++;
      return { transRef: 'T1', amount: 1000, receivingAccount: '1234567890', receivingBankCode: 'KBANK' };
    },
  };
  const internal: InternalSlipPort = { verify: async () => internalEvidence };

  const cache = new FakeRouterCache();
  const router = new HybridSlipRouter(successPrimary, internal, cache);
  const routed = await router.route('https://img', routeContext);
  assert.equal(routed.layer, 'THIRD_PARTY_API');
  assert.equal(primaryCalls, 1);

  let failingCalls = 0;
  const failingPrimary: PrimarySlipPort = {
    verify: async () => {
      failingCalls++;
      throw Object.assign(new Error('provider down'), { status: 500 });
    },
  };
  const failingRouter = new HybridSlipRouter(failingPrimary, internal, cache);
  const failover = await failingRouter.route('https://img', routeContext);
  if (failover.layer !== 'INTERNAL_ENGINE') throw new Error('expected failover');
  assert.equal(failover.failoverReason, 'PROVIDER_ERROR');
  assert.equal(failingCalls, 1);

  await failingRouter.route('https://img', routeContext);
  const third = await failingRouter.route('https://img', routeContext);
  if (third.layer !== 'INTERNAL_ENGINE') throw new Error('expected failover');
  assert.equal(failingCalls, 3);
  const open = await failingRouter.route('https://img', routeContext);
  if (open.layer !== 'INTERNAL_ENGINE') throw new Error('expected failover');
  assert.equal(open.failoverReason, 'CIRCUIT_OPEN');
  assert.equal(failingCalls, 3, 'open circuit must not call the provider');

  const quotaCache = new FakeRouterCache();
  quotaCache.data.set('slip:primary:quota_remaining', '0');
  let quotaCalls = 0;
  const quotaRouter = new HybridSlipRouter(
    { verify: async () => { quotaCalls++; return { transRef: 'Q', amount: 1, receivingAccount: '1', receivingBankCode: 'KBANK' }; } },
    internal,
    quotaCache,
  );
  const quota = await quotaRouter.route('https://img', routeContext);
  if (quota.layer !== 'INTERNAL_ENGINE') throw new Error('expected failover');
  assert.equal(quota.failoverReason, 'QUOTA_EXHAUSTED');
  assert.equal(quotaCalls, 0);

  const rateCache = new FakeRouterCache();
  const rateRouter = new HybridSlipRouter(
    { verify: async () => { throw Object.assign(new Error('too many requests'), { status: 429 }); } },
    internal,
    rateCache,
  );
  const rate = await rateRouter.route('https://img', routeContext);
  if (rate.layer !== 'INTERNAL_ENGINE') throw new Error('expected failover');
  assert.equal(rate.failoverReason, 'QUOTA_EXHAUSTED');
  assert.equal(rateCache.data.get('slip:primary:quota_remaining'), '0');

  assert.equal(circuitState(Date.now() + 10_000, 5, Date.now()), 'OPEN');
  assert.equal(circuitState(0, 5, Date.now()), 'HALF_OPEN');
  assert.equal(circuitState(0, 0, Date.now()), 'CLOSED');
  assert.equal(classifyPrimaryError({ status: 429 }), 'QUOTA_EXHAUSTED');
  assert.equal(classifyPrimaryError({ code: 'TIMEOUT' }), 'TIMEOUT');
  assert.equal(classifyPrimaryError(new Error('x')), 'PROVIDER_ERROR');
  await assert.rejects(() => withTimeout(new Promise<never>(() => {}), 5), /PRIMARY_TIMEOUT/);
  ok('Router: primary success, failover, circuit open after 3, quota and 429 handling');
}

// ---------------------------------------------------------------------------
// 9. Internal engine (vision port faked)
// ---------------------------------------------------------------------------
async function sectionInternalEngine(): Promise<void> {
  const goodVision: SlipVisionPort = {
    extract: async () => ({
      qrPayload: emvPayload('950.00'),
      ocrText: 'โอนเงินสำเร็จ จำนวนเงิน 950.00 บาท รหัสอ้างอิง 123',
      ocrAmountText: '950.00 บาท',
      ocrTimestamp: new Date().toISOString(),
      transRef: 'T-INT',
      imagePhash: 'p1',
      metadataSoftware: null,
      elaAnomalyScore: 0.1,
      bankCode: 'KBANK',
      accountNumber: '1234567890',
      accountName: 'บริษัท ทดสอบ จำกัด',
      baselineAligned: true,
      layoutMatched: true,
      width: 800,
      height: 1200,
    }),
  };
  const engine = new InternalSlipEngine(goodVision);
  const evidence = await engine.verify('https://img', routeContext);
  assert.equal(evidence.qrValid, true);
  assert.equal(evidence.amount, 950);
  assert.equal(evidence.thaiKeywords, true);
  assert.equal(evidence.crossSourceConsistent, true);
  assert.equal(evidence.isSlip, true);

  const mismatch = await new InternalSlipEngine({
    extract: async () => ({ ...(await goodVision.extract('x')), ocrAmountText: '900.00' }),
  }).verify('https://img', routeContext);
  assert.equal(mismatch.crossSourceConsistent, false);

  assert.equal(crossSourceConsistency([950, 950.005]), true);
  assert.equal(crossSourceConsistency([950, 951]), false);
  assert.equal(crossSourceConsistency([null, undefined]), true);
  ok('Internal engine: EMVCo QR + OCR cross-validation, amount extraction');
}

// ---------------------------------------------------------------------------
// 10. SlipApprovalService end-to-end decisions
// ---------------------------------------------------------------------------
class FakeApprovalPrisma implements SlipApprovalPrismaPort {
  orderRow: SlipOrderRow;
  logs: Array<Record<string, unknown>> = [];
  auditQueue: Array<Record<string, unknown>> = [];
  entitlements: string[] = [];
  orderUpdates: Array<Record<string, unknown>> = [];

  constructor(options: { orderCreatedAt?: Date; preexistingLogs?: Array<Record<string, unknown>> }) {
    this.orderRow = {
      id: ORDER_ID,
      userId: USER_ID,
      tenantId: 'tenant-a',
      netAmount: 1000,
      orderStatus: 'PENDING_PAYMENT',
      paymentStatus: 'UNPAID',
      createdAt: options.orderCreatedAt ?? new Date(Date.now() - 60_000),
      orderItems: [{ productId: PRODUCT_ID }],
    };
    this.logs = [...(options.preexistingLogs ?? [])];
  }

  order = {
    findUnique: async (): Promise<SlipOrderRow | null> => this.orderRow,
    update: async (args: unknown): Promise<unknown> => {
      const data = (args as { data: Record<string, unknown> }).data;
      Object.assign(this.orderRow, data);
      this.orderUpdates.push(data);
      return this.orderRow;
    },
  };

  slipVerificationLog = {
    create: async (args: unknown): Promise<{ id: string }> => {
      const id = randomUUID();
      this.logs.push({ id, ...(args as { data: Record<string, unknown> }).data });
      return { id };
    },
    findFirst: async (args: unknown): Promise<{ id: string } | null> => {
      const where = (args as {
        where?: { OR?: Array<Record<string, string>>; decision?: { in?: string[] } };
      }).where;
      if (!where?.OR) return null;
      for (const log of this.logs) {
        if (where.decision?.in && !where.decision.in.includes(String(log['decision']))) continue;
        if (where.OR.some((condition) => Object.entries(condition).every(([key, value]) => log[key] === value))) {
          return { id: String(log['id']) };
        }
      }
      return null;
    },
  };

  async $transaction<T>(fn: (tx: SlipApprovalTxPort) => Promise<T>): Promise<T> {
    return fn({
      slipVerificationLog: this.slipVerificationLog,
      slipAuditQueue: {
        create: async (args: unknown): Promise<unknown> => {
          this.auditQueue.push((args as { data: Record<string, unknown> }).data);
          return args;
        },
      },
      order: this.order,
      entitlement: {
        upsert: async (args: unknown): Promise<{ productId: string }> => {
          const productId = (args as { where: { userId_productId: { productId: string } } }).where.userId_productId
            .productId;
          this.entitlements.push(productId);
          return { productId };
        },
      },
    });
  }
}

class FakeApprovalCache implements SlipApprovalCachePort {
  events: Array<{ channel: string; message: string }> = [];
  async setnx(_key: string, _value?: string, _ttlSeconds?: number): Promise<boolean> {
    return true;
  }
  async del(): Promise<void> {}
  async publish(channel: string, message: string): Promise<void> {
    this.events.push({ channel, message });
  }
}

class ReplayDenyingCache extends FakeApprovalCache {
  async setnx(key: string, _value?: string, _ttlSeconds?: number): Promise<boolean> {
    return !key.startsWith('slip:replay:');
  }
}

const whitelist: ReceivingBankWhitelist = {
  tenantId: 'tenant-a',
  syncedAt: new Date().toISOString(),
  accounts: [
    {
      id: BANK_ID,
      bankCode: 'KBANK',
      accountNumberHash: 'hash:1234567890',
      accountNumberLast4: '7890',
      names: ['บริษัท ทดสอบ จำกัด'],
      promptPayId: '0812345678',
      maxShortfallRatio: 0.05,
    },
  ],
};

function primaryWith(amount: number, overrides: Record<string, unknown> = {}): PrimarySlipPort {
  return {
    verify: async () => ({
      transRef: 'T-PRIMARY',
      amount,
      receivingAccount: '1234567890',
      receivingBankCode: 'KBANK',
      receivingName: 'บริษัท ทดสอบ จำกัด',
      slipTimestamp: new Date(Date.now() - 120_000),
      ...overrides,
    }),
  };
}

function harness(options: {
  primary?: PrimarySlipPort;
  internal?: InternalSlipPort;
  orderCreatedAt?: Date;
  preexistingLogs?: Array<Record<string, unknown>>;
  cache?: SlipApprovalCachePort;
} = {}) {
  const prisma = new FakeApprovalPrisma(options);
  const cache = options.cache ?? new FakeApprovalCache();
  const router = new HybridSlipRouter(
    options.primary ?? primaryWith(1000),
    options.internal ?? { verify: async () => internalEvidence },
    new FakeRouterCache(),
  );
  const service = new SlipApprovalService(
    prisma,
    cache,
    { hash: (digits: string) => `hash:${digits}` },
    { resolveWhitelist: async () => whitelist },
    router,
  );
  return { service, prisma, cache };
}

function slipInput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    orderId: ORDER_ID,
    tenantId: 'tenant-a',
    userId: USER_ID,
    imageUrl: 'https://cdn.example.com/slip.png',
    imageSha256: 'a'.repeat(64),
    mimeType: 'image/png',
    byteSize: 120_000,
    width: 800,
    height: 1200,
    ...overrides,
  };
}

async function sectionApprovalFlow(): Promise<void> {
  // Exact amount -> auto approve + entitlement unlock.
  {
    const { service, prisma } = harness();
    const result = await service.approve(slipInput());
    assert.equal(result.decision, 'AUTO_APPROVED');
    assert.equal(result.score, 100);
    assert.equal(result.entitlementGranted, true);
    assert.deepEqual(prisma.entitlements, [PRODUCT_ID]);
    assert.equal(prisma.orderRow.paymentStatus, 'VERIFIED');
    assert.equal(prisma.auditQueue.length, 0);
  }

  // Overpaid -> approve, record the surplus.
  {
    const { service } = harness({ primary: primaryWith(1200) });
    const result = await service.approve(slipInput());
    assert.equal(result.decision, 'AUTO_APPROVED');
    assert.equal(result.overpaidAmount, 200);
    assert.equal(result.shortfallAmount, 0);
    assert.deepEqual(result.hardRejectCodes, []);
  }

  // Shortfall 4.9% -> approve + record shortfall.
  {
    const { service } = harness({ primary: primaryWith(951) });
    const result = await service.approve(slipInput());
    assert.notEqual(result.decision, 'REJECTED');
    assert.equal(result.shortfallAmount, 49);
    assert.equal(result.overpaidAmount, 0);
    assert.equal(result.hardRejectCodes.includes('HR-06'), false);
  }

  // Shortfall 5.1% -> HR-06 reject, no entitlement.
  {
    const { service, prisma } = harness({ primary: primaryWith(949) });
    const result = await service.approve(slipInput());
    assert.equal(result.decision, 'REJECTED');
    assert.equal(result.hardRejectCodes.includes('HR-06'), true);
    assert.equal(result.entitlementGranted, false);
    assert.deepEqual(prisma.entitlements, []);
  }

  // Missing amount -> HR-06 reject.
  {
    const { service } = harness({ primary: primaryWith(0) });
    const result = await service.approve(slipInput());
    assert.equal(result.decision, 'REJECTED');
    assert.equal(result.hardRejectCodes.includes('HR-06'), true);
  }

  // Duplicate transRef -> HR-02 reject.
  {
    const { service } = harness({
      primary: primaryWith(1000, { transRef: 'T-DUP' }),
      preexistingLogs: [
        { id: 'old', decision: 'AUTO_APPROVED', transRef: 'T-DUP', qrPayloadHash: null, imagePhash: null, imageSha256: 'z' },
      ],
    });
    const result = await service.approve(slipInput());
    assert.equal(result.decision, 'REJECTED');
    assert.equal(result.hardRejectCodes.includes('HR-02'), true);
  }

  // Old order + very old slip -> still approved (age is unlimited).
  {
    let providerCalls = 0;
    const { service } = harness({
      orderCreatedAt: new Date(Date.now() - 365 * 24 * 60 * 60_000),
      primary: {
        verify: async () => {
          providerCalls++;
          return {
            transRef: 'OLD-BUT-VALID',
            amount: 1000,
            receivingAccount: '1234567890',
            receivingBankCode: 'KBANK',
            receivingName: 'บริษัท ทดสอบ จำกัด',
            slipTimestamp: new Date(Date.now() - 300 * 24 * 60 * 60_000),
          };
        },
      },
    });
    const result = await service.approve(slipInput());
    assert.equal(providerCalls, 1, 'old slips still reach the provider');
    assert.equal(result.decision, 'AUTO_APPROVED');
    assert.equal(result.hardRejectCodes.includes('HR-07'), false);
  }

  // Future timestamp -> no HR-07; only the 5 timestamp-sanity points are lost.
  {
    const { service } = harness({
      primary: primaryWith(1000, { slipTimestamp: new Date(Date.now() + 60 * 60_000) }),
    });
    const result = await service.approve(slipInput());
    assert.equal(result.decision, 'AUTO_APPROVED');
    assert.equal(result.score, 95);
    assert.equal(result.hardRejectCodes.includes('HR-07'), false);
  }

  // Grace band 84 -> approve + audit queue + immediate entitlement.
  {
    const graceInternal: InternalSlipPort = {
      verify: async () => ({
        ...internalEvidence,
        amount: 950,
        qrAmount: 950,
        ocrAmount: 950,
        layoutMatched: false,
        receivingName: null,
        baselineAligned: false,
        transRef: 'T-GRACE',
      }),
    };
    const { service, prisma } = harness({
      primary: { verify: async () => { throw new Error('primary down'); } },
      internal: graceInternal,
    });
    const result = await service.approve(slipInput());
    assert.equal(result.score, 84, 'grace band must be 65-84');
    assert.equal(result.decision, 'APPROVED_BY_GRACE');
    assert.equal(result.auditFlagged, true);
    assert.equal(result.entitlementGranted, true);
    assert.equal(prisma.auditQueue.length, 1);
    assert.equal(prisma.auditQueue[0]!['status'], 'PENDING');
    assert.equal(prisma.logs[0]!['reverifyStatus'], 'PENDING');
    const rawPayload = prisma.logs[0]!['rawPayload'] as Record<string, unknown>;
    assert.equal(rawPayload['imageUrl'], 'https://cdn.example.com/slip.png', 're-verify needs the evidence URL');
  }

  // Layer 1 down -> Layer 2 approves.
  {
    const { service, prisma } = harness({
      primary: { verify: async () => { throw new Error('primary down'); } },
    });
    const result = await service.approve(slipInput());
    assert.equal(result.layer, 'INTERNAL_ENGINE');
    assert.equal(result.decision, 'AUTO_APPROVED');
    assert.equal(prisma.logs[0]!['layerUsed'], 'INTERNAL_ENGINE');
  }

  // Concurrent same transRef -> lost replay claim -> HR-02 (claim before txn).
  {
    const { service } = harness({
      primary: primaryWith(1000, { transRef: 'T-RACE' }),
      cache: new ReplayDenyingCache(),
    });
    const result = await service.approve(slipInput());
    assert.equal(result.decision, 'REJECTED');
    assert.equal(result.hardRejectCodes.includes('HR-02'), true, 'lost replay claim must reject');
  }

  // Silent re-verify worker: VERIFIED / MISMATCH / RETRY paths.
  {
    const queueUpdates: Array<Record<string, unknown>> = [];
    const logUpdates: Array<Record<string, unknown>> = [];
    const queue = {
      findMany: async () => [{ id: 'q1', verificationId: 'v1', orderId: ORDER_ID, attempts: 0 }],
      update: async (args: unknown) => {
        queueUpdates.push((args as { data: Record<string, unknown> }).data);
        return args;
      },
    };
    const logs = {
      findUnique: async () => ({
        id: 'v1',
        transRef: 'T-GRACE',
        slipAmount: 950,
        rawPayload: { imageUrl: 'https://cdn.example.com/slip.png' },
        reverifyStatus: 'PENDING',
      }),
      update: async (args: unknown) => {
        logUpdates.push((args as { data: Record<string, unknown> }).data);
        return args;
      },
    };
    const verified = await new SlipReverifyWorker(
      queue,
      logs,
      { verify: async () => ({ transRef: 'T-GRACE', amount: 950, receivingAccount: '1234567890', receivingBankCode: 'KBANK' }) },
    ).runOnce();
    assert.deepEqual(verified, { processed: 1, verified: 1, mismatch: 0, retry: 0 });
    assert.equal(queueUpdates[0]!['status'], 'RESOLVED');
    assert.equal(logUpdates[0]!['reverifyStatus'], 'VERIFIED');

    const mismatch = await new SlipReverifyWorker(
      queue,
      logs,
      { verify: async () => ({ transRef: 'T-GRACE', amount: 900, receivingAccount: '1234567890', receivingBankCode: 'KBANK' }) },
    ).runOnce();
    assert.equal(mismatch.mismatch, 1);

    const retry = await new SlipReverifyWorker(
      queue,
      logs,
      { verify: async () => { throw new Error('provider down'); } },
    ).runOnce();
    assert.equal(retry.retry, 1);
    assert.equal(queueUpdates[queueUpdates.length - 1]!['status'], 'RETRY');
  }

  ok('Approval flow: exact, overpaid, 4.9%, 5.1%, missing, duplicate, old-slip, grace, failover, replay race, re-verify');
}

// ---------------------------------------------------------------------------
// 11. Persistence / UI / docs wiring
// ---------------------------------------------------------------------------
function sectionWiring(): void {
  const prismaSchema = read('packages/db/prisma/schema.prisma');
  for (const model of ['ReceivingBankAccount', 'SlipVerificationLog', 'SlipAuditQueue', 'BankAccountChangeAudit']) {
    assert.ok(prismaSchema.includes(`model ${model} `), `missing Prisma model ${model}`);
  }
  for (const field of [
    'accountNumberEnc',
    'accountNumberHash',
    'accountNumberLast4',
    'maxShortfallRatio',
    'slipVerifyEnabled',
    'overpaidAmount',
    'shortfallAmount',
    'hardRejectCodes',
    'auditFlagged',
    'reverifyStatus',
  ]) {
    assert.ok(prismaSchema.includes(field), `missing Prisma field ${field}`);
  }

  const sql = read('packages/db/prisma/phase153-slip-indexes.sql');
  assert.ok(sql.includes('uq_slip_approved_trans_ref'));
  assert.ok(/WHERE[\s\S]*"decision" IN \('AUTO_APPROVED', 'APPROVED_BY_GRACE'\)/.test(sql));
  assert.ok(sql.includes('idx_slip_reverify_queue'));
  assert.ok(sql.includes('uq_receiving_bank_primary'));

  const approval = read('apps/backend/src/modules/payment/approval/slip-approval.service.ts');
  for (const marker of ['$transaction', 'setnx', 'lock:slip_approve:', 'APPROVED_BY_GRACE', 'slipAuditQueue', 'entitlement']) {
    assert.ok(approval.includes(marker), `approval service missing ${marker}`);
  }
  const bank = read('apps/backend/src/modules/bank-account/receiving-bank.service.ts');
  for (const marker of ['receivingBanksCacheKey', 'blindIndex', 'MASK_REVEAL', 'bankAccountChangeAudit']) {
    assert.ok(bank.includes(marker), `receiving bank service missing ${marker}`);
  }
  const router = read('apps/backend/src/modules/payment/approval/hybrid-slip-router.service.ts');
  assert.ok(router.includes('CIRCUIT_OPEN'));
  assert.ok(router.includes('QUOTA_EXHAUSTED'));
  assert.ok(router.includes('PRIMARY_TIMEOUT'));

  for (const path of [
    'apps/backend/src/modules/payment/approval/slip-approval.module.ts',
    'apps/backend/src/modules/payment/approval/slip-reverify.worker.ts',
    'apps/backend/src/modules/payment/approval/slip-audit.repository.ts',
    'apps/backend/src/modules/bank-account/bank-account.module.ts',
    'apps/backend/src/api/graphql/schemas/receiving-bank.graphql',
  ]) {
    assert.ok(read(path).length > 0, `missing ${path}`);
  }

  const states = ["'LIFF_INIT'", "'IDLE'", "'LOADING'", "'SUCCESS'", "'ERROR'"];
  for (const path of [
    'apps/frontend/components/finance/ReceivingBankManager.tsx',
    'apps/frontend/components/finance/SlipAuditWorkbench.tsx',
  ]) {
    const source = read(path);
    for (const state of states) assert.ok(source.includes(state), `${path} missing state ${state}`);
  }
  // Phase 166 split the route into a thin server shell + client island; the
  // receiving-bank panel is composed by the island.
  const liffSlip =
    read('apps/frontend/app/(liff)/checkout/slip-upload/page.tsx') +
    read('apps/frontend/app/(liff)/checkout/slip-upload/slip-upload-client.tsx');
  assert.ok(liffSlip.includes('ReceivingBankPanel'));
  const panel = read('apps/frontend/components/checkout/receiving-bank-panel.tsx');
  assert.ok(panel.includes('isPrimary'));
  assert.ok(panel.includes('primary-receiving-bank'));

  const adr = read('docs/adr/ADR-153-slip-approval-receiving-banks.md');
  for (const topic of ['HR-06', 'Hybrid routing', 'Receiving-bank SSOT', 'Grace', 'Partial unique indexes']) {
    assert.ok(adr.includes(topic), `ADR missing ${topic}`);
  }

  assert.ok(read('memory.md').includes('Phase 153'), 'memory must record Phase 153');
  ok('Wiring: Prisma models, partial indexes, services, 5 UI states, ADR, memory');
}

async function main(): Promise<void> {
  sectionHr06();
  sectionNormalization();
  sectionEmvco();
  sectionPreflight();
  sectionScoring();
  sectionMasking();
  await sectionReceivingBankService();
  await sectionRouter();
  await sectionInternalEngine();
  await sectionApprovalFlow();
  sectionWiring();
}

main()
  .then(() => console.log(`\nPhase153 contracts: ${passed} checks passed`))
  .catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
