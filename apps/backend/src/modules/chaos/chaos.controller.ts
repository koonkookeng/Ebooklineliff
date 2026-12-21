// SSOT Phase 124 Task 2 §5.1 — chaos admin REST (drill control plane)
// Canonical: apps/backend/src/modules/chaos/chaos.controller.ts
// (legacy src/backend/modules/chaos/chaos.controller.ts)
// - POST inject/reset + GET faults/status. SUPER_ADMIN only (fault
//   injection is the most privileged lane). Thin delegation to the
//   injector + 122 breaker status (no logic duplication).
// - Zero new deps.
import { BadRequestException, Body, Controller, ForbiddenException, Get, Optional, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../guards/jwt-auth.guard';
import { AdminRbacGuard, RequireAdminRoles } from '../admin/user-management/guards/admin-rbac.guard';
import { TenantGuard } from '../../common/guards/tenant.guard';
import { ChaosInjectionPayloadSchema, type ChaosFaultType } from '@repo/shared';
import { ChaosInjectorService } from './chaos-injector.service';
import { CircuitBreakerService } from '../resilience/services/circuit-breaker.service';
import { PrismaService } from '../../infra/database/prisma.service';
import { RedisClusterService } from '../../infra/redis/redis-cluster.service';
import { EasySlipClient } from '../../infrastructure/external/clients/easyslip/easyslip.client';
import { SlipOutboxWorkerService, type OutboxPrismaPort } from '../payment/resilience/slip-outbox-worker.service';

type LooseReq = Record<string, unknown>;

function superAdminOf(req: LooseReq): string {
  const user = (req['user'] as { id?: string; role?: string } | undefined) ?? {};
  if (!user.id || user.role !== 'SUPER_ADMIN') throw new ForbiddenException('Chaos drills require SUPER_ADMIN');
  return user.id;
}

@Controller('admin/chaos')
@RequireAdminRoles('SUPER_ADMIN')
export class ChaosController {
  constructor(
    private readonly chaos: ChaosInjectorService,
    private readonly breaker: CircuitBreakerService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisClusterService,
    @Optional() private readonly worker?: SlipOutboxWorkerService,
  ) {}

  /** Inject the deployed worker when present; otherwise build the same lane
   *  from global infra ports so an admin drill really touches the queue. */
  private outbox(): SlipOutboxWorkerService {
    if (this.worker) return this.worker;
    const easy = new EasySlipClient();
    return new SlipOutboxWorkerService(this.prisma as unknown as OutboxPrismaPort, this.redis, {
      verify: (url) => easy.verify({ slipUrl: url }),
    });
  }

  @Post('inject')
  @UseGuards(JwtAuthGuard, TenantGuard, AdminRbacGuard)
  inject(@Req() req: LooseReq, @Body() body: Record<string, unknown>) {
    const userId = superAdminOf(req);
    const parsed = ChaosInjectionPayloadSchema.safeParse(body);
    if (!parsed.success) throw new BadRequestException('Invalid chaos injection payload');
    return this.chaos.inject(parsed.data, userId);
  }

  @Post('reset')
  @UseGuards(JwtAuthGuard, TenantGuard, AdminRbacGuard)
  reset(@Req() req: LooseReq, @Body() body: { targetService?: string }) {
    superAdminOf(req);
    if (!body?.targetService) throw new BadRequestException('targetService required');
    return this.chaos.reset(body.targetService).then((reset) => ({ reset }));
  }

  @Get('faults')
  @UseGuards(JwtAuthGuard, TenantGuard, AdminRbacGuard)
  async faults(@Req() req: LooseReq, @Query('service') service: string | undefined) {
    superAdminOf(req);
    if (!service) throw new BadRequestException('service required');
    return { service, fault: await this.chaos.activeFault(service) };
  }

  @Get('breaker-status')
  @UseGuards(JwtAuthGuard, TenantGuard, AdminRbacGuard)
  async breakerStatus(@Req() req: LooseReq, @Query('service') service: string | undefined) {
    superAdminOf(req);
    if (!service) throw new BadRequestException('service required');
    return { serviceName: service, state: await this.breaker.getState(service) };
  }

  @Post('drain-outbox')
  @UseGuards(JwtAuthGuard, TenantGuard, AdminRbacGuard)
  async drainOutbox(@Req() req: LooseReq, @Query('orderId') orderId?: string) {
    superAdminOf(req);
    const worker = this.outbox();
    // Requeue a terminal failure when the drill names one, then run the real
    // drain synchronously — this endpoint now touches the queue, not a stub.
    const retried = orderId ? await worker.retryFailed(orderId) : false;
    const drained = await worker.drain(25);
    return {
      queued: true as const,
      retried,
      drained: drained.length,
      note: 'drain executed by the chaos control plane via the outbox worker',
    };
  }
}

/** Backward-compat alias for the Phase-000 auto-scaffold name. */
export { ChaosController as ChaosControllerController };
