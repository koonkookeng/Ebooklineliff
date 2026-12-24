// SSOT Phase 086 Task 6 — Seller payout studio (5-state + SSE revalidate)
// Canonical: apps/frontend/app/(dashboard)/seller/payout/page.tsx
'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { PayoutRequestForm } from '../../../../components/payout/PayoutRequestForm';
import { payoutApi } from '../../../../lib/payout/payout-client';
import { financeApi } from '../../../../lib/finance/finance-client';
import { SovereignFrame } from '../../../../components/dashboard/SovereignFrame';
import s from '../../../../components/dashboard/dashboard.module.css';

type UiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

function SellerPayoutInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const [ui, setUi] = useState<UiState>('LIFF_INIT');
  const [balance, setBalance] = useState(0);
  const [kycVerified, setKycVerified] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [overview, kyc] = await Promise.all([
        financeApi(slug).overview(),
        fetch(`/api/v1/kyc/status?tenant=${encodeURIComponent(slug)}`).then((r) => r.json() as Promise<{ kycStatus: string }>).catch(() => ({ kycStatus: 'UNKNOWN' })),
      ]);
      setBalance(overview.withdrawableBalance);
      setKycVerified(kyc.kycStatus === 'VERIFIED');
      setUi('IDLE');
    } catch (e) {
      setError((e as Error).message);
      setUi('ERROR');
    }
  }, [slug]);

  useEffect(() => {
    void load();
    let es: EventSource | null = null;
    try {
      es = new EventSource(payoutApi(slug).financeStreamUrl());
      es.onmessage = (ev) => {
        try {
          const data = JSON.parse(ev.data) as { withdrawableBalance?: number };
          if (typeof data.withdrawableBalance === 'number') setBalance(data.withdrawableBalance);
        } catch {
          // Malformed frame — next poll covers it.
        }
      };
    } catch {
      // SSE unsupported — focus revalidation covers it.
    }
    const onFocus = () => void load();
    window.addEventListener('focus', onFocus);
    return () => {
      es?.close();
      window.removeEventListener('focus', onFocus);
    };
  }, [load, slug]);

  async function submit(amount: number) {
    setUi('LOADING');
    setError(null);
    try {
      const res = await payoutApi(slug).request(amount, '00000000-0000-0000-0000-000000000000');
      setNotice(`ขอถอน ${res.grossAmount} บาท — หักภาษี ${res.taxAmount} รับสุทธิ ${res.netAmount} (${res.status})`);
      setUi('SUCCESS');
      await load();
    } catch (e) {
      setError((e as Error).message);
      setUi('ERROR');
      throw e;
    }
  }

  return (
    <SovereignFrame
      kicker="Seller Payout"
      title="ถอนเงินรายได้"
      subtitle="ส่งคำขอถอนเงินพร้อมตรวจสถานะ KYC และยอดที่ถอนได้แบบเรียลไทม์"
      nav={[
        { href: `/seller/finance?tenant=${encodeURIComponent(slug)}`, label: 'ภาพรวมการเงิน' },
        { href: `/seller/payout?tenant=${encodeURIComponent(slug)}`, label: 'ถอนเงิน' },
      ]}
    >
      <div className={s.kpiGrid} style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))' }}>
        <div className={s.kpiCard}><span className={s.kpiLabel}>ยอดถอนได้</span><div className={`${s.kpiValue} ${s.kpiValueEmerald}`}>฿{balance.toLocaleString('th-TH', { minimumFractionDigits: 2 })}</div></div>
        <div className={s.kpiCard}><span className={s.kpiLabel}>สถานะ KYC</span><div className={s.kpiValue} style={{ fontSize: 20 }}>{kycVerified ? 'ยืนยันแล้ว' : 'รอตรวจสอบ'}</div><div className={s.kpiMeta}>{kycVerified ? <span className={`${s.badge} ${s.badgeOk}`}>VERIFIED</span> : <span className={`${s.badge} ${s.badgeWarn}`}>PENDING</span>}</div></div>
        <div className={s.kpiCard}><span className={s.kpiLabel}>สถานะคำขอ</span><div className={s.kpiValue} style={{ fontSize: 20 }}>{ui}</div></div>
      </div>

      {ui === 'LIFF_INIT' && <div className={s.panel}><div className={s.panelBody}><p className={s.hint}>กำลังโหลดห้องถอนเงิน…</p></div></div>}
      {ui === 'LOADING' && <div className={s.messageInfo} role="status">กำลังประมวลผลธุรกรรมทางการเงินกับธนาคาร…</div>}
      {notice && <div className={s.messageOk} role="status">{notice}</div>}
      {error && (
        <div className={s.messageError} role="alert">
          {error} <button type="button" className={s.bannerRetry} onClick={() => void load()} style={{ marginLeft: 8 }}>ลองใหม่</button>
        </div>
      )}

      {ui !== 'LIFF_INIT' && ui !== 'LOADING' && (
        <section className={s.panel}>
          <div className={s.panelHeader}>
            <div>
              <h2 className={s.panelTitle}>แบบฟอร์มถอนเงิน</h2>
              <p className={s.panelSub}>ตรวจยอดและยืนยันการถอน</p>
            </div>
          </div>
          <div className={s.panelBody}>
            <PayoutRequestForm availableBalance={balance} kycVerified={kycVerified} onRequestSubmit={submit} />
          </div>
        </section>
      )}
    </SovereignFrame>
  );
}

export default function SellerPayoutPage() {
  return (
    <Suspense fallback={null}>
      <SellerPayoutInner />
    </Suspense>
  );
}
