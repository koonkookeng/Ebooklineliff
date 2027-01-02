'use client';

// SSOT Phase 171 §4/§5 — Push Consent & Quiet Hours sheet
// Canonical: packages/notifications/src/presentation/PushConsentSheet.tsx
// - Explains PDPA scope BEFORE any Notification.requestPermission() call; the
//   actual permission request only fires from the explicit confirm button.
// - `criticalSecurityBypass` is displayed as a locked true badge — there is no
//   toggle that could disable critical security alerts.
import React, { useEffect, useState } from 'react';
import {
  QUIET_HOURS_TIME_PATTERN,
  quietHoursStatusLabel,
} from '../domain/quiet-hours.policy';
import type {
  NotificationPersona,
  NotificationPreferenceDTO,
} from '../domain/notification.types';
import type { NotificationPreferenceUpdate } from '../domain/push-subscription.schema';
import type { PushPermissionState } from '../infrastructure/push-permission.adapter';

export interface PushConsentSheetProps {
  open: boolean;
  persona: NotificationPersona;
  preferences: NotificationPreferenceDTO | null;
  permissionState: PushPermissionState;
  busy?: boolean;
  error?: string | null;
  onClose: () => void;
  /** Explicit user gesture: request permission + subscribe + save preference. */
  onConsentAndEnable: () => Promise<void> | void;
  onSaveQuietHours: (update: NotificationPreferenceUpdate) => Promise<void> | void;
  onDisablePush?: () => Promise<void> | void;
}

const DEFAULT_CATEGORIES = {
  ORDERS_LEARNING: true,
  FINANCE_SLIP: true,
  SYSTEM_SECURITY: true,
};

export function PushConsentSheet({
  open,
  persona,
  preferences,
  permissionState,
  busy = false,
  error,
  onClose,
  onConsentAndEnable,
  onSaveQuietHours,
  onDisablePush,
}: PushConsentSheetProps) {
  const [quietEnabled, setQuietEnabled] = useState(preferences?.quietHours.enabled ?? false);
  const [startTime, setStartTime] = useState(preferences?.quietHours.startTime ?? '22:00');
  const [endTime, setEndTime] = useState(preferences?.quietHours.endTime ?? '07:00');
  const [timezone, setTimezone] = useState(preferences?.quietHours.timezone ?? 'Asia/Bangkok');
  const [categories, setCategories] = useState(
    preferences?.categories ?? DEFAULT_CATEGORIES,
  );
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!preferences) return;
    setQuietEnabled(preferences.quietHours.enabled);
    setStartTime(preferences.quietHours.startTime);
    setEndTime(preferences.quietHours.endTime);
    setTimezone(preferences.quietHours.timezone);
    setCategories(preferences.categories);
  }, [preferences]);

  if (!open) return null;

  async function saveQuietHours() {
    if (!QUIET_HOURS_TIME_PATTERN.test(startTime) || !QUIET_HOURS_TIME_PATTERN.test(endTime)) {
      setLocalError('รูปแบบเวลาต้องเป็น HH:mm เช่น 22:00 / 07:00');
      return;
    }
    setLocalError(null);
    await onSaveQuietHours({
      pushEnabled: preferences?.pushEnabled ?? false,
      quietHours: { enabled: quietEnabled, startTime, endTime, timezone },
      categories,
      // Locked SSOT invariant — always true and never user-editable.
      criticalSecurityBypass: true,
    });
  }

  const permissionDenied = permissionState === 'denied';
  const permissionUnsupported = permissionState === 'unsupported';

  return (
    <div
      role="presentation"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 120,
        background: 'rgba(2,6,23,0.65)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-end',
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label="ตั้งค่าการแจ้งเตือนและ Quiet Hours"
        data-push-consent-sheet="true"
        data-persona={persona}
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 520,
          maxHeight: '88vh',
          overflowY: 'auto',
          background: '#111B2E',
          color: '#E8EEF7',
          borderRadius: '16px 16px 0 0',
          border: '1px solid rgba(148,163,184,0.25)',
          padding: 16,
          paddingBottom: 'calc(16px + env(safe-area-inset-bottom, 0px))',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 16 }}>การแจ้งเตือน & Quiet Hours</h2>
            <p style={{ margin: '4px 0 0', fontSize: 12, color: '#93A7BF' }}>
              {quietHoursStatusLabel(
                { enabled: quietEnabled, startTime, endTime, timezone },
                new Date(),
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิด"
            style={{
              minHeight: 44,
              minWidth: 44,
              borderRadius: 10,
              border: '1px solid rgba(148,163,184,0.35)',
              background: 'transparent',
              color: '#CBD5E1',
              cursor: 'pointer',
            }}
          >
            ✕
          </button>
        </header>

        <div
          data-pdpa-consent-copy="true"
          style={{
            borderRadius: 12,
            border: '1px solid rgba(16,185,129,0.35)',
            background: 'rgba(16,185,129,0.08)',
            padding: 12,
            fontSize: 12,
            lineHeight: 1.6,
            color: '#CBD5E1',
          }}
        >
          <strong>คำยินยอม PDPA:</strong> เราเก็บเฉพาะ Web Push endpoint/device ID
          เพื่อส่งแจ้งเตือนสถานะคำสั่งซื้อ การเงิน และความปลอดภัย
          ข้อความที่แสดงจะถูก Mask ข้อมูลส่วนบุคคลจากเซิร์ฟเวอร์แล้ว
          และคุณสามารถเพิกถอน/ลบ Subscription ได้ทุกเมื่อเมื่อออกจากระบบ
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: 12, color: '#93A7BF' }}>
            สถานะสิทธิ์เบราว์เซอร์: <strong>{permissionState}</strong>
          </span>
          {preferences?.pushEnabled ? (
            <>
              <span
                data-push-enabled="true"
                style={{
                  fontSize: 11,
                  padding: '3px 8px',
                  borderRadius: 999,
                  background: 'rgba(16,185,129,0.16)',
                  color: '#6EE7B7',
                }}
              >
                เปิด Push แล้ว
              </span>
              {onDisablePush ? (
                <button
                  type="button"
                  onClick={() => void onDisablePush()}
                  disabled={busy}
                  style={{
                    minHeight: 44,
                    padding: '8px 12px',
                    borderRadius: 10,
                    border: '1px solid rgba(244,63,94,0.5)',
                    background: 'transparent',
                    color: '#FDA4AF',
                    cursor: 'pointer',
                  }}
                >
                  ปิด Push
                </button>
              ) : null}
            </>
          ) : (
            <button
              type="button"
              data-push-consent-enable="true"
              onClick={() => void onConsentAndEnable()}
              disabled={busy || permissionDenied || permissionUnsupported}
              style={{
                minHeight: 44,
                minWidth: 44,
                padding: '10px 14px',
                borderRadius: 10,
                border: '1px solid rgba(16,185,129,0.5)',
                background: '#065F46',
                color: '#ECFDF5',
                fontWeight: 700,
                cursor: 'pointer',
                opacity: permissionDenied || permissionUnsupported ? 0.5 : 1,
              }}
            >
              {busy ? 'กำลังสมัคร…' : 'ยินยอมและเปิด Web Push'}
            </button>
          )}
        </div>

        {permissionUnsupported ? (
          <p role="status" style={{ margin: 0, fontSize: 12, color: '#FCD34D' }}>
            เบราว์เซอร์/LINE LIFF นี้ไม่รองรับ Web Push — ระบบจะใช้ In-App Stream
            และ LINE OA/LIFF Alert แทนโดยไม่ทำให้หน้าพัง
          </p>
        ) : null}
        {permissionDenied ? (
          <p role="alert" style={{ margin: 0, fontSize: 12, color: '#FDA4AF' }}>
            สิทธิ์แจ้งเตือนถูกปฏิเสธในเบราว์เซอร์ กรุณาเปิดในการตั้งค่าเบราว์เซอร์
          </p>
        ) : null}

        <fieldset
          style={{
            border: '1px solid rgba(148,163,184,0.25)',
            borderRadius: 12,
            padding: 12,
            margin: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <legend style={{ fontSize: 13, fontWeight: 700, padding: '0 4px' }}>Quiet Hours</legend>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 44 }}>
            <input
              type="checkbox"
              checked={quietEnabled}
              onChange={(e) => setQuietEnabled(e.target.checked)}
              style={{ width: 20, height: 20 }}
            />
            <span style={{ fontSize: 13 }}>เปิด Quiet Hours (เซิร์ฟเวอร์เป็นผู้ตัดสินใจ)</span>
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <label style={{ fontSize: 12, color: '#CBD5E1' }}>
              เริ่ม
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                style={inputStyle}
              />
            </label>
            <label style={{ fontSize: 12, color: '#CBD5E1' }}>
              สิ้นสุด
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                style={inputStyle}
              />
            </label>
            <label style={{ fontSize: 12, color: '#CBD5E1' }}>
              Timezone (IANA)
              <input
                type="text"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                style={inputStyle}
              />
            </label>
          </div>

          <div
            data-critical-security-bypass-locked="true"
            aria-label="Critical Security Bypass ล็อกเป็น true เสมอ"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              borderRadius: 10,
              border: '1px solid rgba(244,63,94,0.4)',
              background: 'rgba(244,63,94,0.08)',
              padding: '8px 10px',
              fontSize: 12,
              color: '#FDA4AF',
            }}
          >
            <span>
              <strong>Critical Security Bypass:</strong> เปิดตลอด (ล็อกไว้ ไม่สามารถปิดได้)
            </span>
            <span aria-hidden="true">🔒 true</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {(
              [
                ['ORDERS_LEARNING', 'คำสั่งซื้อ/การเรียน'],
                ['FINANCE_SLIP', 'การเงิน/สลิป'],
                ['SYSTEM_SECURITY', 'ระบบ/ความปลอดภัย'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 44 }}>
                <input
                  type="checkbox"
                  checked={categories[key]}
                  onChange={(e) =>
                    setCategories((prev) => ({ ...prev, [key]: e.target.checked }))
                  }
                  style={{ width: 20, height: 20 }}
                />
                <span style={{ fontSize: 13 }}>{label}</span>
              </label>
            ))}
          </div>

          <button
            type="button"
            data-save-quiet-hours="true"
            onClick={() => void saveQuietHours()}
            disabled={busy}
            style={{
              minHeight: 44,
              borderRadius: 10,
              border: '1px solid rgba(212,175,55,0.5)',
              background: 'rgba(212,175,55,0.12)',
              color: '#FDE68A',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {busy ? 'กำลังบันทึก…' : 'บันทึก Quiet Hours'}
          </button>
        </fieldset>

        {localError ? (
          <p role="alert" style={{ margin: 0, fontSize: 12, color: '#FDA4AF' }}>
            {localError}
          </p>
        ) : null}
        {error ? (
          <p role="alert" style={{ margin: 0, fontSize: 12, color: '#FDA4AF' }}>
            {error}
          </p>
        ) : null}
      </section>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  display: 'block',
  marginTop: 4,
  minHeight: 44,
  padding: '8px 10px',
  borderRadius: 10,
  border: '1px solid rgba(148,163,184,0.35)',
  background: '#0B1220',
  color: '#E8EEF7',
  fontSize: 13,
};

export default PushConsentSheet;
