// SSOT Phase 122 Task 5 §5.1 — EasySlip circuit adapter (BDD-2 fallback)
// Canonical: apps/backend/src/modules/resilience/adapters/easyslip-circuit.adapter.ts
// (legacy src/backend/modules/resilience/adapters/easyslip-circuit.adapter.ts)
// - Wraps any EasySlip verify port behind the 'easyslip' breaker: OPEN or
//   fault/timeout → queued-for-review fallback (Thai LIFF copy per §2.1)
//   so slip intake never drops while the vendor is down. The payment core
//   (014/015 lanes) stays untouched — this adapter is the only seam.
// - Zero new deps. The fallback only reports queued:true after the Phase-124
//   outbox has actually persisted the job; otherwise it returns a degraded
//   (queued:false) result rather than fabricating durability.
import { Injectable, Optional } from '@nestjs/common';
import { CircuitBreakerService } from '../services/circuit-breaker.service';

/** Minimal EasySlip verify surface (structural; existing providers satisfy it). */
export interface EasySlipVerifyPort {
  verify(slipUrl: string): Promise<{ transRef: string; amount: number; receiverAccount: string }>;
}

/** Structural match for the Phase-124 SlipOutboxWorkerService.enqueue(port). */
export interface ResilienceOutboxPort {
  enqueue(orderId: string, payload: string): Promise<unknown>;
}

export interface EasySlipQueuedResult {
  queued: true;
  transRef: string;
  fallback: 'CIRCUIT_OPEN_EASYSLIP';
  message: string;
}

export interface EasySlipDegradedResult {
  queued: false;
  transRef: string;
  fallback: 'CIRCUIT_OPEN_EASYSLIP_DEGRADED';
  message: string;
}

export type EasySlipFallbackResult = EasySlipQueuedResult | EasySlipDegradedResult;

export const EASYSLIP_FALLBACK_MESSAGE =
  'ระบบตรวจสลิปอัตโนมัติกำลังปรับปรุงชั่วคราว ทีมงานกำลังรับสลิปของท่านเข้าคิวตรวจสอบแบบเรียลไทม์ สินค้าดิจิทัลจะเปิดสิทธิ์ให้อัตโนมัติในทันที';

export const EASYSLIP_DEGRADED_MESSAGE =
  'ระบบตรวจสลิปอัตโนมัติกำลังปรับปรุงชั่วคราว และยังบันทึกคิวตรวจสอบไม่ได้ กรุณาลองส่งสลิปใหม่อีกครั้งในภายหลัง';

@Injectable()
export class EasySlipCircuitAdapter {
  constructor(
    private readonly breaker: CircuitBreakerService,
    private readonly inner: EasySlipVerifyPort,
    @Optional() private readonly outbox?: ResilienceOutboxPort,
  ) {}

  /** Verify behind the breaker (fallback = queued review, never a throw). */
  verify(
    slipUrl: string,
    traceRef = 'unknown',
  ): Promise<{ transRef: string; amount: number; receiverAccount: string } | EasySlipFallbackResult> {
    return this.breaker.executeWithCircuitBreaker<
      { transRef: string; amount: number; receiverAccount: string } | EasySlipFallbackResult
    >(
      'easyslip',
      () => this.inner.verify(slipUrl),
      async () => {
        const transRef = `QUEUED-${traceRef}`;
        if (this.outbox) {
          try {
            // Persist first; queued:true is only truthful after the job exists.
            await this.outbox.enqueue(transRef, slipUrl);
            return {
              queued: true as const,
              transRef,
              fallback: 'CIRCUIT_OPEN_EASYSLIP' as const,
              message: EASYSLIP_FALLBACK_MESSAGE,
            };
          } catch {
            // Enqueue failed → degrade instead of fabricating a queued job.
          }
        }
        return {
          queued: false as const,
          transRef: `DEGRADED-${traceRef}`,
          fallback: 'CIRCUIT_OPEN_EASYSLIP_DEGRADED' as const,
          message: EASYSLIP_DEGRADED_MESSAGE,
        };
      },
    );
  }
}
