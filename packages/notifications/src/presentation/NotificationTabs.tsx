'use client';

// SSOT Phase 171 §3 — Persona-aware Notification Center tabs
// Canonical: packages/notifications/src/presentation/NotificationTabs.tsx
// - Tabs + server unread counters only; touch targets >= 44px on mobile.
import React from 'react';
import {
  NOTIFICATION_CATEGORY_LABELS,
  PERSONA_NOTIFICATION_TABS,
  type NotificationCategory,
  type NotificationPersona,
} from '../domain/notification.types';

export interface NotificationTabsProps {
  persona: NotificationPersona;
  active: NotificationCategory;
  onChange: (category: NotificationCategory) => void;
  /** Server-provided unread counters per category (never computed client-side). */
  counters?: Partial<Record<NotificationCategory, number>>;
}

function labelFor(persona: NotificationPersona, category: NotificationCategory): string {
  const entry = NOTIFICATION_CATEGORY_LABELS[category];
  if (persona === 'CLIENT') return entry.client;
  if (persona === 'CREATOR') return entry.creator;
  return entry.admin;
}

export function NotificationTabs({ persona, active, onChange, counters }: NotificationTabsProps) {
  const tabs = PERSONA_NOTIFICATION_TABS[persona] ?? PERSONA_NOTIFICATION_TABS.CLIENT;
  return (
    <div
      role="tablist"
      aria-label="หมวดการแจ้งเตือน"
      data-notification-tabs={persona}
      style={{
        display: 'flex',
        gap: 8,
        overflowX: 'auto',
        paddingBottom: 4,
        WebkitOverflowScrolling: 'touch',
        scrollbarWidth: 'none',
      }}
    >
      {tabs.map((category) => {
        const selected = active === category;
        const count = counters?.[category] ?? 0;
        return (
          <button
            key={category}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(category)}
            data-notification-tab={category}
            style={{
              minHeight: 44,
              minWidth: 44,
              padding: '8px 14px',
              borderRadius: 999,
              border: selected
                ? '1px solid #10B981'
                : '1px solid rgba(148,163,184,0.3)',
              background: selected ? 'rgba(16,185,129,0.16)' : '#111B2E',
              color: selected ? '#6EE7B7' : '#CBD5E1',
              fontWeight: selected ? 700 : 500,
              fontSize: 13,
              whiteSpace: 'nowrap',
              cursor: 'pointer',
            }}
          >
            {labelFor(persona, category)}
            {count > 0 ? (
              <span
                aria-label={`${count} รายการที่ยังไม่อ่าน`}
                style={{
                  marginLeft: 6,
                  padding: '1px 6px',
                  borderRadius: 999,
                  background: '#EF4444',
                  color: '#fff',
                  fontSize: 11,
                }}
              >
                {count > 99 ? '99+' : count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export default NotificationTabs;
