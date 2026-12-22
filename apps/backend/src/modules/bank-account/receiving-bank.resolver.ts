// SSOT Phase 153 §3/§5.1 — Receiving bank GraphQL intents.
// Canonical: apps/backend/src/modules/bank-account/receiving-bank.resolver.ts
// SDL mirror: apps/backend/src/api/graphql/schemas/receiving-bank.graphql
import { Args, Context, Field, Float, ID, InputType, Int, Mutation, ObjectType, Query, Resolver } from '@nestjs/graphql';
import { UnauthorizedException, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../guards/jwt-auth.guard';
import { AdminRbacGuard, RequireAdminRoles } from '../admin/user-management/guards/admin-rbac.guard';
import { ReceivingBankService, type AdminActor } from './receiving-bank.service';
import type { GraphQLContext } from '../../api/graphql/context/graphql-context.factory';

@ObjectType('ReceivingBankAccountGql')
class ReceivingBankAccountGql {
  @Field(() => ID) id!: string;
  @Field() tenantId!: string;
  @Field() bankCode!: string;
  @Field() maskedAccountNumber!: string;
  @Field() accountNumberLast4!: string;
  @Field() accountNameTh!: string;
  @Field({ nullable: true }) accountNameEn?: string | null;
  @Field(() => [String]) nameAliases!: string[];
  @Field({ nullable: true }) promptPayId?: string | null;
  @Field({ nullable: true }) promptPayType?: string | null;
  @Field() isPrimary!: boolean;
  @Field() isActive!: boolean;
  @Field() slipVerifyEnabled!: boolean;
  @Field(() => Float) maxShortfallRatio!: number;
  @Field() updatedAt!: string;
}

@ObjectType('ReceivingBankWhitelistStatusGql')
class ReceivingBankWhitelistStatusGql {
  @Field() tenantId!: string;
  @Field(() => Int) activeCount!: number;
  @Field() syncedAt!: string;
}

@InputType('UpsertReceivingBankInputGql')
class UpsertReceivingBankInputGql {
  @Field(() => ID, { nullable: true }) id?: string;
  @Field() tenantId!: string;
  @Field() bankCode!: string;
  @Field() accountNumber!: string;
  @Field() accountNameTh!: string;
  @Field({ nullable: true }) accountNameEn?: string;
  @Field(() => [String], { nullable: true }) nameAliases?: string[];
  @Field({ nullable: true }) promptPayId?: string;
  @Field({ nullable: true }) promptPayType?: string;
  @Field({ nullable: true }) isPrimary?: boolean;
  @Field({ nullable: true }) isActive?: boolean;
  @Field({ nullable: true }) slipVerifyEnabled?: boolean;
  @Field(() => Float, { nullable: true }) maxShortfallRatio?: number;
}

function actorOf(ctx: GraphQLContext): AdminActor {
  const user = ctx.req.user as
    | { id?: string; role?: string; mfaVerified?: boolean; amr?: unknown }
    | undefined;
  if (!user?.id) throw new UnauthorizedException('Unauthorized');
  const amr = Array.isArray(user.amr) ? user.amr : [];
  return {
    adminId: user.id,
    role: user.role ?? 'SUPPORT_STAFF',
    mfaVerified: user.mfaVerified === true || amr.includes('mfa'),
  };
}

@Resolver('ReceivingBank')
@RequireAdminRoles('SUPER_ADMIN', 'FINANCE_ADMIN')
export class ReceivingBankResolver {
  constructor(private readonly banks: ReceivingBankService) {}

  @Query('receivingBanks')
  @UseGuards(JwtAuthGuard, AdminRbacGuard)
  receivingBanks(@Args('tenantId') tenantId: string) {
    return this.banks.list(tenantId);
  }

  @Query('receivingBankWhitelistStatus')
  @UseGuards(JwtAuthGuard, AdminRbacGuard)
  receivingBankWhitelistStatus(@Args('tenantId') tenantId: string) {
    return this.banks.whitelistStatus(tenantId);
  }

  @Mutation('upsertReceivingBank')
  @UseGuards(JwtAuthGuard, AdminRbacGuard)
  upsertReceivingBank(@Args('input') input: UpsertReceivingBankInputGql, @Context() ctx: GraphQLContext) {
    return this.banks.upsert(input, actorOf(ctx));
  }

  @Mutation('setReceivingBankActive')
  @UseGuards(JwtAuthGuard, AdminRbacGuard)
  setReceivingBankActive(
    @Args('id') id: string,
    @Args('isActive') isActive: boolean,
    @Context() ctx: GraphQLContext,
  ) {
    return this.banks.setActive(id, isActive, actorOf(ctx));
  }

  @Mutation('setPrimaryReceivingBank')
  @UseGuards(JwtAuthGuard, AdminRbacGuard)
  setPrimaryReceivingBank(@Args('id') id: string, @Context() ctx: GraphQLContext) {
    return this.banks.setPrimary(id, actorOf(ctx));
  }

  @Query('revealReceivingBankAccount')
  @UseGuards(JwtAuthGuard, AdminRbacGuard)
  revealReceivingBankAccount(@Args('id') id: string, @Context() ctx: GraphQLContext) {
    return this.banks.revealAccount(id, actorOf(ctx));
  }
}
