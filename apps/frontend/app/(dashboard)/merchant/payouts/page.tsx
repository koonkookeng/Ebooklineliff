'use client';

// SSOT Phase 073 BDD-3 — Payout console (3% e-Withholding live preview)
// Canonical: apps/frontend/app/(dashboard)/merchant/payouts/page.tsx
import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { netPayoutFor } from '@repo/shared';
import { merchantApi } from '../../../../lib/dashboard/dashboard-client';
import s from '../../../../components/dashboard/dashboard.module.css';

function PayoutsInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const [amount, setAmount] = useState('50000');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const preview = netPayoutFor(Number(amount) || 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await merchantApi(slug).payout({
        requestedAmount: Number(amount),
        bankAccountId: '00000000-0000-0000-0000-000000000000',
      });
      setMsg(`สร้างคำขอ ${res.payoutId} สำเร็จ — รับสุทธิ ฿${res.netAmount}`);
    } catch (err) {
      setMsg(`ERROR: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={s.page}>
      <div className={s.pageHeader}>
        <div className={s.pageHeaderText}>
          <span className={s.kicker}>Payout Console</span>
          <h1 className={s.title}>เบิกถอนเงิน</h1>
          <p className={s.subtitle}>คำนวณภาษีหัก ณ ที่จ่าย 3% และค่าธรรมเนียมแบบเรียลไทม์ก่อนส่งคำขอ เพื่อให้ยอดสุทธิชัดเจนและตรวจสอบย้อนหลังได้</p>
        </div>
      </div>

      <div className={s.split}>
        <section className={s.panel}>
          <div className={s.panelHeader}>
            <div>
              <h2 className={s.panelTitle}>ส่งคำขอถอนเงิน</h2>
              <p className={s.panelSub}>ขั้นต่ำ 1,000 บาท</p>
            </div>
            <span className={`${s.badge} ${s.badgeInfo}`}>e-Withholding 3%</span>
          </div>
          <div className={s.panelBody}>
            <form onSubmit={submit} className={s.form}>
              <label className={s.field}>
                <span className={s.label}>ยอดที่ต้องการถอน (บาท)</span>
                <input className={s.input} placeholder="50000" type="number" min={1000} value={amount} onChange={(e) => setAmount(e.target.value)} required />
                <span className={s.hint}>ระบบจะคำนวณยอดสุทธิให้อัตโนมัติก่อนยืนยัน</span>
              </label>

              <div className={s.kpiGrid} style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))' }}>
                <div className={s.kpiCard}>
                  <span className={s.kpiLabel}>ยอดขอถอน</span>
                  <div className={s.kpiValue} style={{ fontSize: 22 }}>฿{(Number(amount) || 0).toLocaleString('th-TH', { minimumFractionDigits: 2 })}</div>
                </div>
                <div className={s.kpiCard}>
                  <span className={s.kpiLabel}>หักภาษี + ค่าธรรมเนียม</span>
                  <div className={s.kpiValue} style={{ fontSize: 22, color: '#fcd34d' }}>฿{(preview.tax + preview.fee).toLocaleString('th-TH', { minimumFractionDigits: 2 })}</div>
                  <div className={s.kpiMeta}>ภาษี ฿{preview.tax.toFixed(2)} · ค่าธรรมเนียม ฿{preview.fee.toFixed(2)}</div>
                </div>
                <div className={s.kpiCard}>
                  <span className={s.kpiLabel}>รับสุทธิ</span>
                  <div className={`${s.kpiValue} ${s.kpiValueEmerald}`} style={{ fontSize: 22 }}>฿{preview.net.toLocaleString('th-TH', { minimumFractionDigits: 2 })}</div>
                </div>
              </div>

              <div className={s.actions}>
                <button type="submit" className={s.btnPrimary} disabled={busy}>{busy ? 'กำลังส่งคำขอ…' : 'ยืนยันขอเบิกถอน'}</button>
              </div>
            </form>
            {msg && <div className={msg.startsWith('ERROR') ? s.messageError : s.messageOk} role={msg.startsWith('ERROR') ? 'alert' : 'status'}>{msg.replace(/^ERROR:\s*/, '')}</div>}
          </div>
        </section>

        <section className={s.panel}>
          <div className={s.panelHeader}>
            <div>
              <h2 className={s.panelTitle}>ความโปร่งใสทางการเงิน</h2>
              <p className={s.panelSub}>ข้อมูลสำคัญก่อนยืนยัน</p>
            </div>
          </div>
          <div className={s.panelBody}>
            <ul className={s.noteList}>
              <li className={s.noteItem}><span className={`${s.noteDot} ${s.noteDotGreen}`} aria-hidden="true" /><div><strong style={{color:'#e8eef7'}}>คำนวณแบบ real-time</strong><div>ยอดสุทธิที่เห็นคือยอดคำนวณจากกติกาปัจจุบัน</div></div></li>
              <li className={s.noteItem}><span className={`${s.noteDot} ${s.noteDotGold}`} aria-hidden="true" /><div><strong style={{color:'#e8eef7'}}>มีบันทึกตรวจสอบย้อนหลัง</strong><div>คำขอถอนจะถูกบันทึกเป็นรายการอ้างอิงในระบบ</div></div></li>
              <li className={s.noteItem}><span className={`${s.noteDot} ${s.noteDotGreen}`} aria-hidden="true" /><div><strong style={{color:'#e8eef7'}}>ความปลอดภัยบัญชี</strong><div>การโอนจะดำเนินการตามบัญชีที่ผ่านการยืนยันของผู้ขาย</div></div></li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function MerchantPayoutsPage() {
  return (
    <Suspense fallback={null}>
      <PayoutsInner />
    </Suspense>
  );
}
