// SSOT Phase 060 Task 2/4 — RetinaReaderController (DPR variant chunk REST)
// Canonical: apps/backend/src/modules/reader/controllers/retina-reader.controller.ts
// (legacy src/backend/modules/reader/controllers/retina-reader.controller.ts)
// - GET /api/v1/reader/retina-chunk?productId=&page=&deviceDpr=&cssWidth=&cssHeight=
//   LIFF read path; Zod-gated boundary; MISS → 404 (client IDB fallback).
// - ACCESS (F-003): identity comes from a validated Bearer/__Host- token, never
//   from `x-user-id`; full pages require a live entitlement, everyone else is
//   capped at EbookDetail.previewPages. The forensic watermark uses the
//   validated subject only.
// - Zero new deps.
import { BadRequestException, Controller, Get, NotFoundException, Query, Req } from '@nestjs/common';
import { JwtStrategy } from '../../auth/strategies/jwt.strategy';
import { PrismaService } from '../../../infra/database/prisma.service';
import { assertReaderPageAccess, resolveOptionalUserId, type ReaderAccessRequest } from '../reader-access';
import { RetinaChunkQuerySchema } from '../dto/canvas-scaler.dto';
import { VectorChunkService } from '../services/vector-chunk.service';

interface RetinaReq extends ReaderAccessRequest {
  headers?: Record<string, string | undefined>;
}

@Controller('reader/retina-chunk')
export class RetinaReaderController {
  constructor(
    private readonly vectors: VectorChunkService,
    private readonly prisma: PrismaService,
    private readonly jwt: JwtStrategy,
  ) {}

  @Get()
  async getRetinaChunk(@Query() query: Record<string, unknown>, @Req() req: RetinaReq) {
    const parsed = RetinaChunkQuerySchema.safeParse({
      productId: query['productId'],
      pageNumber: query['page'] ?? query['pageNumber'],
      deviceDpr: query['deviceDpr'] ?? query['dpr'],
      cssWidth: query['cssWidth'] ?? query['width'],
      cssHeight: query['cssHeight'] ?? query['height'],
    });
    if (!parsed.success) throw new BadRequestException('Invalid retina chunk params');
    const userId = await resolveOptionalUserId(this.jwt, req);
    await assertReaderPageAccess(this.prisma, userId, parsed.data.productId, parsed.data.pageNumber);
    const watermarkId = userId ?? '00000000-0000-0000-0000-000000000000';
    const payload = await this.vectors
      .getRetinaChunk(parsed.data.productId, parsed.data.pageNumber, parsed.data.deviceDpr, watermarkId)
      .catch(() => null);
    if (!payload) throw new NotFoundException('Chunk not available');
    return payload;
  }
}
