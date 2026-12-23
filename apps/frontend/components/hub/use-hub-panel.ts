// SSOT screenshot/1_hub/hub.md § right panel + design.md §5.3 (5 states).
// Canonical: apps/frontend/components/hub/use-hub-panel.ts
// - LIFF_INIT until the platform is detected, then LOADING -> SUCCESS | ERROR.
// - Compliance is public (`/api/v1/infra/golive`); the bank whitelist is
//   auth-gated, so a 401 becomes a "locked" widget instead of an error page.
'use client';

import { useCallback, useEffect, useState } from 'react';

export type HubPanelState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

export interface ComplianceSnapshot {
  status: string;
  database?: { up: boolean; elapsedMs: number };
  redis?: { up: boolean; elapsedMs: number };
  r2?: { up: boolean; elapsedMs: number };
  elapsedMs?: number;
  checkedAt?: string;
}

export type BanksWidget =
  | { kind: 'locked' }
  | { kind: 'list'; names: string[] }
  | { kind: 'unavailable' };

export interface HubPanelResult {
  state: HubPanelState;
  compliance: ComplianceSnapshot | null;
  banks: BanksWidget | null;
  error: string | null;
  retry: () => void;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Tolerant mapper: the BFF may return an array or an envelope. */
function normalizeBanks(raw: unknown): BanksWidget {
  const list = Array.isArray(raw)
    ? raw
    : isRecord(raw) && Array.isArray(raw['data'])
      ? (raw['data'] as unknown[])
      : isRecord(raw) && Array.isArray(raw['banks'])
        ? (raw['banks'] as unknown[])
        : null;
  if (!list) return { kind: 'unavailable' };
  const names = new Set<string>();
  for (const item of list) {
    if (!isRecord(item)) continue;
    const name = item['bankName'] ?? item['bankShortName'] ?? item['name'] ?? item['accountName'];
    if (typeof name === 'string' && name.trim()) names.add(name.trim());
    if (names.size >= 5) break;
  }
  return { kind: 'list', names: [...names] };
}

export function useHubPanel(platform: string | null): HubPanelResult {
  const [state, setState] = useState<HubPanelState>('LIFF_INIT');
  const [compliance, setCompliance] = useState<ComplianceSnapshot | null>(null);
  const [banks, setBanks] = useState<BanksWidget | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  const retry = useCallback(() => setNonce((value) => value + 1), []);

  useEffect(() => {
    if (platform === null) {
      setState('LIFF_INIT');
      return;
    }
    let cancelled = false;
    const load = async (): Promise<void> => {
      setState('LOADING');
      setError(null);
      try {
        const readyRes = await fetch('/api/v1/infra/golive', { cache: 'no-store' });
        const ready = (await readyRes.json().catch(() => null)) as unknown;
        if (!isRecord(ready) || typeof ready['status'] !== 'string') {
          throw new Error('readiness unavailable');
        }
        if (cancelled) return;
        setCompliance(ready as unknown as ComplianceSnapshot);

        try {
          const bankRes = await fetch('/api/v1/payment/receiving-banks', { cache: 'no-store' });
          if (bankRes.status === 401 || bankRes.status === 403) setBanks({ kind: 'locked' });
          else if (bankRes.ok) setBanks(normalizeBanks(await bankRes.json().catch(() => null)));
          else setBanks({ kind: 'unavailable' });
        } catch {
          setBanks({ kind: 'unavailable' });
        }
        if (!cancelled) setState('SUCCESS');
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'network error');
        setState('ERROR');
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [platform, nonce]);

  return { state, compliance, banks, error, retry };
}

export default useHubPanel;
