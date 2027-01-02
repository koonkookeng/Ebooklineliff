// SSOT Phase 170 §1/§5 (D20) — Cross-persona RBAC/ABAC inspection policy
// Canonical: apps/frontend/domain/admin-hq/cross-persona-inspection.ts
// - Admins may inspect the 49-route Client group (A) and 20-route Creator
//   group (B) in READ_ONLY mode; sensitive financial/PDPA routes escalate to
//   STEP_UP_OVERRIDE. Unknown roles are denied by default.
// - Every cross-persona request is tagged with X-Persona-Type: ADMIN_HQ and a
//   traceId; mutation headers still carry all 6 mandatory context headers.
import { ALL_CLIENT_ROUTES } from '../client-pwa/constants/client-pwa.constants';
import { ALL_CREATOR_ROUTES } from '../creator/creator.types';

export type CrossPersonaGroup = 'A' | 'B';
export type InspectionMode = 'READ_ONLY' | 'STEP_UP_OVERRIDE';

export const CROSS_PERSONA_ROUTE_GROUPS = {
  A: ALL_CLIENT_ROUTES,
  B: ALL_CREATOR_ROUTES,
} as const;

/** Paths whose override mutates state and therefore require a fresh Step-Up. */
export const STEP_UP_OVERRIDE_PREFIXES = [
  '/wallet',
  '/checkout',
  '/receipt',
  '/dispute',
  '/profile/kyc',
  '/profile',
  '/seller/finance',
  '/seller/payout',
  '/payout-center',
  '/creator/kyc',
  '/creator/appeals',
] as const;

export interface CrossPersonaPolicy {
  groups: readonly CrossPersonaGroup[];
  /** Default mode for non-sensitive inspection routes. */
  baseMode: InspectionMode;
  /** Whether this role may escalate sensitive routes to Step-Up Override. */
  allowStepUpOverride: boolean;
}

export const CROSS_PERSONA_POLICIES: Readonly<Record<string, CrossPersonaPolicy>> = {
  SUPER_ADMIN: { groups: ['A', 'B'], baseMode: 'READ_ONLY', allowStepUpOverride: true },
  FINANCE_ADMIN: { groups: ['A', 'B'], baseMode: 'READ_ONLY', allowStepUpOverride: true },
  KYC_ADMIN: { groups: ['A', 'B'], baseMode: 'READ_ONLY', allowStepUpOverride: true },
  MODERATION_ADMIN: { groups: ['A'], baseMode: 'READ_ONLY', allowStepUpOverride: false },
  SUPPORT_ADMIN: { groups: ['A'], baseMode: 'READ_ONLY', allowStepUpOverride: true },
  AUDITOR: { groups: ['A', 'B'], baseMode: 'READ_ONLY', allowStepUpOverride: false },
  // Canonical backend user roles used by the middleware JWT claims.
  CONTENT_MODERATOR: { groups: ['A'], baseMode: 'READ_ONLY', allowStepUpOverride: false },
  SUPPORT_STAFF: { groups: ['A'], baseMode: 'READ_ONLY', allowStepUpOverride: true },
};

/** Human-readable contract metadata (Phase 170 D20 exit criteria). */
export const CROSS_PERSONA_GROUP_COUNTS = {
  A: ALL_CLIENT_ROUTES.length,
  B: ALL_CREATOR_ROUTES.length,
} as const;

export function normalizeCrossPersonaRole(role: string | null | undefined): string {
  return (role ?? '').trim().toUpperCase();
}

/** Match an App Router pattern such as `/orders/[id]/tracking` or `/pdp/[slug]`. */
export function matchRoutePattern(pattern: string, pathname: string): boolean {
  const patternSegments = pattern.split('/').filter(Boolean);
  const pathSegments = pathname.split('/').filter(Boolean);
  if (patternSegments.length !== pathSegments.length) return false;
  for (let i = 0; i < patternSegments.length; i += 1) {
    const p = patternSegments[i];
    const candidate = pathSegments[i];
    if (p.startsWith('[[...') && p.endsWith(']]')) return true;
    if (p.startsWith('[...') && p.endsWith(']')) return true;
    if (p.startsWith('[') && p.endsWith(']')) {
      if (!candidate) return false;
      continue;
    }
    if (p !== candidate) return false;
  }
  return true;
}

export function matchAnyRoutePattern(patterns: readonly string[], pathname: string): boolean {
  return patterns.some((pattern) => matchRoutePattern(pattern, pathname));
}

export function crossPersonaGroupForPath(pathname: string): CrossPersonaGroup | null {
  if (matchAnyRoutePattern(CROSS_PERSONA_ROUTE_GROUPS.A, pathname)) return 'A';
  if (matchAnyRoutePattern(CROSS_PERSONA_ROUTE_GROUPS.B, pathname)) return 'B';
  return null;
}

export interface CrossPersonaInspectionDecision {
  allowed: boolean;
  group: CrossPersonaGroup | null;
  mode: InspectionMode | null;
}

/** Deny-by-default inspection decision for an admin role on a Client/Creator route. */
export function resolveCrossPersonaInspection(
  role: string | null | undefined,
  pathname: string,
): CrossPersonaInspectionDecision {
  const normalized = normalizeCrossPersonaRole(role);
  const policy = CROSS_PERSONA_POLICIES[normalized];
  const group = crossPersonaGroupForPath(pathname);
  if (!policy || !group || !policy.groups.includes(group)) {
    return { allowed: false, group, mode: null };
  }
  const sensitive = STEP_UP_OVERRIDE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  const mode: InspectionMode =
    sensitive && policy.allowStepUpOverride ? 'STEP_UP_OVERRIDE' : policy.baseMode;
  return { allowed: true, group, mode };
}

export function canInspectCrossPersona(role: string | null | undefined, pathname: string): boolean {
  return resolveCrossPersonaInspection(role, pathname).allowed;
}

export function buildCrossPersonaHeaders(input: {
  role: string;
  pathname: string;
  traceId: string;
  idempotencyKey: string;
  stepUpVerified?: boolean;
  locale?: string;
  currency?: string;
  country?: string;
}): Record<string, string> | null {
  const decision = resolveCrossPersonaInspection(input.role, input.pathname);
  if (!decision.allowed) return null;
  return {
    'X-Persona-Type': 'ADMIN_HQ',
    'X-2FA-Verified': input.stepUpVerified ? 'true' : 'false',
    'X-Locale': input.locale ?? 'th-TH',
    'X-Currency': input.currency ?? 'THB',
    'X-Country': input.country ?? 'TH',
    'X-Idempotency-Key': input.idempotencyKey,
    'X-Trace-Id': input.traceId,
    'X-Admin-Inspection-Mode': decision.mode ?? 'READ_ONLY',
  };
}
