'use client';

// SSOT Phase 170 §3.2 — Quick Triage server-fed panel
// Canonical: apps/frontend/presentation/admin-hq/QuickTriagePanel.tsx
// - Fetches the urgent queue from the server (NetworkOnly), renders one-case
//   focus cards with mask/policy guard and 5-state boundary.
import React, { useCallback, useEffect, useState } from 'react';
import type { AppViewState } from '@repo/shared';
import { StateBoundary } from '../../components/app-shell/StateBoundary';
import { createAdminApi } from '../../infrastructure/admin-hq/admin-api-client';
import type { QuickTriageCase } from '../../domain/admin-hq/admin-hq.types';
import { QuickTriageCard } from './QuickTriageCard';

export interface QuickTriagePanelProps {
  tenant: string;
  actorId?: string;
}

export function QuickTriagePanel({ tenant, actorId = 'admin' }: QuickTriagePanelProps) {
  const [state, setState] = useState<AppViewState>('LIFF_INIT');
  const [items, setItems] = useState<QuickTriageCase[]>([]);
  const [index, setIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [traceId, setTraceId] = useState<string | null>(null);

  const api = createAdminApi({ tenantId: tenant, actorId });

  const load = useCallback(async () => {
    setState('LOADING');
    setError(null);
    const res = await api.quickTriageQueue();
    if (res.ok && res.data) {
      setItems(res.data.items ?? []);
      setTraceId(res.traceId);
      setIndex(0);
      setState('SUCCESS');
    } else {
      setError(res.traceId ? `โหลดคิวไม่สำเร็จ (${res.error ?? res.status})` : 'ไม่สามารถโหลดคิวแบบเร่งด่วนได้');
      setTraceId(res.traceId ?? `triage-${Date.now().toString(36)}`);
      setState('ERROR');
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  const current = items[index] ?? null;

  async function submitDecision(input: {
    caseId: string;
    decision: 'APPROVE' | 'REJECT' | 'HOLD';
    reasonCode: string;
    idempotencyKey: string;
  }) {
    const res = await api.submitTriageDecision(input.caseId, input.decision, {
      idempotencyKey: input.idempotencyKey,
      stepUpVerified: true,
      reasonCode: input.reasonCode,
    });
    if (!res.ok) throw new Error(res.error ?? 'บันทึกคำตัดสินไม่สำเร็จ');
    setItems((prev) => prev.filter((item) => item.id !== input.caseId));
    setIndex(0);
  }

  return (
    <section aria-label="Quick Triage Mode" data-quick-triage-panel="true">
      <StateBoundary
        state={state}
        onRetry={() => void load()}
        errorMessage={error ?? undefined}
        traceId={traceId}
        loadingLabel="กำลังโหลดคิว Quick Triage…"
      >
        {current ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <QuickTriageCard caseData={current} onDecision={submitDecision} />
            {items.length > 1 ? (
              <button
                type="button"
                className="rounded-lg border px-3 py-2 text-sm"
                onClick={() => setIndex((i) => (i + 1) % items.length)}
              >
                ถัดไป ({index + 1}/{items.length})
              </button>
            ) : null}
          </div>
        ) : (
          <p style={{ color: '#93a7bf', fontSize: 13 }}>ไม่มีเคสด่วนในคิว</p>
        )}
      </StateBoundary>
    </section>
  );
}

export default QuickTriagePanel;
