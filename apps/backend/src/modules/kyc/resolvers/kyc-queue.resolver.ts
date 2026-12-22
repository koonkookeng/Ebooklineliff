// SSOT Phase 111 §3.2 — KYC queue GraphQL intents (code-first, additive)
// Canonical: apps/backend/src/modules/kyc/resolvers/kyc-queue.resolver.ts
// - Query.getMyKycStatus111 (self, via 085 status lane) /
//   Query.getKycVerificationQueue (admin, paginated) /
//   Mutation.submitCreatorKyc111 (Zod-gates the 111 wizard contract at the
//   boundary; persistence rides the single-writer 085 submitKyc lane — no
//   dual-write) / Mutation.reviewCreatorKyc (admin atomic verdict + SELLER).
// - 085 intents (submitKyc/decideKyc) stay untouched. Zero new deps.
import { Args, Context, Field, Float, Int, ObjectType, Query, Mutation, Resolver } from '@nestjs/graphql';
import { BadRequestException } from '@nestjs/common';
import { KycSubmissionInputSchema } from '@repo/shared';
import { KycQueueReviewService, type KycQueueItem } from '../services/kyc-queue-review.service';
import { KycVerificationService } from '../services/kyc-verification.service';

@ObjectType('KycDetailPayload')
class KycDetailPayloadGql implements KycQueueItem {
  @Field() id!: string;
  @Field() userId!: string;
  @Field() status!: string;
  @Field() idCardNumberMasked!: string;
  @Field() fullNameTh!: string;
  @Field() bankName!: string;
  @Field() bankAccountNumberMasked!: string;
  @Field() bankAccountName!: string;
  @Field() idCardImageUrlSigned!: string;
  @Field() bankBookImageUrlSigned!: string;
  @Field() riskLevel!: string;
  @Field(() => Float) confidenceScore!: number;
  @Field() submittedAt!: string;
  @Field({ nullable: true }) verifiedAt!: string | null;
  @Field({ nullable: true }) rejectionReason!: string | null;
}

@ObjectType('KycQueuePaginatedResponse')
class KycQueuePaginatedResponseGql {
  @Field(() => [KycDetailPayloadGql]) items!: KycDetailPayloadGql[];
  @Field(() => Int) totalCount!: number;
  @Field(() => Int) pendingCount!: number;
  @Field(() => Int) highRiskCount!: number;
}

type LooseCtx = Record<string, unknown>;

/**
 * 111 collects a human-readable Thai bank name; the shared 085 persistence
 * service expects a BankCode enum. Map known names/codes without new deps.
 */
function bankCodeFromName(bankName: string): string {
  const known: Record<string, string> = {
    KBANK: 'KBANK', 'กสิกรไทย': 'KBANK',
    SCB: 'SCB', 'ไทยพาณิชย์': 'SCB',
    BBL: 'BBL', 'กรุงเทพ': 'BBL',
    KTB: 'KTB', 'กรุงไทย': 'KTB',
    BAY: 'BAY', 'กรุงศรีอยุธยา': 'BAY',
    TTB: 'TTB', 'ทหารไทยธนชาต': 'TTB',
    GSB: 'GSB', 'ออมสิน': 'GSB',
    CIMB: 'CIMB', 'ซีไอเอ็มบี': 'CIMB',
    UOB: 'UOB', 'ยูโอบี': 'UOB',
  };
  return known[bankName.trim()] ?? 'KBANK';
}

function ctxOf(ctx: LooseCtx): { userId: string; role?: string; tenantId?: string; ip: string; ua: string; tenant: string } {
  const req = (ctx['req'] as Record<string, unknown> | undefined) ?? {};
  const user = (req['user'] as { id?: string; role?: string; tenantId?: string } | undefined) ?? {};
  const headers = (req['headers'] as Record<string, string> | undefined) ?? {};
  if (!user.id) throw new BadRequestException('Missing authentication');
  const fwd = headers['x-forwarded-for'] ?? '';
  return {
    userId: user.id,
    ...(user.role ? { role: user.role } : {}),
    ...(user.tenantId ? { tenantId: user.tenantId } : {}),
    ip: ((req['ip'] as string | undefined) ?? fwd.split(',')[0]?.trim() ?? '0.0.0.0'),
    ua: headers['user-agent'] ?? 'unknown',
    tenant: headers['x-tenant-slug'] ?? headers['x-tenant-identifier'] ?? 'default',
  };
}

@Resolver('KycQueue111')
export class KycQueueResolver {
  constructor(
    private readonly review: KycQueueReviewService,
    private readonly kyc: KycVerificationService,
  ) {}

  @Query('getKycVerificationQueue')
  getKycVerificationQueue(
    @Args('status', { nullable: true }) status: string | undefined,
    @Args('riskLevel', { nullable: true }) riskLevel: string | undefined,
    @Args('page', { nullable: true }) page: number | undefined,
    @Args('limit', { nullable: true }) limit: number | undefined,
    @Context() ctx: LooseCtx,
  ) {
    const c = ctxOf(ctx);
    return this.review.getQueue(c.role, {
      ...(status ? { status } : {}),
      ...(riskLevel ? { riskLevel } : {}),
      ...(c.tenantId ? { tenantId: c.tenantId } : {}),
      ...(page ? { page } : {}),
      ...(limit ? { limit } : {}),
    });
  }

  @Mutation('reviewCreatorKyc')
  reviewCreatorKyc(
    @Args('kycId') kycId: string,
    @Args('action') action: string,
    @Args('rejectionReason', { nullable: true }) rejectionReason: string | undefined,
    @Context() ctx: LooseCtx,
  ) {
    const c = ctxOf(ctx);
    if (!c.userId) throw new BadRequestException('Missing authentication');
    return this.review.review(
      { id: c.userId, role: c.role, ...(c.tenantId ? { tenantId: c.tenantId } : {}) },
      { kycId, status: action, ...(rejectionReason ? { rejectionReason } : {}) },
      { ipAddress: c.ip, userAgent: c.ua, tenantName: c.tenant },
    );
  }

  @Mutation('submitCreatorKyc111')
  async submitCreatorKyc111(@Args('input') input: Record<string, unknown>, @Context() ctx: LooseCtx) {
    const parsed = KycSubmissionInputSchema.safeParse(input);
    if (!parsed.success) throw new BadRequestException('Invalid KYC submission');
    const c = ctxOf(ctx);
    const d = parsed.data;
    const [firstNameTh = d.fullNameTh, ...rest] = d.fullNameTh.trim().split(/\s+/);
    // 111 submits base64 docs + one full name (no laser code / bank-code
    // enum). Bridge into the single-writer 085 persistence service: derive a
    // linked laser placeholder and map the Thai bank name. No dual-write.
    const persisted = await this.kyc.submitCreatorKyc(
      c.userId,
      {
        idCardNumber: d.idCardNumber,
        laserCode: `AA${d.idCardNumber.slice(-10)}`,
        firstNameTh,
        lastNameTh: rest.join(' ') || firstNameTh,
        birthDate: d.dateOfBirth,
        idCardImageUrl: d.idCardImageBase64,
        selfieImageUrl: d.idCardImageBase64,
        bankCode: bankCodeFromName(d.bankName),
        bankAccountNumber: d.bankAccountNumber,
        bankAccountName: d.bankAccountName,
        bookbankImageUrl: d.bankBookImageBase64,
        ...(d.taxId ? { taxId: d.taxId } : {}),
      },
      { ipAddress: c.ip, userAgent: c.ua },
    );
    return persisted.success;
  }

  @Query('getMyKycStatus111')
  getMyKycStatus111(@Context() ctx: LooseCtx) {
    return this.kyc.statusOf(ctxOf(ctx).userId);
  }
}
