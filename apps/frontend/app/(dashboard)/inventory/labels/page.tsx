'use client';

// SSOT Phase 075 Task 6 — Batch thermal label printing (PDF/ZPL/TSPL)
// Canonical: apps/frontend/app/(dashboard)/inventory/labels/page.tsx
import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { inventoryApi } from '../../../../lib/inventory/inventory-client';
import { SovereignFrame } from '../../../../components/dashboard/SovereignFrame';
import s from '../../../../components/dashboard/dashboard.module.css';

function LabelsInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const [orderIds, setOrderIds] = useState('');
  const [format, setFormat] = useState('PDF_A6');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const ids = orderIds.split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
      const res = await inventoryApi(slug).labels({ orderIds: ids, labelFormat: format });
      setMsg(`สร้าง ${res.count} ใบปะหน้า: ${res.objectKey}`);
      window.open(res.downloadUrl, '_blank');
    } catch (err) {
      setMsg(`ERROR: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SovereignFrame
      kicker="Inventory"
      title="พิมพ์ใบปะหน้า (Batch)"
      subtitle="สร้างใบปะหน้าหลายออเดอร์ในครั้งเดียว รองรับ PDF และคำสั่งเครื่องพิมพ์ความร้อน"
      nav={[
        { href: `/inventory?tenant=${encodeURIComponent(slug)}`, label: 'ภาพรวมสต็อก' },
        { href: `/inventory/batch?tenant=${encodeURIComponent(slug)}`, label: 'Batch Update' },
        { href: `/inventory/labels?tenant=${encodeURIComponent(slug)}`, label: 'พิมพ์ลาเบล' },
      ]}
    >
      <section className={s.panel}>
        <div className={s.panelHeader}>
          <div>
            <h2 className={s.panelTitle}>สร้างไฟล์ใบปะหน้า</h2>
            <p className={s.panelSub}>คั่น Order ID ด้วยจุลภาคหรือเว้นบรรทัด</p>
          </div>
          <span className={`${s.badge} ${s.badgeInfo}`}>{format}</span>
        </div>
        <div className={s.panelBody}>
          <form onSubmit={submit} className={s.form}>
            <label className={s.field}>
              <span className={s.label}>Order IDs</span>
              <textarea className={s.textarea} placeholder="order-id-1, order-id-2" value={orderIds} onChange={(e) => setOrderIds(e.target.value)} required />
            </label>
            <label className={s.field} style={{ maxWidth: 320 }}>
              <span className={s.label}>รูปแบบไฟล์</span>
              <select className={s.select} value={format} onChange={(e) => setFormat(e.target.value)}>
                <option value="PDF_A6">PDF A6</option>
                <option value="ZPL_4X6">ZPL 4x6 (Thermal)</option>
                <option value="TSPL_100X150">TSPL 100x150 (Thermal)</option>
              </select>
            </label>
            <div className={s.actions}>
              <button type="submit" className={s.btnPrimary} disabled={busy}>{busy ? 'กำลังสร้าง…' : 'สร้างและเปิดไฟล์'}</button>
            </div>
          </form>
          {msg && <div className={msg.startsWith('ERROR') ? s.messageError : s.messageOk} role={msg.startsWith('ERROR') ? 'alert' : 'status'} style={{ marginTop: 14 }}>{msg.replace(/^ERROR:\s*/, '')}</div>}
        </div>
      </section>
    </SovereignFrame>
  );
}

export default function InventoryLabelsPage() {
  return (
    <Suspense fallback={null}>
      <LabelsInner />
    </Suspense>
  );
}
