// API root metadata: GET /api/v1 (global prefix + empty controller path).
// Keeps the prefix root from returning a bare 404 and points callers at the
// real entrypoints.
import { Controller, Get } from '@nestjs/common';

@Controller()
export class ApiRootController {
  @Get()
  root() {
    return {
      name: 'ebook-liff-backend',
      status: 'ok',
      version: '1.0.0',
      endpoints: {
        health: '/api/v1/health',
        readiness: '/api/v1/healthz/readiness',
        graphql: '/graphql',
        storefront: '/api/v1/storefront/feed?tenantId=default',
      },
    };
  }
}
