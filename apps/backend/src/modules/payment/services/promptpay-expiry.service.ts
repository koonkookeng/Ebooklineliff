/**
 * SSOT Phase 159 §6.1 (Task 2) — PromptPay QR expiry policy.
 * Canonical: apps/backend/src/modules/payment/services/promptpay-expiry.service.ts
 * - One expiry source: promptPayExpiry() from @repo/shared (15-minute window,
 *   matching the checkout stock lock).
 * - Pure time math only; no I/O, no QR regeneration (that lives in the
 *   payment module).
 */
import { Injectable } from '@nestjs/common';
import { promptPayExpiry } from '@repo/shared';

@Injectable()
export class PromptpayExpiryServiceService {
  /** ISO timestamp when a QR created at `now` expires. */
  expiryFrom(now: Date = new Date()): string {
    return promptPayExpiry(now);
  }

  /** Milliseconds left; never negative. */
  remainingMs(expiresAt: string, now: Date = new Date()): number {
    const at = new Date(expiresAt).getTime();
    if (Number.isNaN(at)) return 0;
    return Math.max(0, at - now.getTime());
  }

  isExpired(expiresAt: string, now: Date = new Date()): boolean {
    return this.remainingMs(expiresAt, now) <= 0;
  }
}
