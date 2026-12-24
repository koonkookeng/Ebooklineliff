// SSOT screenshot/0_home/home.md — 5-state data hook for the storefront home.
// Canonical: apps/frontend/components/home/use-home-data.ts
// - LIFF_INIT until the platform capability resolves; IDLE transitions into
//   LOADING for feed + trust in parallel; SUCCESS/ERROR are independent so a
//   trust outage never hides the catalog.
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { StorefrontFeed, StorefrontTrust } from '@repo/shared';
import { fetchStorefrontFeed, fetchStorefrontTrust } from '../../lib/storefront';
import type { StorefrontRequestContext } from '../../lib/context-headers';
import type { HomeUiState } from './HomeTrustPanel';

export const EMPTY_HOME_FEED: StorefrontFeed = {
  banners: [],
  categories: [],
  featuredProducts: [],
  bestsellerProducts: [],
  newReleases: [],
  sections: [],
};

export interface UseHomeDataResult {
  state: HomeUiState;
  trustState: HomeUiState;
  feed: StorefrontFeed;
  trust: StorefrontTrust | null;
  error: string | null;
  trustError: string | null;
  retry: () => void;
  retryTrust: () => void;
}

export function useHomeData(
  tenantId: string,
  platform: string | null,
  context: StorefrontRequestContext,
): UseHomeDataResult {
  const [state, setState] = useState<HomeUiState>('LIFF_INIT');
  const [trustState, setTrustState] = useState<HomeUiState>('LIFF_INIT');
  const [feed, setFeed] = useState<StorefrontFeed>(EMPTY_HOME_FEED);
  const [trust, setTrust] = useState<StorefrontTrust | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [trustError, setTrustError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const contextRef = useRef(context);
  contextRef.current = context;

  const retry = useCallback(() => setReloadNonce((value) => value + 1), []);
  const retryTrust = useCallback(() => setTrustState('IDLE'), []);

  // Platform detection -> LIFF_INIT until ready, then IDLE.
  useEffect(() => {
    if (platform === null) {
      setState('LIFF_INIT');
      setTrustState('LIFF_INIT');
      return;
    }
    setState('IDLE');
    setTrustState('IDLE');
  }, [platform, tenantId, reloadNonce]);

  // Feed: IDLE -> LOADING -> SUCCESS | ERROR
  useEffect(() => {
    if (state !== 'IDLE' || platform === null) return;
    let cancelled = false;
    setState('LOADING');
    setError(null);
    fetchStorefrontFeed(tenantId, { ...contextRef.current, idempotencyKey: undefined })
      .then((data) => {
        if (cancelled) return;
        setFeed({
          ...EMPTY_HOME_FEED,
          ...data,
          sections: Array.isArray(data.sections) ? data.sections : [],
        });
        setState('SUCCESS');
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        setError(reason instanceof Error ? reason.message : 'network error');
        setState('ERROR');
      });
    return () => {
      cancelled = true;
    };
  }, [state, platform, tenantId, reloadNonce]);

  // Trust panel: independent state machine so commerce stays available.
  useEffect(() => {
    if (trustState !== 'IDLE' || platform === null) return;
    let cancelled = false;
    setTrustState('LOADING');
    setTrustError(null);
    fetchStorefrontTrust(tenantId, { ...contextRef.current, idempotencyKey: undefined })
      .then((data) => {
        if (cancelled) return;
        setTrust(data);
        setTrustState('SUCCESS');
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        setTrustError(reason instanceof Error ? reason.message : 'network error');
        setTrustState('ERROR');
      });
    return () => {
      cancelled = true;
    };
  }, [trustState, platform, tenantId, reloadNonce]);

  return { state, trustState, feed, trust, error, trustError, retry, retryTrust };
}

export default useHomeData;
