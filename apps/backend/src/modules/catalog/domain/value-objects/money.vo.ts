// SSOT Phase 008 §5.1 — Money value object (THB minor-unit arithmetic, no float drift)
// Canonical: apps/backend/src/modules/catalog/domain/value-objects/money.vo.ts
// (legacy src/backend/modules/catalog/domain/value-objects/money.vo.ts)
import { BadRequestException } from '@nestjs/common';

const SATANG_PER_BAHT = 100;

/** Parse Decimal-like (Prisma Decimal | string | number) to integer satang. */
export function toSatang(value: number | string | { toNumber(): number }): number {
  // Parse decimal digits as text: binary float rounding corrupts half-satang
  // cases (e.g. 8.155 * 100 = 815.4999999999999 -> 815 instead of 816).
  const raw =
    typeof value === 'number'
      ? value.toString()
      : typeof value === 'string'
        ? value.trim()
        : value.toNumber().toString();
  if (!/^\d+(\.\d+)?$/.test(raw)) throw new BadRequestException('Invalid money amount');
  const [baht, fraction = ''] = raw.split('.');
  const digits = fraction.replace(/\D/g, '');
  let minor = Number((digits + '00').slice(0, 2));
  if (Number(digits[2] ?? '0') >= 5) minor += 1;
  const satang = Number(baht) * SATANG_PER_BAHT + minor;
  if (!Number.isSafeInteger(satang)) throw new BadRequestException('Invalid money amount');
  return satang;
}

export function toBaht(satang: number): number {
  return satang / SATANG_PER_BAHT;
}

/** Effective sell price: discountPrice wins only when positive and below price. */
export function effectivePriceSatang(price: number | string | { toNumber(): number }, discountPrice?: number | string | null): number {
  const base = toSatang(price);
  if (discountPrice === undefined || discountPrice === null) return base;
  const disc = toSatang(discountPrice);
  return disc > 0 && disc < base ? disc : base;
}
