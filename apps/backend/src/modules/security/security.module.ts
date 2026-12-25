// SSOT Phase 119 Task 4 §5.1 — device security module wiring
// Canonical: apps/backend/src/modules/security/security.module.ts
// (legacy scaffold class renamed — no importers.)
// - RISK_CALL: class is DeviceSecurityModule (not SecurityModule) —
//   app.module already imports infra/security/security.module.ts (028) under
//   that name. Verifier + eviction + HLS signer + edge repo + guards +
//   controller. Prisma/Redis ride @Global InfraModule. Zero new deps.
// - Phase 120 RISK_CALL (additive-only, documented): the 120 anomaly lane
//   (GeoIp/Velocity/Risk/IpAnomaly/Flex services) registers here because the
//   phase boundary lists the service files but no new module file; the 119
//   providers above are byte-untouched.
import { MiddlewareConsumer, Module, NestModule, RequestMethod } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { PrismaService } from '../../infra/database/prisma.service';
import { RedisClusterService } from '../../infra/redis/redis-cluster.service';
import { FingerprintVerifierService } from './services/fingerprint-verifier.service';
import { SessionEvictionService } from './services/session-eviction.service';
import { HlsTokenSignerService } from './services/hls-token-signer.service';
import { ActiveSessionRedisRepository } from './repositories/active-session-redis.repository';
import { LogOnlyDeviceNotify, DeviceNotificationService } from './device-notify.service';
import { DeviceFingerprintGuard } from './guards/device-fingerprint.guard';
import { ConcurrentStreamGuard } from './guards/concurrent-stream.guard';
import { SecurityFingerprintController } from './controllers/security-fingerprint.controller';
import { SecurityWebhookController } from './controllers/security-webhook.controller';
import { GeoipLookupService } from './services/geoip-lookup.service';
import { VelocityCheckerService } from './services/velocity-checker.service';
import { RiskCalculatorService } from './services/risk-calculator.service';
import { IpAnomalyService } from './services/ip-anomaly.service';
import { LogOnlyFlexDelivery, LineFlexAlertService } from './services/line-flex-alert.service';
import { SecurityResolver } from '../../api/graphql/resolvers/security.resolver';
import { SecurityAuditLoggerService } from './services/security-audit-logger.service';
import { GraphQLSecurityGuard } from './guards/graphql-depth-limit.guard';
import { RateLimiterGuard, globalRateLimitRule } from './guards/rate-limiter.guard';
import { DrmEntitlementGuard } from './guards/drm-entitlement.guard';
// Phase 127: WAF middlewares + global guards are actually wired via
// configure() / APP_GUARD below — providers/exports alone never activate them.
// DrmEntitlementGuard stays provided/exported for DRM feature modules (the
// DRM/chunk controllers are outside this owned file; a global attach would
// 403 every non-DRM route).
// Phase 129 additive lane: LINE + PDPA compliance guards (providers below).
import { LineSignatureGuard } from './guards/line-signature.guard';
import { LineLiffAuthGuard } from './guards/line-liff-auth.guard';
import { PdpaConsentGuard } from './guards/pdpa-consent.guard';
import { PiiCryptoService } from './services/pii-crypto.service';
import { AuditLoggerService } from './services/audit-logger.service';
import { LineVerifierService } from '../auth/services/line-verifier.service';
import { SqlInjectionFilterMiddleware } from './waf/sql-injection-filter.middleware';
import { XssSanitizerMiddleware } from './waf/xss-sanitizer.middleware';

@Module({
  controllers: [SecurityFingerprintController, SecurityWebhookController],
  providers: [
    {
      provide: ActiveSessionRedisRepository,
      useFactory: (redis: RedisClusterService) => new ActiveSessionRedisRepository(redis),
      inject: [RedisClusterService],
    },
    LogOnlyDeviceNotify,
    DeviceNotificationService,
    {
      provide: HlsTokenSignerService,
      useFactory: () => new HlsTokenSignerService(),
      inject: [],
    },
    {
      provide: FingerprintVerifierService,
      useFactory: (prisma: PrismaService, redis: RedisClusterService) => new FingerprintVerifierService(prisma, redis),
      inject: [PrismaService, RedisClusterService],
    },
    {
      provide: SessionEvictionService,
      useFactory: (
        prisma: PrismaService,
        redis: RedisClusterService,
        edge: ActiveSessionRedisRepository,
        notify: DeviceNotificationService,
      ) => new SessionEvictionService(prisma, redis, edge, notify),
      inject: [PrismaService, RedisClusterService, ActiveSessionRedisRepository, DeviceNotificationService],
    },
    {
      provide: DeviceFingerprintGuard,
      useFactory: (verifier: FingerprintVerifierService, sessions: SessionEvictionService) =>
        new DeviceFingerprintGuard(verifier, sessions),
      inject: [FingerprintVerifierService, SessionEvictionService],
    },
    {
      provide: ConcurrentStreamGuard,
      useFactory: (redis: RedisClusterService, prisma: PrismaService) => new ConcurrentStreamGuard(redis, prisma),
      inject: [RedisClusterService, PrismaService],
    },
    // ---- Phase 120 additive lane (119 providers above untouched) ----
    GeoipLookupService,
    VelocityCheckerService,
    RiskCalculatorService,
    LogOnlyFlexDelivery,
    LineFlexAlertService,
    {
      provide: IpAnomalyService,
      useFactory: (
        geoIp: GeoipLookupService,
        velocity: VelocityCheckerService,
        risk: RiskCalculatorService,
        alerts: LineFlexAlertService,
        prisma: PrismaService,
        redis: RedisClusterService,
      ) => new IpAnomalyService(geoIp, velocity, risk, alerts, prisma, redis),
      inject: [GeoipLookupService, VelocityCheckerService, RiskCalculatorService, LineFlexAlertService, PrismaService, RedisClusterService],
    },
    {
      provide: SecurityResolver,
      useFactory: (anomaly: IpAnomalyService, sessions: SessionEvictionService) =>
        new SecurityResolver(anomaly, sessions),
      inject: [IpAnomalyService, SessionEvictionService],
    },
    // ---- Phase 127 additive lane (119/120 providers above untouched) ----
    {
      provide: SecurityAuditLoggerService,
      useFactory: (prisma: PrismaService, redis: RedisClusterService) =>
        new SecurityAuditLoggerService(
          prisma as never,
          redis as never,
        ),
      inject: [PrismaService, RedisClusterService],
    },
    {
      provide: GraphQLSecurityGuard,
      useFactory: () => new GraphQLSecurityGuard(),
      inject: [],
    },
    {
      provide: RateLimiterGuard,
      useFactory: (redis: RedisClusterService) =>
        new RateLimiterGuard(redis as never, globalRateLimitRule()),
      inject: [RedisClusterService],
    },
    {
      provide: DrmEntitlementGuard,
      useFactory: (redis: RedisClusterService, audit: SecurityAuditLoggerService) =>
        new DrmEntitlementGuard(redis as never, audit),
      inject: [RedisClusterService, SecurityAuditLoggerService],
    },
    // ---- Phase 127 activation wiring (registered in configure()/APP_GUARD) ----
    {
      provide: SqlInjectionFilterMiddleware,
      useFactory: (audit: SecurityAuditLoggerService) => new SqlInjectionFilterMiddleware(audit),
      inject: [SecurityAuditLoggerService],
    },
    {
      provide: XssSanitizerMiddleware,
      useFactory: (audit: SecurityAuditLoggerService) => new XssSanitizerMiddleware(audit),
      inject: [SecurityAuditLoggerService],
    },
    { provide: APP_GUARD, useExisting: GraphQLSecurityGuard },
    { provide: APP_GUARD, useExisting: RateLimiterGuard },
    // ---- Phase 129 additive lane (119/120/127 providers above untouched) ----
    {
      provide: AuditLoggerService,
      useFactory: (prisma: PrismaService) => new AuditLoggerService(prisma as never),
      inject: [PrismaService],
    },
    {
      provide: PiiCryptoService,
      useFactory: () => new PiiCryptoService(),
      inject: [],
    },
    {
      provide: LineSignatureGuard,
      useFactory: (audit: AuditLoggerService) => new LineSignatureGuard(audit),
      inject: [AuditLoggerService],
    },
    {
      provide: LineLiffAuthGuard,
      useFactory: (redis: RedisClusterService, audit: AuditLoggerService) =>
        new LineLiffAuthGuard(new LineVerifierService(redis), audit),
      inject: [RedisClusterService, AuditLoggerService],
    },
  ],
  exports: [FingerprintVerifierService, SessionEvictionService, HlsTokenSignerService, ActiveSessionRedisRepository, DeviceFingerprintGuard, ConcurrentStreamGuard, GeoipLookupService, VelocityCheckerService, RiskCalculatorService, IpAnomalyService, LineFlexAlertService, SecurityResolver, SecurityAuditLoggerService, GraphQLSecurityGuard, RateLimiterGuard, DrmEntitlementGuard, AuditLoggerService, PiiCryptoService, LineSignatureGuard, LineLiffAuthGuard],
})
export class DeviceSecurityModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(SqlInjectionFilterMiddleware, XssSanitizerMiddleware)
      .forRoutes({ path: '*', method: RequestMethod.ALL });
  }
}
