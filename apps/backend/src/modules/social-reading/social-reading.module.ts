// SSOT Phase 095 Task 3 + Phase 161 Task 6 — Social reading module wiring
// Canonical: apps/backend/src/modules/social-reading/social-reading.module.ts
// - Repository + edge cache + 3 usecases -> GQL + REST. Atomic writes ride
//   Prisma $transaction (Gate 7). Zero new deps.
// - Phase 161: every note read/write is gated by the entitlement port, so a
//   reader can only see notes for content they own or hold a live license for.
import { Module } from '@nestjs/common';
import { PrismaService } from '../../infra/database/prisma.service';
import { RedisClusterService } from '../../infra/redis/redis-cluster.service';
import { PrismaSocialNoteRepository } from './infrastructure/persistence/prisma-social-note.repository';
import { SocialNoteCacheAdapter } from './infrastructure/redis/social-note-cache.adapter';
import { CreateNoteUsecase } from './application/create-note.usecase';
import { FetchPageNotesUsecase } from './application/fetch-page-notes.usecase';
import { ToggleLikeNoteUsecase } from './application/toggle-like-note.usecase';
import { SocialReadingResolver } from './presentation/graphql/social-reading.resolver';
import { SocialReadingController } from './presentation/rest/social-reading.controller';
import type { EntitlementPort } from './domain/entitlement.port';

function entitlementPort(prisma: PrismaService): EntitlementPort {
  return {
    hasAccess: async (userId: string, productId: string) => {
      const row = await prisma.entitlement
        .findFirst({
          where: {
            userId,
            productId,
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
          select: { id: true },
        })
        .catch(() => null);
      return row !== null;
    },
  };
}

@Module({
  controllers: [SocialReadingController],
  providers: [
    PrismaSocialNoteRepository,
    SocialNoteCacheAdapter,
    {
      provide: CreateNoteUsecase,
      useFactory: (
        repo: PrismaSocialNoteRepository,
        cache: SocialNoteCacheAdapter,
        redis: RedisClusterService,
        prisma: PrismaService,
      ) =>
        new CreateNoteUsecase(
          repo,
          cache,
          {
            xadd: (stream: string, fields: Record<string, string | number>) =>
              redis.xaddPipeline(stream, [fields]),
          },
          entitlementPort(prisma),
        ),
      inject: [PrismaSocialNoteRepository, SocialNoteCacheAdapter, RedisClusterService, PrismaService],
    },
    {
      provide: FetchPageNotesUsecase,
      useFactory: (repo: PrismaSocialNoteRepository, cache: SocialNoteCacheAdapter, prisma: PrismaService) =>
        new FetchPageNotesUsecase(
          repo,
          cache,
          { memberGroupIds: (userId: string) => repo.memberGroupIds(userId) },
          entitlementPort(prisma),
        ),
      inject: [PrismaSocialNoteRepository, SocialNoteCacheAdapter, PrismaService],
    },
    {
      provide: ToggleLikeNoteUsecase,
      useFactory: (
        repo: PrismaSocialNoteRepository,
        cache: SocialNoteCacheAdapter,
        redis: RedisClusterService,
        prisma: PrismaService,
      ) =>
        new ToggleLikeNoteUsecase(
          repo,
          cache,
          {
            xadd: (stream: string, fields: Record<string, string | number>) =>
              redis.xaddPipeline(stream, [fields]),
          },
          entitlementPort(prisma),
        ),
      inject: [PrismaSocialNoteRepository, SocialNoteCacheAdapter, RedisClusterService, PrismaService],
    },
    {
      provide: SocialReadingResolver,
      useFactory: (
        create: CreateNoteUsecase,
        fetch: FetchPageNotesUsecase,
        likes: ToggleLikeNoteUsecase,
      ) => new SocialReadingResolver(create, fetch, likes),
      inject: [CreateNoteUsecase, FetchPageNotesUsecase, ToggleLikeNoteUsecase],
    },
  ],
  exports: [CreateNoteUsecase, FetchPageNotesUsecase, ToggleLikeNoteUsecase, PrismaSocialNoteRepository],
})
export class SocialReadingModule {}
