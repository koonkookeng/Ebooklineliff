// SSOT Phase 153 §5.1/§9 — Internal slip approval HTTP boundary (customer).
// Canonical: apps/backend/src/modules/payment/approval/slip-approval.controller.ts
import { Body, Controller, HttpCode, HttpStatus, Post, Req, UnauthorizedException, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../guards/jwt-auth.guard';
import { SlipApprovalService } from './slip-approval.service';

type LooseReq = Record<string, unknown>;

@Controller('payment/internal-slips')
@UseGuards(JwtAuthGuard)
export class SlipApprovalController {
  constructor(private readonly approval: SlipApprovalService) {}

  @Post('approve')
  @HttpCode(HttpStatus.OK)
  approve(@Body() body: unknown, @Req() req: LooseReq) {
    const user = (req['user'] as { id?: string } | undefined) ?? {};
    if (!user.id) throw new UnauthorizedException('Unauthorized');
    const headers = (req['headers'] ?? {}) as Record<string, string | undefined>;
    const tenantId = (req as { tenantId?: string }).tenantId ?? headers['x-tenant-id'] ?? 'DEFAULT';
    const payload =
      body !== null && typeof body === 'object' ? { ...(body as Record<string, unknown>), userId: user.id, tenantId } : {};
    return this.approval.approve(payload);
  }
}
