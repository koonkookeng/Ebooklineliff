// SSOT Phase 153 §5.1/§10 — Slip approval engine wiring.
// Canonical: apps/backend/src/modules/payment/approval/slip-approval.module.ts
// Explicit factory tokens (repo pattern) keep every service constructible with
// fakes in the Phase-153 contract suite while Nest wires the real ports.
import { Module } from '@nestjs/common';
import { PrismaService } from '../../../infra/database/prisma.service';
import { RedisClusterService } from '../../../infra/redis/redis-cluster.service';
import { FieldEncryptionService } from '../../../common/crypto/field-encryption.service';
import { BankAccountModule } from '../../bank-account/bank-account.module';
import { ReceivingBankService } from '../../bank-account/receiving-bank.service';
import { EasySlipVerifyAdapter } from '../services/easyslip-verify.adapter';
import {
  HybridSlipRouter,
  type SlipRouterCachePort,
} from './hybrid-slip-router.service';
import { HttpSlipVisionAdapter, InternalSlipEngine } from './internal-slip-engine.service';
import { EasySlipPrimaryAdapter } from './easy-slip-primary.adapter';
import {
  SlipApprovalService,
  type SlipApprovalCachePort,
  type SlipApprovalPrismaPort,
} from './slip-approval.service';
import {
  SlipReverifyWorker,
  type ReverifyLogPort,
  type ReverifyQueuePort,
} from './slip-reverify.worker';
import { SlipAuditRepository } from './slip-audit.repository';
import { SlipApprovalController } from './slip-approval.controller';
import { SlipAuditController } from './slip-audit.controller';

@Module({
  imports: [BankAccountModule],
  controllers: [SlipApprovalController, SlipAuditController],
  providers: [
    SlipAuditRepository,
    {
      provide: EasySlipVerifyAdapter,
      useFactory: () => new EasySlipVerifyAdapter(),
    },
    {
      provide: HttpSlipVisionAdapter,
      useFactory: () => new HttpSlipVisionAdapter(),
    },
    {
      provide: EasySlipPrimaryAdapter,
      useFactory: (easyslip: EasySlipVerifyAdapter) => new EasySlipPrimaryAdapter(easyslip),
      inject: [EasySlipVerifyAdapter],
    },
    {
      provide: InternalSlipEngine,
      useFactory: (vision: HttpSlipVisionAdapter) => new InternalSlipEngine(vision),
      inject: [HttpSlipVisionAdapter],
    },
    {
      provide: HybridSlipRouter,
      useFactory: (
        primary: EasySlipPrimaryAdapter,
        internal: InternalSlipEngine,
        redis: RedisClusterService,
      ) => new HybridSlipRouter(primary, internal, redis as unknown as SlipRouterCachePort),
      inject: [EasySlipPrimaryAdapter, InternalSlipEngine, RedisClusterService],
    },
    {
      provide: SlipApprovalService,
      useFactory: (
        prisma: PrismaService,
        redis: RedisClusterService,
        hasher: FieldEncryptionService,
        banks: ReceivingBankService,
        router: HybridSlipRouter,
      ) =>
        new SlipApprovalService(
          prisma as unknown as SlipApprovalPrismaPort,
          redis as unknown as SlipApprovalCachePort,
          { hash: (digits: string) => hasher.blindIndex(digits) },
          banks,
          router,
        ),
      inject: [PrismaService, RedisClusterService, FieldEncryptionService, ReceivingBankService, HybridSlipRouter],
    },
    {
      provide: SlipReverifyWorker,
      useFactory: (prisma: PrismaService, primary: EasySlipPrimaryAdapter) =>
        new SlipReverifyWorker(
          prisma.slipAuditQueue as unknown as ReverifyQueuePort,
          prisma.slipVerificationLog as unknown as ReverifyLogPort,
          primary,
        ),
      inject: [PrismaService, EasySlipPrimaryAdapter],
    },
  ],
  exports: [SlipApprovalService, HybridSlipRouter, SlipReverifyWorker],
})
export class SlipApprovalModule {}
