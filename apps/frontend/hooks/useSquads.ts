// SSOT Phase 096 BDD-1 — Squad hook (5-state, create/join/detail)
// Canonical: apps/frontend/hooks/useSquads.ts
// - Zero-dep beyond the squad client.
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { squadApi, type SquadDetail, type SquadStatus } from '../lib/squad/squad-client';

export function useSquads() {
  const [status, setStatus] = useState<SquadStatus>('LIFF_INIT');
  const [error, setError] = useState<string | null>(null);
  const [mine, setMine] = useState<Array<{ id: string; name: string }>>([]);
  const [detail, setDetail] = useState<SquadDetail | null>(null);
  // Bumped on unmount and on every new request: stale responses are dropped.
  const generation = useRef(0);

  const load = useCallback(async () => {
    const gen = ++generation.current;
    setStatus('LOADING');
    setError(null);
    try {
      const rows = await squadApi().mine();
      if (gen !== generation.current) return;
      setMine(rows);
      setStatus('IDLE');
    } catch (e) {
      if (gen !== generation.current) return;
      setStatus('ERROR');
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => {
      clearTimeout(t);
      generation.current += 1;
    };
  }, [load]);

  async function open(squadId: string): Promise<void> {
    const gen = ++generation.current;
    setStatus('LOADING');
    try {
      const next = await squadApi().detail(squadId);
      if (gen !== generation.current) return;
      setDetail(next);
      setStatus('SUCCESS');
    } catch (e) {
      if (gen !== generation.current) return;
      setStatus('ERROR');
      setError((e as Error).message);
    }
  }

  return { status, error, mine, detail, load, open, retry: () => void load() };
}
