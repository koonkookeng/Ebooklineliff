'use client';

// SSOT Phase 171 §3/§4 — Top Bar Notification Bell + Popover (64px top bar)
// Canonical: packages/notifications/src/presentation/NotificationBellPopover.tsx
// - Unread badge is always the server value (via badge API/BroadcastChannel);
//   never incremented locally.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  isAllowedDeepLink,
  type NotificationFeedItem,
  type NotificationPersona,
} from '../domain/notification.types';
import {
  createNotificationApiClient,
  type NotificationApiClient,
} from '../infrastructure/notification.api';
import { createBadgeAdapter } from '../infrastructure/badge.adapter';
import { createBroadcastAdapter } from '../infrastructure/broadcast-channel.adapter';

export interface NotificationBellPopoverProps {
  persona: NotificationPersona;
  tenantId: string;
  initialUnreadCount?: number;
  apiClient?: NotificationApiClient;
}

export function NotificationBellPopover({
  persona,
  tenantId,
  initialUnreadCount = 0,
  apiClient,
}: NotificationBellPopoverProps) {
  const api = useMemo(
    () => apiClient ?? createNotificationApiClient({ persona, tenantId }),
    [apiClient, persona, tenantId],
  );
  const badge = useMemo(() => createBadgeAdapter(), []);
  const broadcast = useMemo(() => createBroadcastAdapter(), []);
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(initialUnreadCount);
  const [items, setItems] = useState<NotificationFeedItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadedRef = useRef(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [badgeRes, feedRes] = await Promise.all([
      api.getBadge(),
      api.fetchFeed({ category: 'ALL', limit: 5 }),
    ]);
    if (badgeRes.ok && badgeRes.data) {
      const count = badgeRes.data.unreadBadgeCount;
      setUnreadCount(count);
      void badge.syncFromServer(count);
    }
    if (feedRes.ok && feedRes.data) {
      setItems(feedRes.data.items);
      const count = feedRes.data.unreadBadgeCount;
      setUnreadCount(count);
      void badge.syncFromServer(count);
    } else if (!feedRes.ok) {
      setError(feedRes.error ?? 'โหลดการแจ้งเตือนไม่สำเร็จ');
    }
    setLoading(false);
  }, [api, badge]);

  useEffect(() => {
    void refresh();
    const unsubscribe = broadcast.subscribe((message) => {
      if (message.type === 'NOTIFICATION_BADGE_SYNC') {
        setUnreadCount(Math.max(0, Math.floor(message.unreadBadgeCount)));
        void badge.syncFromServer(message.unreadBadgeCount);
      }
      if (message.type === 'NOTIFICATION_PUSH_RECEIVED' && typeof message.unreadCount === 'number') {
        setUnreadCount(message.unreadCount);
      }
      if (message.type === 'NOTIFICATION_LOGOUT_CLEANUP') {
        setUnreadCount(0);
        setItems([]);
      }
    });
    const onSw = (event: MessageEvent) => {
      const data = event.data as { type?: string; payload?: { unreadCount?: number } } | undefined;
      if (data?.type === 'PWA_PUSH_RECEIVED' && typeof data.payload?.unreadCount === 'number') {
        setUnreadCount(data.payload.unreadCount);
      }
    };
    navigator.serviceWorker?.addEventListener?.('message', onSw);
    return () => {
      unsubscribe();
      navigator.serviceWorker?.removeEventListener?.('message', onSw);
    };
  }, [refresh, broadcast, badge]);

  function toggle() {
    setOpen((prev) => {
      const next = !prev;
      if (next && !loadedRef.current) {
        loadedRef.current = true;
        void refresh();
      }
      return next;
    });
  }

  return (
    <div
      style={{ position: 'relative', display: 'inline-flex' }}
      data-notification-bell={persona}
    >
      <button
        type="button"
        onClick={toggle}
        aria-label={`การแจ้งเตือน ${unreadCount} รายการที่ยังไม่อ่าน`}
        aria-expanded={open}
        aria-haspopup="dialog"
        style={{
          position: 'relative',
          minHeight: 44,
          minWidth: 44,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 10,
          border: '1px solid rgba(148,163,184,0.3)',
          background: '#111B2E',
          color: '#E8EEF7',
          cursor: 'pointer',
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {unreadCount > 0 ? (
          <span
            data-bell-unread-count={unreadCount}
            style={{
              position: 'absolute',
              top: -4,
              right: -4,
              minWidth: 18,
              height: 18,
              padding: '0 4px',
              borderRadius: 999,
              background: '#EF4444',
              color: '#fff',
              fontSize: 10,
              lineHeight: '18px',
              textAlign: 'center',
              fontWeight: 700,
            }}
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="การแจ้งเตือนล่าสุด"
          data-notification-popover="true"
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            right: 0,
            width: 'min(360px, calc(100vw - 24px))',
            maxHeight: '70vh',
            overflowY: 'auto',
            borderRadius: 14,
            border: '1px solid rgba(148,163,184,0.3)',
            background: '#111B2E',
            color: '#E8EEF7',
            boxShadow: '0 12px 32px rgba(2,6,23,0.5)',
            padding: 12,
            zIndex: 100,
          }}
        >
          <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <strong style={{ fontSize: 13 }}>การแจ้งเตือนล่าสุด</strong>
            <a
              href={`/notifications?tenant=${encodeURIComponent(tenantId)}&persona=${encodeURIComponent(persona)}`}
              data-notification-center-link="true"
              style={{ fontSize: 12, color: '#6EE7B7', minHeight: 44, display: 'inline-flex', alignItems: 'center' }}
            >
              เปิดศูนย์การแจ้งเตือน
            </a>
          </header>

          {loading ? (
            <p style={{ fontSize: 12, color: '#93A7BF' }}>กำลังโหลด…</p>
          ) : error ? (
            <div role="alert" style={{ fontSize: 12, color: '#FDA4AF' }}>
              {error}{' '}
              <button type="button" onClick={() => void refresh()} style={{ color: '#FDE68A', background: 'none', border: 'none', cursor: 'pointer' }}>
                ลองใหม่
              </button>
            </div>
          ) : items.length === 0 ? (
            <p style={{ fontSize: 12, color: '#93A7BF' }}>ไม่มีการแจ้งเตือน</p>
          ) : (
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {items.map((item) => {
                const allowed = isAllowedDeepLink(item.deepLink);
                const body = (
                  <>
                    <strong style={{ display: 'block', fontSize: 13 }}>{item.title}</strong>
                    <span style={{ color: '#CBD5E1' }}>{item.bodyMasked.slice(0, 120)}</span>
                    <span style={{ display: 'block', color: '#93A7BF', marginTop: 4 }}>
                      traceId: {item.traceId}
                    </span>
                    {!allowed ? (
                      <span style={{ display: 'block', color: '#FDA4AF', marginTop: 4 }}>
                        Deep link ไม่อยู่ใน Allowlist — ถูกบล็อก
                      </span>
                    ) : null}
                  </>
                );
                const itemStyle = {
                  display: 'block',
                  minHeight: 44,
                  padding: '8px 10px',
                  borderRadius: 10,
                  border: item.readAt
                    ? '1px solid rgba(148,163,184,0.2)'
                    : '1px solid rgba(16,185,129,0.4)',
                  background: item.readAt ? '#0B1220' : 'rgba(16,185,129,0.08)',
                  color: '#E8EEF7',
                  textDecoration: 'none',
                  fontSize: 12,
                } as const;
                return (
                  <li key={item.id}>
                    {allowed ? (
                      <a
                        href={item.deepLink}
                        onClick={() => setOpen(false)}
                        style={itemStyle}
                      >
                        {body}
                      </a>
                    ) : (
                      <div style={itemStyle}>{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

export default NotificationBellPopover;
