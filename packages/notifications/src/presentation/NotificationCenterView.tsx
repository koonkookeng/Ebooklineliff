'use client';

// SSOT Phase 171 §3/§6 — Shared Notification Center (/notifications) for all 3 personas
// Canonical: packages/notifications/src/presentation/NotificationCenterView.tsx
// - 5 mandatory states (LIFF_INIT → IDLE/LOADING → SUCCESS / ERROR + Retry).
// - Desktop 1440 split view, tablet 1024 slide-over, mobile 390 safe-area with
//   pull-to-refresh, swipe-to-mark-read (>=44px), and Quiet Hours header button.
// - Offline mark-read is queued in IndexedDB outbox and replayed with the SAME
//   X-Idempotency-Key; BroadcastChannel syncs read/badge across tabs, while the
//   server remains the sole source of unread counts and bandwidth payloads.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  isAllowedDeepLink,
  type NotificationCategory,
  type NotificationFeedItem,
  type NotificationPersona,
  type NotificationPreferenceDTO,
} from '../domain/notification.types';
import { quietHoursStatusLabel } from '../domain/quiet-hours.policy';
import type { NotificationPreferenceUpdate } from '../domain/push-subscription.schema';
import type { AppViewState } from './types';
import {
  createNotificationApiClient,
  type NotificationApiClient,
} from '../infrastructure/notification.api';
import {
  createNotificationCenterService,
  type NotificationCenterService,
  type NotificationCenterState,
} from '../application/notification-center.service';
import {
  createPushLifecycleService,
  type PushLifecycleService,
} from '../application/push-lifecycle.service';
import {
  createConsentQuietHoursService,
  type ConsentQuietHoursService,
} from '../application/consent-quiet-hours.service';
import {
  createPushPermissionAdapter,
  type PushPermissionState,
} from '../infrastructure/push-permission.adapter';
import { createBadgeAdapter } from '../infrastructure/badge.adapter';
import { createBroadcastAdapter } from '../infrastructure/broadcast-channel.adapter';
import { createIndexedDbNotificationOutbox } from '../infrastructure/notification-outbox';
import { NotificationTabs } from './NotificationTabs';
import { NotificationItemCard } from './NotificationItemCard';
import { PushConsentSheet } from './PushConsentSheet';

export interface NotificationCenterViewProps {
  persona: NotificationPersona;
  tenantId: string;
  locale?: string;
  currency?: string;
  country?: string;
  /** Optional injected client for tests / Storybook. */
  apiClient?: NotificationApiClient;
}

export function NotificationCenterView({
  persona,
  tenantId,
  locale,
  currency,
  country,
  apiClient,
}: NotificationCenterViewProps) {
  const api = useMemo(
    () =>
      apiClient ??
      createNotificationApiClient({ persona, tenantId, locale, currency, country }),
    [apiClient, persona, tenantId, locale, currency, country],
  );
  const badge = useMemo(() => createBadgeAdapter(), []);
  const permissions = useMemo(() => createPushPermissionAdapter({ persona }), [persona]);
  const broadcast = useMemo(() => createBroadcastAdapter(), []);
  const outbox = useMemo(() => createIndexedDbNotificationOutbox(), []);
  const center = useMemo<NotificationCenterService>(
    () =>
      createNotificationCenterService({
        api,
        persona,
        tenantId,
        badge,
        broadcast,
        outbox,
      }),
    [api, persona, tenantId, badge, broadcast, outbox],
  );
  const pushLifecycle = useMemo<PushLifecycleService>(
    () => createPushLifecycleService({ api, permissions, badge, persona, tenantId }),
    [api, permissions, badge, persona, tenantId],
  );
  const consentService = useMemo<ConsentQuietHoursService>(
    () => createConsentQuietHoursService(api),
    [api],
  );

  const [viewState, setViewState] = useState<AppViewState>('LIFF_INIT');
  const [centerState, setCenterState] = useState<NotificationCenterState>(center.getState());
  const [preferences, setPreferences] = useState<NotificationPreferenceDTO | null>(null);
  const [permissionState, setPermissionState] = useState<PushPermissionState>(() =>
    permissions.getPermission(),
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selected, setSelected] = useState<NotificationFeedItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [topError, setTopError] = useState<string | null>(null);
  const [errorTraceId, setErrorTraceId] = useState<string | null>(null);
  const pullStartY = useRef<number | null>(null);

  const refreshAll = useCallback(
    async (category?: NotificationCategory) => {
      setTopError(null);
      setErrorTraceId(null);
      setViewState('LOADING');
      try {
        await center.replayOutbox().catch(() => ({ replayed: 0, failed: 0 }));
        const next = await center.load(category);
        if (next.error) {
          setCenterState(next);
          setViewState('ERROR');
          return;
        }
        setCenterState(next);
        const prefs = await consentService.load();
        if (prefs.ok && prefs.preferences) setPreferences(prefs.preferences);
        setViewState('SUCCESS');
      } catch (err) {
        setTopError(err instanceof Error ? err.message : 'โหลดการแจ้งเตือนไม่สำเร็จ');
        setViewState('ERROR');
      }
    },
    [center, consentService],
  );

  useEffect(() => {
    // LIFF_INIT → IDLE (context/permission gate resolved, no auto push prompt)
    // → LOADING when the feed fetch starts.
    const timer = window.setTimeout(() => {
      setViewState('IDLE');
      void refreshAll('ALL');
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshAll]);

  useEffect(() => {
    const unsubscribe = center.subscribeState((next) => setCenterState(next));
    const unsubBroadcast = broadcast.subscribe((message) => {
      center.handleBroadcast(message);
    });
    const onOnline = () => {
      void center.replayOutbox().then((result) => {
        if (result.replayed > 0) {
          setSyncMessage(`ซิงก์รายการออฟไลน์แล้ว ${result.replayed} รายการ (Idempotency-Key เดิม)`);
          void refreshAll();
        }
      });
    };
    const onOffline = () => setSyncMessage('ออฟไลน์ — การกดอ่านจะเก็บใน Outbox และซิงก์เมื่อกลับมาออนไลน์');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      unsubscribe?.();
      unsubBroadcast();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [center, broadcast, refreshAll]);

  useEffect(() => {
    const onSwMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string } | undefined;
      if (!data) return;
      if (data.type === 'PWA_PUSH_SUBSCRIPTION_CHANGE') {
        // Subscription expiry → auto rotate and update backend.
        void pushLifecycle.rotate().then(() => setPermissionState(permissions.getPermission()));
      }
      if (
        data.type === 'PWA_PUSH_RECEIVED' ||
        data.type === 'NOTIFICATION_OUTBOX_REPLAY' ||
        data.type === 'PWA_NOTIFICATION_CLICK'
      ) {
        void refreshAll();
      }
    };
    navigator.serviceWorker?.addEventListener?.('message', onSwMessage);
    return () => navigator.serviceWorker?.removeEventListener?.('message', onSwMessage);
  }, [pushLifecycle, permissions, refreshAll]);

  async function handleSelectCategory(category: NotificationCategory) {
    setSelected(null);
    setViewState('LOADING');
    const next = await center.load(category);
    setCenterState(next);
    setViewState(next.error ? 'ERROR' : 'SUCCESS');
  }

  async function handleMarkRead(item: NotificationFeedItem) {
    const result = await center.markRead(item.id);
    const nextState = center.getState();
    setCenterState(nextState);
    setSelected((prev) =>
      prev && prev.id === item.id
        ? nextState.items.find((entry) => entry.id === item.id) ?? { ...prev, readAt: new Date().toISOString() }
        : prev,
    );
    if (nextState.error) {
      setTopError(nextState.error);
      setErrorTraceId(nextState.traceId);
    }
    if (result.queued) {
      setSyncMessage('ออฟไลน์ — เก็บ Mark Read ใน Outbox พร้อม X-Idempotency-Key เดิม');
    }
  }

  async function handleMarkAllRead() {
    setBusy(true);
    try {
      const result = await center.markAllRead();
      const nextState = center.getState();
      setCenterState(nextState);
      setSelected((prev) =>
        prev ? nextState.items.find((entry) => entry.id === prev.id) ?? prev : prev,
      );
      if (nextState.error) {
        setTopError(nextState.error);
        setErrorTraceId(nextState.traceId);
      }
      if (result.queued) {
        setSyncMessage('ออฟไลน์ — เก็บ Mark All Read ใน Outbox');
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleLoadMore() {
    const next = await center.loadMore();
    setCenterState(next);
  }

  async function handleConsentAndEnable() {
    setBusy(true);
    setTopError(null);
    try {
      // Explicit user gesture → the only place requestPermission can run.
      const result = await pushLifecycle.subscribe({ consentGranted: true });
      setPermissionState(permissions.getPermission());
      if (result.status === 'UNSUPPORTED_FALLBACK') {
        setSyncMessage('LINE LIFF/เบราว์เซอร์ไม่รองรับ Web Push — ใช้ In-App Stream แทน');
      } else if (result.status === 'FAILED') {
        setTopError(result.error ?? 'สมัคร Push ไม่สำเร็จ');
      } else if (result.status === 'SUBSCRIBED') {
        setSyncMessage('สมัคร Web Push สำเร็จ (ผูก userId + tenantId + persona + deviceId)');
      }
      const current = center.getState();
      await consentService
        .update({
          pushEnabled: result.status === 'SUBSCRIBED',
          quietHours: preferences?.quietHours ?? {
            enabled: false,
            startTime: '22:00',
            endTime: '07:00',
            timezone: 'Asia/Bangkok',
          },
          categories: preferences?.categories ?? {
            ORDERS_LEARNING: true,
            FINANCE_SLIP: true,
            SYSTEM_SECURITY: true,
          },
          criticalSecurityBypass: true,
        })
        .then((saved) => {
          if (saved.ok && saved.preferences) setPreferences(saved.preferences);
          else if (saved.error) setTopError(saved.error);
        });
      setCenterState(current);
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveQuietHours(update: NotificationPreferenceUpdate) {
    setBusy(true);
    setTopError(null);
    try {
      const res = await consentService.update(update);
      if (res.ok && res.preferences) {
        setPreferences(res.preferences);
        setSheetOpen(false);
        setSyncMessage('บันทึก Quiet Hours แล้ว (Critical Security ส่งทันทีเสมอ)');
      } else {
        if (res.reSynced) setPreferences(res.reSynced);
        setTopError(res.error ?? 'บันทึกการตั้งค่าไม่สำเร็จ');
        setErrorTraceId(res.traceId);
        if (res.conflict) {
          // 409/422 drift: keep StateBoundary in ERROR with traceId while the
          // latest server preferences are already re-synced into the sheet.
          setViewState('ERROR');
        }
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDisablePush() {
    setBusy(true);
    try {
      await pushLifecycle.revoke();
      setPermissionState(permissions.getPermission());
      if (preferences) {
        const res = await consentService.update({
          pushEnabled: false,
          quietHours: preferences.quietHours,
          categories: preferences.categories,
          criticalSecurityBypass: true,
        });
        if (res.ok && res.preferences) setPreferences(res.preferences);
      }
    } finally {
      setBusy(false);
    }
  }

  const unreadCount = centerState.unreadBadgeCount;
  const quietLabel = quietHoursStatusLabel(
    preferences?.quietHours ?? {
      enabled: false,
      startTime: '22:00',
      endTime: '07:00',
      timezone: 'Asia/Bangkok',
    },
  );

  return (
    <div
      data-notification-center="true"
      data-persona={persona}
      data-view-state={viewState}
      data-offline={typeof navigator !== 'undefined' && !navigator.onLine ? 'true' : 'false'}
      style={{
        color: '#E8EEF7',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        paddingBottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
        minWidth: 0,
      }}
    >
      <style>{`
        .notif-layout { display: grid; grid-template-columns: 1fr; gap: 14px; }
        .notif-list { display: flex; flex-direction: column; gap: 10px; min-width: 0; max-height: 70vh; overflow-y: auto; padding-right: 4px; overscroll-behavior: contain; }
        .notif-detail { display: none; }
        .notif-header { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px; align-items: center; }
        .notif-settings-btn { min-height: 44px; min-width: 44px; padding: 8px 12px; border-radius: 10px; border: 1px solid rgba(212,175,55,0.5); background: rgba(212,175,55,0.12); color: #FDE68A; font-weight: 700; cursor: pointer; }
        .notif-action-btn { min-height: 44px; min-width: 44px; padding: 8px 12px; border-radius: 10px; border: 1px solid rgba(148,163,184,0.35); background: transparent; color: #CBD5E1; cursor: pointer; }
        .notif-action-btn:focus-visible, .notif-settings-btn:focus-visible { outline: 2px solid #D4AF37; outline-offset: 2px; }
        .notif-switch { position: relative; overflow: hidden; }
        .notif-card-swipe-hint { font-size: 11px; color: #93A7BF; }
        @media (min-width: 390px) { .notif-layout { min-width: 0; } }
        @media (min-width: 1024px) {
          .notif-layout { grid-template-columns: minmax(0, 1fr) minmax(280px, 360px); align-items: start; }
          .notif-detail { display: block; position: sticky; top: 72px; }
          .notif-list { max-height: calc(100vh - 220px); }
        }
        @media (min-width: 1440px) {
          .notif-layout { grid-template-columns: minmax(0, 1fr) 420px; }
        }
        @media (prefers-reduced-motion: reduce) { * { transition: none !important; animation: none !important; } }
      `}</style>

      <header className="notif-header">
        <div>
          <h1 style={{ margin: 0, fontSize: 20 }}>ศูนย์การแจ้งเตือน</h1>
          <p style={{ margin: '4px 0 0', fontSize: 12, color: '#93A7BF' }}>
            {persona === 'CLIENT'
              ? 'รวมคำสั่งซื้อ การเรียน การเงิน และความปลอดภัย'
              : persona === 'CREATOR'
                ? 'รวมออเดอร์ HLS/Payout KYC และสต็อกของสตูดิโอ'
                : 'รวมสลิป KYC DLQ Circuit Breaker และ Audit ของ HQ'}
            {' · '}traceId ตรวจสอบได้ทุกเหตุการณ์
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <span
            data-unread-badge-count={unreadCount}
            aria-label={`ยังไม่อ่าน ${unreadCount} รายการ`}
            style={{
              minHeight: 36,
              display: 'inline-flex',
              alignItems: 'center',
              padding: '6px 10px',
              borderRadius: 999,
              border: '1px solid rgba(16,185,129,0.4)',
              background: 'rgba(16,185,129,0.1)',
              color: '#6EE7B7',
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            ยังไม่อ่าน {unreadCount} (Server)
          </span>
          <button
            type="button"
            className="notif-settings-btn"
            data-open-push-settings="true"
            onClick={() => setSheetOpen(true)}
          >
            ตั้งค่า / Quiet Hours
          </button>
          <button
            type="button"
            className="notif-action-btn"
            data-mark-all-read="true"
            disabled={busy}
            onClick={() => void handleMarkAllRead()}
          >
            อ่านทั้งหมด
          </button>
          <button
            type="button"
            className="notif-action-btn"
            onClick={() => void refreshAll(centerState.category)}
            disabled={viewState === 'LOADING'}
          >
            รีเฟรช
          </button>
        </div>
      </header>

      <p style={{ margin: 0, fontSize: 12, color: '#93A7BF' }} data-quiet-hours-status="true">
        {quietLabel}
      </p>

      <NotificationTabs
        persona={persona}
        active={centerState.category}
        onChange={(category) => void handleSelectCategory(category)}
        counters={{ ALL: unreadCount }}
      />

      {topError && viewState !== 'ERROR' ? (
        <div
          role="alert"
          data-notification-error="true"
          style={{
            borderRadius: 12,
            border: '1px solid rgba(244,63,94,0.45)',
            background: 'rgba(244,63,94,0.1)',
            padding: 12,
            color: '#FDA4AF',
            fontSize: 13,
          }}
        >
          {topError}
          {errorTraceId ?? centerState.traceId
            ? ` · traceId: ${errorTraceId ?? centerState.traceId}`
            : ''}
          <button
            type="button"
            className="notif-action-btn"
            style={{ marginLeft: 8 }}
            onClick={() => void refreshAll(centerState.category)}
          >
            ลองใหม่
          </button>
        </div>
      ) : null}

      {syncMessage ? (
        <p role="status" style={{ margin: 0, fontSize: 12, color: '#FCD34D' }}>
          {syncMessage}
        </p>
      ) : null}

      {viewState === 'LIFF_INIT' || viewState === 'LOADING' ? (
        <div data-notification-loading="true" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              style={{
                height: 96,
                marginBottom: 10,
                borderRadius: 14,
                background: 'linear-gradient(90deg, #111B2E, #18253C, #111B2E)',
                border: '1px solid rgba(148,163,184,0.15)',
              }}
            />
          ))}
          <p style={{ fontSize: 12, color: '#93A7BF' }}>กำลังโหลดรายการแจ้งเตือน…</p>
        </div>
      ) : viewState === 'ERROR' ? (
        <div
          role="alert"
          data-notification-error-state="true"
          style={{
            borderRadius: 14,
            border: '1px solid rgba(244,63,94,0.45)',
            background: 'rgba(244,63,94,0.08)',
            padding: 16,
            fontSize: 13,
            color: '#FDA4AF',
          }}
        >
          <strong>{topError ?? 'โหลดการแจ้งเตือนไม่สำเร็จ'}</strong>
          <p style={{ margin: '6px 0' }}>
            traceId: {errorTraceId ?? centerState.traceId ?? 'notification-error'}
          </p>
          <p style={{ margin: '6px 0', color: '#CBD5E1' }}>
            ใช้ In-App Feed สำรองได้ระหว่างนี้ และรายการที่อ่านออฟไลน์จะถูกเก็บใน Outbox
          </p>
          <button
            type="button"
            className="notif-action-btn"
            onClick={() => void refreshAll(centerState.category)}
          >
            ลองใหม่ (Retry)
          </button>
        </div>
      ) : (
        <div className="notif-layout">
          <div
            className="notif-list"
            data-notification-list="true"
            onTouchStart={(e) => {
              pullStartY.current = e.touches[0]?.clientY ?? null;
            }}
            onTouchEnd={(e) => {
              if (pullStartY.current === null) return;
              const delta = (e.changedTouches[0]?.clientY ?? pullStartY.current) - pullStartY.current;
              pullStartY.current = null;
              if (delta > 72) void refreshAll(centerState.category);
            }}
          >
            {centerState.items.length === 0 ? (
              <div
                data-notification-empty="true"
                style={{
                  padding: 18,
                  borderRadius: 14,
                  border: '1px dashed rgba(148,163,184,0.3)',
                  color: '#93A7BF',
                  fontSize: 13,
                  textAlign: 'center',
                }}
              >
                ไม่มีการแจ้งเตือนในหมวดนี้
              </div>
            ) : (
              centerState.items.map((item) => (
                <NotificationItemCard
                  key={item.id}
                  item={item}
                  selected={selected?.id === item.id}
                  onSelect={(next) => {
                    setSelected(next);
                    if (!next.readAt) void handleMarkRead(next);
                  }}
                  onMarkRead={(next) => void handleMarkRead(next)}
                />
              ))
            )}
            {centerState.nextCursor ? (
              <button
                type="button"
                className="notif-action-btn"
                data-load-more-notifications="true"
                disabled={centerState.loadingMore}
                onClick={() => void handleLoadMore()}
              >
                {centerState.loadingMore ? 'กำลังโหลด…' : 'โหลดเพิ่มเติม (Cursor)'}
              </button>
            ) : null}
          </div>

          <aside
            className="notif-detail"
            aria-label="รายละเอียดการแจ้งเตือน"
            data-notification-detail="true"
            style={{
              borderRadius: 14,
              border: '1px solid rgba(148,163,184,0.22)',
              background: '#111B2E',
              padding: 14,
            }}
          >
            {selected ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <h2 style={{ margin: 0, fontSize: 16 }}>{selected.title}</h2>
                <p style={{ margin: 0, fontSize: 13, color: '#CBD5E1' }}>{selected.bodyMasked}</p>
                <dl style={{ margin: 0, fontSize: 12, color: '#93A7BF', display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '4px 10px' }}>
                  <dt>traceId</dt>
                  <dd style={{ margin: 0, wordBreak: 'break-all' }}>{selected.traceId}</dd>
                  <dt>Category</dt>
                  <dd style={{ margin: 0 }}>{selected.category}</dd>
                  <dt>Severity</dt>
                  <dd style={{ margin: 0 }}>{selected.severity}</dd>
                  <dt>Tenant</dt>
                  <dd style={{ margin: 0 }}>{selected.tenantId}</dd>
                  <dt>Created</dt>
                  <dd style={{ margin: 0 }}>{new Date(selected.createdAt).toLocaleString('th-TH')}</dd>
                  <dt>Read</dt>
                  <dd style={{ margin: 0 }}>{selected.readAt ? new Date(selected.readAt).toLocaleString('th-TH') : 'ยังไม่อ่าน'}</dd>
                </dl>
                {isAllowedDeepLink(selected.deepLink) ? (
                  <a
                    href={selected.deepLink}
                    className="notif-settings-btn"
                    style={{ textDecoration: 'none', textAlign: 'center' }}
                  >
                    เปิดหน้าปลายทาง ({selected.deepLink})
                  </a>
                ) : (
                  <p role="alert" style={{ margin: 0, fontSize: 12, color: '#FDA4AF' }}>
                    Deep link ไม่อยู่ใน Allowlist — ถูกบล็อกเพื่อความปลอดภัย
                  </p>
                )}
                {selected.requiresStepUp ? (
                  <p style={{ margin: 0, fontSize: 12, color: '#FDE68A' }}>
                    รายการนี้ต้องยืนยัน Step-Up Auth ก่อนเปิดข้อมูลจริง
                  </p>
                ) : null}
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: 12, color: '#93A7BF' }}>
                เลือกรายการทางซ้ายเพื่อดู Metadata, traceId และเปิดหน้าปลายทาง
              </p>
            )}
          </aside>
        </div>
      )}

      <PushConsentSheet
        open={sheetOpen}
        persona={persona}
        preferences={preferences}
        permissionState={permissionState}
        busy={busy}
        error={topError}
        onClose={() => setSheetOpen(false)}
        onConsentAndEnable={handleConsentAndEnable}
        onSaveQuietHours={handleSaveQuietHours}
        onDisablePush={handleDisablePush}
      />
    </div>
  );
}

export default NotificationCenterView;
