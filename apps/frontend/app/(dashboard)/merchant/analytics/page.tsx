'use client';

// SSOT Phase 073 Task 5 — Analytics explorer (tenant-isolated rows + bars)
// Canonical: apps/frontend/app/(dashboard)/merchant/analytics/page.tsx
import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { merchantApi, type AnalyticsRow } from '../../../../lib/dashboard/dashboard-client';
import s from '../../../../components/dashboard/dashboard.module.css';

function AnalyticsInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const [rows, setRows] = useState<AnalyticsRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    setBusy(true);
    setMsg(null);
    try {
      const to = new Date();
      const from = new Date(Date.now() - 90 * 86400000);
      const data = await merchantApi(slug).analytics(from.toISOString(), to.toISOString());
      setRows(data.rows);
    } catch (err) {
      setMsg(`ERROR: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  const max = Math.max(1, ...rows.map((r) => Number(r.totalGmv || 0)));
  const totalGmv = rows.reduce((sum, r) => sum + Number(r.totalGmv || 0), 0);
  const totalOrders = rows.reduce((sum, r) => sum + Number(r.totalOrders || 0), 0);

  return (
    <div className={s.page}>
      <div className={s.pageHeader}>
        <div className={s.pageHeaderText}>
          <span className={s.kicker}>Analytics</span>
          <h1 className={s.title}>วิเคราะห์ยอดขาย</h1>
          <p className={s.subtitle}>ดูภาพรวม GMV ออเดอร์ และการเติบโตแบบรายวันในช่วง 90 วัน เพื่อประเมินประสิทธิภาพสินค้าและแคมเปญ</p>
        </div>
        <div className={s.headerActions}>
          <button type="button" className={s.btnPrimary} onClick={() => void load()} disabled={busy}>
            {busy ? 'กำลังโหลด…' : 'โหลดข้อมูล 90 วัน'}
          </button>
        </div>
      </div>

      <div className={s.kpiGrid}>
        <div className={s.kpiCard}>
          <span className={s.kpiLabel}>GMV รวม (ช่วงที่โหลด)</span>
          <div className={`${s.kpiValue} ${s.kpiValueEmerald}`}>฿{totalGmv.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
        </div>
        <div className={s.kpiCard}>
          <span className={s.kpiLabel}>ออเดอร์รวม</span>
          <div className={s.kpiValue}>{totalOrders.toLocaleString('th-TH')}</div>
        </div>
        <div className={s.kpiCard}>
          <span className={s.kpiLabel}>จำนวนวันข้อมูล</span>
          <div className={s.kpiValue}>{rows.length}</div>
        </div>
        <div className={s.kpiCard}>
          <span className={s.kpiLabel}>Tenant</span>
          <div className={s.kpiValue} style={{ fontSize: 18 }}>{slug}</div>
        </div>
      </div>

      {msg && <div className={s.messageError} role="alert">{msg.replace(/^ERROR:\s*/, '')}</div>}

      <section className={s.panel}>
        <div className={s.panelHeader}>
          <div>
            <h2 className={s.panelTitle}>แนวโน้ม GMV</h2>
            <p className={s.panelSub}>กราฟแท่งรายวันจากข้อมูลที่โหลด</p>
          </div>
        </div>
        <div className={s.panelBody}>
          {rows.length === 0 ? (
            <p className={s.hint}>กด “โหลดข้อมูล 90 วัน” เพื่อแสดงกราฟและตารางวิเคราะห์</p>
          ) : (
            <div className={s.bars} aria-label="กราฟ GMV รายวัน">
              {rows.map((r) => {
                const v = Number(r.totalGmv || 0);
                const pct = Math.max(2, Math.round((v / max) * 100));
                return (
                  <div key={r.recordDate} className={s.barCol} title={`${r.recordDate.slice(0, 10)}: ฿${v.toLocaleString('th-TH')}`}>
                    <div className={s.barFill} style={{ height: `${pct}%` }} />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section className={s.panel}>
        <div className={s.panelHeader}>
          <div>
            <h2 className={s.panelTitle}>ตารางรายวัน</h2>
            <p className={s.panelSub}>แยกตามประเภทสินค้าและนักเรียนใหม่</p>
          </div>
        </div>
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead>
              <tr><th>วันที่</th><th>GMV</th><th>ออเดอร์</th><th>E-Book</th><th>คอร์ส</th><th>หนังสือเล่ม</th><th>นร.ใหม่</th></tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr className={s.emptyRow}><td colSpan={7}>ยังไม่มีข้อมูล — กดโหลดข้อมูลเพื่อเริ่มวิเคราะห์</td></tr>
              ) : rows.map((r) => (
                <tr key={r.recordDate}>
                  <td>{r.recordDate.slice(0, 10)}</td>
                  <td style={{ color: '#e8eef7', fontWeight: 600 }}>฿{Number(r.totalGmv || 0).toLocaleString('th-TH', { minimumFractionDigits: 2 })}</td>
                  <td>{r.totalOrders}</td>
                  <td>{r.ebookSalesCount}</td>
                  <td>{r.courseSalesCount}</td>
                  <td>{r.physicalSalesCount}</td>
                  <td>{r.newStudentsCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

export default function MerchantAnalyticsPage() {
  return (
    <Suspense fallback={null}>
      <AnalyticsInner />
    </Suspense>
  );
}
