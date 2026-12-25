// SSOT Phase 021 — LINE LIFF Auth Controller (REST endpoint for ID token handshake)
// Canonical: apps/backend/src/modules/auth/liff-auth.controller.ts
// (legacy src/backend/modules/auth/liff-auth.controller.ts)
import {
  Controller,
  Post,
  Body,
  Req,
  HttpCode,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { LiffAuthService, type LiffSessionResponse } from './liff-auth.service';
import { LiffAuthHandshakeSchema } from '@repo/shared';
import type { AuthRequestContext } from './services/auth.service';

interface LiffReq {
  ip?: string;
  headers: Record<string, string | undefined>;
}

function clientMeta(req: LiffReq): AuthRequestContext {
  return {
    clientIp: req.ip ?? 'unknown',
    userAgent: (req.headers['user-agent'] ?? 'liff').slice(0, 500),
  };
}

@Controller('auth/liff')
export class LiffAuthController {
  constructor(private readonly liffAuthService: LiffAuthService) {}

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  async verifyLiffToken(@Body() body: unknown, @Req() req: LiffReq): Promise<LiffSessionResponse> {
    // Validate request body against Zod Contract
    const parseResult = LiffAuthHandshakeSchema.safeParse(body);
    if (!parseResult.success) {
      throw new UnauthorizedException('Invalid LIFF payload format');
    }

    return await this.liffAuthService.processLiffHandshake(parseResult.data, clientMeta(req));
  }
}
