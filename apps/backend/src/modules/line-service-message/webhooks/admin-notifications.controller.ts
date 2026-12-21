// SSOT Phase 024 Task 8 — Admin notifications console API (stats + recent logs)
// Canonical: apps/backend/src/modules/line-service-message/webhooks/admin-notifications.controller.ts
// - Query-validated, tenant-scoped reads only (no PII beyond lineUserId hash-free ids;
//   payload bodies are never returned here).
import { Controller, ForbiddenException, Get, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { LineServiceMessageService } from '../application/line-service-message.service';
import { JwtAuthGuard } from '../../../guards/jwt-auth.guard';
import { AdminRbacGuard, RequireAdminRoles } from '../../admin/user-management/guards/admin-rbac.guard';

interface AuthedReq { user?: { id: string; role?: string; tenantId?: string } }

const TenantQuerySchema = z.object({ tenantId: z.string().min(1) });

@Controller('admin/notifications')
@RequireAdminRoles('SUPER_ADMIN', 'SUPPORT_STAFF')
@UseGuards(JwtAuthGuard, AdminRbacGuard)
export class AdminNotificationsController {
  constructor(private readonly dispatch: LineServiceMessageService) {}

  private resolveTenant(query: unknown, req: AuthedReq): string {
    const role = String(req.user?.role ?? '');
    if (role !== 'ADMIN' && role !== 'SUPER_ADMIN') throw new ForbiddenException('Admin role required');
    const parsed = TenantQuerySchema.safeParse(query);
    const requested = parsed.success ? parsed.data.tenantId : undefined;
    const claimTenant = req.user?.tenantId;
    if (role !== 'SUPER_ADMIN') {
      if (!claimTenant) throw new ForbiddenException('Missing tenant');
      if (requested && requested !== claimTenant) throw new ForbiddenException('Tenant mismatch');
      return claimTenant;
    }
    return requested ?? claimTenant ?? 'default';
  }

  @Get('stats')
  stats(@Query() query: unknown, @Req() req: AuthedReq): Promise<Record<string, number>> {
    const tenantId = this.resolveTenant(query, req);
    return this.dispatch.getDispatchStats(tenantId);
  }

  @Get('logs')
  logs(@Query() query: unknown, @Req() req: AuthedReq): Promise<
    Array<{ id: string; messageType: string; status: string; retryCount: number; createdAt: Date }>
  > {
    const tenantId = this.resolveTenant(query, req);
    return this.dispatch.recentLogs(tenantId);
  }
}
