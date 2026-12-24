'use client';

// SSOT Phase 073 BDD-1 — Fulfillment label workspace (forward-only flow)
// Canonical: apps/frontend/app/(dashboard)/merchant/orders/page.tsx
import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { merchantApi } from '../../../../lib/dashboard/dashboard-client';
import s from '../../../../components/dashboard/dashboard.module.css';

function OrdersInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    orderId: '', warehouseId: '', status: 'PACKED', courierName: 'Flash', trackingNumber: '',
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await merchantApi(slug).fulfillment(form);
      setMsg(`Fulfillment ${res.fulfillmentId}: ${res.status}`);
    } catch (err) {
      setMsg(`ERROR: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className={s.page}>
      <div className={s.pageHeader}>
        <div className={s.pageHeaderText}>
          <span className={s.kicker}>Fulfillment Operations</span>
          <h1 className={s.title}>พัสดุและใบปะหน้า</h1>
          <p className={s.subtitle}>อัปเดตสถานะการจัดส่งแบบ forward-only เพื่อรักษาความถูกต้องของ fulfillment timeline และลดข้อผิดพลาดตอนส่งมอบ</p>
        </div>
      </div>

      <div className={s.split}>
        <section className={s.panel}>
          <div className={s.panelHeader}>
            <div>
              <h2 className={s.panelTitle}>สร้าง/อัปเดต Fulfillment</h2>
              <p className={s.panelSub}>ระบุ Order และคลังสินค้า จากนั้นเลือกสถานะถัดไป</p>
            </div>
            <span className={`${s.badge} ${s.badgeWarn}`}>Forward-only</span>
          </div>
          <div className={s.panelBody}>
            <form onSubmit={submit} className={s.form}>
              <div className={s.formGrid}>
                <label className={s.field}>
                  <span className={s.label}>Order ID (UUID)</span>
                  <input className={s.input} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" value={form.orderId} onChange={set('orderId')} required />
                </label>
                <label className={s.field}>
                  <span className={s.label}>Warehouse ID (UUID)</span>
                  <input className={s.input} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" value={form.warehouseId} onChange={set('warehouseId')} required />
                </label>
                <label className={s.field}>
                  <span className={s.label}>สถานะการจัดส่ง</span>
                  <select className={s.select} value={form.status} onChange={set('status')}>
                    <option value="PACKED">PACKED — แพ็กแล้ว</option>
                    <option value="SHIPPED">SHIPPED — ส่งออกแล้ว</option>
                    <option value="DELIVERED">DELIVERED — ส่งสำเร็จ</option>
                    <option value="RETURNED">RETURNED — ตีกลับ</option>
                  </select>
                </label>
                <label className={s.field}>
                  <span className={s.label}>ขนส่ง</span>
                  <input className={s.input} placeholder="Flash / KEX / J&T" value={form.courierName} onChange={set('courierName')} />
                </label>
                <label className={`${s.field} ${s.fieldFull}`}>
                  <span className={s.label}>Tracking Number</span>
                  <input className={`${s.input} ${s.mono}`} placeholder="TH1234567890" value={form.trackingNumber} onChange={set('trackingNumber')} />
                </label>
              </div>
              <div className={s.actions}>
                <button type="submit" className={s.btnPrimary} disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึกสถานะจัดส่ง'}</button>
                <span className={s.hint}>Tenant: {slug}</span>
              </div>
            </form>
            {msg && <div className={msg.startsWith('ERROR') ? s.messageError : s.messageOk} role={msg.startsWith('ERROR') ? 'alert' : 'status'}>{msg.replace(/^ERROR:\s*/, '')}</div>}
          </div>
        </section>

        <section className={s.panel}>
          <div className={s.panelHeader}>
            <div>
              <h2 className={s.panelTitle}>กติกาการดำเนินงาน</h2>
              <p className={s.panelSub}>ป้องกันสถานะย้อนกลับและข้อมูลหลุด</p>
            </div>
          </div>
          <div className={s.panelBody}>
            <ul className={s.noteList}>
              <li className={s.noteItem}><span className={`${s.noteDot} ${s.noteDotGreen}`} aria-hidden="true" /><div><strong style={{color:'#e8eef7'}}>ตรวจ Order/Warehouse ID</strong><div>ต้องเป็น UUID ที่ถูกต้องและอยู่ใน tenant เดียวกัน</div></div></li>
              <li className={s.noteItem}><span className={`${s.noteDot} ${s.noteDotGold}`} aria-hidden="true" /><div><strong style={{color:'#e8eef7'}}>สถานะเดินหน้าเท่านั้น</strong><div>ลดความเสี่ยงจากการแก้ย้อนหลังที่กระทบ audit trail</div></div></li>
              <li className={s.noteItem}><span className={`${s.noteDot} ${s.noteDotGreen}`} aria-hidden="true" /><div><strong style={{color:'#e8eef7'}}>ใส่ Tracking เมื่อมี</strong><div>ช่วยให้ลูกค้าติดตามพัสดุได้จากหน้าสถานะคำสั่งซื้อ</div></div></li>
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function MerchantOrdersPage() {
  return (
    <Suspense fallback={null}>
      <OrdersInner />
    </Suspense>
  );
}
