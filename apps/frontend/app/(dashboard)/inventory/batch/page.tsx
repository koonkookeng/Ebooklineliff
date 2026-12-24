'use client';

// SSOT Phase 075 BDD-2 — Batch stock workspace page
// Canonical: apps/frontend/app/(dashboard)/inventory/batch/page.tsx
import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { BatchStockWorkspace } from '../../../../components/inventory/BatchStockWorkspace';
import { SovereignFrame } from '../../../../components/dashboard/SovereignFrame';
import s from '../../../../components/dashboard/dashboard.module.css';

function BatchInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const [warehouseId, setWarehouseId] = useState(params.get('warehouse') ?? '');
  const [userId, setUserId] = useState('');

  return (
    <SovereignFrame
      kicker="Inventory"
      title="Batch Stock Update"
      subtitle="ปรับสต็อกหลายรายการพร้อมบันทึกการเคลื่อนไหว (movement) เพื่อความถูกต้องของคลัง"
      nav={[
        { href: `/inventory?tenant=${encodeURIComponent(slug)}`, label: 'ภาพรวมสต็อก' },
        { href: `/inventory/batch?tenant=${encodeURIComponent(slug)}`, label: 'Batch Update' },
        { href: `/inventory/labels?tenant=${encodeURIComponent(slug)}`, label: 'พิมพ์ลาเบล' },
      ]}
    >
      {(!warehouseId || !userId) ? (
        <section className={s.panel}>
          <div className={s.panelHeader}>
            <div>
              <h2 className={s.panelTitle}>ระบุข้อมูลก่อนเริ่มงาน</h2>
              <p className={s.panelSub}>ต้องมี Warehouse ID และ User ID เพื่อบันทึก movement</p>
            </div>
          </div>
          <div className={s.panelBody}>
            <div className={s.formGrid}>
              <label className={s.field}>
                <span className={s.label}>Warehouse ID (UUID)</span>
                <input className={s.input} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} />
              </label>
              <label className={s.field}>
                <span className={s.label}>User ID (UUID)</span>
                <input className={s.input} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" value={userId} onChange={(e) => setUserId(e.target.value)} />
              </label>
            </div>
            <p className={s.hint} style={{ marginTop: 12 }}>เมื่อกรอกครบ ระบบจะแสดงเครื่องมือ Batch Stock ด้านล่าง</p>
          </div>
        </section>
      ) : (
        <section className={s.panel}>
          <div className={s.panelHeader}>
            <div>
              <h2 className={s.panelTitle}>Batch Workspace</h2>
              <p className={s.panelSub}>Warehouse: <span className={s.mono}>{warehouseId}</span></p>
            </div>
            <span className={`${s.badge} ${s.badgeOk}`}>พร้อมใช้งาน</span>
          </div>
          <div className={s.panelBody}>
            <BatchStockWorkspace slug={slug} warehouseId={warehouseId} userId={userId} />
          </div>
        </section>
      )}
    </SovereignFrame>
  );
}

export default function InventoryBatchPage() {
  return (
    <Suspense fallback={null}>
      <BatchInner />
    </Suspense>
  );
}
