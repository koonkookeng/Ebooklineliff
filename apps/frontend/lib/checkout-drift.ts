// SSOT Phase 168 — Client checkout helpers: seller grouping + Drift Re-quote Guard
// Canonical: apps/frontend/lib/checkout-drift.ts
// Thin client guardrails: grouping is display-only; totals/discounts/shipping
// always come from the server quote. Drift guard compares serverTotal to the
// currently displayed total and blocks payment until the user confirms.

import { clientFetch } from '../infrastructure/client-pwa/api-client';
import type { SellerType } from '../domain/client-pwa/schemas/client-pwa.schema';

export const SELLER_GROUP_LABELS: Record<SellerType, string> = {
  '1P_PLATFORM': 'สินค้าแพลตฟอร์ม (1P)',
  '3P_BRAND': 'สินค้าแบรนด์ (3P Brand)',
  '3P_CREATOR': 'สินค้าครีเอเตอร์ (3P Creator)',
};

export const SELLER_GROUP_ORDER: readonly SellerType[] = [
  '1P_PLATFORM',
  '3P_BRAND',
  '3P_CREATOR',
];

export interface SellerGroup<T> {
  sellerType: SellerType;
  label: string;
  items: T[];
}

export function sellerTypeOf(value: unknown): SellerType {
  if (value === '3P_BRAND' || value === '3P_CREATOR' || value === '1P_PLATFORM') {
    return value;
  }
  return '1P_PLATFORM';
}

export function groupItemsBySeller<T extends { sellerType?: unknown }>(items: readonly T[]): SellerGroup<T>[] {
  const buckets = new Map<SellerType, T[]>();
  for (const item of items) {
    const seller = sellerTypeOf(item.sellerType);
    const list = buckets.get(seller) ?? [];
    list.push(item);
    buckets.set(seller, list);
  }
  return SELLER_GROUP_ORDER.filter((s) => buckets.has(s)).map((sellerType) => ({
    sellerType,
    label: SELLER_GROUP_LABELS[sellerType],
    items: buckets.get(sellerType) ?? [],
  }));
}

export interface RequoteResult {
  serverTotal: number | null;
  displayedTotal: number;
  drifted: boolean;
  traceId: string | null;
  error?: string;
}

/**
 * Call the server re-quote API on pay / address change. Never computes totals
 * client-side. If the server total differs from the displayed total, drifted
 * is true and the caller must show old/new comparison + block payment.
 */
export async function requoteOrder(input: {
  orderId?: string;
  tenantId?: string;
  addressId?: string;
  displayedTotal: number;
  idempotencyKey?: string;
}): Promise<RequoteResult> {
  const res = await clientFetch<{ total?: number; serverTotal?: number; quote?: { total?: number } }>(
    '/api/v1/checkout/re-quote',
    {
      method: 'POST',
      body: JSON.stringify({
        orderId: input.orderId,
        tenantId: input.tenantId,
        addressId: input.addressId,
      }),
      idempotencyKey: input.idempotencyKey,
    },
  );
  if (!res.ok || !res.data) {
    return {
      serverTotal: null,
      displayedTotal: input.displayedTotal,
      drifted: false,
      traceId: res.traceId,
      error: res.error ?? 'ไม่สามารถตรวจสอบยอดล่าสุดจากเซิร์ฟเวอร์ได้',
    };
  }
  const totalCandidate =
    res.data.serverTotal ?? res.data.total ?? res.data.quote?.total ?? null;
  const serverTotal =
    typeof totalCandidate === 'number' && Number.isFinite(totalCandidate)
      ? totalCandidate
      : null;
  const displayedTotal = input.displayedTotal;
  const drifted =
    serverTotal === null
      ? false
      : serverTotal !== displayedTotal && Math.abs(serverTotal - displayedTotal) > 0.001;
  return {
    serverTotal,
    displayedTotal,
    drifted,
    traceId: res.traceId,
  };
}
