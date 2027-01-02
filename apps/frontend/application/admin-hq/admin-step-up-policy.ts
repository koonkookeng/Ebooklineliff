// SSOT Phase 170 — Admin step-up + 6 header mutation policy helpers
// Canonical: apps/frontend/application/admin-hq/admin-step-up-policy.ts
// - Sensitive mutations (Circuit Breaker, Approve/Reject Slip, 30s PDPA
//   Unmask, Audit Override, KYC Decision) require fresh Step-Up + reason code
//   + idempotency key. Pure helpers (testable, zero runtime deps).
import {
  ADMIN_MUTATION_REASON_CODES,
  requiresStepUp,
  validateReasonCode,
  type AdminSensitiveAction,
} from '../../domain/admin-hq/admin-hq.types';

export interface AdminMutationPrecheck {
  allowed: boolean;
  missing: Array<'STEP_UP' | 'REASON_CODE' | 'IDEMPOTENCY_KEY' | 'CONFIRMATION'>;
}

export function precheckAdminMutation(input: {
  action: AdminSensitiveAction | string;
  stepUpVerified: boolean;
  reasonCode?: string;
  idempotencyKey?: string;
  confirmed?: boolean;
}): AdminMutationPrecheck {
  const missing: AdminMutationPrecheck['missing'] = [];
  if (requiresStepUp(input.action) && !input.stepUpVerified) missing.push('STEP_UP');
  if (!input.reasonCode || !validateReasonCode(input.reasonCode)) missing.push('REASON_CODE');
  if (!input.idempotencyKey || input.idempotencyKey.trim().length < 8) missing.push('IDEMPOTENCY_KEY');
  if (input.confirmed !== true) missing.push('CONFIRMATION');
  return { allowed: missing.length === 0, missing };
}

export function describeStepUpRequirement(action: AdminSensitiveAction | string): string {
  if (!requiresStepUp(action)) return 'ไม่ต้องยืนยันตัวตนเพิ่ม';
  return `ต้องยืนยัน Step-Up Auth (WebAuthn/OTP) + เหตุผล (${ADMIN_MUTATION_REASON_CODES.length} reason codes) ก่อนดำเนินการ`;
}

export interface QuickTriageConfirmationState {
  step: 'SELECT' | 'CONFIRM' | 'STEP_UP';
  decision: 'APPROVE' | 'REJECT' | 'HOLD' | null;
}

export function advanceTriageConfirmation(
  state: QuickTriageConfirmationState,
  decision: 'APPROVE' | 'REJECT' | 'HOLD',
  stepUpVerified: boolean,
): QuickTriageConfirmationState {
  if (state.step === 'SELECT') {
    return { step: 'CONFIRM', decision };
  }
  if (state.step === 'CONFIRM') {
    if (stepUpVerified) return { step: 'CONFIRM', decision };
    return { step: 'STEP_UP', decision };
  }
  return state;
}
