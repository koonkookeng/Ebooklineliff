// SSOT Phase 031 Task 8/§3.2 — Keep-alive GraphQL presentation (code-first)
// Canonical: apps/backend/src/modules/keep-alive/keep-alive.resolver.ts
// (legacy src/backend/api/graphql/resolvers/keep-alive.resolver.ts — alias kept)
// Runtime is code-first (autoSchemaFile); SDL supplement lives at
// apps/backend/src/api/graphql/schemas/keep-alive.graphql/schema.graphql.
// - Zero new deps.
import { Resolver, Query, Mutation, Args, Context, ObjectType, Field, InputType } from '@nestjs/graphql';
import { BadRequestException, ForbiddenException, UnauthorizedException, UseGuards } from '@nestjs/common';
import { GqlAuthGuard } from '../auth/guards/gql-auth.guard';
import type { GraphQLContext } from '../../api/graphql/context/graphql-context.factory';
import { KeepAliveService } from './keep-alive.service';

@ObjectType('KeepAliveSyncResponse')
class KeepAliveSyncResponseGql {
  @Field() success!: boolean;
  @Field() restoredTimestamp!: string;
  @Field({ nullable: true }) message!: string | null;
  @Field({ nullable: true }) stateJson!: string | null;
}

@InputType('EbookStateInput')
class EbookStateInputGql {
  @Field(() => String) productId!: string;
  @Field() currentPage!: number;
  @Field({ nullable: true }) scrollOffsetTop!: number | null;
  @Field({ nullable: true }) zoomScale!: number | null;
  @Field({ nullable: true }) activeChapterId!: string | null;
}

@InputType('VideoStateInput')
class VideoStateInputGql {
  @Field(() => String) lessonId!: string;
  @Field({ nullable: true }) playedSeconds!: number | null;
  @Field({ nullable: true }) playbackRate!: number | null;
}

@InputType('KeepAliveSyncInput')
class KeepAliveSyncInputGql {
  @Field({ nullable: true }) tenantId!: string | null;
  @Field() viewportType!: string;
  @Field({ nullable: true }) ebookState!: EbookStateInputGql | null;
  @Field({ nullable: true }) videoState!: VideoStateInputGql | null;
}

@Resolver('KeepAlive')
export class KeepAliveResolver {
  constructor(private readonly states: KeepAliveService) {}

  private bind(ctx: GraphQLContext, argUserId?: string): string {
    const actor = ctx.req.user?.id;
    if (!actor && !argUserId) throw new BadRequestException('Missing keep-alive identity');
    if (!actor) throw new UnauthorizedException('Unauthorized');
    if (argUserId && argUserId !== actor) throw new ForbiddenException('userId mismatch');
    return actor;
  }

  @Query('getLatestKeepAliveState')
  @UseGuards(GqlAuthGuard)
  async getLatestKeepAliveState(
    @Args('tenantId') tenantId: string,
    @Args('viewportType') viewportType: string,
    @Args('userId') userId: string,
    @Context() ctx: GraphQLContext,
  ) {
    const bound = this.bind(ctx, userId);
    if (!tenantId || !viewportType || !bound) throw new BadRequestException('Missing keep-alive identity');
    try {
      const out = await this.states.latestState(bound, tenantId, viewportType);
      return { success: true, restoredTimestamp: out.restoredTimestamp, message: null, stateJson: JSON.stringify(out.stateJson ?? null) };
    } catch {
      return { success: false, restoredTimestamp: new Date(0).toISOString(), message: 'No keep-alive state found', stateJson: null };
    }
  }

  @Mutation('syncKeepAliveState')
  @UseGuards(GqlAuthGuard)
  async syncKeepAliveState(@Args('input') input: KeepAliveSyncInputGql, @Args('userId') userId: string, @Context() ctx: GraphQLContext) {
    const bound = this.bind(ctx, userId);
    if (!input?.viewportType || !bound) throw new BadRequestException('Missing keep-alive identity');
    const out = await this.states.syncState({
      userId: bound,
      tenantId: input.tenantId ?? 'default',
      viewportType: input.viewportType,
      timestamp: Date.now(),
      ...(input.ebookState ? { ebookState: input.ebookState } : {}),
      ...(input.videoState ? { videoState: input.videoState } : {}),
    });
    return { success: out.success, restoredTimestamp: out.restoredTimestamp, message: null, stateJson: null };
  }
}
