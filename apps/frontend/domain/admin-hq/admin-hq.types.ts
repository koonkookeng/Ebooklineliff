// SSOT Phase 170 — Admin HQ PWA domain contracts & policy guards
// Canonical: apps/frontend/domain/admin-hq/admin-hq.types.ts
// - 18 dedicated admin HQ routes + controlled operations routes.
// - RBAC/ABAC deny-by-default guard, PDPA field-level masking, 30s unmask
//   lease constants, Quick Triage reason codes and push trigger allowlist.
// - No HR-06 / WHT / CV-PV / discount math in the client (server-authoritative).

export const ADMIN_HQ_DB_PERSISTENCE = 'FORBIDDEN_FOR_FINANCE_KYC_PDPA' as const;
export const PDPA_UNMASK_LEASE_MS = 30_000;
export const QUICK_TRIAGE_MIN_TARGET_PX = 48;
export const ADMIN_GRID_ROW_HEIGHT = 48;

export const ADMIN_ROUTE_GROUPS = {
  operations: ['/sandbox', '/admin/users', '/admin/kyc-queue', '/admin/kyc', '/moderation', '/users/[id]/inspector', '/hr-dashboard'],
  finance: ['/admin/finance/clearing', '/admin/reconciliation', '/finance/receiving-banks', '/finance/slip-review', '/financial-clearinghouse'],
  platform: ['/admin/analytics', '/dashboard/audit-logs', '/dashboard/storage-management', '/fulfillment/batch-print', '/notifications', '/super-admin/tenants'],
} as const;

export const ALL_ADMIN_HQ_ROUTES = [
  ...ADMIN_ROUTE_GROUPS.operations,
  ...ADMIN_ROUTE_GROUPS.finance,
  ...ADMIN_ROUTE_GROUPS.platform,
] as const;

export interface AdminNavTab {
  href: string;
  label: string;
  icon: 'hq' | 'slip' | 'kyc' | 'dlq' | 'audit';
  matchPrefixes: readonly string[];
}

/** Phase 170 §2.1 — mobile 5-tab Admin HQ navigation (48px targets). */
export const ADMIN_NAV_TABS: readonly AdminNavTab[] = [
  { href: '/admin', label: 'HQ', icon: 'hq', matchPrefixes: ['/admin'] },
  { href: '/finance/slip-review', label: 'สลิป/เคลียริ่ง', icon: 'slip', matchPrefixes: ['/finance/slip-review', '/admin/finance', '/financial-clearinghouse', '/admin/reconciliation'] },
  { href: '/admin/kyc-queue', label: 'KYC', icon: 'kyc', matchPrefixes: ['/admin/kyc-queue', '/admin/kyc', '/moderation'] },
  { href: '/dashboard/storage-management', label: 'R2/DLQ', icon: 'dlq', matchPrefixes: ['/dashboard/storage-management'] },
  { href: '/dashboard/audit-logs', label: 'Audit', icon: 'audit', matchPrefixes: ['/dashboard/audit-logs'] },
];

export type AdminRole =
  | 'SUPER_ADMIN'
  | 'FINANCE_ADMIN'
  | 'KYC_ADMIN'
  | 'MODERATION_ADMIN'
  | 'SUPPORT_ADMIN'
  | 'AUDITOR'
  | 'MEMBER';

export const ADMIN_MUTATION_REASON_CODES = [
  'SLIP_MISMATCH_MANUAL_REVIEW',
  'SLIP_HR06_GRACE_APPROVAL',
  'KYC_DOCUMENT_VERIFIED',
  'KYC_DOCUMENT_REJECTED',
  'CIRCUIT_BREAKER_OPEN',
  'CIRCUIT_BREAKER_CLOSE',
  'PDPA_UNMASK_JUSTIFIED',
  'AUDIT_OVERRIDE',
] as const;
export type AdminMutationReasonCode = (typeof ADMIN_MUTATION_REASON_CODES)[number];

export const ADMIN_SENSITIVE_ACTIONS = [
  'APPROVE_SLIP',
  'REJECT_SLIP',
  'CIRCUIT_BREAKER_TOGGLE',
  'PDPA_UNMASK',
  'AUDIT_OVERRIDE',
  'KYC_DECISION',
] as const;
export type AdminSensitiveAction = (typeof ADMIN_SENSITIVE_ACTIONS)[number];

/** Deny-by-default route policy: unknown roles never receive admin access. */
const ROLE_ROUTE_PREFIXES: Record<AdminRole, readonly string[]> = {
  SUPER_ADMIN: ['/admin', '/finance', '/dashboard', '/users', '/moderation', '/hr-dashboard', '/super-admin', '/fulfillment', '/financial-clearinghouse', '/notifications', '/sandbox'],
  FINANCE_ADMIN: ['/admin/finance', '/finance', '/financial-clearinghouse', '/admin/reconciliation', '/dashboard/storage-management', '/notifications'],
  KYC_ADMIN: ['/admin/kyc', '/admin/kyc-queue', '/admin/users', '/users', '/notifications'],
  MODERATION_ADMIN: ['/moderation', '/admin/users', '/users', '/notifications'],
  SUPPORT_ADMIN: ['/admin/users', '/users', '/notifications'],
  AUDITOR: ['/dashboard/audit-logs', '/admin/analytics', '/notifications'],
  MEMBER: [],
};

export function isAdminRole(role: string): role is AdminRole {
  return role in ROLE_ROUTE_PREFIXES && role !== 'MEMBER';
}

export function canAccessAdminRoute(role: string, pathname: string): boolean {
  if (!(role in ROLE_ROUTE_PREFIXES)) return false;
  const prefixes = ROLE_ROUTE_PREFIXES[role as AdminRole];
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function requiresStepUp(action: AdminSensitiveAction | string): boolean {
  return (ADMIN_SENSITIVE_ACTIONS as readonly string[]).includes(action);
}

export function validateReasonCode(reasonCode: string): boolean {
  return (ADMIN_MUTATION_REASON_CODES as readonly string[]).includes(reasonCode);
}

/** Admin push trigger matrix — payload never includes PII, amounts or raw URLs. */
export interface AdminPushTrigger {
  type: string;
  topic: string;
  deepLink: string;
  critical: boolean;
  requiresStepUp?: boolean;
  requiresRbacCheck?: boolean;
}

export const ADMIN_PUSH_TRIGGERS: readonly AdminPushTrigger[] = [
  { type: 'DLQ_CRITICAL', topic: 'dlq_critical', deepLink: '/dashboard/storage-management', critical: true },
  { type: 'SLIP_MISMATCH', topic: 'slip_mismatch', deepLink: '/finance/slip-review', critical: false },
  { type: 'KYC_SLA_BREACH', topic: 'kyc_sla_breach', deepLink: '/admin/kyc-queue', critical: false },
  { type: 'DISPUTE_ESCALATED', topic: 'dispute_escalated', deepLink: '/dispute', critical: true, requiresRbacCheck: true },
  { type: 'PDPA_UNMASK_REQUEST', topic: 'pdpa_unmask', deepLink: '/dashboard/audit-logs', critical: true, requiresRbacCheck: true },
];

export const ADMIN_PUSH_PAYLOAD_ALLOWLIST = [
  'type',
  'topic',
  'title',
  'body',
  'tag',
  'traceId',
  'caseRef',
  'deepLink',
  'unreadCount',
  'requireInteraction',
] as const;

export const ADMIN_FORBIDDEN_PUSH_FIELDS = [
  'amount',
  'slipAmount',
  'accountNumber',
  'phone',
  'email',
  'address',
  'slipImageUrl',
  'rawPayload',
] as const;

export function hasForbiddenAdminPushFields(payload: Record<string, unknown>): boolean {
  return ADMIN_FORBIDDEN_PUSH_FIELDS.some((key) => key in payload && payload[key] !== undefined);
}

/** Zero-cache policy paths (service worker NetworkOnly + no IDB/CacheStorage). */
export const ADMIN_NETWORK_ONLY_PREFIXES = [
  '/admin',
  '/finance',
  '/financial-clearinghouse',
  '/api/v1/admin',
  '/api/v1/finance',
  '/api/v1/payout',
  '/api/v1/kyc',
  '/api/v1/clearing',
  '/api/v1/audit',
  '/api/payments',
] as const;

export function isAdminNetworkOnlyPath(pathname: string): boolean {
  return ADMIN_NETWORK_ONLY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`) || pathname.startsWith(prefix),
  );
}

export function isFinancialSensitivePath(pathname: string): boolean {
  return (
    isAdminNetworkOnlyPath(pathname) ||
    pathname.startsWith('/wallet') ||
    pathname.startsWith('/receipt') ||
    pathname.startsWith('/checkout') ||
    pathname.includes('/ledger') ||
    pathname.includes('/slip') ||
    pathname.includes('/kyc') ||
    pathname.includes('/pdpa')
  );
}

// ---------- PDPA masking ----------
export function maskEmail(email: string | null | undefined): string {
  if (!email) return '—';
  const [local, domain] = email.split('@');
  if (!domain) return '••••';
  return `${local.slice(0, 1)}${'•'.repeat(Math.max(2, local.length - 1))}@${domain}`;
}

export function maskPhoneNumber(phone: string | null | undefined): string {
  if (!phone) return '—';
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '••••';
  return `${'•'.repeat(Math.max(2, digits.length - 4))}${digits.slice(-4)}`;
}

export function maskAccountNumber(account: string | null | undefined): string {
  if (!account) return '—';
  const clean = account.replace(/\s+/g, '');
  if (clean.length <= 4) return '••••';
  return `${'•'.repeat(Math.max(4, clean.length - 4))}${clean.slice(-4)}`;
}

export function maskNationalId(id: string | null | undefined): string {
  if (!id) return '—';
  const digits = id.replace(/\D/g, '');
  if (digits.length < 4) return '••••';
  return `${'•'.repeat(Math.max(4, digits.length - 13))}-••••-••${digits.slice(-4)}`;
}

export type AdminMaskableField = 'email' | 'phone' | 'account' | 'nationalId' | 'name' | 'generic';

export function maskPdpaField(field: AdminMaskableField, value: string | null | undefined): string {
  switch (field) {
    case 'email':
      return maskEmail(value);
    case 'phone':
      return maskPhoneNumber(value);
    case 'account':
      return maskAccountNumber(value);
    case 'nationalId':
      return maskNationalId(value);
    case 'name': {
      if (!value) return '—';
      const parts = value.trim().split(/\s+/);
      return parts.map((p) => (p.length <= 1 ? p : `${p[0]}${'•'.repeat(Math.max(1, p.length - 1))}`)).join(' ');
    }
    default: {
      if (!value) return '—';
      return value.length <= 2 ? '••' : `${value.slice(0, 1)}${'•'.repeat(value.length - 2)}${value.slice(-1)}`;
    }
  }
}

// ---------- Audit & triage contracts ----------
export interface AdminAuditTimelineEntry {
  id: string;
  actorId: string;
  role: string;
  action: string;
  targetId: string;
  traceId: string;
  sha256Digest: string;
  beforeDiffHash: string;
  afterDiffHash: string;
  reasonCode?: string;
  createdAt: string;
}

export type TriageDecision = 'APPROVE' | 'REJECT' | 'HOLD';

export interface QuickTriageCase {
  id: string;
  kind: 'SLIP_MISMATCH' | 'KYC_PENDING' | 'ESCALATED_DISPUTE';
  tenantId: string;
  traceId: string;
  summary: string;
  maskedEvidence: string;
  slaDueAt?: string;
}
