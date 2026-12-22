// SSOT Phase 153 §2.3/§6 — LIFF checkout receiving-bank projection.
// Canonical: apps/backend/src/modules/bank-account/checkout-receiving-bank.controller.ts
// Only active, slip-verified accounts; account numbers stay masked.
import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../guards/jwt-auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { ReceivingBankService } from './receiving-bank.service';

type LooseReq = Record<string, unknown>;

@Controller('payment/receiving-banks')
@UseGuards(JwtAuthGuard, TenantGuard)
export class CheckoutReceivingBankController {
  constructor(private readonly banks: ReceivingBankService) {}

  @Get()
  list(@Req() req: LooseReq) {
    const headers = (req['headers'] ?? {}) as Record<string, string | undefined>;
    const tenantId = (req as { tenantId?: string }).tenantId ?? headers['x-tenant-id'] ?? 'DEFAULT';
    return this.banks.listPublicActive(tenantId);
  }
}
