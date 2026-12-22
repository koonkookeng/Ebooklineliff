// SSOT Phase 004 §5.3 — E-Book reader resolver (entitlement gate + edge chunk + watermark)
import { Resolver, Query, Args, Context } from '@nestjs/graphql';
import { ForbiddenException, UnauthorizedException, UseGuards } from '@nestjs/common';
import { PrismaService } from '../../../infra/database/prisma.service';
import { RedisClusterService } from '../../../infra/redis/redis-cluster.service';
import { JwtAuthGuard } from '../../../guards/jwt-auth.guard';
import { GetEbookChunkInputSchema } from '@repo/shared';
import type { GraphQLContext } from '../context/graphql-context.factory';

@Resolver('EbookChunkPayload')
export class EbookReaderResolver {
  constructor(
    private prisma: PrismaService,
    private redis: RedisClusterService,
  ) {}

  @Query('getEbookPageChunk')
  @UseGuards(JwtAuthGuard)
  async getEbookPageChunk(
    @Args('productId') productId: string,
    @Args('pageNumber') pageNumber: number,
    @Context() ctx: GraphQLContext,
  ) {
    // JwtAuthGuard validates the Bearer/cookie token and attaches req.user; the
    // context snapshot can predate the guard, so read the live request user.
    const user = ctx.req?.user ?? ctx.user;
    if (!user?.id) throw new UnauthorizedException('Missing authenticated user');
    const { productId: pid, pageNumber: page } = GetEbookChunkInputSchema.parse({
      productId,
      pageNumber,
    });
    const userId = user.id;

    // 1. Entitlement check (Redis edge -> Prisma fallback)
    const entitlementKey = `user:entitlement:${userId}:${pid}`;
    const cached = await this.redis.getEntitlementFlag(entitlementKey);
    if (!cached) {
      // Expiry matters: a lapsed TIME_LIMITED_RENTAL / SUBSCRIPTION row still
      // exists in the table, so a plain findUnique would keep unlocking content.
      const entitlement = await this.prisma.entitlement.findFirst({
        where: {
          userId,
          productId: pid,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
      });
      if (!entitlement) {
        throw new ForbiddenException('User does not hold entitlement for this product.');
      }
      await this.redis.setEntitlementFlag(entitlementKey);
    }

    // 2. Vector SVG chunk (sliding-window edge cache)
    let vectorSvgContent = await this.redis.getEbookPageChunk(pid, page);
    if (!vectorSvgContent) {
      vectorSvgContent = await this.fetchChunkFromR2(pid, page);
      await this.redis.setEbookPageChunk(pid, page, vectorSvgContent);
    }

    // 3. Dynamic forensic watermark payload
    return {
      pageNumber: page,
      vectorSvgContent,
      watermarkText: `${user.displayName ?? 'reader'} (${user.lineUserId ?? userId})`,
      userIdHash: Buffer.from(userId).toString('hex').substring(0, 8),
      timestamp: new Date().toISOString(),
      hasPrevious: page > 1,
      hasNext: true,
    };
  }

  private async fetchChunkFromR2(productId: string, pageNumber: number): Promise<string> {
    // R2 retrieval (zero egress); Phase 036 wires real vault client
    void productId;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1200"><text x="50" y="50">Page ${pageNumber} Encrypted Content</text></svg>`;
  }
}
