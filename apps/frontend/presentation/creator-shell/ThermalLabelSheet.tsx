'use client';

// SSOT Phase 169 §1.2/D5/D7 — Thermal Label PDPA Masking Sheet
// Canonical: apps/frontend/presentation/creator-shell/ThermalLabelSheet.tsx
// - Recipient address/name/phone are masked by default. Raw data is only
//   revealed inside an explicit, user-gesture authorised print mode with a
//   short lease (auto re-mask) and an audit event. Never persisted/cached.
import React, { useEffect, useState } from 'react';
import {
  THERMAL_LABEL_PRINT_CONSENT,
  maskThermalLabelAddress,
} from '../../domain/creator/creator.types';
import styles from './creator-shell.module.css';

export interface ThermalLabelSheetProps {
  tenant: string;
  orderRef?: string;
  recipientName?: string;
  phone?: string;
  addressLine?: string;
  /** Lease duration for authorised print mode (ms). */
  leaseMs?: number;
  onAudit?: (event: { action: 'THERMAL_LABEL_UNMASK'; tenant: string; orderRef: string; at: number }) => void;
}

const PRINT_LEASE_MS = 60_000;

export function ThermalLabelSheet({
  tenant,
  orderRef = 'ORD-DEMO-0001',
  recipientName = 'สมชาย ใจดี',
  phone = '0812345678',
  addressLine = '123/45 ถนนสุขุมวิท แขวงคลองเตย เขตคลองเตย กรุงเทพฯ 10110',
  leaseMs = PRINT_LEASE_MS,
  onAudit,
}: ThermalLabelSheetProps) {
  const [authorized, setAuthorized] = useState(false);
  const [remainingMs, setRemainingMs] = useState(0);
  const masked = maskThermalLabelAddress({ recipientName, phone, addressLine });

  useEffect(() => {
    if (!authorized) return;
    const started = Date.now();
    setRemainingMs(leaseMs);
    const timer = window.setInterval(() => {
      const left = Math.max(0, leaseMs - (Date.now() - started));
      setRemainingMs(left);
      if (left <= 0) {
        setAuthorized(false);
        window.clearInterval(timer);
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [authorized, leaseMs]);

  function enterPrintMode() {
    // Explicit user gesture + recorded consent; expiry auto-masks again.
    try {
      window.sessionStorage.setItem(THERMAL_LABEL_PRINT_CONSENT, String(Date.now()));
    } catch {
      // sessionStorage unavailable: keep in-memory lease only
    }
    onAudit?.({ action: 'THERMAL_LABEL_UNMASK', tenant, orderRef, at: Date.now() });
    setAuthorized(true);
  }

  function exitPrintMode() {
    setAuthorized(false);
    try {
      window.sessionStorage.removeItem(THERMAL_LABEL_PRINT_CONSENT);
    } catch {
      // ignore
    }
  }

  const shown = authorized
    ? { recipientName, phone, addressLine }
    : masked;

  return (
    <section className={styles.thermalSheet} aria-label="Thermal Label (PDPA Masked)" data-thermal-label-sheet="true">
      <header className={styles.uploadHeader}>
        <div>
          <strong>ใบปะหน้า Thermal 100×150mm</strong>
          <p className={styles.thermalHint}>
            {authorized
              ? 'โหมดพิมพ์ที่ได้รับอนุญาต — ข้อมูลจะถูกปิดบังอัตโนมัติเมื่อหมดอายุ'
              : 'PDPA Masked — ข้อมูลผู้รับถูกปิดบังจนกว่าจะเข้าสู่โหมดพิมพ์ที่ได้รับอนุญาต'}
          </p>
        </div>
        {authorized ? (
          <span className={styles.thermalLease} data-pdpa-masked="false">
            ซ่อนอีก {Math.ceil(remainingMs / 1000)} วิ
          </span>
        ) : (
          <span className={styles.thermalLease} data-pdpa-masked="true">
            MASKED
          </span>
        )}
      </header>

      <div
        className={`${styles.thermalLabelPreview} ${authorized ? styles.thermalWatermark : ''}`}
        data-watermark={`${tenant} · ${orderRef}`}
      >
        <p>
          <strong>ผู้ส่ง:</strong> {tenant}
        </p>
        <p>
          <strong>Order:</strong> {orderRef}
        </p>
        <p>
          <strong>ผู้รับ:</strong> {shown.recipientName}
        </p>
        <p>
          <strong>โทร:</strong> {shown.phone}
        </p>
        <p>
          <strong>ที่อยู่:</strong> {shown.addressLine}
        </p>
      </div>

      <div className={styles.thermalControls}>
        {!authorized ? (
          <button type="button" className={styles.printButton} onClick={enterPrintMode}>
            เข้าสู่โหมดพิมพ์ที่ได้รับอนุญาต
          </button>
        ) : (
          <>
            <button type="button" className={styles.printButton} onClick={() => window.print()}>
              สั่งพิมพ์ฉลาก
            </button>
            <button
              type="button"
              className={`${styles.printButton} ${styles.annotatorButtonSecondary}`}
              onClick={exitPrintMode}
            >
              ออกจากโหมดพิมพ์ (Mask กลับ)
            </button>
          </>
        )}
      </div>
    </section>
  );
}

export default ThermalLabelSheet;
