// SSOT Phase 012 BDD — Slip verify REST (<1s atomic path; webhook stays EasySlip-owner)
// Canonical: apps/backend/src/modules/order/presentation/rest/slip-verify.controller.ts
// Route owner note: POST /api/v1/payment/verify-slip belongs to PaymentSlipController
// (spec facade). This controller exposes the direct/atomic path at
// POST /api/v1/orders/slip-verify instead of duplicating that route.
import { Controller, Post, Body, Req, UseGuards, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { VerifySlipInputSchema } from '@repo/shared';
import { SlipVerifyService } from '../../services/slip-verify.service';
import { JwtAuthGuard } from '../../../../guards/jwt-auth.guard';

interface AuthedReq {
  user?: { id?: string };
}

@Controller('orders')
@UseGuards(JwtAuthGuard)
export class SlipVerifyController {
  constructor(private readonly slipVerify: SlipVerifyService) {}

  @Post('slip-verify')
  verify(@Body() body: unknown, @Req() req: AuthedReq) {
    if (!req.user?.id) throw new UnauthorizedException('Unauthorized');
    const parsed = VerifySlipInputSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid slip verification payload');
    return this.slipVerify.verify(parsed.data.orderId, parsed.data.slipImageUrl, req.user.id);
  }
}
