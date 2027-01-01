// SSOT Phase 167 D12/D19 — /profile per-topic push consent toggles
// Canonical: apps/frontend/components/pwa/PushTopicPreferences.tsx
// - Per-persona topics from PWA_PUSH_TOPIC_LABELS.
// - `security_alert` is mandatory/critical and always enabled (disabled toggle).
// - Requesting permission happens only after explicit user click on enable.
'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  PUSH_CRITICAL_TOPIC,
  PWA_PUSH_TOPIC_LABELS,
  topicsForPersona,
  type PwaPersona,
  type PushTopic,
} from '@repo/shared';
import { useTenantShell } from '../app-shell/TenantShellProvider';
import {
  getPushSubscriptionStatus,
  getPushSupportState,
  subscribeToPwaPush,
  unsubscribePwaPush,
  updatePushTopics,
  PushSubscriptionError,
  type PushSupportState,
} from '../../lib/pwa/push-subscription';
import styles from './push-preferences.module.css';

export interface PushTopicPreferencesProps {
  tenantId?: string;
  persona?: PwaPersona;
}

export function PushTopicPreferences({ tenantId, persona }: PushTopicPreferencesProps) {
  const shell = useTenantShell();
  const effectiveTenant = tenantId ?? shell.tenantId;
  const effectivePersona = persona ?? shell.persona;
  const [support, setSupport] = useState<PushSupportState | null>(null);
  const [subscribed, setSubscribed] = useState(false);
  const [selected, setSelected] = useState<Set<PushTopic>>(() => new Set([PUSH_CRITICAL_TOPIC]));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const topicMeta = useMemo(
    () => PWA_PUSH_TOPIC_LABELS.filter((meta) => meta.personas.includes(effectivePersona)),
    [effectivePersona],
  );

  const load = useCallback(async () => {
    setLoading(true);
    const nextSupport = getPushSupportState();
    setSupport(nextSupport);
    try {
      const status = await getPushSubscriptionStatus();
      setSubscribed(status.subscribed);
      const enabled = status.meta?.topics?.length
        ? status.meta.topics
        : [PUSH_CRITICAL_TOPIC];
      setSelected(new Set(topicsForPersona(effectivePersona, enabled)));
    } catch {
      setSubscribed(false);
      setSelected(new Set([PUSH_CRITICAL_TOPIC]));
    } finally {
      setLoading(false);
    }
  }, [effectivePersona]);

  useEffect(() => {
    void load();
    const onChange = () => void load();
    window.addEventListener('pwa-push-state-change', onChange);
    return () => window.removeEventListener('pwa-push-state-change', onChange);
  }, [load]);

  async function enablePush(): Promise<void> {
    if (saving) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const result = await subscribeToPwaPush({
        tenantId: effectiveTenant,
        persona: effectivePersona,
        topics: [...selected],
      });
      setSelected(new Set(result.topics));
      setSubscribed(true);
      setSupport(getPushSupportState());
      setMessage('เปิดการแจ้งเตือนแล้ว');
    } catch (err) {
      setError(
        err instanceof PushSubscriptionError || err instanceof Error
          ? err.message
          : 'ไม่สามารถเปิดการแจ้งเตือนได้',
      );
      setSupport(getPushSupportState());
    } finally {
      setSaving(false);
    }
  }

  async function disablePush(): Promise<void> {
    if (saving) return;
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      await unsubscribePwaPush({ notifyBackend: true, persona: effectivePersona });
      setSubscribed(false);
      setSelected(new Set([PUSH_CRITICAL_TOPIC]));
      setMessage('ปิดการแจ้งเตือนแล้ว');
    } catch {
      setError('ไม่สามารถปิดการแจ้งเตือนได้ กรุณาลองใหม่');
    } finally {
      setSaving(false);
    }
  }

  async function toggleTopic(topic: PushTopic, enabled: boolean): Promise<void> {
    if (topic === PUSH_CRITICAL_TOPIC) return;
    const previous = selected;
    const next = new Set(previous);
    if (enabled) next.add(topic);
    else next.delete(topic);
    next.add(PUSH_CRITICAL_TOPIC);
    setSelected(next);
    setError(null);
    setMessage(null);
    if (!subscribed) return;
    setSaving(true);
    try {
      const meta = await updatePushTopics({
        tenantId: effectiveTenant,
        persona: effectivePersona,
        topics: [...next],
      });
      if (meta) setSelected(new Set(topicsForPersona(effectivePersona, meta.topics)));
      setMessage('บันทึกการตั้งค่าการแจ้งเตือนแล้ว');
    } catch {
      setSelected(previous);
      setError('บันทึกการตั้งค่าการแจ้งเตือนไม่สำเร็จ');
    } finally {
      setSaving(false);
    }
  }

  if (loading && support === null) {
    return (
      <div className={styles.wrap} aria-busy="true">
        <p className={styles.statusText}>กำลังตรวจสอบสถานะการแจ้งเตือน…</p>
      </div>
    );
  }

  const unsupported = support === 'unsupported';
  const denied = support === 'denied';

  return (
    <div className={styles.wrap} data-push-preferences={effectivePersona}>
      <div className={styles.headRow}>
        <p className={styles.statusText}>
          {unsupported
            ? 'อุปกรณ์หรือเบราว์เซอร์นี้ไม่รองรับการแจ้งเตือนแบบ Push'
            : denied
              ? 'การแจ้งเตือนถูกปิดในเบราว์เซอร์ — เปิดได้จากการตั้งค่าเว็บไซต์ในเบราว์เซอร์'
              : subscribed
                ? 'เปิดการแจ้งเตือนอยู่ — เลือกหมวดที่ต้องการรับได้ด้านล่าง'
                : 'ยังไม่ได้เปิดการแจ้งเตือน — กดปุ่มเพื่อขออนุญาตจากเบราว์เซอร์'}
        </p>
        <span className={`${styles.badge} ${subscribed ? '' : styles.badgeMuted}`}>
          {subscribed ? 'เปิดใช้งาน' : 'ปิดอยู่'}
        </span>
      </div>

      <ul className={styles.list} aria-label="หมวดการแจ้งเตือน">
        {topicMeta.map((meta) => {
          const critical = meta.topic === PUSH_CRITICAL_TOPIC || meta.critical;
          const checked = critical || selected.has(meta.topic);
          const inputId = `push-topic-${meta.topic}`;
          return (
            <li
              key={meta.topic}
              className={`${styles.item} ${critical ? styles.itemLocked : ''}`}
            >
              <div className={styles.itemText}>
                <span className={styles.itemTitle}>
                  <label htmlFor={inputId}>{meta.label}</label>
                  {critical ? <span className={styles.criticalTag}>Critical</span> : null}
                </span>
                <p className={styles.itemDesc}>{meta.description}</p>
              </div>
              <span className={styles.switch}>
                <input
                  id={inputId}
                  type="checkbox"
                  checked={checked}
                  disabled={critical || unsupported || saving}
                  aria-describedby={`${inputId}-desc`}
                  onChange={(event) => void toggleTopic(meta.topic, event.target.checked)}
                />
                <span className={styles.switchTrack} aria-hidden="true" />
              </span>
              <span id={`${inputId}-desc`} style={{ display: 'none' }}>
                {critical
                  ? 'การแจ้งเตือนความปลอดภัยเป็นหมวดบังคับและเปิดเสมอ'
                  : meta.description}
              </span>
            </li>
          );
        })}
      </ul>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className={styles.message} role="status">
          {message}
        </p>
      ) : null}

      {!unsupported && !denied ? (
        <div className={styles.actions}>
          {subscribed ? (
            <button
              type="button"
              className="pwa-btn pwa-btn-ghost"
              onClick={() => void disablePush()}
              disabled={saving}
              aria-busy={saving}
            >
              {saving ? 'กำลังบันทึก…' : 'ปิดการแจ้งเตือนทั้งหมด'}
            </button>
          ) : (
            <button
              type="button"
              className="pwa-btn pwa-btn-primary"
              onClick={() => void enablePush()}
              disabled={saving}
              aria-busy={saving}
            >
              {saving ? 'กำลังเปิด…' : 'เปิดการแจ้งเตือน'}
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}

export default PushTopicPreferences;
