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
import { BadRequestException, Controller, Delete, ForbiddenException, Get, NotFoundException, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../../guards/jwt-auth.guard';
import { ChunkCacheKeyParamsSchema, PREVIEW_EBOOK_DEFAULT_PAGES, isEbookPageAllowed } from '@repo/shared';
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

  /** Optional identity: a valid Bearer/cookie token, else anonymous (preview only). */
  private async optionalUserId(req: EdgeReq): Promise<string | null> {
    if (req.user?.id) return req.user.id;
    const headers = req.headers ?? {};
    const auth = headers['authorization'] ?? headers['Authorization'];
    let token: string | undefined;
    if (typeof auth === 'string' && auth.startsWith('Bearer ') && auth.length > 12) {
      token = auth.slice('Bearer '.length);
    } else {
      const cookies = req.cookies ?? {};
      token = cookies['__Host-next-auth.session-token'] ?? cookies['__Host-session-token'];
    }
    if (!token) return null;
    try {
      return (await this.jwt.validate(token)).sub;
    } catch {
      return null;
    }
  }

  /** Live (non-expired) entitlement for the product, same rule as the reader resolver. */
  private async hasLiveEntitlement(userId: string, productId: string): Promise<boolean> {
    const row = await this.prisma.entitlement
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
  }

  @Get()
  async getChunk(@Query() query: Record<string, unknown>, @Req() req: EdgeReq) {
    const params = parseChunkQuery(query);
    // F-001: the edge route used to serve any page of any product anonymously.
    const userId = await this.optionalUserId(req);
    const entitled = userId ? await this.hasLiveEntitlement(userId, params.productId) : false;
    if (!entitled) {
      const detail = await this.prisma.ebookDetail
        .findUnique({ where: { productId: params.productId }, select: { previewPages: true } })
        .catch(() => null);
      const maxPreviewPages = detail?.previewPages ?? PREVIEW_EBOOK_DEFAULT_PAGES;
      if (!isEbookPageAllowed(params.pageNumber, maxPreviewPages)) {
        throw new ForbiddenException({
          code: 'PREVIEW_LIMIT_EXCEEDED',
          message: `อ่านตัวอย่างได้ ${maxPreviewPages} หน้า กรุณาซื้อเพื่ออ่านต่อ`,
          maxAllowedPages: maxPreviewPages,
        });
      }
    }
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
