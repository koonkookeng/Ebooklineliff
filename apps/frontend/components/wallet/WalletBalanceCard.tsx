// SSOT Phase 017 §2/§6 — Wallet balance card (Sovereign Apex / web+LIFF parity)
// Canonical: apps/frontend/components/wallet/WalletBalanceCard.tsx
'use client';

import React from 'react';
import type { WalletBalanceResponse } from '../../lib/wallet';
import styles from './wallet.module.css';

interface Props {
  balance: WalletBalanceResponse | null;
  blurred?: boolean;
  onTopup?: () => void;
}

export function WalletBalanceCard({ balance, blurred = false, onTopup }: Props) {
  const total = balance?.totalBalance ?? 0;
  const main = balance?.mainBalance ?? 0;
  const bonus = balance?.bonusBalance ?? 0;

  return (
    <section className={styles.balanceCard} aria-label="ยอดคงเหลือกระเป๋าเงิน" aria-live="polite">
      <p className={styles.balanceLabel}>ยอดคงเหลือรวม (Meb-Killer Credits)</p>
      <p className={styles.balanceValue} style={blurred ? { filter: 'blur(6px)', userSelect: 'none' } : undefined}>
        {balance ? `฿${total.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '฿—.—'}
      </p>
      <div className={styles.balanceMeta}>
        <span>ยอดหลัก <strong>฿{main.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></span>
        <span>โบนัส <strong>฿{bonus.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></span>
      </div>
      <p className={styles.balanceNote}>
        ยอดเงินแสดงผลตามข้อมูลล่าสุดจากระบบธุรกรรม (Thin Frontend) — ไม่ใช่การคำนวณฝั่งหน้าบ้าน
      </p>
      {onTopup ? (
        <div className={styles.actions}>
          <button type="button" onClick={onTopup} className={`${styles.btn} ${styles.btnPrimary}`}>
            เติมเงิน
          </button>
        </div>
      ) : null}
    </section>
  );
}

export default WalletBalanceCard;
