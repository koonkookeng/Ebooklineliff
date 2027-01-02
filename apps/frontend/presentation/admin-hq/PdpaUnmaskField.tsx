'use client';

// SSOT Phase 170 §2.3/§3.1 — PDPA Field with 30s Unmask Lease
// Canonical: apps/frontend/presentation/admin-hq/PdpaUnmaskField.tsx
// - Masked by default; unmask requires a justified reason code, starts a 30s
//   lease with live countdown, stamps a watermark (actor→target), records an
//   append-only audit event, and auto re-masks on expiry/logout/tenant switch.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ADMIN_MUTATION_REASON_CODES,
  PDPA_UNMASK_LEASE_MS,
  maskPdpaField,
  validateReasonCode,
  type AdminMaskableField,
} from '../../domain/admin-hq/admin-hq.types';
import {
  PdpaUnmaskLease,
  type PdpaUnmaskAuditEvent,
} from '../../application/admin-hq/pdpa-unmask-lease';
import { StepUpAuthSheet } from '../client-pwa/StepUpAuthSheet';
import { useStepUpAuthOptional } from './StepUpAuthProvider';
import styles from './admin-hq.module.css';

export interface PdpaUnmaskFieldProps {
  field: AdminMaskableField;
  value: string | null | undefined;
  targetUserId: string;
  actorId: string;
  reasonCode?: string;
  label?: string;
  onAudit?: (event: PdpaUnmaskAuditEvent) => void | Promise<void>;
  leaseMs?: number;
}

export function PdpaUnmaskField({
  field,
  value,
  targetUserId,
  actorId,
  reasonCode = 'PDPA_UNMASK_JUSTIFIED',
  label,
  onAudit,
  leaseMs = PDPA_UNMASK_LEASE_MS,
}: PdpaUnmaskFieldProps) {
  const leaseRef = useRef<PdpaUnmaskLease | null>(null);
  if (!leaseRef.current) {
    leaseRef.current = new PdpaUnmaskLease({
      leaseMs,
      audit: (event) => onAudit?.(event),
    });
  }
  const [active, setActive] = useState(false);
  const [remainingMs, setRemainingMs] = useState(0);
  const [watermark, setWatermark] = useState<string | null>(null);
  const [traceId, setTraceId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedReason, setSelectedReason] = useState<string>(
    validateReasonCode(reasonCode) ? reasonCode : 'PDPA_UNMASK_JUSTIFIED',
  );
  const [stepUpOpen, setStepUpOpen] = useState(false);
  const stepUpAuth = useStepUpAuthOptional();

  const clearLease = useCallback((reason: string) => {
    leaseRef.current?.clear(reason);
    setActive(false);
    setRemainingMs(0);
    setWatermark(null);
  }, []);

  useEffect(() => {
    function onTenantSwitch() {
      clearLease('TENANT_SWITCH');
    }
    function onLogout() {
      clearLease('LOGOUT');
    }
    function onVisibilityChange() {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        clearLease('VISIBILITY_HIDDEN');
      }
    }
    window.addEventListener('pwa-tenant-switch', onTenantSwitch);
    window.addEventListener('omni-apex-logout', onLogout);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pwa-tenant-switch', onTenantSwitch);
      window.removeEventListener('omni-apex-logout', onLogout);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [clearLease]);

  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => {
      const lease = leaseRef.current;
      if (!lease) return;
      const still = lease.tick();
      const left = lease.remainingMs();
      setRemainingMs(left);
      if (!still || left <= 0) {
        setActive(false);
        setWatermark(null);
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [active]);

  useEffect(() => () => leaseRef.current?.clear('UNMOUNT'), []);

  async function performUnmask() {
    try {
      const lease = leaseRef.current;
      if (!lease) return;
      const { state, audit } = await lease.request({
        actorId,
        targetUserId,
        field,
        reasonCode: selectedReason,
      });
      setActive(state.active);
      setRemainingMs(lease.remainingMs());
      setWatermark(state.watermark);
      setTraceId(audit.traceId);
      await onAudit?.(audit);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ไม่สามารถปลดล็อกได้');
    }
  }

  function requestUnmask() {
    setError(null);
    if (!validateReasonCode(selectedReason)) {
      setError('ต้องเลือกเหตุผล (reasonCode) ตาม schema ก่อนปลดล็อกข้อมูล PDPA');
      return;
    }
    if (stepUpAuth && !stepUpAuth.isVerified) {
      setStepUpOpen(true);
      return;
    }
    void performUnmask();
  }

  const masked = maskPdpaField(field, value);
  const display = active ? (value ?? '—') : masked;
  const seconds = Math.ceil(remainingMs / 1000);

  return (
    <span
      className={`${styles.unmaskField} ${active ? styles.unmaskWatermark : ''}`}
      data-pdpa-field={field}
      data-pdpa-unmask-active={active ? 'true' : 'false'}
      data-watermark={active ? watermark ?? undefined : undefined}
    >
      <span style={{ color: '#93a7bf', fontSize: 11 }}>{label ?? field}</span>
      <span className={styles.unmaskValue} data-pdpa-masked={active ? 'false' : 'true'}>
        {display}
      </span>
      {active ? (
        <>
          <span className={styles.unmaskCountdown} data-pdpa-countdown={seconds}>
            ซ่อนอัตโนมัติใน {seconds} วิ
          </span>
          {traceId ? <span style={{ fontSize: 10, color: '#93a7bf' }}>traceId: {traceId}</span> : null}
          <button type="button" className={styles.unmaskButton} onClick={() => clearLease('MANUAL_REMASK')}>
            ซ่อนทันที
          </button>
        </>
      ) : (
        <>
          <select
            aria-label={`เหตุผลการปลดล็อก ${label ?? field}`}
            value={selectedReason}
            onChange={(event) => setSelectedReason(event.target.value)}
            className={styles.unmaskReasonSelect}
          >
            {ADMIN_MUTATION_REASON_CODES.map((code) => (
              <option key={code} value={code}>
                {code}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={styles.unmaskButton}
            onClick={() => requestUnmask()}
            aria-label={`ปลดล็อก ${label ?? field} ชั่วคราว 30 วินาที`}
          >
            Unmask 30s
          </button>
        </>
      )}
      <StepUpAuthSheet
        open={stepUpOpen}
        headerVerified={false}
        title="ยืนยัน Step-Up ก่อนปลดล็อกข้อมูล PDPA (30 วินาที)"
        onVerified={() => {
          stepUpAuth?.markVerified();
          setStepUpOpen(false);
          void performUnmask();
        }}
        onCancel={() => setStepUpOpen(false)}
      />
      {error ? (
        <span role="alert" style={{ color: '#fda4af', fontSize: 12 }}>
          {error}
        </span>
      ) : null}
    </span>
  );
}

export default PdpaUnmaskField;
