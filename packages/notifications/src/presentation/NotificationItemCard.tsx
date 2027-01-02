'use client';

// SSOT Phase 171 §3 — Notification feed card
// Canonical: packages/notifications/src/presentation/NotificationItemCard.tsx
// - Renders server-masked body only, SLA/traceId badge, severity marker,
//   deep-link action gated by allowlist, and swipe-to-mark-read (touch >=44px).
import React, { useRef, useState } from 'react';
import {
  isAllowedDeepLink,
  type NotificationFeedItem,
} from '../domain/notification.types';

export interface NotificationItemCardProps {
  item: NotificationFeedItem;
  selected?: boolean;
  onSelect?: (item: NotificationFeedItem) => void;
  onMarkRead?: (item: NotificationFeedItem) => void;
}

const SEVERITY_COLORS: Record<string, string> = {
  INFO: '#93A7BF',
  WARNING: '#FCD34D',
  HIGH: '#FDBA74',
  CRITICAL_SECURITY: '#FDA4AF',
};

export function NotificationItemCard({
  item,
  selected = false,
  onSelect,
  onMarkRead,
}: NotificationItemCardProps) {
  const [swiped, setSwiped] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const suppressClick = useRef(false);
  const unread = !item.readAt;
  const allowedLink = isAllowedDeepLink(item.deepLink);

  function onTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }
  function onTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return;
    const delta = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
    touchStartX.current = null;
    if (delta < -48 && unread) {
      setSwiped(true);
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 350);
      onMarkRead?.(item);
    }
  }

  return (
    <article
      data-notification-card={item.id}
      data-notification-category={item.category}
      data-notification-severity={item.severity}
      data-notification-read={unread ? 'false' : 'true'}
      data-swipe-marked={swiped ? 'true' : 'false'}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onClick={() => {
        if (suppressClick.current) return;
        onSelect?.(item);
      }}
      style={{
        border: selected
          ? '1px solid #D4AF37'
          : unread
            ? '1px solid rgba(16,185,129,0.45)'
            : '1px solid rgba(148,163,184,0.18)',
        borderRadius: 14,
        background: unread ? '#111B2E' : '#0B1220',
        color: '#E8EEF7',
        padding: 14,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        cursor: 'pointer',
        touchAction: 'pan-y',
      }}
    >
      <header style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          {unread ? (
            <span
              aria-label="ยังไม่อ่าน"
              style={{ width: 8, height: 8, borderRadius: 999, background: '#10B981', flexShrink: 0 }}
            />
          ) : null}
          <strong style={{ fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {item.title}
          </strong>
        </div>
        <span
          style={{
            fontSize: 10,
            color: SEVERITY_COLORS[item.severity] ?? '#93A7BF',
            border: '1px solid rgba(148,163,184,0.25)',
            borderRadius: 999,
            padding: '2px 6px',
            whiteSpace: 'nowrap',
          }}
        >
          {item.severity}
        </span>
      </header>

      <p style={{ margin: 0, fontSize: 13, color: '#CBD5E1' }}>{item.bodyMasked}</p>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', fontSize: 11, color: '#93A7BF' }}>
        <span>{new Date(item.createdAt).toLocaleString('th-TH')}</span>
        <span data-notification-trace={item.traceId}>traceId: {item.traceId}</span>
        {item.requiresStepUp ? (
          <span style={{ color: '#FDE68A' }}>Step-Up Required</span>
        ) : null}
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {allowedLink ? (
          <a
            href={item.deepLink}
            onClick={(e) => e.stopPropagation()}
            style={{
              minHeight: 44,
              minWidth: 44,
              display: 'inline-flex',
              alignItems: 'center',
              padding: '8px 12px',
              borderRadius: 10,
              border: '1px solid rgba(212,175,55,0.45)',
              color: '#FDE68A',
              textDecoration: 'none',
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            เปิดหน้าปลายทาง
          </a>
        ) : null}
        {unread ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onMarkRead?.(item);
            }}
            style={{
              minHeight: 44,
              minWidth: 44,
              padding: '8px 12px',
              borderRadius: 10,
              border: '1px solid rgba(16,185,129,0.4)',
              background: 'transparent',
              color: '#6EE7B7',
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            ทำเครื่องหมายว่าอ่านแล้ว
          </button>
        ) : null}
      </div>
    </article>
  );
}

export default NotificationItemCard;
