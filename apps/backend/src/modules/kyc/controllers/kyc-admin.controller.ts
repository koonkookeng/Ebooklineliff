// SSOT Phase 085 Task 7 — Admin KYC review console (manual override)
// Canonical: apps/backend/src/modules/kyc/controllers/kyc-admin.controller.ts
// (legacy class name KycSubmission…/KycAdminControllerController renamed.)
// - GET queue (PENDING/ACTION_REQUIRED) / POST decide (VERIFIED/REJECTED/
//   ACTION_REQUIRED, audited) / GET view-url (3-min, audited VIEW_SENSITIVE).
// - Admin roles only. Zero new deps.
import { BadRequestException, Body, Controller, ForbiddenException, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../guards/jwt-auth.guard';
import { AdminRbacGuard, RequireAdminRoles } from '../../admin/user-management/guards/admin-rbac.guard';
import { TenantGuard } from '../../../common/guards/tenant.guard';
import { KycVerificationService } from '../services/kyc-verification.service';
import { R2PrivateVaultClient } from '../infra/r2-private-vault.client';
import { PrismaKycStore } from '../services/kyc-verification.service';

type LooseReq = Record<string, unknown>;

const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'FINANCE_ADMIN', 'SUPPORT_STAFF']);

function adminOf(req: LooseReq): { id: string; role: string; tenantId?: string } {
  const user = (req['user'] as { id?: string; role?: string; tenantId?: string } | undefined) ?? {};
  if (!user.id || !user.role || !ADMIN_ROLES.has(user.role)) {
    throw new ForbiddenException('KYC review requires an admin role');
  }
  return { id: user.id, role: user.role, ...(user.tenantId ? { tenantId: user.tenantId } : {}) };
}

function netOf(req: LooseReq): { ipAddress: string; userAgent: string } {
  const headers = (req['headers'] ?? {}) as Record<string, string | undefined>;
  const fwd = headers['x-forwarded-for'] ?? '';
  return {
    ipAddress: ((req['ip'] as string | undefined) ?? fwd.split(',')[0]?.trim() ?? '0.0.0.0'),
    userAgent: headers['user-agent'] ?? 'unknown',
  };
}

@Controller('admin/kyc')
@RequireAdminRoles('SUPER_ADMIN', 'FINANCE_ADMIN', 'SUPPORT_STAFF')
export class KycAdminController {
  constructor(
    private readonly kyc: KycVerificationService,
    private readonly vault: R2PrivateVaultClient,
    private readonly store: PrismaKycStore,
  ) {}

  @Get('queue')
  @UseGuards(JwtAuthGuard, TenantGuard, AdminRbacGuard)
  queue(@Req() req: LooseReq) {
    const actor = adminOf(req);
    const globalRole = actor.role === 'SUPER_ADMIN' || actor.role === 'FINANCE_ADMIN';
    if (!globalRole && !actor.tenantId) throw new ForbiddenException('Missing tenant scope');
    return this.store.reviewQueue(globalRole ? undefined : actor.tenantId);
  }

  @Post('decide')
  @UseGuards(JwtAuthGuard, TenantGuard, AdminRbacGuard)
  decide(@Req() req: LooseReq, @Body() body: unknown) {
    const actor = adminOf(req);
    const b = (body ?? {}) as { kycId?: string; status?: string; rejectionReason?: string; adminNote?: string };
    if (!b.kycId || !b.status) throw new BadRequestException('Missing kycId/status');
    return this.kyc.decideKyc(actor.id, actor.role, b as { kycId: string; status: string }, {
      ...netOf(req),
      ...(actor.tenantId ? { tenantId: actor.tenantId } : {}),
    });
  }

  @Get('view-url')
  @UseGuards(JwtAuthGuard, TenantGuard, AdminRbacGuard)
  async viewUrl(@Req() req: LooseReq, @Query('kycId') kycId: string | undefined, @Query('key') key: string | undefined) {
    const actor = adminOf(req);
    if (!kycId || !key) throw new BadRequestException('Missing kycId/key');
    // The key must belong to the KYC row being audited — never presign an
    // arbitrary R2 object supplied by the caller.
    const row = (await this.store.findKyc(kycId)) as {
      id: string; userId: string; tenantId?: string | null;
      idCardImageUrl?: string; selfieImageUrl?: string; bookbankImageUrl?: string;
    } | null;
    if (!row) throw new BadRequestException('KYC record not found');
    // Tenant scope: non-global admins may only open rows inside their tenant.
    const globalRole = actor.role === 'SUPER_ADMIN' || actor.role === 'FINANCE_ADMIN';
    if (!globalRole) {
      if (!actor.tenantId || row.tenantId !== actor.tenantId) {
        throw new ForbiddenException('KYC record is outside your tenant scope');
      }
    }
    const allowed = [row.idCardImageUrl, row.selfieImageUrl, row.bookbankImageUrl].filter(Boolean) as string[];
    if (!allowed.includes(key)) throw new BadRequestException('Document key does not belong to this KYC record');
    const out = this.vault.viewUrl(key);
    await this.store.audit({
      kycId,
      actorUserId: actor.id,
      action: 'VIEW_SENSITIVE',
      ipAddress: netOf(req).ipAddress,
      userAgent: netOf(req).userAgent,
    });
    return out;
  }
}
