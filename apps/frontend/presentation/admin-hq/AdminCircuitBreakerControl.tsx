'use client';

// SSOT Phase 170 §2.3 — Admin HQ Circuit Breaker toggle with Step-Up gate
// Canonical: apps/frontend/presentation/admin-hq/AdminCircuitBreakerControl.tsx
// - Opening/closing the breaker requires Step-Up Auth (X-2FA-Verified) + a
//   reason code + X-Idempotency-Key. Never computes financial metrics.
import React, { useState } from 'react';
import { useStepUpAuth } from '../../application/client-pwa/use-step-up-auth';
import { StepUpAuthSheet } from '../client-pwa/StepUpAuthSheet';
import { createAdminApi, newAdminIdempotencyKey } from '../../infrastructure/admin-hq/admin-api-client';
import styles from './admin-hq.module.css';

export interface AdminCircuitBreakerControlProps {
  tenant: string;
  actorId?: string;
  onStateChanged?: (open: boolean) => void;
}

export function AdminCircuitBreakerControl({ tenant, actorId = 'admin', onStateChanged }: AdminCircuitBreakerControlProps) {
  const stepUp = useStepUpAuth();
  const [open, setOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function trigger() {
    if (!stepUp.isVerified) {
      setSheetOpen(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const nextOpen = !open;
      const res = await createAdminApi({ tenantId: tenant, actorId }).toggleCircuitBreaker(
        {
          open: nextOpen,
          reasonCode: nextOpen ? 'CIRCUIT_BREAKER_OPEN' : 'CIRCUIT_BREAKER_CLOSE',
          note: 'Admin HQ Step-Up toggle',
        },
        {
          idempotencyKey: newAdminIdempotencyKey(),
          stepUpVerified: true,
        },
      );
      if (!res.ok) throw new Error(res.error ?? 'CIRCUIT_BREAKER_FAILED');
      setOpen(nextOpen);
      onStateChanged?.(nextOpen);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ไม่สามารถสลับ Circuit Breaker ได้');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={styles.adminButton}
        onClick={() => void trigger()}
        disabled={busy}
        data-circuit-breaker-toggle="true"
        data-circuit-state={open ? 'OPEN' : 'CLOSED'}
        title="ต้องยืนยัน Step-Up Auth + Reason Code"
      >
        Circuit Breaker: {open ? 'เปิด (OPEN)' : 'ปกติ'}
      </button>
      {error ? (
        <span role="alert" style={{ color: '#fda4af', fontSize: 11 }}>
          {error}
        </span>
      ) : null}
      <StepUpAuthSheet
        open={sheetOpen}
        headerVerified={false}
        title="ยืนยัน Step-Up ก่อนสลับ Circuit Breaker"
        onVerified={() => {
          stepUp.markVerified();
          setSheetOpen(false);
        }}
        onCancel={() => setSheetOpen(false)}
      />
    </>
  );
}

export default AdminCircuitBreakerControl;
