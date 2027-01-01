// SSOT Phase 062 Task 5 + Phase 167 D2/D4 — Dynamic multi-tenant Web App Manifest
// Canonical: apps/frontend/app/manifest.webmanifest/route.ts
// - Resolves `?tenant=` + `?persona=` through the shared Phase 167 manifest
//   resolver so name/theme/start_url/icons (192/512/maskable) stay valid per
//   tenant and persona. Zero new deps.
import { NextResponse } from 'next/server';
import { buildTenantManifest } from '../../lib/pwa/manifest-resolver';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const tenant = url.searchParams.get('tenant') ?? 'default';
  const persona = url.searchParams.get('persona');
  const manifest = buildTenantManifest({ tenant, persona });
  return NextResponse.json(manifest, {
    headers: {
      'content-type': 'application/manifest+json',
      // Tenant-scoped manifest: cache per URL but not as tenant-leaking shared.
      'cache-control': 'public, max-age=3600',
    },
  });
}
