// SSOT screenshot/0_home/home.md — Public storefront trust REST endpoint.
// Canonical: apps/backend/src/modules/catalog/presentation/rest/storefront-trust.controller.ts
import { Controller, Get, Query, Req } from '@nestjs/common';
import { StorefrontTrustService } from '../../services/storefront-trust.service';

interface ReqLike {
  headers: Record<string, string | string[] | undefined>;
}

function tenantFrom(req: ReqLike, ...candidates: Array<string | undefined>): string {
  const h = req.headers['x-tenant-id'];
  const headerValue = Array.isArray(h) ? h[0] : h;
  return headerValue ?? candidates.find((value) => !!value) ?? 'default';
}

@Controller('storefront')
export class StorefrontTrustController {
  constructor(private readonly trust: StorefrontTrustService) {}

  @Get('trust')
  getTrust(
    @Query('tenantId') tenantId: string | undefined,
    @Query('tenant') tenant: string | undefined,
    @Req() req: ReqLike,
  ) {
    return this.trust.getTrust(tenantFrom(req, tenantId, tenant));
  }
}
