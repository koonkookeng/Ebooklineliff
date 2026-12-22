// SSOT Phase 153 §6/§4.2 — Admin slip audit queue + manual override.
// Canonical: apps/backend/src/modules/payment/approval/slip-audit.repository.ts
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../infra/database/prisma.service';

export type ManualSlipDecision = 'AUTO_APPROVED' | 'APPROVED_BY_GRACE' | 'REJECTED';

@Injectable()
export class SlipAuditRepository {
  constructor(private readonly prisma: PrismaService) {}

  listQueue(limit = 50) {
    return this.prisma.slipAuditQueue.findMany({
      where: { status: { in: ['PENDING', 'RETRY'] } },
      orderBy: { createdAt: 'asc' },
      take: Math.min(200, Math.max(1, limit)),
      include: { verification: true },
    });
  }

  async override(
    verificationId: string,
    decision: ManualSlipDecision,
    actorAdminId: string,
    reason: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.slipVerificationLog.findUnique({ where: { id: verificationId } });
      if (!existing) throw new NotFoundException('Slip verification not found');
      const priorRaw =
        existing.rawPayload !== null && typeof existing.rawPayload === 'object'
          ? (existing.rawPayload as Record<string, unknown>)
          : {};
      const log = await tx.slipVerificationLog.update({
        where: { id: verificationId },
        data: {
          decision,
          layerUsed: 'MANUAL_ADMIN',
          auditFlagged: false,
          reverifyStatus: decision === 'REJECTED' ? 'NONE' : 'VERIFIED',
          rawPayload: {
            ...priorRaw,
            manualOverride: { actorAdminId, reason, at: new Date().toISOString() },
          },
        },
      });
      await tx.slipAuditQueue.updateMany({
        where: { verificationId },
        data: { status: 'RESOLVED', resolvedAt: new Date() },
      });
      return log;
    });
  }
}
