// SSOT Phase 122 Task 5 §5.1 — LINE messaging circuit adapter (BDD-2 fallback)
// Canonical: apps/backend/src/modules/resilience/adapters/line-circuit.adapter.ts
// - Wraps any LINE push port behind the 'line-messaging' breaker: OPEN or
//   fault/timeout → queued fallback (Thai LIFF copy per §2.1) so order
//   history stays authoritative while chat delivery lags. The 019/024
//   messaging core stays untouched — this adapter is the only seam.
// - Zero new deps. The fallback only reports queued:true after the Phase-124
//   outbox has actually persisted the job; otherwise it returns a degraded
//   (queued:false) result rather than fabricating durability.
import { Injectable, Optional } from '@nestjs/common';
import { CircuitBreakerService } from '../services/circuit-breaker.service';
import type { ResilienceOutboxPort } from './easyslip-circuit.adapter';

/** Minimal LINE push surface (structural; existing services satisfy it). */
export interface LinePushPort {
  push(lineUserId: string, message: unknown): Promise<{ messageId: string }>;
}

export interface LineQueuedResult {
  queued: true;
  fallback: 'CIRCUIT_OPEN_LINE_MSG';
  message: string;
}

export interface LineDegradedResult {
  queued: false;
  fallback: 'CIRCUIT_OPEN_LINE_MSG_DEGRADED';
  message: string;
}

export type LineFallbackResult = LineQueuedResult | LineDegradedResult;

export const LINE_FALLBACK_MESSAGE =
  'การส่งข้อความยืนยันใน LINE แชตอาจล่าช้าเล็กน้อย ท่านสามารถตรวจสอบคำสั่งซื้อได้ทันทีในประวัติการสั่งซื้อ';

export const LINE_DEGRADED_MESSAGE =
  'การส่งข้อความยืนยันใน LINE แชตชั่วคราวไม่สำเร็จ และยังบันทึกคิวไม่ได้ กรุณาตรวจสอบคำสั่งซื้อในประวัติการสั่งซื้อหรือลองใหม่ในภายหลัง';

@Injectable()
export class LineCircuitAdapter {
  constructor(
    private readonly breaker: CircuitBreakerService,
    private readonly inner: LinePushPort,
    @Optional() private readonly outbox?: ResilienceOutboxPort,
  ) {}

  /** Push behind the breaker (fallback = queued, never a throw). */
  push(lineUserId: string, message: unknown): Promise<{ messageId: string } | LineFallbackResult> {
    return this.breaker.executeWithCircuitBreaker<{ messageId: string } | LineFallbackResult>(
      'line-messaging',
      () => this.inner.push(lineUserId, message),
      async () => {
        if (this.outbox) {
          try {
            // Persist first; queued:true is only truthful after the job exists.
            await this.outbox.enqueue(`LINE-${lineUserId}`, JSON.stringify({ lineUserId, message }));
            return {
              queued: true as const,
              fallback: 'CIRCUIT_OPEN_LINE_MSG' as const,
              message: LINE_FALLBACK_MESSAGE,
            };
          } catch {
            // Enqueue failed → degrade instead of fabricating a queued job.
          }
        }
        return {
          queued: false as const,
          fallback: 'CIRCUIT_OPEN_LINE_MSG_DEGRADED' as const,
          message: LINE_DEGRADED_MESSAGE,
        };
      },
      { failureThresholdPercentage: 50, minimumNumberOfCalls: 10, slidingWindowSize: 20 },
    );
  }
}
