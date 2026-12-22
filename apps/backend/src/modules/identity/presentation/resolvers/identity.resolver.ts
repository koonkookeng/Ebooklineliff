// SSOT Phase 003 §5.1 — identity GraphQL presentation (profile queries)
// Phase 003 REVIEW: address-book mutations (spec §3.2) delegate to the
// existing IdentityService lane (no new service code).
import { Resolver, Query, Mutation, Args, Context } from '@nestjs/graphql';
import { UseGuards, BadRequestException } from '@nestjs/common';
import { GqlAuthGuard } from '../../../auth/guards/gql-auth.guard';
import { IdentityService } from '../../application/identity.service';
import type { GraphQLContext } from '../../../../api/graphql/context/graphql-context.factory';
import type { UserAddressInput } from '@repo/shared';

type Ctx = GraphQLContext & { user?: { id?: string }; req?: { user?: { id?: string } } };

function actorIdOf(ctx: Ctx): string {
  const id = ctx.req?.user?.id ?? ctx.user?.id;
  if (!id) throw new BadRequestException('Missing authentication');
  return id;
}

@Resolver('UserProfile')
@UseGuards(GqlAuthGuard)
export class IdentityResolver {
  constructor(private readonly identity: IdentityService) {}

  @Query('me')
  me(@Context() ctx: Ctx) {
    return this.identity.getProfile(actorIdOf(ctx));
  }

  @Mutation('updateUserProfile')
  updateUserProfile(
    @Args('displayName', { nullable: true }) displayName: string | null,
    @Args('avatarUrl', { nullable: true }) avatarUrl: string | null,
    @Args('phone', { nullable: true }) phone: string | null,
    @Context() ctx: Ctx,
  ) {
    return this.identity.updateProfile(actorIdOf(ctx), {
      ...(displayName ? { displayName } : {}),
      ...(avatarUrl ? { avatarUrl } : {}),
      ...(phone ? { phone } : {}),
    });
  }

  @Mutation('upsertUserAddress')
  upsertUserAddress(@Args('input') input: UserAddressInput, @Context() ctx: Ctx) {
    return this.identity.upsertAddress(actorIdOf(ctx), input);
  }

  @Mutation('deleteUserAddress')
  async deleteUserAddress(@Args('addressId') addressId: string, @Context() ctx: Ctx) {
    const result = await this.identity.deleteAddress(actorIdOf(ctx), addressId);
    return result.count > 0;
  }
}
