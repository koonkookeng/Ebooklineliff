// SSOT Phase 096 — Point claim REST (096-owned, 083 controller untouched)
// Canonical: apps/backend/src/modules/gamification/presentation/rest/point-claim.controller.ts
// - POST claim (member JWT + HMAC nonce). Zero new deps.
import { BadRequestException, Body, Controller, ForbiddenException, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../../guards/jwt-auth.guard';
import { TenantGuard } from '../../../../common/guards/tenant.guard';
import { PointEngineService } from '../../services/point-engine.service';
import type { SquadRepository } from '../../../squad/domain/squad.repository.interface';
import { PrismaSquadRepository } from '../../../squad/infrastructure/persistence/prisma-squad.repository';

type LooseReq = Record<string, unknown>;

function actorOf(req: LooseReq): string {
  const user = (req['user'] as { id?: string } | undefined) ?? {};
  if (!user.id) throw new BadRequestException('Missing authentication');
  return user.id;
}

async function assertSquadMember(repo: SquadRepository, userId: string, squadId?: string): Promise<void> {
  if (!squadId) return;
  const room = await repo.findById(squadId);
  if (!room || !room.members.some((m) => m.userId === userId)) {
    throw new ForbiddenException('Not a squad member');
  }
}

@Controller('points')
@UseGuards(JwtAuthGuard, TenantGuard)
export class PointClaimController {
  constructor(
    private readonly points: PointEngineService,
    private readonly squads: PrismaSquadRepository,
  ) {}

  @Post('claim')
  async claim(@Req() req: LooseReq, @Body() body: unknown) {
    const b = (body ?? {}) as {
      activityType?: string; referenceId?: string; dwellTimeSec?: number;
      signatureNonce?: string; squadId?: string;
    };
    const userId = actorOf(req);
    await assertSquadMember(this.squads, userId, b.squadId);
    return this.points.claim({
      userId,
      squadId: b.squadId,
      input: {
        activityType: b.activityType ?? '',
        referenceId: b.referenceId ?? '',
        dwellTimeSec: b.dwellTimeSec ?? 0,
        signatureNonce: b.signatureNonce ?? '',
      },
    });
  }
}
