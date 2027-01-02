'use client';

// SSOT Phase 091 §5.5 — Creator Payout Center using MainTemplate with persistent sidebar.
// Canonical: apps/frontend/app/(creator)/payout-center/page.tsx
import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import MainTemplate from '../../../components/main-template/MainTemplate';
import s from '../../../components/dashboard/dashboard.module.css';
import { PayoutRequestForm } from '../../../components/payout/PayoutRequestForm';
import { clearingApi, type SellerBalanceView, type PayoutResultView } from '../../../lib/clearing/clearing-client';
import { useStepUpAuth } from '../../../application/client-pwa/use-step-up-auth';
import { StepUpAuthSheet } from '../../../presentation/client-pwa/StepUpAuthSheet';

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
  const [stepUpOpen, setStepUpOpen] = useState(false);
  const stepUp = useStepUpAuth();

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
    if (!stepUp.isVerified) {
      setStepUpOpen(true);
      throw new Error('ต้องผ่าน Step-Up Auth ก่อนส่งคำขอเบิกจ่าย');
    }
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
    <MainTemplate
      title="Creator Payout Center"
      kicker="Creator Finance"
      navItems={[
        { href: '/storefront', label: 'ร้านค้า', hint: 'ดูสินค้าและคอร์สทั้งหมด' },
        { href: '/dashboard', label: 'ดashboard', hint: 'ภาพรวมระบบ' },
        { href: '/merchant', label: 'โมดูลผู้ขาย', hint: 'จัดการร้านค้าและออเดอร์' },
        { href: '/creator', label: 'Creator', hint: 'จัดการคอนเทนต์และคอร์ส' },
        { href: '/admin', label: 'Admin', hint: 'การจัดการระบบ' },
      ]}
    >
      <div className="p-4">
        <h2 className="text-xl font-bold text-gray-800 mb-4">Creator Payout Center</h2>
        <p className="text-gray-600">
          ศูนย์รวมรายได้และการถอนเงินสำหรับครีเอเตอร์ พร้อมสรุปยอดสุทธิและภาษีหัก ณ ที่จ่าย
        </p>
      </div>

      <div className="space-y-4">
        <div className="kpiGrid">
          <div className="kpiCard"><span className="kpiLabel">ยอดสะสมสุทธิ</span><div className={`${s.kpiValue} ${s.kpiValueEmerald}`}>{formatThb(balance.releasedNet)}</div></div>
          <div className="kpiCard"><span className="kpiLabel">รอดำเนินการ</span><div className={`${s.kpiValue} ${s.kpiValueGold}`}>{formatThb(balance.openPayouts)}</div></div>
          <div className="kpiCard"><span className="kpiLabel">ถอนได้ตอนนี้</span><div className={s.kpiValue}>{formatThb(balance.available)}</div></div>
          <div className="kpiCard"><span className="kpiLabel">ยอดถอนสำเร็จ</span><div className={s.kpiValue} style={{ fontSize: 22 }}>{formatThb(balance.completedPayouts)}</div></div>
        </div>

        {state === 'SETTLED' && last && (
          <div className="messageOk" role="status" data-testid="payout-settled">
            ตัดจ่าย {formatThb(last.netPayoutAmount)} แล้ว (หักภาษี {formatThb(last.taxAmount)}) · ref {last.payoutId.slice(0, 8)}
            {last.taxCertificateUrl && <a href={last.taxCertificateUrl} style={{ marginLeft: 10, color: '#86efac', fontWeight: 700 }}>ดาวน์โหลด 50 ทวิ</a>}
          </div>
        )}
        {state === 'ERROR' && (
          <div className="messageError" role="alert">
            {error ?? 'เกิดข้อผิดพลาด'}
            <button type="button" className="bannerRetry" onClick={() => void load()} style={{ marginLeft: 8 }}>ลองใหม่</button>
          </div>
        )}

        <section className="panel">
          <div className="panelHeader">
            <div>
              <h2 className="panelTitle">ส่งคำขอถอนเงิน</h2>
              <p className="panelSub">คำนวณภาษีหัก ณ ที่จ่าย 3% ก่อนยืนยัน</p>
            </div>
          </div>
          <div className="panelBody">
            {!stepUp.isVerified && (
              <div className="messageError" role="status" data-step-up-required="true">
                ต้องยืนยัน Step-Up Auth (X-2FA-Verified) ก่อนเบิกจ่าย{' '}
                <button type="button" className="bannerRetry" onClick={() => setStepUpOpen(true)}>
                  ยืนยันตัวตน
                </button>
              </div>
            )}
            <PayoutRequestForm availableBalance={balance.available} kycVerified={true} onRequestSubmit={submit} />
          </div>
        </section>
      </div>
      <StepUpAuthSheet
        open={stepUpOpen}
        title="ยืนยันตัวตนก่อนเบิกจ่าย"
        onVerified={() => {
          stepUp.markVerified();
          setStepUpOpen(false);
        }}
        onCancel={() => setStepUpOpen(false)}
      />
    </MainTemplate>
  );
}

export default function CreatorPayoutCenterPage() {
  return (
    <Suspense fallback={null}>
      <PayoutCenterInner />
    </Suspense>
  );
}