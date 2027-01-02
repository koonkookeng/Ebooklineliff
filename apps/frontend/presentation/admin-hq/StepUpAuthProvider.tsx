'use client';

// SSOT Phase 170 §1/§6 — Step-Up Auth Provider for Admin HQ
// Canonical: apps/frontend/presentation/admin-hq/StepUpAuthProvider.tsx
// - Shares the 15-minute Step-Up freshness window across Admin HQ and exposes
//   openStepUp()/closeStepUp() so Circuit Breaker, Slip decisions, KYC review,
//   Quick Triage and PDPA unmask flows can request WebAuthn/OTP challenge.
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useStepUpAuth } from '../../application/client-pwa/use-step-up-auth';
import { StepUpAuthSheet } from '../client-pwa/StepUpAuthSheet';

export interface StepUpAuthContextValue extends ReturnType<typeof useStepUpAuth> {
  openStepUp: (options?: { title?: string; onVerified?: () => void; onCancel?: () => void }) => void;
  closeStepUp: () => void;
}

const StepUpAuthContext = createContext<StepUpAuthContextValue | null>(null);

interface SheetState {
  open: boolean;
  title?: string;
  onVerified?: () => void;
  onCancel?: () => void;
}

export function StepUpAuthProvider({ children }: { children: React.ReactNode }) {
  const auth = useStepUpAuth();
  const [sheet, setSheet] = useState<SheetState>({ open: false });

  const openStepUp = useCallback(
    (options?: { title?: string; onVerified?: () => void; onCancel?: () => void }) => {
      setSheet({
        open: true,
        title: options?.title,
        onVerified: options?.onVerified,
        onCancel: options?.onCancel,
      });
    },
    [],
  );

  const closeStepUp = useCallback(() => {
    setSheet((current) => ({ ...current, open: false }));
  }, []);

  const value = useMemo<StepUpAuthContextValue>(
    () => ({ ...auth, openStepUp, closeStepUp }),
    [auth, openStepUp, closeStepUp],
  );

  return (
    <StepUpAuthContext.Provider value={value}>
      {children}
      <StepUpAuthSheet
        open={sheet.open}
        title={sheet.title ?? 'ยืนยัน Step-Up Auth (WebAuthn / OTP)'}
        headerVerified={false}
        onVerified={() => {
          auth.markVerified();
          sheet.onVerified?.();
          setSheet((current) => ({ ...current, open: false }));
        }}
        onCancel={() => {
          sheet.onCancel?.();
          setSheet((current) => ({ ...current, open: false }));
        }}
      />
    </StepUpAuthContext.Provider>
  );
}

export function useStepUpAuthContext(): StepUpAuthContextValue {
  const ctx = useContext(StepUpAuthContext);
  if (!ctx) throw new Error('useStepUpAuthContext must be used inside StepUpAuthProvider');
  return ctx;
}

/** Non-throwing variant for components that may render outside Admin HQ. */
export function useStepUpAuthOptional(): StepUpAuthContextValue | null {
  return useContext(StepUpAuthContext);
}

export default StepUpAuthProvider;
