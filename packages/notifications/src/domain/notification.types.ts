// SSOT Phase 171 — Unified Notification Center domain contracts
// Canonical: packages/notifications/src/domain/notification.types.ts
// - Event taxonomy, severity, persona tabs, deep-link allowlist and
//   persona-aware filter visibility shared by Client / Creator / Admin HQ.
// - Server owns masking, unread counts, quiet-hours evaluation and financial
//   math; the client only renders verbatim payloads.

export type NotificationPersona = 'CLIENT' | 'CREATOR' | 'ADMIN';

export type NotificationCategory =
  | 'ALL'
  | 'ORDERS_LEARNING'
  | 'FINANCE_SLIP'
  | 'SYSTEM_SECURITY';

export type NotificationCategoryFilter = Exclude<NotificationCategory, 'ALL'>;

export type NotificationSeverity = 'INFO' | 'WARNING' | 'HIGH' | 'CRITICAL_SECURITY';

export interface NotificationFeedItem {
  id: string;
  tenantId: string;
  persona: NotificationPersona;
  category: NotificationCategoryFilter;
  severity: NotificationSeverity;
  title: string;
  bodyMasked: string;
  deepLink: string;
  traceId: string;
  readAt: string | null;
  createdAt: string;
  requiresStepUp?: boolean;
}

export interface NotificationQuietHours {
  enabled: boolean;
  startTime: string;
  endTime: string;
  timezone: string;
}

export interface NotificationPreferenceDTO {
  pushEnabled: boolean;
  quietHours: NotificationQuietHours;
  categories: Record<NotificationCategoryFilter, boolean>;
  criticalSecurityBypass: true;
  serverUnreadBadgeCount: number;
}

export interface NotificationFeedPage {
  items: NotificationFeedItem[];
  nextCursor: string | null;
  unreadBadgeCount: number;
}

export const NOTIFICATION_CATEGORIES: readonly NotificationCategory[] = [
  'ALL',
  'ORDERS_LEARNING',
  'FINANCE_SLIP',
  'SYSTEM_SECURITY',
] as const;

export const NOTIFICATION_CATEGORY_LABELS: Record<
  NotificationCategory,
  { client: string; creator: string; admin: string }
> = {
  ALL: { client: 'ทั้งหมด', creator: 'ทั้งหมด', admin: 'ทั้งหมด' },
  ORDERS_LEARNING: { client: 'คำสั่งซื้อ/การเรียน', creator: 'ออเดอร์/คอร์ส', admin: 'Ops/Fulfillment' },
  FINANCE_SLIP: { client: 'การเงิน/สลิป', creator: 'Payout/ภาษี', admin: 'สลิป/เคลียริ่ง' },
  SYSTEM_SECURITY: { client: 'ระบบ/ความปลอดภัย', creator: 'KYC/สิทธิ์', admin: 'Circuit/DLQ/Audit' },
};

/** Tabs visible per persona (server counters still authoritative). */
export const PERSONA_NOTIFICATION_TABS: Record<NotificationPersona, readonly NotificationCategory[]> = {
  CLIENT: ['ALL', 'ORDERS_LEARNING', 'FINANCE_SLIP', 'SYSTEM_SECURITY'],
  CREATOR: ['ALL', 'ORDERS_LEARNING', 'FINANCE_SLIP', 'SYSTEM_SECURITY'],
  ADMIN: ['ALL', 'ORDERS_LEARNING', 'FINANCE_SLIP', 'SYSTEM_SECURITY'],
};

/** Deep links that a notification may open. Unknown/external links are rejected. */
export const NOTIFICATION_DEEP_LINK_ALLOWLIST: readonly string[] = [
  '/',
  '/library',
  '/orders',
  '/receipt/',
  '/checkout/slip-upload',
  '/wallet',
  '/flash-sale',
  '/live/',
  '/security/unusual-activity',
  '/profile/kyc',
  '/dispute',
  '/merchant',
  '/merchant/products',
  '/merchant/studio',
  '/fulfillment',
  '/seller/finance',
  '/inventory',
  '/courses/',
  '/creator/appeals',
  '/creator/kyc',
  '/admin',
  '/admin/users',
  '/admin/kyc-queue',
  '/admin/kyc',
  '/admin/finance/clearing',
  '/admin/reconciliation',
  '/finance/receiving-banks',
  '/finance/slip-review',
  '/financial-clearinghouse',
  '/dashboard/audit-logs',
  '/dashboard/storage-management',
  '/notifications',
  '/moderation',
  '/hr-dashboard',
  '/sandbox',
  '/super-admin/tenants',
];

export function isAllowedDeepLink(url: string): boolean {
  if (typeof url !== 'string' || !url.startsWith('/') || url.startsWith('//')) return false;
  const pathOnly = url.split('?')[0];
  return NOTIFICATION_DEEP_LINK_ALLOWLIST.some((prefix) => {
    if (prefix === '/') return pathOnly === '/';
    return pathOnly === prefix || pathOnly.startsWith(prefix.endsWith('/') ? prefix : `${prefix}/`);
  });
}

/** Critical security events never respect quiet hours or category opt-outs. */
export const CRITICAL_SECURITY_TOPICS: readonly string[] = [
  'ACCOUNT_TAKEOVER_ALERT',
  'UNUSUAL_LOGIN',
  'CIRCUIT_BREAKER_OPEN',
  'AUDIT_OVERRIDE_NOTICE',
  'security_alert',
];

export function isCriticalSecurityNotification(input: {
  severity?: string;
  topic?: string;
  category?: string;
}): boolean {
  return (
    input.severity === 'CRITICAL_SECURITY' ||
    input.category === 'SYSTEM_SECURITY' && input.severity === 'CRITICAL_SECURITY' ||
    (typeof input.topic === 'string' && CRITICAL_SECURITY_TOPICS.includes(input.topic))
  );
}

export interface NotificationApiHeaders {
  'X-Persona-Type': NotificationPersona;
  'X-2FA-Verified': 'true' | 'false';
  'X-Locale': string;
  'X-Currency': string;
  'X-Country': string;
  'X-Idempotency-Key': string;
}

export const NOTIFICATION_CONTEXT_HEADER_NAMES = [
  'X-Persona-Type',
  'X-2FA-Verified',
  'X-Locale',
  'X-Currency',
  'X-Country',
  'X-Idempotency-Key',
] as const;

export function buildNotificationHeaders(input: {
  persona: NotificationPersona;
  idempotencyKey: string;
  twoFactorVerified?: boolean;
  locale?: string;
  currency?: string;
  country?: string;
}): NotificationApiHeaders {
  return {
    'X-Persona-Type': input.persona,
    'X-2FA-Verified': input.twoFactorVerified ? 'true' : 'false',
    'X-Locale': input.locale ?? 'th-TH',
    'X-Currency': input.currency ?? 'THB',
    'X-Country': input.country ?? 'TH',
    'X-Idempotency-Key': input.idempotencyKey,
  };
}

export function hasAllNotificationContextHeaders(headers: Record<string, unknown>): boolean {
  return NOTIFICATION_CONTEXT_HEADER_NAMES.every((name) => {
    const value = headers[name] ?? headers[name.toLowerCase()];
    return typeof value === 'string' && value.trim().length > 0;
  });
}

export function maskNotificationBody(input: {
  title: string;
  body?: string | null;
  email?: string | null;
  phone?: string | null;
}): { title: string; bodyMasked: string } {
  let body = (input.body ?? '').trim();
  if (input.email) {
    const [local, domain] = input.email.split('@');
    if (domain) {
      const masked = `${local.slice(0, 1)}${'•'.repeat(Math.max(2, local.length - 1))}@${domain}`;
      body = body.split(input.email).join(masked);
    }
  }
  if (input.phone) {
    const digits = input.phone.replace(/\D/g, '');
    if (digits.length >= 4) {
      const masked = `${'•'.repeat(Math.max(2, digits.length - 4))}${digits.slice(-4)}`;
      body = body.split(input.phone).join(masked);
    }
  }
  return { title: input.title.trim(), bodyMasked: body };
}
