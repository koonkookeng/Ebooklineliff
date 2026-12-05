// SSOT Phase 027 §3.2 — Navigation GraphQL presentation (code-first, Zod-gated)
// Canonical: apps/backend/src/modules/navigation/navigation.resolver.ts
// (legacy src/backend/modules/navigation/navigation.resolver.ts)
// Runtime is code-first (autoSchemaFile); SDL supplement lives at
// apps/backend/src/api/graphql/schemas/navigation.graphql/schema.graphql
// (SSOT sync gate: navigation.schema.ts <-> Prisma UserNavigationSession <-> here).
import { Resolver, Query, Mutation, Args, Context, ObjectType, Field, ID, Int, InputType } from '@nestjs/graphql';
import { BadRequestException, ForbiddenException, UnauthorizedException, UseGuards } from '@nestjs/common';
import { GqlAuthGuard } from '../auth/guards/gql-auth.guard';
import type { GraphQLContext } from '../../api/graphql/context/graphql-context.factory';
import { NavigationService } from './navigation.service';

@ObjectType('NavigationStackItem')
class NavigationStackItemGql {
  @Field(() => ID) id!: string;
  @Field() pathname!: string;
  @Field() timestamp!: number;
  @Field() isDirty!: boolean;
}

@ObjectType('NavigationStatePayload')
// Code-first schema shape for the navigation state (the query returns the
// restore envelope whose inner `payload` matches this type; annotating the
// query with it would lie about the envelope, so the contract stays
// exported/importable instead — 017/023 precedent).
export class NavigationStatePayloadGql {
  @Field() tenantId!: string;
  @Field() currentRoute!: string;
  @Field() canGoBack!: boolean;
  @Field(() => Int) stackDepth!: number;
  @Field() isDirtyState!: boolean;
  @Field(() => [NavigationStackItemGql]) historyStack!: NavigationStackItemGql[];
}

@InputType('SyncNavigationSessionInput')
class SyncNavigationSessionInputGql {
  @Field(() => ID) userId!: string;
  @Field() lineUserId!: string;
  @Field() currentRoute!: string;
  @Field() stateSnapshotJson!: string;
}

@Resolver('Navigation')
export class NavigationResolver {
  constructor(private readonly navigation: NavigationService) {}

  /** Bind to the authenticated principal; a mismatching arg is forbidden. */
  private bind(ctx: GraphQLContext, argUserId?: string): string {
    const actor = ctx.req.user?.id;
    if (!actor && !argUserId) throw new BadRequestException('Missing user id');
    if (!actor) throw new UnauthorizedException('Unauthorized');
    if (argUserId && argUserId !== actor) throw new ForbiddenException('userId mismatch');
    return actor;
  }

  @Query('getNavigationSession')
  @UseGuards(GqlAuthGuard)
  getNavigationSession(@Args('userId') userId: string, @Context() ctx: GraphQLContext) {
    return this.navigation.getSession(this.bind(ctx, userId));
  }

  @Mutation('syncNavigationSession')
  @UseGuards(GqlAuthGuard)
  syncNavigationSession(@Args('input') input: SyncNavigationSessionInputGql, @Context() ctx: GraphQLContext) {
    const userId = this.bind(ctx, input?.userId);
    return this.navigation.saveSession({
      userId,
      lineUserId: input.lineUserId,
      lastPathname: input.currentRoute,
      stateSnapshotJson: input.stateSnapshotJson,
    });
  }

  @Mutation('clearNavigationSession')
  @UseGuards(GqlAuthGuard)
  clearNavigationSession(@Args('userId') userId: string, @Context() ctx: GraphQLContext) {
    return this.navigation.clearSession(this.bind(ctx, userId));
  }
}
