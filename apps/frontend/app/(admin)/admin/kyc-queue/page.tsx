// SSOT Phase 071 — /admin/kyc-queue (web KYC command center)
// Canonical: apps/frontend/app/(admin)/admin/kyc-queue/page.tsx
'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { SovereignFrame } from '../../../../components/dashboard/SovereignFrame';
import { AdminDataGridPro } from '../../../../presentation/admin-hq/AdminDataGridPro';
import s from '../../../../components/dashboard/dashboard.module.css';

interface QueueRow {
  id: string;
  userId: string;
  fullNameTh: string | null;
  status: string;
  ocrConfidence: number | null;
  createdAt: string;
}

async function adminJson<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, { ...init, cache: 'no-store' });
  const body = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error((body as { error?: string }).error ?? `HTTP ${r.status}`);
  return body as T;
}

function AdminKycInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const [rows, setRows] = useState<QueueRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await adminJson<QueueRow[]>(`/api/v1/admin/kyc/queue?tenant=${encodeURIComponent(slug)}`);
      setRows(data);
    } catch (e) {
      setMsg(`ERROR: ${(e as Error).message}`);
    }
  }, [slug]);

  useEffect(() => { void load(); }, [load]);

  async function decide(kycId: string, status: 'VERIFIED' | 'REJECTED' | 'ACTION_REQUIRED') {
    setBusyId(kycId);
    setMsg(null);
    try {
      const reason = status === 'REJECTED' ? window.prompt('เหตุผลปฏิเสธ (PDPA-actionable)') ?? '' : '';
      await adminJson(`/api/v1/admin/kyc/decide?tenant=${encodeURIComponent(slug)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kycId, status, rejectionReason: reason || undefined }),
      });
      setMsg(`อัปเดต ${kycId} → ${status}`);
      await load();
    } catch (e) {
      setMsg(`ERROR: ${(e as Error).message}`);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <SovereignFrame
      kicker="Admin Operations"
      title="คิวตรวจ e-KYC"
      subtitle="ตรวจสอบคำขอ KYC ที่รออนุมัติ พร้อมตัดสินใจอย่างโปร่งใสและตรวจสอบย้อนหลังได้"
      nav={[
        { href: `/admin/kyc-queue?tenant=${encodeURIComponent(slug)}`, label: 'คิว KYC' },
        { href: `/admin/users?tenant=${encodeURIComponent(slug)}`, label: 'ผู้ใช้' },
        { href: `/admin/reconciliation?tenant=${encodeURIComponent(slug)}`, label: 'กระทบยอด' },
      ]}
      actions={<button type="button" className={s.btnSecondary} onClick={() => void load()}>รีเฟรชคิว</button>}
    >
      <div className={s.kpiGrid} style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr))' }}>
        <div className={s.kpiCard}><span className={s.kpiLabel}>รอตรวจ</span><div className={`${s.kpiValue} ${s.kpiValueGold}`}>{rows.length}</div></div>
        <div className={s.kpiCard}><span className={s.kpiLabel}>Tenant</span><div className={s.kpiValue} style={{ fontSize: 20 }}>{slug}</div></div>
        <div className={s.kpiCard}><span className={s.kpiLabel}>นโยบาย</span><div className={s.kpiValue} style={{ fontSize: 18 }}>PDPA-aware</div></div>
      </div>

      {msg && <div className={msg.startsWith('ERROR') ? s.messageError : s.messageOk} role={msg.startsWith('ERROR') ? 'alert' : 'status'}>{msg.replace(/^ERROR:\s*/, '')}</div>}

      <section className={s.panel}>
        <div className={s.panelHeader}>
          <div>
            <h2 className={s.panelTitle}>รายการรอตรวจสอบ</h2>
            <p className={s.panelSub}>อนุมัติ ขอข้อมูลเพิ่ม หรือปฏิเสธพร้อมเหตุผล</p>
          </div>
        </div>
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead><tr><th>ผู้ใช้</th><th>ชื่อ</th><th>สถานะ</th><th>OCR</th><th>สร้างเมื่อ</th><th>การดำเนินการ</th></tr></thead>
            <tbody>
              {rows.length === 0 ? (
                <tr className={s.emptyRow}><td colSpan={6}>ไม่มีคิวรอตรวจ</td></tr>
              ) : rows.map((r) => (
                <tr key={r.id}>
                  <td className={s.mono}>{r.userId}</td>
                  <td style={{ color: '#e8eef7' }}>{r.fullNameTh ?? '-'}</td>
                  <td><span className={`${s.badge} ${s.badgeWarn}`}>{r.status}</span></td>
                  <td>{r.ocrConfidence ?? '-'}</td>
                  <td>{new Date(r.createdAt).toLocaleString('th-TH')}</td>
                  <td>
                    <div className={s.actions}>
                      <button type="button" className={s.btnSecondary} disabled={busyId === r.id} onClick={() => void decide(r.id, 'VERIFIED')}>อนุมัติ</button>
                      <button type="button" className={s.btnGhost} disabled={busyId === r.id} onClick={() => void decide(r.id, 'ACTION_REQUIRED')}>ขอข้อมูลเพิ่ม</button>
                      <button type="button" className={s.btnGhost} disabled={busyId === r.id} onClick={() => void decide(r.id, 'REJECTED')} style={{ color: '#fca5a5' }}>ปฏิเสธ</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={s.panel}>
        <div className={s.panelHeader}>
          <div>
            <h2 className={s.panelTitle}>Virtualized DataGridPro (60fps)</h2>
            <p className={s.panelSub}>Row virtualization · PDPA field masking default · cursor pagination</p>
          </div>
        </div>
        <div className={s.panelBody}>
          <AdminDataGridPro<QueueRow>
            rows={rows}
            getRowKey={(row) => row.id}
            ariaLabel="KYC queue virtualized grid"
            emptyLabel="ไม่มีคิวรอตรวจ"
            columns={[
              { key: 'userId', header: 'ผู้ใช้', width: 140, mask: 'generic' },
              { key: 'fullNameTh', header: 'ชื่อ (Masked)', width: 180, mask: 'name' },
              { key: 'status', header: 'สถานะ', width: 140 },
              { key: 'ocrConfidence', header: 'OCR', width: 100 },
              { key: 'createdAt', header: 'สร้างเมื่อ', width: 200 },
            ]}
          />
        </div>
      </section>
    </SovereignFrame>
  );
}

export default function AdminKycPage() {
  return (
    <Suspense fallback={null}>
      <AdminKycInner />
    </Suspense>
  );
}
