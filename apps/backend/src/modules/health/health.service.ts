// SSOT Phase 001 §5 — health service
import { Injectable } from '@nestjs/common';
import { HealthCheckResponseSchema, type HealthCheckResponse } from '@repo/shared';

@Injectable()
export class HealthService {
  check(tenantContext?: string): HealthCheckResponse {
    // SSOT boundary: the wire response is the Zod contract, not a hand-written
    // structural type — schema drift fails here instead of reaching clients.
    return HealthCheckResponseSchema.parse({
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      engine: 'Fastify Engine',
      version: '1.0.0',
      ...(tenantContext ? { tenantContext } : {}),
    });
  }
}
