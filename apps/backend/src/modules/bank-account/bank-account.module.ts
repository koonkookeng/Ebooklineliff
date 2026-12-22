// SSOT Phase 153 §5.1/§8 — Receiving bank module wiring.
// Canonical: apps/backend/src/modules/bank-account/bank-account.module.ts
// Prisma/Redis ride the @Global InfraModule; FieldEncryptionService is the one
// AES-256-GCM source. Explicit factory tokens keep the service free of Nest
// metadata so the Phase-153 contract suite can construct it with fakes.
import { Module } from '@nestjs/common';
import { PrismaService } from '../../infra/database/prisma.service';
import { RedisClusterService } from '../../infra/redis/redis-cluster.service';
import { FieldEncryptionService } from '../../common/crypto/field-encryption.service';
import {
  ReceivingBankService,
  type ReceivingBankCachePort,
  type ReceivingBankCryptoPort,
  type ReceivingBankPrismaPort,
} from './receiving-bank.service';
import { ReceivingBankController } from './receiving-bank.controller';
import { CheckoutReceivingBankController } from './checkout-receiving-bank.controller';
import { ReceivingBankResolver } from './receiving-bank.resolver';

@Module({
  controllers: [ReceivingBankController, CheckoutReceivingBankController],
  providers: [
    FieldEncryptionService,
    {
      provide: ReceivingBankService,
      useFactory: (
        prisma: PrismaService,
        cache: RedisClusterService,
        crypto: FieldEncryptionService,
      ) =>
        new ReceivingBankService(
          prisma as unknown as ReceivingBankPrismaPort,
          cache as unknown as ReceivingBankCachePort,
          crypto as unknown as ReceivingBankCryptoPort,
        ),
      inject: [PrismaService, RedisClusterService, FieldEncryptionService],
    },
    {
      provide: ReceivingBankResolver,
      useFactory: (banks: ReceivingBankService) => new ReceivingBankResolver(banks),
      inject: [ReceivingBankService],
    },
  ],
  exports: [ReceivingBankService, FieldEncryptionService],
})
export class BankAccountModule {}
