// SSOT Phase 122 Task 2 §5.1 — resilience composition module
// Canonical: apps/backend/src/modules/resilience/resilience.module.ts
// (legacy src/backend/modules/resilience/resilience.module.ts)
// - Provides + exports the store/lock/breaker/interceptor lanes over the
//   global InfraModule Redis (no new infra). Adapters are request-scoped
//   by callers (they wrap existing provider instances — no provider entry
//   here, keeping payment/notification cores untouched).
// - Zero new deps.
import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { RedisClusterService } from '../../infra/redis/redis-cluster.service';
import { FieldEncryptionService } from '../../common/crypto/field-encryption.service';
import { RedisIdempotencyStore } from './stores/redis-idempotency.store';
import { DistributedLockService } from './services/distributed-lock.service';
import { CircuitBreakerService } from './services/circuit-breaker.service';
import { IdempotencyInterceptor } from './interceptors/idempotency.interceptor';

@Module({
  providers: [
    {
      provide: FieldEncryptionService,
      useFactory: (): FieldEncryptionService => new FieldEncryptionService(),
    },
    {
      provide: RedisIdempotencyStore,
      useFactory: (redis: RedisClusterService, crypto: FieldEncryptionService) =>
        new RedisIdempotencyStore(redis, crypto),
      inject: [RedisClusterService, FieldEncryptionService],
    },
    {
      provide: DistributedLockService,
      useFactory: (store: RedisIdempotencyStore) => new DistributedLockService(store),
      inject: [RedisIdempotencyStore],
    },
    {
      provide: CircuitBreakerService,
      useFactory: (redis: RedisClusterService) => new CircuitBreakerService(redis),
      inject: [RedisClusterService],
    },
    {
      provide: IdempotencyInterceptor,
      useFactory: (store: RedisIdempotencyStore) => new IdempotencyInterceptor(store),
      inject: [RedisIdempotencyStore],
    },
    // Phase-122 hardening: the header gate must actually run on every route —
    // a plain provider is inert unless a host happens to bind it explicitly.
    // useExisting keeps a single interceptor instance (one store/lock lane).
    {
      provide: APP_INTERCEPTOR,
      useExisting: IdempotencyInterceptor,
    },
  ],
  exports: [RedisIdempotencyStore, DistributedLockService, CircuitBreakerService, IdempotencyInterceptor],
})
export class ResilienceModule {}

/** Backward-compat alias for the Phase-000 auto-scaffold name. */
export { ResilienceModule as ResilienceModuleModule };
