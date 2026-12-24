'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { SovereignFrame } from '../../../../components/dashboard/SovereignFrame';
import s from '../../../../components/dashboard/dashboard.module.css';

interface KycRow {
  id: string;
  userId: string;
  status: string;
  fullNameTh?: string | null;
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
  const [rows, setRows] = useState<KycRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await adminJson<KycRow[]>(`/api/v1/admin/kyc/queue?tenant=${encodeURIComponent(slug)}`);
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
      title="ตรวจอนุมัติ e-KYC"
      subtitle="คอนโซลตรวจสอบตัวตนสำหรับทีมปฏิบัติการ พร้อมบันทึกการตัดสินใจที่ตรวจสอบได้"
      nav={[
        { href: `/admin/kyc?tenant=${encodeURIComponent(slug)}`, label: 'KYC Review' },
        { href: `/admin/kyc-queue?tenant=${encodeURIComponent(slug)}`, label: 'คิว KYC' },
        { href: `/admin/users?tenant=${encodeURIComponent(slug)}`, label: 'ผู้ใช้' },
      ]}
      actions={<button type="button" className={s.btnSecondary} onClick={() => void load()}>รีเฟรช</button>}
    >
      {msg && <div className={msg.startsWith('ERROR') ? s.messageError : s.messageOk} role={msg.startsWith('ERROR') ? 'alert' : 'status'}>{msg.replace(/^ERROR:\s*/, '')}</div>}
      <section className={s.panel}>
        <div className={s.panelHeader}>
          <div>
            <h2 className={s.panelTitle}>คิวคำขอ KYC</h2>
            <p className={s.panelSub}>{rows.length} รายการ</p>
          </div>
        </div>
        <div className={s.tableWrap}>
          <table className={s.table}>
            <thead><tr><th>User</th><th>ชื่อ</th><th>สถานะ</th><th>เวลา</th><th>การดำเนินการ</th></tr></thead>
            <tbody>
              {rows.length === 0 ? (
                <tr className={s.emptyRow}><td colSpan={5}>ไม่มีคิวรอตรวจ</td></tr>
              ) : rows.map((r) => (
                <tr key={r.id}>
                  <td className={s.mono}>{r.userId}</td>
                  <td style={{ color: '#e8eef7' }}>{r.fullNameTh ?? '-'}</td>
                  <td><span className={`${s.badge} ${s.badgeWarn}`}>{r.status}</span></td>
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
