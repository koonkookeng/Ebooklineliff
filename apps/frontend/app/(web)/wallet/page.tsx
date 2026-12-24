// SSOT Phase 017 §6 — Web wallet page (Sovereign Apex / Deep Navy Slate)
// Canonical: apps/frontend/app/(web)/wallet/page.tsx
'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { WalletBalanceCard } from '../../../components/wallet/WalletBalanceCard';
import { fetchWalletBalance, fetchWalletLedger, type WalletBalanceResponse, type WalletLedgerItem } from '../../../lib/wallet';
import styles from '../../../components/wallet/wallet.module.css';

type UiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

function formatDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
}

function ledgerTypeLabel(type: string): string {
  const map: Record<string, string> = {
    TOPUP_CREDIT: 'เติมเงิน',
    BONUS_CREDIT: 'โบนัส',
    PURCHASE_DEBIT: 'ซื้อสินค้า',
    REFUND_CREDIT: 'คืนเงิน',
    AFFILIATE_REWARD_CREDIT: 'รางวัลแนะนำเพื่อน',
    CASHBACK_CREDIT: 'เงินคืน',
    ADMIN_ADJUSTMENT: 'ปรับยอดโดยระบบ',
  };
  return map[type] ?? type;
}

function WebWalletInner() {
  const [uiState, setUiState] = useState<UiState>('LIFF_INIT');
  const [balance, setBalance] = useState<WalletBalanceResponse | null>(null);
  const [ledger, setLedger] = useState<WalletLedgerItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (mode: 'init' | 'refresh' = 'init') => {
    setError(null);
    setNotice(null);
    setUiState(mode === 'init' ? 'LIFF_INIT' : 'LOADING');
    try {
      const [b, l] = await Promise.all([fetchWalletBalance(), fetchWalletLedger(20)]);
      setBalance(b);
      setLedger(l);
      setUiState(mode === 'init' ? 'IDLE' : 'SUCCESS');
      if (mode === 'refresh') setNotice('อัปเดตยอดเงินและรายการล่าสุดแล้ว');
    } catch (e) {
      setError((e as Error).message || 'โหลดข้อมูลกระเป๋าเงินไม่สำเร็จ');
      setUiState('ERROR');
    }
  }, []);

  useEffect(() => {
    void load('init');
  }, [load]);

  const summary = useMemo(() => {
    const income = ledger.filter((i) => i.amount > 0).reduce((s, i) => s + i.amount, 0);
    const expense = ledger.filter((i) => i.amount < 0).reduce((s, i) => s + Math.abs(i.amount), 0);
    return { income, expense, count: ledger.length };
  }, [ledger]);

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <nav className={styles.breadcrumb} aria-label="เส้นทางนำทาง">
          <Link href="/">หน้าหลัก</Link>
          <span className={styles.sep} aria-hidden="true">/</span>
          <span aria-current="page">กระเป๋าเงิน</span>
        </nav>

        <header className={styles.top}>
          <div>
            <p className={styles.kicker}><span className={styles.dot} aria-hidden="true" />Wallet & Credits</p>
            <h1 className={styles.title}>กระเป๋าเงิน</h1>
            <p className={styles.sub}>ตรวจสอบยอดคงเหลือและประวัติธุรกรรมเครดิตของคุณ ข้อมูลแสดงตามสถานะล่าสุดจากระบบ</p>
          </div>
          <div className={styles.badgeRow}>
            <span className={`${styles.badge} ${uiState === 'ERROR' ? styles.badgeErr : uiState === 'SUCCESS' || uiState === 'IDLE' ? styles.badgeOk : styles.badgeWarn}`}>
              {uiState === 'LIFF_INIT' ? 'กำลังเตรียมข้อมูล' : uiState === 'LOADING' ? 'กำลังอัปเดต' : uiState === 'ERROR' ? 'ต้องตรวจสอบ' : 'พร้อมใช้งาน'}
            </span>
            <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={() => void load('refresh')} disabled={uiState === 'LIFF_INIT' || uiState === 'LOADING'}>
              {uiState === 'LOADING' ? 'กำลังรีเฟรช...' : 'รีเฟรชยอดเงิน'}
            </button>
          </div>
        </header>

        {error ? <div className={`${styles.message} ${styles.messageError}`} role="alert">{error}</div> : null}
        {notice && uiState === 'SUCCESS' ? <div className={`${styles.message} ${styles.messageOk}`} role="status">{notice}</div> : null}

        {uiState === 'LIFF_INIT' ? (
          <div className={styles.grid} aria-busy="true" aria-label="กำลังโหลดกระเป๋าเงิน">
            <div className={styles.stack}>
              <div className={styles.skeleton} />
              <div className={styles.card}><div className={styles.skeletonLine} /><div className={styles.skeletonLine} /><div className={styles.skeletonLine} /></div>
            </div>
            <div className={styles.card}><div className={styles.skeletonLine} /><div className={styles.skeletonLine} /><div className={styles.skeletonLine} /></div>
          </div>
        ) : (
          <div className={styles.grid}>
            <div className={styles.stack}>
              <WalletBalanceCard balance={balance} />

              <section className={styles.card} aria-labelledby="wallet-summary-title">
                <div className={styles.cardHead}>
                  <div>
                    <h2 className={styles.cardTitle} id="wallet-summary-title">ภาพรวมรายการล่าสุด</h2>
                    <p className={styles.cardDesc}>สรุปจากรายการที่โหลดมา {summary.count} รายการล่าสุด</p>
                  </div>
                </div>
                <div className={styles.statRow}>
                  <div className={styles.stat}><span className={styles.statValue}>฿{(balance?.totalBalance ?? 0).toLocaleString('th-TH', { minimumFractionDigits: 2 })}</span><span className={styles.statLabel}>ยอดคงเหลือรวม</span></div>
                  <div className={styles.stat}><span className={`${styles.statValue} ${styles.statValueGold}`}>฿{summary.income.toLocaleString('th-TH', { minimumFractionDigits: 2 })}</span><span className={styles.statLabel}>เงินเข้า (รายการล่าสุด)</span></div>
                  <div className={styles.stat}><span className={styles.statValue}>฿{summary.expense.toLocaleString('th-TH', { minimumFractionDigits: 2 })}</span><span className={styles.statLabel}>เงินออก (รายการล่าสุด)</span></div>
                </div>
              </section>

              <section className={styles.card} aria-labelledby="wallet-ledger-title">
                <div className={styles.cardHead}>
                  <div>
                    <h2 className={styles.cardTitle} id="wallet-ledger-title">ประวัติธุรกรรม</h2>
                    <p className={styles.cardDesc}>รายการล่าสุดก่อนหลัง แสดงประเภท จำนวน และเวลา</p>
                  </div>
                </div>
                {ledger.length === 0 ? (
                  <p className={styles.empty}>ยังไม่มีรายการธุรกรรม<br /><span style={{ color: 'var(--w-dim)', fontSize: 11 }}>เมื่อมีการเติมเงินหรือซื้อสินค้า รายการจะแสดงที่นี่</span></p>
                ) : (
                  <ul className={styles.list}>
                    {ledger.map((i) => (
                      <li key={i.id} className={styles.row}>
                        <div className={styles.rowMain}>
                          <span className={styles.rowTitle}>{ledgerTypeLabel(i.type)}{i.description ? ` · ${i.description}` : ''}</span>
                          <span className={styles.rowMeta}>{formatDate(i.createdAt)}{i.referenceId ? ` · Ref ${i.referenceId.slice(0, 8)}` : ''}</span>
                        </div>
                        <span className={`${styles.amount} ${i.amount < 0 ? styles.amountNeg : styles.amountPos}`}>
                          {i.amount > 0 ? '+' : ''}{i.amount.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            <div className={styles.stack}>
              <section className={styles.card} aria-labelledby="wallet-links-title">
                <div className={styles.cardHead}>
                  <div>
                    <h2 className={styles.cardTitle} id="wallet-links-title">ลิงก์ที่เกี่ยวข้อง</h2>
                    <p className={styles.cardDesc}>ไปยังหน้าที่เกี่ยวข้องกับการชำระเงินและคำสั่งซื้อ</p>
                  </div>
                </div>
                <div>
                  <Link href="/orders" className={styles.navCard}><span className={styles.navIcon} aria-hidden="true">🧾</span><span><span className={styles.navLabel}>คำสั่งซื้อของฉัน</span><span className={styles.navMeta}>ตรวจสอบสถานะคำสั่งซื้อและใบเสร็จ</span></span></Link>
                  <Link href="/cart" className={styles.navCard}><span className={styles.navIcon} aria-hidden="true">🛒</span><span><span className={styles.navLabel}>ตะกร้าสินค้า</span><span className={styles.navMeta}>กลับไปตรวจสอบรายการก่อนชำระเงิน</span></span></Link>
                  <Link href="/storefront" className={styles.navCard}><span className={styles.navIcon} aria-hidden="true">🏪</span><span><span className={styles.navLabel}>หน้าร้าน</span><span className={styles.navMeta}>เลือกซื้อสินค้าหรือคอร์สเพิ่มเติม</span></span></Link>
                  <Link href="/support" className={styles.navCard}><span className={styles.navIcon} aria-hidden="true">💬</span><span><span className={styles.navLabel}>ฝ่ายสนับสนุน</span><span className={styles.navMeta}>แจ้งปัญหายอดเงินหรือธุรกรรม</span></span></Link>
                </div>
              </section>

              <section className={styles.card} aria-labelledby="wallet-note-title">
                <h2 className={styles.cardTitle} id="wallet-note-title">หมายเหตุความปลอดภัย</h2>
                <div className={styles.stack} style={{ marginTop: 12 }}>
                  <p className={styles.footerNote}>ยอดเครดิตและประวัติธุรกรรมถูกดึงจากระบบหลังบ้าน (API) โดยตรง หน้านี้ไม่คำนวณยอดเงินเอง</p>
                  <p className={styles.footerNote}>หากพบยอดไม่ถูกต้อง กรุณารีเฟรช หรือแจ้งทีมซัพพอร์ตพร้อมเวลาและรายการที่เกี่ยวข้อง</p>
                </div>
              </section>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default function WebWalletPage() {
  return (
    <Suspense fallback={<main className={styles.page}><div className={styles.shell}><div className={styles.skeleton} aria-busy="true" /></div></main>}>
      <WebWalletInner />
    </Suspense>
  );
}
