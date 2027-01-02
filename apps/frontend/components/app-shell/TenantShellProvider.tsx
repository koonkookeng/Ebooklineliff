// SSOT Phase 167 D4/D6/D9 — Dynamic tenant shell provider
// Canonical: apps/frontend/components/app-shell/TenantShellProvider.tsx
// - Resolves tenant + persona, detects environment (LIFF / standalone PWA /
//   web portal), injects PWA CSS tokens, keeps the manifest link tenant-aware,
//   exposes the 5-state view machine + NETWORK overlay state, and purges user
//   caches when the tenant changes (D7).
'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { usePathname } from 'next/navigation';
import {
  type AppViewState,
  type NetworkSyncState,
  type PwaPersona,
  type TenantPwaConfig,
} from '@repo/shared';
import { manifestHref, resolvePwaPersona, resolveTenantPwaConfig } from '../../lib/pwa/manifest-resolver';
import {
  isSharedPersonaRoute,
  personaForRole,
  personaRouteOwner,
} from '../../lib/persona-routes';
import { purgePwaUserData } from '../../lib/pwa/cache-purge';
import { useCapability } from '../../platform/application/use-capability';

export type PwaShellEnvironment = 'LIFF' | 'STANDALONE_PWA' | 'WEB_PORTAL';

export interface TenantShellContextValue {
  tenantId: string;
  persona: PwaPersona;
  locale: string;
  currency: string;
  country: string;
  environment: PwaShellEnvironment;
  isLiff: boolean;
  isStandalonePwa: boolean;
  viewState: AppViewState;
  setViewState: (state: AppViewState) => void;
  syncState: NetworkSyncState;
  setSyncState: (state: NetworkSyncState) => void;
  traceId: string | null;
  setTraceId: (traceId: string | null) => void;
  theme: TenantPwaConfig;
}

function defaultPersonaForPath(pathname: string): PwaPersona {
  return (personaRouteOwner(pathname) ?? 'CLIENT') as PwaPersona;
}

const defaultTheme = resolveTenantPwaConfig('default');
const defaultTenantShell: TenantShellContextValue = {
  tenantId: 'default',
  persona: 'CLIENT',
  locale: 'th-TH',
  currency: 'THB',
  country: 'TH',
  environment: 'WEB_PORTAL',
  isLiff: false,
  isStandalonePwa: false,
  viewState: 'IDLE',
  setViewState: () => undefined,
  syncState: 'ONLINE',
  setSyncState: () => undefined,
  traceId: null,
  setTraceId: () => undefined,
  theme: defaultTheme,
};

const TenantShellContext = createContext<TenantShellContextValue>(defaultTenantShell);

function queryParam(name: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return new URLSearchParams(window.location.search).get(name);
  } catch {
    return null;
  }
}

/** Session persona cookie written by the web-auth BFF on login. */
function readPersonaCookie(): PwaPersona | null {
  if (typeof document === 'undefined') return null;
  try {
    for (const name of ['__Host-webauth-persona', 'webauth-persona']) {
      const prefix = `${name}=`;
      const entry = document.cookie
        .split(';')
        .map((part) => part.trim())
        .find((part) => part.startsWith(prefix));
      if (!entry) continue;
      const value = decodeURIComponent(entry.slice(prefix.length)).trim().toUpperCase();
      if (value === 'CLIENT' || value === 'CREATOR' || value === 'ADMIN') {
        return value as PwaPersona;
      }
    }
  } catch {
    // cookie access blocked / malformed
  }
  return null;
}

function detectStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const modes = ['(display-mode: standalone)', '(display-mode: minimal-ui)'];
    if (modes.some((query) => typeof window.matchMedia === 'function' && window.matchMedia(query).matches)) {
      return true;
    }
    return (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  } catch {
    return false;
  }
}

function createTraceId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `pwa-${crypto.randomUUID()}`;
    }
  } catch {
    // fall through
  }
  return `pwa-${Date.now().toString(36)}`;
}

export function TenantShellProvider({
  children,
  tenantId: initialTenantId = 'default',
  persona: fixedPersona,
}: {
  children: ReactNode;
  tenantId?: string;
  persona?: PwaPersona;
}) {
  const pathname = usePathname() ?? '/';
  const platform = useCapability('platform');
  const [tenantId, setTenantId] = useState<string>(initialTenantId);
  const [queryPersona, setQueryPersona] = useState<PwaPersona | null>(null);
  const [standalone, setStandalone] = useState(false);
  const [online, setOnline] = useState(true);
  const [viewState, setViewState] = useState<AppViewState>('IDLE');
  const [syncState, setSyncState] = useState<NetworkSyncState>('ONLINE');
  const [traceId, setTraceId] = useState<string | null>(null);
  const previousTenantRef = useRef<string | null>(null);
  const purgingRef = useRef(false);

  const persona: PwaPersona =
    fixedPersona ?? queryPersona ?? defaultPersonaForPath(pathname);

  const theme = useMemo(() => resolveTenantPwaConfig(tenantId), [tenantId]);
  const environment: PwaShellEnvironment =
    platform === 'LINE_LIFF' ? 'LIFF' : standalone ? 'STANDALONE_PWA' : 'WEB_PORTAL';

  // Mount-time URL hydration (tenant/persona) + environment/network observers.
  useEffect(() => {
    const urlTenant = queryParam('tenant')?.trim().toLowerCase() || null;
    if (urlTenant && urlTenant !== tenantId) {
      previousTenantRef.current = urlTenant;
      setTenantId(urlTenant);
    } else if (previousTenantRef.current === null) {
      previousTenantRef.current = tenantId;
    }

    setStandalone(detectStandaloneMode());
    const mql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    const onDisplayMode = () => setStandalone(detectStandaloneMode());
    mql?.addEventListener?.('change', onDisplayMode);
    const onInstalled = () => setStandalone(true);
    const onTenantSwitch = (event: Event) => {
      const detail = (event as CustomEvent<{ tenantId?: string; purged?: boolean }>).detail;
      if (detail?.tenantId) {
        // TenantSwitcher already purged before dispatching; avoid double purge.
        if (detail.purged) previousTenantRef.current = detail.tenantId;
        setTenantId(detail.tenantId);
      }
    };
    const onPopState = () => {
      const next = queryParam('tenant')?.trim().toLowerCase();
      if (next) setTenantId(next);
      const nextPersona = queryParam('persona');
      setQueryPersona(nextPersona ? resolvePwaPersona(nextPersona) : null);
    };
    window.addEventListener('appinstalled', onInstalled);
    window.addEventListener('pwa-tenant-switch', onTenantSwitch as EventListener);
    window.addEventListener('popstate', onPopState);
    return () => {
      mql?.removeEventListener?.('change', onDisplayMode);
      window.removeEventListener('appinstalled', onInstalled);
      window.removeEventListener('pwa-tenant-switch', onTenantSwitch as EventListener);
      window.removeEventListener('popstate', onPopState);
    };
    // mount-only hydration; later tenant changes flow through state/events
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep persona in sync with route changes (URL query overrides path owner).
  // Shared routes (/notifications) have no fixed owner: resolve from the
  // session cookie (or /api/auth/me role fallback) so every persona gets its
  // own chrome without redirecting through middleware.
  useEffect(() => {
    let cancelled = false;
    const urlPersona = queryParam('persona');
    if (urlPersona) {
      setQueryPersona(resolvePwaPersona(urlPersona));
      return () => {
        cancelled = true;
      };
    }
    const owner = personaRouteOwner(pathname);
    if (owner) {
      setQueryPersona(owner);
      return () => {
        cancelled = true;
      };
    }
    if (!fixedPersona && isSharedPersonaRoute(pathname)) {
      const cookiePersona = readPersonaCookie();
      if (cookiePersona) {
        setQueryPersona(cookiePersona);
        return () => {
          cancelled = true;
        };
      }
      setQueryPersona(null);
      if (typeof fetch === 'function') {
        void fetch('/api/auth/me', {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { Accept: 'application/json' },
        })
          .then((res) => (res.ok ? res.json() : null))
          .then((data: { user?: { role?: unknown } } | null) => {
            if (cancelled) return;
            const role = typeof data?.user?.role === 'string' ? data.user.role : '';
            const resolved = role ? personaForRole(role) : null;
            if (resolved) setQueryPersona(resolved);
          })
          .catch(() => undefined);
      }
      return () => {
        cancelled = true;
      };
    }
    setQueryPersona(null);
    return () => {
      cancelled = true;
    };
  }, [fixedPersona, pathname]);

  // Tenant-switch purge (skip the initial hydration assignment).
  useEffect(() => {
    if (previousTenantRef.current === null) {
      previousTenantRef.current = tenantId;
      return;
    }
    if (previousTenantRef.current === tenantId) return;
    previousTenantRef.current = tenantId;
    if (purgingRef.current) return;
    purgingRef.current = true;
    void purgePwaUserData('tenant-switch')
      .catch(() => undefined)
      .finally(() => {
        purgingRef.current = false;
      });
  }, [tenantId]);

  // Network overlay state (ONLINE / OFFLINE_READY / SYNCING).
  useEffect(() => {
    const initialOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
    setOnline(initialOnline);
    setSyncState(initialOnline ? 'ONLINE' : 'OFFLINE_READY');
    const onOnline = () => {
      setOnline(true);
      setSyncState('ONLINE');
    };
    const onOffline = () => {
      setOnline(false);
      setSyncState('OFFLINE_READY');
    };
    const onSyncState = (event: Event) => {
      const detail = (event as CustomEvent<{ state?: NetworkSyncState }>).detail;
      if (detail?.state === 'ONLINE' || detail?.state === 'OFFLINE_READY' || detail?.state === 'SYNCING') {
        setSyncState(detail.state);
      }
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('pwa-sync-state', onSyncState as EventListener);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('pwa-sync-state', onSyncState as EventListener);
    };
  }, []);

  // CSS token injection (Deep Navy Slate / Emerald / Gold + safe areas).
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.style.setProperty('--pwa-bg', theme.backgroundColor);
    root.style.setProperty('--pwa-surface', '#111B2E');
    root.style.setProperty('--surface-color', '#111B2E');
    root.style.setProperty('--accent-emerald', '#10B981');
    root.style.setProperty('--accent-gold', '#D4AF37');
    root.style.setProperty('--safe-top', 'env(safe-area-inset-top, 0px)');
    root.style.setProperty('--safe-bottom', 'env(safe-area-inset-bottom, 0px)');
    root.style.setProperty('--font-family', 'var(--font-tenant, "Prompt", sans-serif)');
    // Preserve tenant company-theme brand tokens; only provide fallbacks.
    const currentPrimary = window.getComputedStyle(root).getPropertyValue('--primary-color').trim();
    if (!currentPrimary) root.style.setProperty('--primary-color', theme.accentColor);
    const currentAccent = window.getComputedStyle(root).getPropertyValue('--accent-color').trim();
    if (!currentAccent) root.style.setProperty('--accent-color', '#D4AF37');
    root.dataset.pwaEnvironment = environment;
    root.dataset.pwaPersona = persona;
  }, [theme, environment, persona]);

  // Tenant/persona aware manifest link (metadata provides the default link).
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const href = manifestHref({ tenant: tenantId, persona });
    let link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'manifest';
      document.head.appendChild(link);
    }
    link.setAttribute('href', href);
  }, [tenantId, persona]);

  const value = useMemo<TenantShellContextValue>(
    () => ({
      tenantId,
      persona,
      locale: 'th-TH',
      currency: 'THB',
      country: 'TH',
      environment,
      isLiff: environment === 'LIFF',
      isStandalonePwa: environment === 'STANDALONE_PWA',
      viewState,
      setViewState,
      syncState,
      setSyncState,
      traceId,
      setTraceId,
      theme,
    }),
    [tenantId, persona, environment, viewState, syncState, traceId, theme],
  );

  // Keep `online` referenced for consumers that want a fresh derived state.
  void online;

  return <TenantShellContext.Provider value={value}>{children}</TenantShellContext.Provider>;
}

export function useTenantShell(): TenantShellContextValue {
  return useContext(TenantShellContext);
}

export function newPwaTraceId(): string {
  return createTraceId();
}

export default TenantShellProvider;
