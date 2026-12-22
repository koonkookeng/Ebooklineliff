// SSOT Phase 004 §8.1 — HMAC-SHA256 webhook signature guard
// Verifies the raw delivery bytes (req.rawBody via the Phase 129 single-source
// extractor), never a JSON re-serialization: key order/whitespace differences
// would otherwise reject valid EasySlip callbacks. Length pre-check keeps
// timingSafeEqual from throwing on mismatched buffers.
import { Injectable, CanActivate, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import * as crypto from 'node:crypto';
import { extractRawBody } from '../../../modules/security/guards/line-signature.guard';

@Injectable()
export class HmacSignatureGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Record<string, unknown>>();
    const headers = (request['headers'] as Record<string, string | undefined> | undefined) ?? {};
    const signature = headers['x-easyslip-signature'];
    const secret = process.env.EASYSLIP_WEBHOOK_SECRET;

    if (!signature || !secret) {
      throw new UnauthorizedException('Missing Webhook Signature or Secret');
    }

    const computedSignature = crypto
      .createHmac('sha256', secret)
      .update(extractRawBody(request), 'utf8')
      .digest('hex');

    if (
      signature.length !== computedSignature.length ||
      !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(computedSignature))
    ) {
      throw new UnauthorizedException('Invalid Signature Hash');
    }
    return true;
  }
}
