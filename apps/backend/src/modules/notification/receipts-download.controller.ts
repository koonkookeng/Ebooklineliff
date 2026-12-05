// SSOT Phase 019 — HMAC-gated receipt PDF download (zero-egress redirect)
// Canonical: apps/backend/src/modules/notification/receipts-download.controller.ts
import { Controller, Get, NotFoundException, Query, Res } from '@nestjs/common';

import { LineMessagingService } from './line-messaging.service';

@Controller('receipts')
export class ReceiptsDownloadController {
  constructor(private readonly receipts: LineMessagingService) {}

  @Get('download')
  async download(
    @Query('logId') logId: string | undefined,
    @Query('exp') exp: string | undefined,
    @Query('sig') sig: string | undefined,
    @Query('uid') uid: string | undefined,
    @Res() reply: { redirect: (url: string, code?: number) => unknown; header: (k: string, v: string) => unknown },
  ): Promise<void> {
    const expNum = Number(exp);
    if (!logId || !sig || !Number.isFinite(expNum)) throw new NotFoundException('Receipt not found');
    const url = await this.receipts.resolveDownload(logId, expNum, sig, uid || undefined);
    reply.header('Cache-Control', 'no-store');
    reply.redirect(url, 302);
  }
}
