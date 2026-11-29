// SSOT Phase 117 Task 5 §5.1 — campaign GraphQL intents (code-first)
// Canonical: apps/backend/src/modules/campaign/presentation/graphql/coupon.resolver.ts
// (legacy src/backend/modules/campaign/presentation/graphql/coupon.resolver.ts)
// - Mutation.validateCoupon / Mutation.claimCoupon / Mutation.applyCouponStack
//   (BDD-2 multi-coupon with matrix check) / Query.myCoupons /
//   Query.campaignCoupons. Zero new deps.
import { Args, Context, Field, Float, ID, ObjectType, Query, Mutation, Resolver } from '@nestjs/graphql';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ValidateCouponUseCase } from '../../application/use-cases/validate-coupon.use-case';
import { ClaimCouponUseCase } from '../../application/use-cases/claim-coupon.use-case';
import { CouponStackService } from '../../application/services/coupon-stack.service';
import { PrismaCouponRepository } from '../../infrastructure/persistence/prisma-coupon.repository';

@ObjectType('CampaignDiscountLine')
class CampaignDiscountLineGql {
  @Field() couponCode!: string;
  @Field() couponType!: string;
  @Field(() => Float) platformDiscount!: number;
  @Field(() => Float) sellerDiscount!: number;
  @Field(() => Float) shippingDiscount!: number;
  @Field(() => [String]) appliedItemIds!: string[];
}

@ObjectType('CouponValidationResult')
class CouponValidationResultGql {
  @Field() isValid!: boolean;
  @Field() message!: string;
  @Field(() => Float) totalDiscountAmount!: number;
  @Field(() => Float) netAmount!: number;
  @Field(() => [CampaignDiscountLineGql]) breakdown!: CampaignDiscountLineGql[];
}

@ObjectType('CouponClaimResult')
class CouponClaimResultGql {
  @Field(() => ID) claimId!: string;
  @Field() couponCode!: string;
}

type LooseCtx = Record<string, unknown>;

/** TenantGuard validates x-tenant-id and attaches req.tenantId. */
function actorOf(ctx: LooseCtx): { userId: string; tenantId: string } {
  const req = (ctx['req'] as Record<string, unknown> | undefined) ?? {};
  const user = (req['user'] as { id?: string } | undefined) ?? {};
  if (!user.id) throw new BadRequestException('Missing authentication');
  const rawTenant = req['tenantId'];
  if (typeof rawTenant !== 'string' || !rawTenant) throw new BadRequestException('Missing tenant context');
  return { userId: user.id, tenantId: rawTenant };
}

@Resolver('CampaignCoupon')
export class CouponResolver {
  constructor(
    private readonly validate: ValidateCouponUseCase,
    private readonly claim: ClaimCouponUseCase,
    private readonly store: PrismaCouponRepository,
    private readonly stack: CouponStackService,
  ) {}

  /** A coupon bound to a tenant must never be used from another tenant. */
  private async assertCouponTenant(code: string, tenantId: string): Promise<void> {
    const row = (await this.store.findByCode(code.toUpperCase().trim()).catch(() => null)) as { tenantId?: string | null } | null;
    if (row?.tenantId && row.tenantId !== tenantId) throw new ForbiddenException('คูปองไม่ได้อยู่ในร้านค้านี้');
  }

  @Mutation('validateCoupon')
  async validateCoupon(@Args('input') input: Record<string, unknown>, @Context() ctx: LooseCtx) {
    const { userId, tenantId } = actorOf(ctx);
    const b = (input ?? {}) as Record<string, unknown>;
    if (typeof b['couponCode'] === 'string') await this.assertCouponTenant(b['couponCode'], tenantId);
    return this.validate.execute({ ...b, tenantId }, userId);
  }

  @Mutation(() => CouponClaimResultGql, { name: 'claimCoupon' })
  async claimCoupon(@Args('couponCode') couponCode: string, @Context() ctx: LooseCtx): Promise<CouponClaimResultGql> {
    const { userId, tenantId } = actorOf(ctx);
    await this.assertCouponTenant(couponCode, tenantId);
    return this.claim.execute({ couponCode, tenantId }, userId);
  }

  /** BDD-2: stack N codes with the compatibility matrix (fail-fast). */
  @Mutation('applyCouponStack')
  async applyCouponStack(
    @Args('codes') codes: string[],
    @Args('cartItems') cartItems: Array<Record<string, unknown>>,
    @Args('shippingFee', { nullable: true }) shippingFee: number | undefined,
    @Context() ctx: LooseCtx,
  ) {
    const { userId, tenantId } = actorOf(ctx);
    for (const code of codes) await this.assertCouponTenant(code, tenantId);
    return this.stack.applyStack(userId, {
      codes,
      cartItems: cartItems as Parameters<CouponStackService['applyStack']>[1]['cartItems'],
      ...(typeof shippingFee === 'number' ? { shippingFee } : {}),
    });
  }

  @Query('myCoupons')
  async myCoupons(@Context() ctx: LooseCtx) {
    const { userId, tenantId } = actorOf(ctx);
    const rows = await this.store.listClaims(userId);
    return (rows as Array<{ coupon?: { tenantId?: string | null } }>).filter(
      (r) => !r.coupon?.tenantId || r.coupon.tenantId === tenantId,
    );
  }
}
