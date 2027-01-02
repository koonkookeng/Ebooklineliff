// SSOT Phase 024 Task 8 — Admin dispatch console (5-state monitor + live preview)
// Canonical: apps/frontend/app/(admin)/notifications/page.tsx
// (legacy src/frontend/app/(admin)/notifications/page.tsx)
// States: MSG_INIT (skeleton) → QUEUED/DISPATCHING (live counts) →
// DELIVERED_SUCCESS / DISPATCH_FAILED (+FALLBACK_SENT) rows. ERROR → retry.
// Phase 171: /notifications is shared by CLIENT / CREATOR / ADMIN; the Phase
// 024 dispatch stats/logs + Flex preview stay ADMIN-only and never fire for
// non-admin personas.
'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { FlexMessagePreview } from '../../../components/flex-builder/FlexMessagePreview';
import { SovereignFrame } from '../../../components/dashboard/SovereignFrame';
import { useTenantShell } from '../../../components/app-shell/TenantShellProvider';
import { NotificationCenterView } from '@repo/notifications';
import type { NotificationPersona } from '@repo/notifications';
import st from '../../../components/dashboard/dashboard.module.css';

type PageState = 'MSG_INIT' | 'LOADING' | 'SUCCESS' | 'ERROR';

interface LogRow {
  id: string;
  messageType: string;
  status: string;
  retryCount: number;
  createdAt: string;
}

const STATUSES = ['QUEUED', 'PROCESSING', 'DELIVERED', 'FAILED', 'FALLBACK_SENT'];

const SAMPLE_TEMPLATE: Record<string, unknown> = {
  type: 'bubble',
  header: { text: '{{shopName}} แจ้งชำระเงินสำเร็จ' },
  body: { text: 'คำสั่งซื้อ {{orderNumber}} จำนวน {{amount}} บาท' },
  footer: { buttonUrl: '{{downloadUrl}}', buttonLabel: 'เข้าคลังหนังสือ' },
};

const SAMPLE_DATA: Record<string, string> = {
  shopName: 'Ebook LIFF',
  orderNumber: 'ORD-0001',
  amount: '299',
  downloadUrl: 'https://liff.example.com/library',
};

const NOTIFICATION_PERSONAS: readonly NotificationPersona[] = ['CLIENT', 'CREATOR', 'ADMIN'];

function resolveNotificationPersona(
  raw: string | null,
  fallback: NotificationPersona,
): NotificationPersona {
  const value = (raw ?? '').trim().toUpperCase();
  if ((NOTIFICATION_PERSONAS as readonly string[]).includes(value)) {
    return value as NotificationPersona;
  }
  if (value === 'BUYER' || value === 'MEMBER') return 'CLIENT';
  if (value === 'MERCHANT' || value === 'SELLER' || value === 'INSTRUCTOR') return 'CREATOR';
  if (value === 'ADMIN_HQ' || value === 'SUPER_ADMIN' || value === 'HQ') return 'ADMIN';
  return fallback;
}

function AdminNotificationsInner() {
  const params = useSearchParams();
  const shell = useTenantShell();
  const tenantId =
    params.get('tenant')?.trim().toLowerCase() || shell.tenantId || 'default';
  const personaParam = params.get('persona');
  const persona: NotificationPersona = resolveNotificationPersona(
    personaParam,
    shell.persona as NotificationPersona,
  );
  const isAdmin = persona === 'ADMIN';
  const [state, setState] = useState<PageState>('MSG_INIT');
  const [stats, setStats] = useState<Record<string, number>>({});
  const [logs, setLogs] = useState<LogRow[]>([]);

  const load = useCallback(async () => {
    if (!isAdmin) return;
    setState('LOADING');
    try {
      const [statsRes, logsRes] = await Promise.all([
        fetch(`/api/v1/admin/notifications/stats?tenantId=${encodeURIComponent(tenantId)}`),
        fetch(`/api/v1/admin/notifications/logs?tenantId=${encodeURIComponent(tenantId)}`),
      ]);
      if (!statsRes.ok || !logsRes.ok) throw new Error('console unavailable');
      setStats((await statsRes.json()) as Record<string, number>);
      setLogs((await logsRes.json()) as LogRow[]);
      setState('SUCCESS');
    } catch {
      setState('ERROR');
    }
  }, [tenantId, isAdmin]);

  useEffect(() => {
    if (!isAdmin) {
      setState('SUCCESS');
      return;
    }
    void load();
  }, [load, isAdmin]);

  // Phase 171 §3: Shared Notification Center for Client / Creator. No admin
  // endpoints are fetched or rendered on this branch.
  if (!isAdmin) {
    return (
      <main
        data-notification-center-host="true"
        data-notification-persona={persona}
        style={{
          width: '100%',
          maxWidth: 1440,
          margin: '0 auto',
          padding: 16,
          paddingBottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
          boxSizing: 'border-box',
          minWidth: 0,
        }}
      >
        <NotificationCenterView persona={persona} tenantId={tenantId} />
      </main>
    );
  }

  if (state === 'MSG_INIT' || state === 'LOADING') {
    return (
      <SovereignFrame kicker="Admin Ops" title="Service Message Dispatch" subtitle="กำลังโหลดสถานะการส่งข้อความ…">
        <div className={st.panel}><div className={st.panelBody}><p className={st.hint}>กำลังโหลดข้อมูล dispatch…</p></div></div>
      </SovereignFrame>
    );
  }

  if (state === 'ERROR') {
    return (
      <SovereignFrame kicker="Admin Ops" title="Service Message Dispatch" subtitle="ไม่สามารถโหลดข้อมูลได้">
        <div className={st.messageError} role="alert">โหลดข้อมูล dispatch ไม่สำเร็จ <button type="button" className={st.bannerRetry} onClick={load} style={{ marginLeft: 8 }}>ลองใหม่อีกครั้ง</button></div>
      </SovereignFrame>
    );
  }

  return (
    <SovereignFrame
      kicker="Admin Ops"
      title="Service Message Dispatch"
      subtitle={`ติดตามสถานะการส่งข้อความของ tenant ${tenantId} และพรีวิวเทมเพลต`}
      nav={[
        { href: `/notifications?tenant=${encodeURIComponent(tenantId)}&persona=ADMIN`, label: 'แจ้งเตือน' },
        { href: `/moderation?tenant=${encodeURIComponent(tenantId)}`, label: 'Moderation' },
        { href: `/admin/users`, label: 'ผู้ใช้' },
        { href: `/dashboard/audit-logs?tenant=${encodeURIComponent(tenantId)}`, label: 'Audit Logs' },
      ]}
      actions={<button type="button" className={st.btnSecondary} onClick={() => void load()}>รีเฟรช</button>}
    >
      <section className={st.panel} data-notification-center-host="true">
        <div className={st.panelHeader}>
          <div>
            <h2 className={st.panelTitle}>Notification Center (Phase 171) — {persona}</h2>
            <p className={st.panelSub}>
              Shared UI สำหรับ Client / Creator / Admin HQ · Cursor Pagination · Quiet Hours · Push Lifecycle · 6 Context Headers
            </p>
          </div>
        </div>
        <div className={st.panelBody}>
          <NotificationCenterView persona={persona} tenantId={tenantId} />
        </div>
      </section>

      <div className={st.kpiGrid} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}>
        {STATUSES.map((sname) => (
          <div key={sname} className={st.kpiCard}>
            <span className={st.kpiLabel}>{sname}</span>
            <div className={st.kpiValue} style={{ fontSize: 24 }}>{stats[sname] ?? 0}</div>
          </div>
        ))}
      </div>

      <section className={st.panel}>
        <div className={st.panelHeader}><div><h2 className={st.panelTitle}>Recent dispatches</h2><p className={st.panelSub}>รายการส่งล่าสุด</p></div></div>
        <div className={st.tableWrap}>
          <table className={st.table}>
            <thead><tr><th>ID</th><th>Type</th><th>Status</th><th>Retry</th></tr></thead>
            <tbody>
              {logs.length === 0 ? <tr className={st.emptyRow}><td colSpan={4}>ยังไม่มีการส่งข้อความ</td></tr> : logs.map((log) => (
                <tr key={log.id}>
                  <td className={st.mono}>{log.id.slice(0, 8)}</td>
                  <td>{log.messageType}</td>
                  <td><span className={`${st.badge} ${log.status === 'DELIVERED' ? st.badgeOk : log.status === 'FAILED' ? st.badgeDanger : st.badgeWarn}`}>{log.status}</span></td>
                  <td>{log.retryCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={st.panel}>
        <div className={st.panelHeader}><div><h2 className={st.panelTitle}>Template preview</h2><p className={st.panelSub}>ตัวอย่าง Flex Message</p></div></div>
        <div className={st.panelBody}><FlexMessagePreview templateJson={SAMPLE_TEMPLATE} sampleData={SAMPLE_DATA} /></div>
      </section>
    </SovereignFrame>
  );
}

export default function AdminNotificationsPage() {
  return (
    <Suspense fallback={<div style={{ minHeight: '100dvh', background: '#060b16', color: '#93a7bf', display: 'grid', placeItems: 'center' }}>กำลังโหลด…</div>}>
      <AdminNotificationsInner />
    </Suspense>
  );
}
