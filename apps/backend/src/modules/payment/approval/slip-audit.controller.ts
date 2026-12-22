// SSOT Phase 153 §6/§4.2 — Admin slip audit console REST boundary.
// Canonical: apps/backend/src/modules/payment/approval/slip-audit.controller.ts
import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../guards/jwt-auth.guard';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { AdminRbacGuard, RequireAdminRoles } from '../../admin/user-management/guards/admin-rbac.guard';
import { SlipAuditRepository, type ManualSlipDecision } from './slip-audit.repository';
import { SlipReverifyWorker } from './slip-reverify.worker';

type LooseReq = Record<string, unknown>;
const DECISIONS = new Set<ManualSlipDecision>(['AUTO_APPROVED', 'APPROVED_BY_GRACE', 'REJECTED']);

function adminIdOf(req: LooseReq): string {
  const user = (req['user'] as { id?: string } | undefined) ?? {};
  return user.id ?? 'unknown-admin';
}

@Controller('admin/finance/slips')
@RequireAdminRoles('SUPER_ADMIN', 'FINANCE_ADMIN')
export class SlipAuditController {
  constructor(
    private readonly audit: SlipAuditRepository,
    private readonly reverify: SlipReverifyWorker,
  ) {}

  @Get('queue')
  @UseGuards(JwtAuthGuard, TenantGuard, AdminRbacGuard)
  queue(@Query('limit') limit?: string) {
    return this.audit.listQueue(Number(limit) || 50);
  }

  @Post(':id/override')
  @UseGuards(JwtAuthGuard, TenantGuard, AdminRbacGuard)
  override(
    @Param('id') id: string,
    @Body() body: { decision?: ManualSlipDecision; reason?: string },
    @Req() req: LooseReq,
  ) {
    const decision = body.decision ?? 'REJECTED';
    if (!DECISIONS.has(decision)) throw new Error('Invalid manual decision');
    return this.audit.override(id, decision, adminIdOf(req), body.reason ?? 'manual review');
  }

  @Post('reverify')
  @UseGuards(JwtAuthGuard, TenantGuard, AdminRbacGuard)
  runReverify() {
    return this.reverify.runOnce();
  }
}
