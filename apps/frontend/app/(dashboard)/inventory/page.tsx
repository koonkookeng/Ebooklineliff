'use client';

// SSOT Phase 075 §6 — Inventory stock overview (warehouse ledger table)
// Canonical: apps/frontend/app/(dashboard)/inventory/page.tsx
import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useInventoryWorkspace } from '../../../hooks/useInventoryWorkspace';
import { StockTable } from '../../../components/inventory/BatchStockWorkspace';
import { SovereignFrame } from '../../../components/dashboard/SovereignFrame';
import s from '../../../components/dashboard/dashboard.module.css';

function InventoryInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const [warehouseId, setWarehouseId] = useState(params.get('warehouse') ?? '');
  const { status, error, rows, total, query, setQuery, page, setPage, retry } = useInventoryWorkspace(slug, warehouseId);

  return (
    <SovereignFrame
      kicker="Inventory"
      title="คลังสินค้า"
      subtitle={`จัดการสต็อกและการเคลื่อนไหวสินค้าแบบแยก tenant (${slug}) พร้อมค้นหา SKU และแบ่งหน้า`}
      nav={[
        { href: `/inventory?tenant=${encodeURIComponent(slug)}`, label: 'ภาพรวมสต็อก' },
        { href: `/inventory/batch?tenant=${encodeURIComponent(slug)}`, label: 'Batch Update' },
        { href: `/inventory/labels?tenant=${encodeURIComponent(slug)}`, label: 'พิมพ์ลาเบล' },
      ]}
    >
      <section className={s.panel}>
        <div className={s.panelHeader}>
          <div>
            <h2 className={s.panelTitle}>ค้นหาสต็อก</h2>
            <p className={s.panelSub}>ระบุ Warehouse ID และกรอง SKU</p>
          </div>
          <span className={`${s.badge} ${s.badgeMuted}`}>ทั้งหมด {total} รายการ</span>
        </div>
        <div className={s.panelBody}>
          <div className={s.formGrid}>
            <label className={s.field}>
              <span className={s.label}>Warehouse ID (UUID)</span>
              <input className={s.input} placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} />
            </label>
            <label className={s.field}>
              <span className={s.label}>ค้นหา SKU</span>
              <input className={s.input} placeholder="เช่น BOOK-001" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
          </div>
          <div className={s.actions} style={{ marginTop: 14 }}>
            <button type="button" className={s.btnPrimary} onClick={retry}>ค้นหา</button>
            <span className={s.hint}>สถานะ: {status}</span>
          </div>
          {status === 'ERROR' && error && <div className={s.messageError} role="alert" style={{ marginTop: 14 }}>{error}</div>}
        </div>
      </section>

      <section className={s.panel}>
        <div className={s.panelHeader}>
          <div>
            <h2 className={s.panelTitle}>รายการสต็อก</h2>
            <p className={s.panelSub}>หน้า {page}</p>
          </div>
          <div className={s.actions}>
            <button type="button" className={s.btnSecondary} disabled={page <= 1} onClick={() => setPage(page - 1)}>← ก่อนหน้า</button>
            <button type="button" className={s.btnSecondary} onClick={() => setPage(page + 1)}>ถัดไป →</button>
          </div>
        </div>
        <div className={s.panelBody}>
          <StockTable rows={rows} />
        </div>
      </section>
    </SovereignFrame>
  );
}

export default function InventoryPage() {
  return (
    <Suspense fallback={null}>
      <InventoryInner />
    </Suspense>
  );
}
