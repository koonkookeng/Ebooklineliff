// SSOT Phase 153 §2.1/§8 — Admin receiving-bank console REST boundary.
// Canonical: apps/backend/src/modules/bank-account/receiving-bank.controller.ts
// JwtAuth -> Tenant -> AdminRbac (finance roles; MASK_REVEAL is SUPER_ADMIN only).
import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../guards/jwt-auth.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { AdminRbacGuard, RequireAdminRoles } from '../admin/user-management/guards/admin-rbac.guard';
import { ReceivingBankService, type AdminActor } from './receiving-bank.service';

type LooseReq = Record<string, unknown>;

function actorOf(req: LooseReq): AdminActor {
  const user = (req['user'] as { id?: string; role?: string; mfaVerified?: boolean; amr?: unknown } | undefined) ?? {};
  const amr = Array.isArray(user.amr) ? user.amr : [];
  return {
    adminId: user.id ?? 'unknown-admin',
    role: user.role ?? 'SUPPORT_STAFF',
    mfaVerified: user.mfaVerified === true || amr.includes('mfa'),
  };
}

function tenantOf(req: LooseReq): string {
  const headers = (req['headers'] ?? {}) as Record<string, string | undefined>;
  return ((req as { tenantId?: string }).tenantId ?? headers['x-tenant-id'] ?? 'DEFAULT').toString();
}

@Controller('admin/finance/receiving-banks')
@RequireAdminRoles('SUPER_ADMIN', 'FINANCE_ADMIN')
export class ReceivingBankController {
  constructor(private readonly banks: ReceivingBankService) {}

  @Get()
  @UseGuards(JwtAuthGuard, TenantGuard, AdminRbacGuard)
  list(@Req() req: LooseReq, @Query('tenantId') tenantId?: string) {
    return this.banks.list(tenantId ?? tenantOf(req));
  }

  @Get('whitelist')
  @UseGuards(JwtAuthGuard, TenantGuard, AdminRbacGuard)
  whitelist(@Req() req: LooseReq, @Query('tenantId') tenantId?: string) {
    return this.banks.whitelistStatus(tenantId ?? tenantOf(req));
  }

  @Post('dry-run')
  @UseGuards(JwtAuthGuard, TenantGuard, AdminRbacGuard)
  dryRun(
    @Body() body: { tenantId?: string; bankCode?: string; accountNumber: string; accountName: string },
    @Req() req: LooseReq,
  ) {
    return this.banks.dryRunMatch(body.tenantId ?? tenantOf(req), body);
  }

  @Post()
  @UseGuards(JwtAuthGuard, TenantGuard, AdminRbacGuard)
  upsert(@Body() body: unknown, @Req() req: LooseReq) {
    return this.banks.upsert(body, actorOf(req));
  }

  @Patch(':id/active')
  @UseGuards(JwtAuthGuard, TenantGuard, AdminRbacGuard)
  setActive(@Param('id') id: string, @Body() body: { isActive: boolean }, @Req() req: LooseReq) {
    return this.banks.setActive(id, body.isActive === true, actorOf(req));
  }

  @Patch(':id/primary')
  @UseGuards(JwtAuthGuard, TenantGuard, AdminRbacGuard)
  setPrimary(@Param('id') id: string, @Req() req: LooseReq) {
    return this.banks.setPrimary(id, actorOf(req));
  }

  @Get(':id/reveal')
  @RequireAdminRoles('SUPER_ADMIN')
  @UseGuards(JwtAuthGuard, TenantGuard, AdminRbacGuard)
  reveal(@Param('id') id: string, @Req() req: LooseReq) {
    return this.banks.revealAccount(id, actorOf(req));
  }
}
