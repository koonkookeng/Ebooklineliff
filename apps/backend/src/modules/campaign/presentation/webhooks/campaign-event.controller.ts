// SSOT Phase 117 Task 4 §7.1 — campaign event bridge (JWT intake → stream)
// Canonical: apps/backend/src/modules/campaign/presentation/webhooks/campaign-event.controller.ts
// (legacy src/backend/modules/campaign/presentation/webhooks/campaign-event.controller.ts)
// - POST track (coupon_validated/claimed/redeemed analytics fan-out, §7.1) /
//   GET active (tenant campaign list for LIFF). JWT-guarded. Zero new deps.
import { BadRequestException, Body, Controller, ForbiddenException, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../../guards/jwt-auth.guard';
import { TenantGuard } from '../../../../common/guards/tenant.guard';
import { PrismaCouponRepository } from '../../infrastructure/persistence/prisma-coupon.repository';
import { CouponCacheRepository } from '../../infrastructure/redis/coupon-cache.repository';
import { CouponStackService } from '../../application/services/coupon-stack.service';
import { ValidateCouponUseCase } from '../../application/use-cases/validate-coupon.use-case';
import { ClaimCouponUseCase } from '../../application/use-cases/claim-coupon.use-case';

type LooseReq = Record<string, unknown>;

const TRACKED = new Set(['coupon_validated', 'coupon_claimed', 'coupon_redeemed', 'coupon_expired_view']);

@Controller('campaigns')
export class CampaignEventController {
  constructor(
    private readonly store: PrismaCouponRepository,
    private readonly cache: CouponCacheRepository,
    private readonly stack: CouponStackService,
    private readonly validate: ValidateCouponUseCase,
    private readonly claim: ClaimCouponUseCase,
  ) {}

  /** TenantGuard resolves and validates x-tenant-id onto req.tenantId. */
  private actorOf(req: LooseReq): { userId: string; tenantId: string } {
    const user = (req['user'] as { id?: string } | undefined) ?? {};
    if (!user.id) throw new BadRequestException('Missing authentication');
    const rawTenant = req['tenantId'];
    if (typeof rawTenant !== 'string' || !rawTenant) throw new BadRequestException('Missing tenant context');
    return { userId: user.id, tenantId: rawTenant };
  }

  /** A coupon bound to a tenant must never be used from another tenant. */
  private async assertCouponTenant(code: string, tenantId: string): Promise<void> {
    const row = (await this.store.findByCode(code.toUpperCase().trim()).catch(() => null)) as { tenantId?: string | null } | null;
    if (row?.tenantId && row.tenantId !== tenantId) throw new ForbiddenException('คูปองไม่ได้อยู่ในร้านค้านี้');
  }

  @Post('validate')
  @UseGuards(JwtAuthGuard, TenantGuard)
  async validateCoupon(@Req() req: LooseReq, @Body() body: unknown) {
    const { userId, tenantId } = this.actorOf(req);
    const b = (body ?? {}) as Record<string, unknown>;
    if (typeof b['couponCode'] === 'string') await this.assertCouponTenant(b['couponCode'], tenantId);
    return this.validate.execute({ ...b, tenantId }, userId);
  }

  @Post('claim')
  @UseGuards(JwtAuthGuard, TenantGuard)
  async claimCoupon(@Req() req: LooseReq, @Body() body: unknown) {
    const { userId, tenantId } = this.actorOf(req);
    const b = (body ?? {}) as Record<string, unknown>;
    if (typeof b['couponCode'] === 'string') await this.assertCouponTenant(b['couponCode'], tenantId);
    return this.claim.execute({ ...b, tenantId }, userId);
  }

  @Get('active')
  @UseGuards(JwtAuthGuard, TenantGuard)
  active(@Req() req: LooseReq) {
    // Proxy sends x-tenant-id; TenantGuard validated it into req.tenantId.
    const rawTenant = req['tenantId'];
    const tenant = typeof rawTenant === 'string' && rawTenant ? rawTenant : undefined;
    return this.store.activeCampaigns(tenant);
  }

  @Post('track')
  @UseGuards(JwtAuthGuard, TenantGuard)
  track(@Body() body: unknown) {
    const b = (body ?? {}) as { event?: string; fields?: Record<string, string | number> };
    if (!b.event || !TRACKED.has(b.event)) throw new BadRequestException('Unknown campaign event');
    return this.cache.publish(b.event, b.fields ?? {}).then(() => ({ tracked: true }));
  }

  @Get('lookup')
  @UseGuards(JwtAuthGuard, TenantGuard)
  async lookup(@Req() req: LooseReq, @Query('code') code: string | undefined) {
    if (!code) throw new BadRequestException('Missing code');
    const { tenantId } = this.actorOf(req);
    await this.assertCouponTenant(code, tenantId);
    return this.store.findByCode(code.toUpperCase().trim());
  }

  @Post('stack')
  @UseGuards(JwtAuthGuard, TenantGuard)
  async stackCoupons(@Req() req: LooseReq, @Body() body: unknown) {
    const { userId, tenantId } = this.actorOf(req);
    const b = (body ?? {}) as { codes?: string[]; cartItems?: Array<Record<string, unknown>>; shippingFee?: number };
    if (!b.codes || !b.cartItems) throw new BadRequestException('Missing codes/cartItems');
    for (const code of b.codes) await this.assertCouponTenant(code, tenantId);
    return this.stack.applyStack(userId, {
      codes: b.codes,
      cartItems: b.cartItems as Parameters<CouponStackService['applyStack']>[1]['cartItems'],
      ...(typeof b.shippingFee === 'number' ? { shippingFee: b.shippingFee } : {}),
    });
  }
}
