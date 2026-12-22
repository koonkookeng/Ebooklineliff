// SSOT Phase 153 §2/§5.2/§6/§10 — Internal slip approval orchestrator.
// Canonical: apps/backend/src/modules/payment/approval/slip-approval.service.ts
// Flow: Redis lock -> order SSOT -> receiving-bank whitelist -> Layer 0
// pre-flight -> hybrid Layer 1/2 -> HR-01..HR-06 -> 100-point score ->
// AUTO_APPROVED / APPROVED_BY_GRACE / REJECTED -> ONE Prisma transaction
// (log + order state + entitlement unlock + audit queue) -> post-commit events.
// Structural ports keep every money decision unit-testable without Postgres.
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import {
  SlipApprovalResultSchema,
  amountSplit,
  decideSlip,
  detectHardRejects,
  evaluateAmountHr06,
  evaluateSlipPreflight,
  maskedNameMatches,
  normalizeAccountDigits,
  normalizeBankCode,
  normalizeThaiAmount,
  scoreSlip,
  slipReplayKey,
  SLIP_AGE_POLICY,
  SLIP_CLOCK_DRIFT_MINUTES,
  type ReceivingBankWhitelist,
  type SlipEvidence,
  type SlipApprovalResult,
} from '@repo/shared';
import {
  HybridSlipRouter,
  type InternalEngineEvidence,
  type PrimarySlipResult,
  type SlipRouteResult,
} from './hybrid-slip-router.service';

// ---------------------------------------------------------------------------
// Ports
// ---------------------------------------------------------------------------

export interface SlipOrderRow {
  id: string;
  userId: string;
  tenantId: string | null;
  netAmount: unknown;
  orderStatus: string;
  paymentStatus: string;
  createdAt: Date | string;
  orderItems: Array<{ productId: string }>;
}

export interface SlipApprovalTxPort {
  slipVerificationLog: { create(args: unknown): Promise<{ id: string }> };
  slipAuditQueue: { create(args: unknown): Promise<unknown> };
  order: { update(args: unknown): Promise<unknown> };
  entitlement: { upsert(args: unknown): Promise<{ productId: string }> };
  promptPayTransaction?: { updateMany(args: unknown): Promise<unknown> };
}

export interface SlipApprovalPrismaPort {
  order: {
    findUnique(args: unknown): Promise<SlipOrderRow | null>;
    update(args: unknown): Promise<unknown>;
  };
  slipVerificationLog: {
    create(args: unknown): Promise<{ id: string }>;
    findFirst(args: unknown): Promise<{ id: string } | null>;
  };
  $transaction<T>(fn: (tx: SlipApprovalTxPort) => Promise<T>): Promise<T>;
}

export interface SlipApprovalCachePort {
  setnx(key: string, value: string, ttlSeconds: number): Promise<boolean>;
  del(...keys: string[]): Promise<void>;
  publish(channel: string, message: string): Promise<void>;
}

export interface SlipAccountHasherPort {
  hash(digits: string): string;
}

export interface SlipWhitelistPort {
  resolveWhitelist(tenantId: string): Promise<ReceivingBankWhitelist>;
}

export const ApproveSlipInputSchema = z.object({
  orderId: z.string().uuid(),
  tenantId: z.string().min(1),
  userId: z.string().min(1),
  imageUrl: z.string().url(),
  imageSha256: z.string().length(64),
  imagePhash: z.string().max(128).optional(),
  mimeType: z.string(),
  magicBytes: z.array(z.number().int().min(0).max(255)).optional(),
  byteSize: z.number().int().positive(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  now: z.coerce.date().optional(),
  slipTimestamp: z.coerce.date().optional(),
  abuseHistory: z.boolean().default(false),
  graceRiskCapAmount: z.number().nonnegative().default(5000),
  velocityCount: z.number().int().nonnegative().default(0),
  velocityLimit: z.number().int().positive().default(5),
});
export type ApproveSlipInput = z.infer<typeof ApproveSlipInputSchema>;

const SLIP_LOCK_TTL_SEC = 10;
const SLIP_LOCK_PREFIX = 'lock:slip_approve:';
const REPLAY_TTL_SEC = 30 * 24 * 60 * 60;
const SUSPICIOUS_SOFTWARE = /photoshop|canva|picsart|snapseed|meitu|facetune|lightroom|gimp|paint\.net/i;

function numeric(value: unknown): number {
  if (typeof value === 'number') return value;
  if (value !== null && typeof value === 'object' && 'toNumber' in value) {
    try {
      return (value as { toNumber(): number }).toNumber();
    } catch {
      return 0;
    }
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function asDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function isSuspiciousSoftware(software: string | null | undefined): boolean {
  return Boolean(software && SUSPICIOUS_SOFTWARE.test(software));
}

@Injectable()
export class SlipApprovalService {
  constructor(
    private readonly prisma: SlipApprovalPrismaPort,
    private readonly cache: SlipApprovalCachePort,
    private readonly hasher: SlipAccountHasherPort,
    private readonly whitelist: SlipWhitelistPort,
    private readonly router: HybridSlipRouter,
  ) {}

  async approve(raw: unknown): Promise<SlipApprovalResult> {
    const parsed = ApproveSlipInputSchema.safeParse(raw);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues.map((issue) => issue.message).join('; '));
    }
    const input = parsed.data;
    const lockKey = `${SLIP_LOCK_PREFIX}${input.orderId}`;
    const locked = await this.cache.setnx(lockKey, input.userId, SLIP_LOCK_TTL_SEC).catch(() => true);
    if (!locked) throw new ConflictException('Slip approval already in progress for this order');
    try {
      return await this.approveLocked(input);
    } finally {
      await this.cache.del(lockKey).catch(() => undefined);
    }
  }

  private async approveLocked(input: ApproveSlipInput): Promise<SlipApprovalResult> {
    const now = input.now ?? new Date();
    const order = await this.prisma.order.findUnique({
      where: { id: input.orderId },
      include: { orderItems: { select: { productId: true } } },
    });
    if (!order || order.userId !== input.userId) throw new NotFoundException('Order not found');
    if (order.tenantId && order.tenantId !== input.tenantId) {
      throw new ForbiddenException('Order belongs to another tenant');
    }
    const orderCreatedAt = asDate(order.createdAt);
    const expectedAmount = numeric(order.netAmount);

    const bankWhitelist = await this.whitelist.resolveWhitelist(input.tenantId);
    if (bankWhitelist.accounts.length === 0) {
      throw new BadRequestException('No active receiving bank account configured for this tenant');
    }

    // ---- Layer 0: cheap rejects before any provider quota is spent --------
    const preflight = evaluateSlipPreflight({
      mimeType: input.mimeType,
      magicBytes: input.magicBytes,
      byteSize: input.byteSize,
      orderCreatedAt,
      now,
      slipTimestamp: input.slipTimestamp,
      width: input.width,
      height: input.height,
    });
    if (!preflight.passed) {
      return this.persistRejected({
        input,
        order,
        code: preflight.code ?? 'HR-01',
        expectedAmount,
        layer: 'INTERNAL_ENGINE',
        rawPayload: { stage: 'PREFLIGHT', code: preflight.code },
      });
    }
    if (input.velocityCount >= input.velocityLimit) {
      return this.persistRejected({
        input,
        order,
        code: 'PREFLIGHT_VELOCITY_LIMIT',
        expectedAmount,
        layer: 'INTERNAL_ENGINE',
        rawPayload: { stage: 'PREFLIGHT', code: 'PREFLIGHT_VELOCITY_LIMIT' },
      });
    }

    // ---- Layer 1 primary / Layer 2 fallback -------------------------------
    const route: SlipRouteResult = await this.router.route(input.imageUrl, {
      tenantId: input.tenantId,
      expectedAmount,
      whitelistHashes: bankWhitelist.accounts.map((account) => account.accountNumberHash),
      whitelistBankCodes: bankWhitelist.accounts.map((account) => account.bankCode),
    });
    const primary: PrimarySlipResult | undefined = route.primary;
    const evidence: InternalEngineEvidence | undefined = route.evidence;

    const slipAmount = normalizeThaiAmount(primary?.amount ?? evidence?.amount ?? null);
    const receivingDigits = normalizeAccountDigits(
      primary?.receivingAccount ?? evidence?.receivingAccount ?? '',
    );
    const receivingBankCode =
      normalizeBankCode(primary?.receivingBankCode ?? evidence?.receivingBankCode ?? null) ??
      (primary?.receivingBankCode ?? evidence?.receivingBankCode ?? null);
    const receivingName = primary?.receivingName ?? evidence?.receivingName ?? null;
    const transRef = primary?.transRef ?? evidence?.transRef ?? null;
    const qrPayload = evidence?.qrPayload ?? null;
    const qrPayloadHash = qrPayload ? sha256Hex(qrPayload) : null;
    const imagePhash = input.imagePhash ?? evidence?.imagePhash ?? null;
    const slipTimestamp = primary?.slipTimestamp ?? evidence?.slipTimestamp ?? input.slipTimestamp ?? null;
    const crossSourceConsistent = evidence ? evidence.crossSourceConsistent : true;

    // ---- Receiving-bank whitelist (HR-04/HR-05) ---------------------------
    const accountHash = receivingDigits.length >= 4 ? this.hasher.hash(receivingDigits) : null;
    const matched =
      bankWhitelist.accounts.find(
        (account) =>
          (accountHash !== null && account.accountNumberHash === accountHash) ||
          (receivingDigits.length >= 4 && account.accountNumberLast4 === receivingDigits.slice(-4)),
      ) ?? null;
    const bankMismatch =
      receivingBankCode !== null &&
      !bankWhitelist.accounts.some((account) => account.bankCode === receivingBankCode);
    const accountMismatch = receivingDigits.length >= 4 && matched === null;
    const nameMatched =
      matched !== null && receivingName !== null
        ? maskedNameMatches(receivingName, matched.names)
        : false;
    const maxShortfallRatio = matched?.maxShortfallRatio ?? 0.05;

    // ---- HR-06 amount policy (overpay OK, <=5% shortfall OK) --------------
    const amount = evaluateAmountHr06(expectedAmount, slipAmount, maxShortfallRatio);

    // ---- Uniqueness / replay (HR-02) --------------------------------------
    // DB check first, then a Redis claim BEFORE the money transaction: the
    // claim is the cross-order race guard (the partial unique index is only a
    // backstop). Released on reject or rollback, kept on approval for 30 days.
    let duplicate = await this.isDuplicate({
      transRef,
      qrPayloadHash,
      imagePhash,
      imageSha256: input.imageSha256,
    });
    const replayKeys = this.replayKeys({ transRef, qrPayloadHash, imagePhash });
    let replayClaimed = false;
    if (!duplicate && replayKeys.length > 0) {
      replayClaimed = await this.claimReplay(replayKeys, order.id);
      if (!replayClaimed) duplicate = true;
    }

    // ---- Timestamp sanity (NOT an age limit) ------------------------------
    // Owner directive: slip age is unlimited. A timestamp far in the future is
    // still untrusted (clock/tamper signal) and only costs the 5 sanity points.
    const timestampTrusted =
      slipTimestamp === null ||
      slipTimestamp.getTime() <= now.getTime() + SLIP_CLOCK_DRIFT_MINUTES * 60_000;
    const slipAgeMinutes = slipTimestamp
      ? Math.max(0, Math.floor((now.getTime() - slipTimestamp.getTime()) / 60_000))
      : null;

    // ---- Authenticity / tampering -----------------------------------------
    const forged =
      isSuspiciousSoftware(evidence?.metadataSoftware) || (evidence?.elaAnomaly ?? false);
    const isSlip = primary !== undefined || (evidence?.isSlip ?? false);

    const hardRejectCodes = detectHardRejects({
      isSlip,
      duplicate,
      forged,
      accountMismatch,
      bankMismatch,
      amount,
    });

    const scoringEvidence: SlipEvidence = {
      qrValid: (primary !== undefined || (evidence?.qrValid ?? false)) && crossSourceConsistent,
      thaiKeywords: primary !== undefined || (evidence?.thaiKeywords ?? false),
      layoutMatched: primary !== undefined || (evidence?.layoutMatched ?? false),
      bankCodeMatched: receivingBankCode !== null && !bankMismatch,
      accountMatched: matched !== null,
      nameMatched,
      amount,
      transRefUnique: !duplicate,
      qrHashUnique: !duplicate,
      phashUnique: !duplicate,
      metadataClean: !forged && crossSourceConsistent,
      elaNormal: !(evidence?.elaAnomaly ?? false),
      baselineAligned: evidence?.baselineAligned ?? true,
      timestampTrusted,
    };
    const { score } = scoreSlip(scoringEvidence);

    const decision = decideSlip(score, hardRejectCodes, {
      graceRiskCapExceeded: expectedAmount > input.graceRiskCapAmount,
      abuseHistory: input.abuseHistory,
    });
    const auditFlagged = decision === 'APPROVED_BY_GRACE';
    const split = amountSplit(expectedAmount, amount);
    const layer = route.layer;

    // ---- ONE atomic transaction: log + order + entitlement + audit queue --
    const committed = await this.prisma
      .$transaction(async (tx) => {
        const log = await tx.slipVerificationLog.create({
          data: {
            orderId: order.id,
            receivingBankAccountId: matched?.id ?? null,
            layerUsed: layer,
            decision,
            scoreTotal: score,
            transRef,
            qrPayloadHash,
            imageSha256: input.imageSha256,
            imagePhash,
            expectedAmount,
            slipAmount: slipAmount ?? null,
            varianceAmount: amount.varianceAmount,
            overpaidAmount: split.overpaidAmount,
            shortfallAmount: split.shortfallAmount,
            hardRejectCodes,
            auditFlagged,
            reverifyStatus: auditFlagged ? 'PENDING' : 'NONE',
            rawPayload: {
              layer,
              failoverReason: route.failoverReason ?? null,
              crossSourceConsistent,
              // The silent re-verify worker needs the evidence URL after commit.
              imageUrl: input.imageUrl,
            },
          },
        });
        const grantedProductIds: string[] = [];
        if (decision !== 'REJECTED') {
          await tx.order.update({
            where: { id: order.id },
            data: { orderStatus: 'COMPLETED', paymentStatus: 'VERIFIED' },
          });
          await tx.promptPayTransaction
            ?.updateMany({ where: { orderId: order.id, status: 'PENDING' }, data: { status: 'PAID' } })
            .catch(() => undefined);
          for (const item of order.orderItems) {
            await tx.entitlement.upsert({
              where: { userId_productId: { userId: order.userId, productId: item.productId } },
              update: { accessType: 'FULL_PURCHASE' },
              create: { userId: order.userId, productId: item.productId, accessType: 'FULL_PURCHASE' },
            });
            grantedProductIds.push(item.productId);
          }
          if (auditFlagged) {
            await tx.slipAuditQueue.create({
              data: {
                verificationId: log.id,
                orderId: order.id,
                tenantId: input.tenantId,
                reason: 'APPROVED_BY_GRACE',
                status: 'PENDING',
                nextRetryAt: new Date(now.getTime() + 5 * 60_000),
              },
            });
          }
        }
        return { verificationId: log.id, grantedProductIds };
      })
      .catch(async (error: unknown) => {
        if (replayClaimed) await this.releaseReplay(replayKeys);
        throw error;
      });
    if (decision === 'REJECTED' && replayClaimed) await this.releaseReplay(replayKeys);

    // ---- Post-commit fan-out (never fails the already-committed money) ----
    const result = SlipApprovalResultSchema.parse({
      verificationId: committed.verificationId,
      orderId: order.id,
      layer,
      decision,
      score,
      matchedBankAccountId: matched?.id ?? null,
      expectedAmount,
      slipAmount: slipAmount ?? null,
      varianceAmount: amount.varianceAmount,
      overpaidAmount: split.overpaidAmount,
      shortfallAmount: split.shortfallAmount,
      hardRejectCodes,
      auditFlagged,
      entitlementGranted: committed.grantedProductIds.length > 0,
    });
    await this.publishResult(result, order.userId);
    return result;
  }

  private async isDuplicate(keys: {
    transRef: string | null;
    qrPayloadHash: string | null;
    imagePhash: string | null;
    imageSha256: string;
  }): Promise<boolean> {
    const or: Array<Record<string, string>> = [{ imageSha256: keys.imageSha256 }];
    if (keys.transRef) or.push({ transRef: keys.transRef });
    if (keys.qrPayloadHash) or.push({ qrPayloadHash: keys.qrPayloadHash });
    if (keys.imagePhash) or.push({ imagePhash: keys.imagePhash });
    const existing = await this.prisma.slipVerificationLog
      .findFirst({ where: { OR: or, decision: { in: ['AUTO_APPROVED', 'APPROVED_BY_GRACE'] } } })
      .catch(() => null);
    return existing !== null;
  }

  private async persistRejected(args: {
    input: ApproveSlipInput;
    order: SlipOrderRow;
    code: string;
    expectedAmount: number;
    layer: 'INTERNAL_ENGINE' | 'THIRD_PARTY_API';
    rawPayload: Record<string, unknown>;
  }): Promise<SlipApprovalResult> {
    const log = await this.prisma.slipVerificationLog.create({
      data: {
        orderId: args.order.id,
        layerUsed: args.layer,
        decision: 'REJECTED',
        scoreTotal: 0,
        imageSha256: args.input.imageSha256,
        expectedAmount: args.expectedAmount,
        varianceAmount: -args.expectedAmount,
        hardRejectCodes: [args.code],
        auditFlagged: false,
        reverifyStatus: 'NONE',
        rawPayload: args.rawPayload,
      },
    });
    const result = SlipApprovalResultSchema.parse({
      verificationId: log.id,
      orderId: args.order.id,
      layer: args.layer,
      decision: 'REJECTED',
      score: 0,
      matchedBankAccountId: null,
      expectedAmount: args.expectedAmount,
      slipAmount: null,
      varianceAmount: -args.expectedAmount,
      overpaidAmount: 0,
      shortfallAmount: 0,
      hardRejectCodes: [args.code],
      auditFlagged: false,
      entitlementGranted: false,
    });
    await this.publishResult(result, args.order.userId);
    return result;
  }

  private replayKeys(keys: {
    transRef: string | null;
    qrPayloadHash: string | null;
    imagePhash: string | null;
  }): string[] {
    const result: string[] = [];
    if (keys.transRef) result.push(slipReplayKey('transRef', keys.transRef));
    if (keys.qrPayloadHash) result.push(slipReplayKey('qr', keys.qrPayloadHash));
    if (keys.imagePhash) result.push(slipReplayKey('phash', keys.imagePhash));
    return result;
  }

  /** All-or-nothing Redis claim; a lost race releases the keys we did take. */
  private async claimReplay(keys: string[], orderId: string): Promise<boolean> {
    const claimed: string[] = [];
    for (const key of keys) {
      const taken = await this.cache.setnx(key, orderId, REPLAY_TTL_SEC).catch(() => true);
      if (!taken) {
        await this.releaseReplay(claimed);
        return false;
      }
      claimed.push(key);
    }
    return true;
  }

  private async releaseReplay(keys: string[]): Promise<void> {
    for (const key of keys) await this.cache.del(key).catch(() => undefined);
  }

  private async publishResult(result: SlipApprovalResult, userId: string): Promise<void> {
    if (result.decision !== 'REJECTED') {
      await this.cache.del(`cache:entitlements:${userId}`).catch(() => undefined);
    }
    const channel =
      result.decision === 'REJECTED'
        ? 'stream:payment:slip-rejected'
        : result.decision === 'APPROVED_BY_GRACE'
          ? 'stream:payment:grace-approved'
          : 'stream:payment:slip-verified';
    await this.cache
      .publish(channel, JSON.stringify({ ...result, userId, at: new Date().toISOString() }))
      .catch(() => undefined);
  }
}
