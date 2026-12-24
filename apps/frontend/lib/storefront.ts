// SSOT Phase 010 §5-§6 — Type-safe storefront fetcher (ISR 60s, tenant header, R2 images)
// Canonical: apps/frontend/lib/storefront.ts
import type { ProductDetail, StorefrontFeed, StorefrontTrust } from '@repo/shared';
import { buildContextHeaders, type StorefrontRequestContext } from './context-headers';

export type { ProductDetail, StorefrontFeed, StorefrontTrust };

export async function fetchStorefrontFeed(
  tenantId: string,
  ctx: StorefrontRequestContext = {},
): Promise<StorefrontFeed> {
  const res = await fetch(`/api/storefront/feed?tenantId=${encodeURIComponent(tenantId)}`, {
    headers: {
      'x-tenant-id': tenantId,
      'Content-Type': 'application/json',
      ...buildContextHeaders(ctx),
    },
    next: { revalidate: 0 },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('Failed to fetch storefront feed');
  return (await res.json()) as StorefrontFeed;
}

export async function fetchStorefrontTrust(
  tenantId: string,
  ctx: StorefrontRequestContext = {},
): Promise<StorefrontTrust> {
  const res = await fetch(`/api/storefront/trust?tenantId=${encodeURIComponent(tenantId)}`, {
    headers: {
      'x-tenant-id': tenantId,
      Accept: 'application/json',
      ...buildContextHeaders(ctx),
    },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('Failed to fetch storefront trust');
  return (await res.json()) as StorefrontTrust;
}

export async function fetchProductDetail(
  slug: string,
  tenantId?: string,
  ctx: StorefrontRequestContext = {},
): Promise<ProductDetail> {
  const qs = tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : '';
  const res = await fetch(`/api/storefront/pdp/${encodeURIComponent(slug)}${qs}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(tenantId ? { 'x-tenant-id': tenantId } : {}),
      ...buildContextHeaders(ctx),
    },
    next: { revalidate: 60 },
  });
  if (!res.ok) throw new Error('Product not found or unavailable');
  return (await res.json()) as ProductDetail;
}
