// SSOT Phase 039 Task 39.5 — Fastify edge chunk controller
// Canonical: apps/backend/src/modules/reader/controllers/reader-chunk.controller.ts
// (legacy src/backend/modules/reader/controllers/reader-chunk.controller.ts)
// - Route marker: controller prefix `reader/edge/chunk` + global `api/v1` →
//   /api/v1/reader/edge/chunk. The Phase 040 entitled route keeps
//   /api/v1/reader/chunk (JWT-guarded) to avoid a duplicate Fastify route.
// - GET /api/v1/reader/edge/chunk?tenantId=&productId=&page= — LIFF read path
//   (canvas renders without a redirect round-trip); Zod-gated boundary.
//   ACCESS: live entitlement ⇒ full; otherwise only EbookDetail.previewPages
//   (anonymous included). Reviews F-001/C-025.
//   HIT → 200 payload; MISS → R2 warm → 200; total miss → 404 (client falls
//   back to IndexedDB per the 5-state machine).
// - DELETE /api/v1/reader/edge/chunk?tenantId=&productId= — JWT-guarded
//   author/admin publish path; instant cluster-wide invalidation
//   (BDD-3, <100ms budget).
// - Zero new deps.
import { BadRequestException, Controller, Delete, Get, NotFoundException, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../guards/jwt-auth.guard';
import { ChunkCacheKeyParamsSchema } from '@repo/shared';
import { assertReaderPageAccess, resolveOptionalUserId } from '../reader-access';
import { JwtStrategy } from '../../auth/strategies/jwt.strategy';
import { PrismaService } from '../../../infra/database/prisma.service';
import { ChunkWarmerService } from '../cache/services/chunk-warmer.service';
import { RedisEdgeService } from '../cache/services/redis-edge.service';

function parseChunkQuery(query: Record<string, unknown>, fallbackPage = Number.NaN) {
  const parsed = ChunkCacheKeyParamsSchema.safeParse({
    tenantId: query['tenantId'],
    productId: query['productId'],
    pageNumber: Number(query['page'] ?? query['pageNumber'] ?? fallbackPage),
  });
  if (!parsed.success) throw new BadRequestException('Invalid chunk key params');
  return parsed.data;
}

interface EdgeReq {
  headers?: Record<string, string | undefined>;
  cookies?: Record<string, string | undefined>;
  user?: { id?: string };
}

@Controller('reader/edge/chunk')
export class ReaderChunkController {
  constructor(
    private readonly edge: RedisEdgeService,
    private readonly warmer: ChunkWarmerService,
    private readonly prisma: PrismaService,
    private readonly jwt: JwtStrategy,
  ) {}

  @Get()
  async getChunk(@Query() query: Record<string, unknown>, @Req() req: EdgeReq) {
    const params = parseChunkQuery(query);
    // F-001: the edge route used to serve any page of any product anonymously.
    const userId = await resolveOptionalUserId(this.jwt, req);
    await assertReaderPageAccess(this.prisma, userId, params.productId, params.pageNumber);
    const payload = await this.warmer.getOrWarm(params);
    if (!payload) throw new NotFoundException('Chunk not available');
    return payload;
  }

  @Delete()
  @UseGuards(JwtAuthGuard)
  async invalidate(@Query() query: Record<string, unknown>) {
    const params = parseChunkQuery(query, 1);
    const evicted = await this.edge.invalidateEbookCache(params.tenantId, params.productId);
    return { ok: true, evicted };
  }
}
