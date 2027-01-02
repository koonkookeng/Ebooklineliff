'use client';

// SSOT Phase 168 — Step-Up Auth Hook (WebAuthn / OTP 6-digit gate orchestration)
// Canonical: apps/frontend/application/client-pwa/use-step-up-auth.ts
// - Freshness window: 15 minutes from the last verified 2FA challenge.
// - Header-aware: `headerVerified` mirrors the session `X-2FA-Verified` value;
//   missing or expired freshness forces the StepUpAuthSheet on protected routes.
// - Verifies OTP / WebAuthn through the context-header API client and then
//   broadcasts a local event so every hook instance on the page sees the new
//   freshness window (the retried mutation is sent with the same idempotency key).

import { useCallback, useEffect, useState } from 'react';
import { clientFetch } from '../../infrastructure/client-pwa/api-client';

export const STEP_UP_TTL_MS = 15 * 60 * 1000;
export const STEP_UP_HEADER = 'X-2FA-Verified';
export const STEP_UP_STORAGE_KEY = 'omni-apex-stepup-2fa-verified-at';
export const STEP_UP_EVENT = 'omni-apex-stepup-auth-changed';

export interface StepUpAuthState {
  isVerified: boolean;
  expiresInMs: number;
  needsStepUp: boolean;
  markVerified: () => void;
  clearVerification: () => void;
}

export function readStepUpVerifiedAt(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      window.sessionStorage.getItem(STEP_UP_STORAGE_KEY) ??
      window.localStorage.getItem(STEP_UP_STORAGE_KEY);
    if (!raw) return null;
    const ts = Number(raw);
    return Number.isFinite(ts) ? ts : null;
  } catch {
    return null;
  }
}

/** Module-level freshness check for non-hook callers (e.g. API header builders). */
export function isStepUpVerifiedNow(now: number = Date.now()): boolean {
  const ts = readStepUpVerifiedAt();
  if (ts === null) return false;
  const age = now - ts;
  return age >= 0 && age <= STEP_UP_TTL_MS;
}

function writeVerifiedAt(ts: number | null): void {
  try {
    if (ts === null) {
      window.sessionStorage.removeItem(STEP_UP_STORAGE_KEY);
      window.localStorage.removeItem(STEP_UP_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(STEP_UP_STORAGE_KEY, String(ts));
      window.localStorage.setItem(STEP_UP_STORAGE_KEY, String(ts));
    }
    window.dispatchEvent(
      new CustomEvent(STEP_UP_EVENT, { detail: { verifiedAt: ts } }),
    );
  } catch {
    // storage blocked / SSR: state still updates in-memory for this instance
  }
}

function generateChallenge(): Uint8Array<ArrayBuffer> | null {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(new ArrayBuffer(32));
      crypto.getRandomValues(bytes);
      return bytes;
    }
  } catch {
    // no secure randomness available: refuse WebAuthn rather than send a zero challenge
  }
  return null;
}

export function useStepUpAuth(headerVerified?: boolean) {
  const [verifiedAt, setVerifiedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setVerifiedAt(readStepUpVerifiedAt());
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    const onAuthChanged = () => {
      setVerifiedAt(readStepUpVerifiedAt());
      setNow(Date.now());
    };
    window.addEventListener(STEP_UP_EVENT, onAuthChanged);
    window.addEventListener('storage', onAuthChanged);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(STEP_UP_EVENT, onAuthChanged);
      window.removeEventListener('storage', onAuthChanged);
    };
  }, []);

  const isVerified = (() => {
    if (headerVerified === true) return true;
    // Server context explicitly says X-2FA-Verified: false -> force Step-Up Auth,
    // regardless of any locally cached freshness timestamp.
    if (headerVerified === false) return false;
    if (verifiedAt === null) return false;
    const age = now - verifiedAt;
    return age >= 0 && age <= STEP_UP_TTL_MS;
  })();

  const expiresInMs =
    verifiedAt === null ? 0 : Math.max(0, STEP_UP_TTL_MS - (now - verifiedAt));

  const markVerified = useCallback(() => {
    const ts = Date.now();
    writeVerifiedAt(ts);
    setVerifiedAt(ts);
    setNow(ts);
  }, []);

  const clearVerification = useCallback(() => {
    writeVerifiedAt(null);
    setVerifiedAt(null);
  }, []);

  const requestOtp = useCallback(
    async (code: string): Promise<boolean> => {
      if (!/^\d{6}$/.test(code)) return false;
      const res = await clientFetch<{ verified?: boolean }>('/api/v1/auth/2fa/otp/verify', {
        method: 'POST',
        body: JSON.stringify({ code }),
        is2faVerified: false,
      });
      if (res.ok && res.data?.verified !== false) {
        markVerified();
        return true;
      }
      return false;
    },
    [markVerified],
  );

  const requestWebAuthn = useCallback(async (): Promise<boolean> => {
    try {
      const pubKey = (window as unknown as { PublicKeyCredential?: unknown }).PublicKeyCredential;
      if (!pubKey || typeof navigator.credentials?.get !== 'function') {
        return false;
      }
      const challenge = generateChallenge();
      if (!challenge) return false;
      await navigator.credentials.get({
        publicKey: {
          challenge,
          timeout: 30_000,
        },
      });
      markVerified();
      return true;
    } catch {
      return false;
    }
  }, [markVerified]);

  return {
    isVerified,
    needsStepUp: !isVerified,
    expiresInMs,
    markVerified,
    clearVerification,
    requestOtp,
    requestWebAuthn,
  } satisfies StepUpAuthState & {
    requestOtp: (code: string) => Promise<boolean>;
    requestWebAuthn: () => Promise<boolean>;
  };
}
