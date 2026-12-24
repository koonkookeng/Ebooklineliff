// SSOT Phase 091 §5.5 — Creator Payout Center (5-state, 3% WHT preview)
// Canonical: apps/frontend/app/(creator)/payout-center/page.tsx
'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { PayoutRequestForm } from '../../../components/payout/PayoutRequestForm';
import { clearingApi, type SellerBalanceView, type PayoutResultView } from '../../../lib/clearing/clearing-client';
import { SovereignFrame } from '../../../components/dashboard/SovereignFrame';
import s from '../../../components/dashboard/dashboard.module.css';

type PageState = 'FIN_INIT' | 'IDLE' | 'LOADING' | 'SETTLED' | 'ERROR';

const EMPTY: SellerBalanceView = { releasedNet: 0, openPayouts: 0, completedPayouts: 0, available: 0 };

function formatThb(value: number): string {
  return `฿${value.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function PayoutCenterInner() {
  const params = useSearchParams();
  const tenant = params.get('tenant') ?? 'default';
  const sellerId = params.get('sellerId') ?? '00000000-0000-0000-0000-000000000000';
  const [state, setState] = useState<PageState>('FIN_INIT');
  const [balance, setBalance] = useState<SellerBalanceView>(EMPTY);
  const [last, setLast] = useState<PayoutResultView | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState((prev) => (prev === 'FIN_INIT' || prev === 'ERROR' ? 'LOADING' : prev));
    try {
      setBalance(await clearingApi(tenant).sellerBalance());
      setState((prev) => (prev === 'LOADING' ? 'IDLE' : prev));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'โหลดยอดไม่สำเร็จ');
      setState('ERROR');
    }
  }, [tenant]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(amount: number): Promise<void> {
    try {
      const out = await clearingApi(tenant).requestPayout({
        sellerId,
        requestedAmount: amount,
        bankAccountId: '00000000-0000-0000-0000-000000000000',
      });
      setLast(out);
      setState('SETTLED');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'ถอนเงินไม่สำเร็จ');
      setState('ERROR');
      throw e;
    }
  }

  return (
    <SovereignFrame
      kicker="Creator Finance"
      title="Creator Payout Center"
      subtitle="ศูนย์รวมรายได้และการถอนเงินสำหรับครีเอเตอร์ พร้อมสรุปยอดสุทธิและภาษีหัก ณ ที่จ่าย"
      nav={[
        { href: `/payout-center?tenant=${encodeURIComponent(tenant)}&sellerId=${encodeURIComponent(sellerId)}`, label: 'ถอนเงิน' },
        { href: `/seller/finance?tenant=${encodeURIComponent(tenant)}`, label: 'การเงินผู้ขาย' },
        { href: `/seller/payout?tenant=${encodeURIComponent(tenant)}`, label: 'ประวัติถอน' },
        { href: `/merchant`, label: 'Merchant' },
      ]}
    >
      {state === 'FIN_INIT' || state === 'LOADING' ? (
        <div className={s.panel}><div className={s.panelBody}><p className={s.hint}>กำลังโหลดศูนย์รับรายได้…</p></div></div>
      ) : (
        <>
          <div className={s.kpiGrid}>
            <div className={s.kpiCard}><span className={s.kpiLabel}>ยอดสะสมสุทธิ</span><div className={`${s.kpiValue} ${s.kpiValueEmerald}`}>{formatThb(balance.releasedNet)}</div></div>
            <div className={s.kpiCard}><span className={s.kpiLabel}>รอดำเนินการ</span><div className={`${s.kpiValue} ${s.kpiValueGold}`}>{formatThb(balance.openPayouts)}</div></div>
            <div className={s.kpiCard}><span className={s.kpiLabel}>ถอนได้ตอนนี้</span><div className={s.kpiValue}>{formatThb(balance.available)}</div></div>
            <div className={s.kpiCard}><span className={s.kpiLabel}>ยอดถอนสำเร็จ</span><div className={s.kpiValue} style={{ fontSize: 22 }}>{formatThb(balance.completedPayouts)}</div></div>
          </div>

          {state === 'SETTLED' && last && (
            <div className={s.messageOk} role="status" data-testid="payout-settled">
              ตัดจ่าย {formatThb(last.netPayoutAmount)} แล้ว (หักภาษี {formatThb(last.taxAmount)}) · ref {last.payoutId.slice(0, 8)}
              {last.taxCertificateUrl && <a href={last.taxCertificateUrl} style={{ marginLeft: 10, color: '#86efac', fontWeight: 700 }}>ดาวน์โหลด 50 ทวิ</a>}
            </div>
          )}
          {state === 'ERROR' && (
            <div className={s.messageError} role="alert">
              {error ?? 'เกิดข้อผิดพลาด'}{' '}
              <button type="button" className={s.bannerRetry} onClick={() => void load()} style={{ marginLeft: 8 }}>ลองใหม่</button>
            </div>
          )}

          <section className={s.panel}>
            <div className={s.panelHeader}>
              <div>
                <h2 className={s.panelTitle}>ส่งคำขอถอนเงิน</h2>
                <p className={s.panelSub}>คำนวณภาษีหัก ณ ที่จ่าย 3% ก่อนยืนยัน</p>
              </div>
            </div>
            <div className={s.panelBody}>
              <PayoutRequestForm availableBalance={balance.available} kycVerified={true} onRequestSubmit={submit} />
            </div>
          </section>
        </>
      )}
    </SovereignFrame>
  );
}

export default function CreatorPayoutCenterPage() {
  return (
    <Suspense fallback={null}>
      <PayoutCenterInner />
    </Suspense>
  );
}
