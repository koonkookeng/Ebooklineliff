'use client';

// SSOT Phase 170 §2.3 — real-time SLA status pill from telemetry endpoint
// Canonical: apps/frontend/presentation/admin-hq/AdminSlaStatusPill.tsx
// - Polls the public infra health telemetry proxy (NetworkOnly, no-store).
// - Shows 99.9%+ when healthy, Degraded when the telemetry probe fails.
import React, { useEffect, useState } from 'react';
import styles from './admin-hq.module.css';

export type AdminSlaStatus = 'LOADING' | 'HEALTHY' | 'DEGRADED';

export interface AdminSlaStatusPillProps {
  endpoint?: string;
  pollIntervalMs?: number;
  className?: string;
}

export function AdminSlaStatusPill({
  endpoint = '/api/v1/infra/health',
  pollIntervalMs = 30_000,
  className,
}: AdminSlaStatusPillProps) {
  const [status, setStatus] = useState<AdminSlaStatus>('LOADING');

  useEffect(() => {
    let cancelled = false;
    async function probe(): Promise<void> {
      try {
        const res = await fetch(endpoint, {
          method: 'GET',
          cache: 'no-store',
          headers: { Accept: 'application/json' },
        });
        const body = (await res.json().catch(() => null)) as {
          ok?: unknown;
          reachable?: unknown;
        } | null;
        if (cancelled) return;
        const healthy = res.ok && (body?.ok === true || body?.reachable === true);
        setStatus(healthy ? 'HEALTHY' : 'DEGRADED');
      } catch {
        if (!cancelled) setStatus('DEGRADED');
      }
    }
    void probe();
    const timer = window.setInterval(() => void probe(), pollIntervalMs);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [endpoint, pollIntervalMs]);

  const label =
    status === 'HEALTHY' ? 'SLA 99.9%+' : status === 'DEGRADED' ? 'SLA Degraded' : 'SLA …';
  const tone =
    status === 'HEALTHY'
      ? styles.slaPillHealthy
      : status === 'DEGRADED'
        ? styles.slaPillDegraded
        : styles.slaPillLoading;

  return (
    <span
      className={`${styles.slaPill} ${tone} ${className ?? ''}`}
      role="status"
      aria-live="polite"
      data-sla-status={status}
      title={`Telemetry ${endpoint}`}
    >
      <span className={styles.slaDot} aria-hidden="true" />
      {label}
    </span>
  );
}

export default AdminSlaStatusPill;
