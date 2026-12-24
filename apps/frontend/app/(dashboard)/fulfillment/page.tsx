// SSOT Phase 076 §6 — Fulfillment queue dashboard (ledger + booking)
// Canonical: apps/frontend/app/(dashboard)/fulfillment/page.tsx
'use client';

import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useFulfillmentQueue } from '../../../hooks/useFulfillmentQueue';
import { fulfillmentApi } from '../../../lib/fulfillment/fulfillment-client';
import { SovereignFrame } from '../../../components/dashboard/SovereignFrame';
import s from '../../../components/dashboard/dashboard.module.css';

function FulfillmentInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const [warehouseId, setWarehouseId] = useState(params.get('warehouse') ?? '');
  const [courier, setCourier] = useState('FLASH_EXPRESS');
  const [batchIds, setBatchIds] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { status, error, rows, total, filter, setFilter, page, setPage, retry, reload } = useFulfillmentQueue(slug);

  async function book(e: React.FormEvent) {
    e.preventDefault();
    if (!warehouseId) {
      setMsg('ERROR: กรุณากรอก Warehouse ID');
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      const orderIds = batchIds.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
      const res = (await fulfillmentApi(slug).book({ orderIds, courierProvider: courier, warehouseId })) as {
        batchId: string; batchNumber: string; queued: number; failed: Array<{ orderId: string; reason: string }>;
      };
      const drain = (await fulfillmentApi(slug).drain(res.batchId, {
        orderIds, warehouseId, courierProvider: courier,
      })) as { booked: number; failed: Array<{ orderId: string; reason: string }> };
      setMsg(`Batch ${res.batchNumber}: เข้าคิว ${res.queued} • ออกเลข ${drain.booked} ใบ`);
      await reload();
    } catch (err) {
      setMsg(`ERROR: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SovereignFrame
      kicker="Fulfillment"
      title="คิวจัดส่ง"
      subtitle={`ติดตามคิวแพ็ก/จองขนส่ง และออกเลขติดตามแบบ batch สำหรับ tenant ${slug}`}
      nav={[
        { href: `/fulfillment?tenant=${encodeURIComponent(slug)}`, label: 'คิวจัดส่ง' },
        { href: `/fulfillment/print?tenant=${encodeURIComponent(slug)}`, label: 'พิมพ์ลาเบล 100x150' },
      ]}
    >
      <div className={s.kpiGrid} style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))' }}>
        <div className={s.kpiCard}><span className={s.kpiLabel}>รายการในคิว</span><div className={s.kpiValue}>{total.toLocaleString('th-TH')}</div></div>
        <div className={s.kpiCard}><span className={s.kpiLabel}>สถานะหน้าจอ</span><div className={s.kpiValue} style={{ fontSize: 20 }}>{status}</div></div>
        <div className={s.kpiCard}><span className={s.kpiLabel}>ขนส่งที่เลือก</span><div className={`${s.kpiValue} ${s.kpiValueGold}`} style={{ fontSize: 20 }}>{courier.replace('_', ' ')}</div></div>
      </div>

      <div className={s.split}>
        <section className={s.panel}>
          <div className={s.panelHeader}>
            <div>
              <h2 className={s.panelTitle}>Batch Courier Booking</h2>
              <p className={s.panelSub}>สร้าง batch และ drain คิวเพื่อออกเลขติดตาม</p>
            </div>
          </div>
          <div className={s.panelBody}>
            <form onSubmit={book} className={s.form}>
              <label className={s.field}>
                <span className={s.label}>Warehouse ID (UUID)</span>
                <input className={s.input} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} />
              </label>
              <label className={s.field}>
                <span className={s.label}>ผู้ให้บริการขนส่ง</span>
                <select className={s.select} value={courier} onChange={(e) => setCourier(e.target.value)}>
                  <option value="FLASH_EXPRESS">Flash Express</option>
                  <option value="KEX_EXPRESS">KEX Express</option>
                  <option value="JT_EXPRESS">J&T Express</option>
                  <option value="THAILAND_POST">Thailand Post</option>
                  <option value="CUSTOM_FLEET">Custom Fleet</option>
                </select>
              </label>
              <label className={s.field}>
                <span className={s.label}>Order IDs</span>
                <textarea className={s.textarea} placeholder="order-id-1, order-id-2" value={batchIds} onChange={(e) => setBatchIds(e.target.value)} required />
              </label>
              <div className={s.actions}>
                <button type="submit" className={s.btnPrimary} disabled={busy}>{busy ? 'กำลังจองเลข…' : 'จองเลขและออก tracking'}</button>
              </div>
            </form>
            {msg && <div className={msg.startsWith('ERROR') ? s.messageError : s.messageOk} role={msg.startsWith('ERROR') ? 'alert' : 'status'} style={{ marginTop: 14 }}>{msg.replace(/^ERROR:\s*/, '')}</div>}
          </div>
        </section>

        <section className={s.panel}>
          <div className={s.panelHeader}>
            <div>
              <h2 className={s.panelTitle}>ตัวกรองคิว</h2>
              <p className={s.panelSub}>ค้นหาตามสถานะ fulfillment</p>
            </div>
          </div>
          <div className={s.panelBody}>
            <div className={s.form}>
              <label className={s.field}>
                <span className={s.label}>สถานะ</span>
                <input className={s.input} placeholder="เช่น BOOKED / SHIPPED" value={filter} onChange={(e) => setFilter(e.target.value)} />
              </label>
              <div className={s.actions}>
                <button type="button" className={s.btnSecondary} onClick={retry}>ค้นหา</button>
                <button type="button" className={s.btnGhost} onClick={() => void reload()}>รีเฟรช</button>
              </div>
              {status === 'ERROR' && error && <div className={s.messageError} role="alert">{error}</div>}
            </div>
          </div>
        </section>
      </div>

      <section className={s.panel}>
        <div className={s.panelHeader}>
          <div>
            <h2 className={s.panelTitle}>รายการคิวล่าสุด</h2>
            <p className={s.panelSub}>หน้า {page} · แสดงสูงสุด 100 รายการต่อหน้า</p>
          </div>
          <div className={s.actions}>
            <button type="button" className={s.btnSecondary} disabled={page <= 1} onClick={() => setPage(page - 1)}>← ก่อนหน้า</button>
            <button type="button" className={s.btnSecondary} onClick={() => setPage(page + 1)}>ถัดไป →</button>
          </div>
        </div>
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead>
              <tr><th>Order</th><th>ขนส่ง</th><th>Tracking</th><th>สถานะ</th></tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr className={s.emptyRow}><td colSpan={4}>ยังไม่มีรายการในคิว</td></tr>
              ) : rows.slice(0, 100).map((r) => (
                <tr key={r.orderId}>
                  <td style={{ color: '#e8eef7' }}>{r.orderNumber}</td>
                  <td>{r.courierProvider}</td>
                  <td className={s.mono}>{r.trackingNumber ?? '-'}</td>
                  <td><span className={`${s.badge} ${r.status === 'DELIVERED' ? s.badgeOk : r.status === 'RETURNED' ? s.badgeDanger : s.badgeWarn}`}>{r.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </SovereignFrame>
  );
}

export default function FulfillmentPage() {
  return (
    <Suspense fallback={null}>
      <FulfillmentInner />
    </Suspense>
  );
}
