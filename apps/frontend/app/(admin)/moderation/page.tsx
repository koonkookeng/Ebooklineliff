// SSOT Phase 112 §6.2 — admin moderation studio page (5-state, dep-free)
// Canonical: apps/frontend/app/(admin)/moderation/page.tsx
// - MOD_INIT (skeleton) -> IDLE (queue) -> LOADING (review overlay) ->
//   SUCCESS (toast) / ERROR (banner + retry). Zero new deps.
'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ModerationQueue } from '@/components/moderation/ModerationQueue';
import { moderationApi, type ModerationQueueView } from '@/lib/moderation/moderation-client';
import { SovereignFrame } from '@/components/dashboard/SovereignFrame';
import st from '@/components/dashboard/dashboard.module.css';

type StudioState = 'MOD_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

function ModerationStudioInner() {
  const params = useSearchParams();
  const tenant = params.get('tenant') ?? 'default';
  const [state, setState] = useState<StudioState>('MOD_INIT');
  const [queue, setQueue] = useState<ModerationQueueView>({ items: [], totalCount: 0, quarantinedCount: 0, appealPendingCount: 0 });
  const [statusFilter, setStatusFilter] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (isActive: () => boolean = () => true) => {
    setState((s) => (s === 'MOD_INIT' ? s : 'LOADING'));
    setError(null);
    try {
      const data = await moderationApi(tenant).queue({ status: statusFilter || undefined, page: 1, limit: 20 });
      if (!isActive()) return;
      setQueue(data);
      setState('IDLE');
    } catch (e) {
      if (!isActive()) return;
      setError(e instanceof Error ? e.message : 'โหลดคิวไม่สำเร็จ');
      setState('ERROR');
    }
  }, [tenant, statusFilter]);

  useEffect(() => {
    let alive = true;
    void load(() => alive);
    return () => { alive = false; };
  }, [load]);

  async function review(productId: string, approve: boolean, adminNotes: string): Promise<void> {
    setBusy(true);
    setState('LOADING');
    try {
      await moderationApi(tenant).review({ productId, approve, adminNotes });
      setState('SUCCESS');
      await load();
      setState('IDLE');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'บันทึกไม่สำเร็จ');
      setState('ERROR');
    } finally {
      setBusy(false);
    }
  }

  if (state === 'MOD_INIT') return <SovereignFrame kicker="Trust & Safety" title="AI Content Moderation Control Center" subtitle="กำลังโหลดคิวตรวจสอบเนื้อหา…"><div className={st.panel}><div className={st.panelBody}><p className={st.hint}>กำลังโหลดศูนย์ตรวจสอบเนื้อหา…</p></div></div></SovereignFrame>;

  return (
    <SovereignFrame
      kicker="Trust & Safety"
      title="AI Content Moderation Control Center"
      subtitle="ตรวจสอบคอนเทนต์ที่ถูกกักกันหรือแจ้งเตือน จัดการอุทธรณ์ และบันทึกการตัดสินใจอย่างโปร่งใส"
      nav={[
        { href: `/moderation?tenant=${encodeURIComponent(tenant)}`, label: 'Moderation' },
        { href: `/notifications?tenant=${encodeURIComponent(tenant)}`, label: 'แจ้งเตือน' },
        { href: `/admin/users`, label: 'ผู้ใช้' },
        { href: `/dashboard/audit-logs?tenant=${encodeURIComponent(tenant)}`, label: 'Audit Logs' },
      ]}
      actions={<button type="button" className={st.btnSecondary} onClick={() => void load()}>รีเฟรชคิว</button>}
    >
      <div className={st.kpiGrid} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
        <div className={st.kpiCard}><span className={st.kpiLabel}>ทั้งหมด</span><div className={st.kpiValue}>{queue.totalCount}</div></div>
        <div className={st.kpiCard}><span className={st.kpiLabel}>กักกัน</span><div className={`${st.kpiValue} ${st.kpiValueGold}`}>{queue.quarantinedCount}</div></div>
        <div className={st.kpiCard}><span className={st.kpiLabel}>รออุทธรณ์</span><div className={st.kpiValue} style={{ color: '#fca5a5' }}>{queue.appealPendingCount}</div></div>
      </div>

      <section className={st.panel}>
        <div className={st.panelHeader}>
          <div><h2 className={st.panelTitle}>คิวตรวจสอบ</h2><p className={st.panelSub}>เลือกสถานะเพื่อกรองรายการ</p></div>
          <label className={st.field} style={{ minWidth: 280 }}>
            <span className={st.label}>กรองสถานะ</span>
            <select className={st.select} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">QUARANTINED + FLAGGED + APPEAL_PENDING</option>
              <option value="QUARANTINED">QUARANTINED</option>
              <option value="FLAGGED_NSFW">FLAGGED_NSFW</option>
              <option value="FLAGGED_COPYRIGHT">FLAGGED_COPYRIGHT</option>
              <option value="FLAGGED_PROFANITY">FLAGGED_PROFANITY</option>
              <option value="APPEAL_PENDING">APPEAL_PENDING</option>
              <option value="PASSED">PASSED</option>
            </select>
          </label>
        </div>
        <div className={st.panelBody}>
          {state === 'ERROR' && <div className={st.messageError} role="alert" style={{ marginBottom: 12 }}>{error ?? 'เกิดข้อผิดพลาด'} <button type="button" className={st.bannerRetry} onClick={() => void load()} style={{ marginLeft: 8 }}>ลองใหม่</button></div>}
          {state === 'LOADING' && <div className={st.messageInfo} style={{ marginBottom: 12 }}>กำลังโหลด…</div>}
          <ModerationQueue items={queue.items} busy={busy} onReview={review} />
        </div>
      </section>
    </SovereignFrame>
  );
}

export default function AdminModerationStudioPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100dvh', background: '#060b16', color: '#93a7bf', display: 'grid', placeItems: 'center' }}>กำลังโหลดศูนย์ตรวจสอบเนื้อหา…</div>}>
      <ModerationStudioInner />
    </Suspense>
  );
}
