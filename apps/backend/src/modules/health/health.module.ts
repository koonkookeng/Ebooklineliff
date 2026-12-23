import { Module } from '@nestjs/common';
import { HealthController } from './health.controller';
import { ApiRootController } from './api-root.controller';
import { HealthService } from './health.service';
// Phase 130 additive lane: readiness + go-live audit (001 lane untouched).
import { GoLiveController } from './go-live.controller';
import { GoLiveAuditService } from './go-live-audit.service';
import { PrismaService } from '../../infra/database/prisma.service';
import { RedisClusterService } from '../../infra/redis/redis-cluster.service';
import { R2StorageService } from '../../infra/cloudflare/r2-storage.service';

@Module({
  controllers: [HealthController, ApiRootController, GoLiveController],
  providers: [
    HealthService,
    {
      provide: GoLiveAuditService,
      useFactory: (prisma: PrismaService, redis: RedisClusterService, r2: R2StorageService) => {
        // Tagged-template $queryRaw keeps the probe parameterised (no
        // $queryRawUnsafe in the production path even for a constant).
        const db = prisma as unknown as {
          $queryRaw<T = unknown>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T>;
        };
        // Phase 164: readiness covers DB + Redis + R2 (payment probe keeps its
        // default). R2StorageModule is global, so the vault is injectable here.
        return new GoLiveAuditService({ queryRaw: () => db.$queryRaw`SELECT 1` }, redis, undefined, {
          probe: () => r2.probe(),
        });
      },
      inject: [PrismaService, RedisClusterService, R2StorageService],
    },
  ],
  exports: [GoLiveAuditService],
})
export class HealthModule {}
