// SSOT Phase 117 Task 4 — discount result value object (stack combine)
// Canonical: apps/backend/src/modules/campaign/domain/value-objects/discount-result.vo.ts
// (legacy src/backend/modules/campaign/domain/value-objects/discount-result.vo.ts)
// - One line per applied coupon (platform/seller/shipping legs always sum to
//   the line total). combine() folds N lines into totals with Net ≥ 0
//   invariant (§10 over-discount guard). Pure. Zero new deps.
import type { CampaignDiscountBreakdown, CouponType, StackLane } from '@repo/shared';

export interface DiscountLine extends CampaignDiscountBreakdown {
  lane: StackLane;
  couponType: CouponType;
}

export interface CombinedDiscount {
  totalDiscountAmount: number;
  platformDiscount: number;
  sellerDiscount: number;
  shippingDiscount: number;
  netAmount: number;
  lines: DiscountLine[];
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

/** Fold stacked lines against a gross cart total (Net floored at 0). */
export function combineDiscounts(grossTotal: number, shippingFee: number, lines: DiscountLine[]): CombinedDiscount {
  let platform = 0;
  let seller = 0;
  let shipping = 0;
  for (const line of lines) {
    platform += line.platformDiscount;
    seller += line.sellerDiscount;
    shipping += line.shippingDiscount;
  }
  const gross = round2(grossTotal + shippingFee);
  const rawTotal = platform + seller + shipping;
  // Scale every leg by the same factor so the legs still sum to the total,
  // then cap shipping at the actual fee. The payable never goes negative.
  const factor = rawTotal > 0 ? Math.min(1, gross / rawTotal) : 1;
  const platformDiscount = round2(platform * factor);
  const sellerDiscount = round2(seller * factor);
  const shippingDiscount = round2(Math.min(shipping * factor, shippingFee));
  const totalDiscountAmount = Math.min(round2(platformDiscount + sellerDiscount + shippingDiscount), gross);
  return {
    totalDiscountAmount,
    platformDiscount,
    sellerDiscount,
    shippingDiscount,
    netAmount: Math.max(0, round2(gross - totalDiscountAmount)),
    lines,
  };
}
