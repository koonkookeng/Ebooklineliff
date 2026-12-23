// SSOT Phase 164 Task 7 §6.2 / §12 — R2 origin fault interceptor
// Canonical: apps/backend/src/modules/chaos/interceptors/r2-fault.interceptor.ts
// - Sampled R2_STORAGE_LATENCY faults short-circuit with a typed CHAOS error so
//   the media lane exercises its error state instead of hanging on the origin.
//   Composes with the existing R2/edge fail-open path (zero-egress vault); the
//   fault type is the 124-owned enum member (no new vocabulary here).
//   Inactive drills pass through untouched (only the drillsEnabled() flag).
// - Zero new deps.
import { CallHandler, ExecutionContext, Injectable, NestInterceptor, ServiceUnavailableException, Optional } from '@nestjs/common';
import { ChaosInjectorService } from '../chaos-injector.service';

@Injectable()
export class R2FaultInterceptor implements NestInterceptor {
  constructor(
    private readonly chaos: ChaosInjectorService,
    @Optional() private readonly targetService = 'r2-vault',
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<ReturnType<CallHandler['handle']>> {
    if (!ChaosInjectorService.drillsEnabled()) return next.handle();
    const fault = await this.chaos.isFaultActive(this.targetService, 'R2_STORAGE_LATENCY');
    if (fault) {
      throw new ServiceUnavailableException('CHAOS_R2_ERROR: media origin degraded');
    }
    return next.handle();
  }
}
