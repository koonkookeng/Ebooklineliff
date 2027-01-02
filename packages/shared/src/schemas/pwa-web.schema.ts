// SSOT Phase 167 §D4-D15 — PWA web core contracts
// Canonical: packages/shared/src/schemas/pwa-web.schema.ts
// - Manifest/tenant config, push topics & payload, telemetry events, 6 context
//   headers, IndexedDB schemas, 5 app states + offline overlay and the caching
//   matrix (Zero Stale Financial Data / PDPA zero-leak cache).
import { z } from 'zod';

// ---------- Identity / storage ----------
export const PWA_APP_DB_NAME = 'omni-apex-pwa-db';
export const PWA_APP_DB_VERSION = 1;
export const PWA_OFFLINE_QUEUE_STORE = 'offline_queue';
export const PWA_READ_PROGRESS_STORE = 'read_progress';
export const PWA_PUSH_META_STORE = 'push_meta';
export const PWA_SW_VERSION = 'zene-pwa-v172-1';
export const PWA_CACHE_STATIC_ASSETS = 'static-assets-v1';
export const PWA_CACHE_TENANT_CATALOG = 'tenant-catalog-v1';
export const PWA_CACHE_TENANT_USER_DATA = 'tenant-user-data-v1';
export const PWA_OFFLINE_FALLBACK_PATH = '/offline';

// ---------- Persona / state machine ----------
export const PwaPersonaEnum = z.enum(['CLIENT', 'CREATOR', 'ADMIN']);
export type PwaPersona = z.infer<typeof PwaPersonaEnum>;

// Phase 170: Admin HQ cross-persona/governance requests identify as ADMIN_HQ
// on the wire while keeping the three-shell PwaPersona enum unchanged.
export const PwaContextPersonaEnum = z.enum(['CLIENT', 'CREATOR', 'ADMIN', 'ADMIN_HQ']);
export type PwaContextPersona = z.infer<typeof PwaContextPersonaEnum>;

export const AppViewStateEnum = z.enum(['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']);
export type AppViewState = z.infer<typeof AppViewStateEnum>;

export const NetworkSyncStateEnum = z.enum(['ONLINE', 'OFFLINE_READY', 'SYNCING']);
export type NetworkSyncState = z.infer<typeof NetworkSyncStateEnum>;

// ---------- 6 mandatory context headers ----------
export const PWA_CONTEXT_HEADER_NAMES = [
  'X-Persona-Type',
  'X-2FA-Verified',
  'X-Locale',
  'X-Currency',
  'X-Country',
  'X-Idempotency-Key',
] as const;
export type PwaContextHeaderName = (typeof PWA_CONTEXT_HEADER_NAMES)[number];

export const PwaContextHeadersSchema = z.object({
  'X-Persona-Type': PwaContextPersonaEnum,
  'X-2FA-Verified': z.enum(['true', 'false']),
  'X-Locale': z.string().min(1),
  'X-Currency': z.string().min(1),
  'X-Country': z.string().min(1),
  'X-Idempotency-Key': z.string().min(1),
});
export type PwaContextHeaders = z.infer<typeof PwaContextHeadersSchema>;

export function hasAllPwaContextHeaders(headers: Record<string, unknown>): boolean {
  return PWA_CONTEXT_HEADER_NAMES.every((name) => {
    const lower = name.toLowerCase();
    const value = headers[name] ?? headers[lower];
    return typeof value === 'string' && value.trim().length > 0;
  });
}

export function buildPwaContextHeaders(input: {
  persona: PwaContextPersona;
  idempotencyKey: string;
  twoFactorVerified?: boolean;
  locale?: string;
  currency?: string;
  country?: string;
}): PwaContextHeaders {
  return PwaContextHeadersSchema.parse({
    'X-Persona-Type': input.persona,
    'X-2FA-Verified': input.twoFactorVerified ? 'true' : 'false',
    'X-Locale': input.locale ?? 'th-TH',
    'X-Currency': input.currency ?? 'THB',
    'X-Country': input.country ?? 'TH',
    'X-Idempotency-Key': input.idempotencyKey,
  });
}

// ---------- Manifest ----------
export const PwaIconPurposeEnum = z.enum(['any', 'maskable', 'monochrome']);
export const PwaManifestIconSchema = z.object({
  src: z.string().min(1),
  sizes: z.string().regex(/^\d+x\d+$|^any$/),
  type: z.string().min(1),
  purpose: PwaIconPurposeEnum.optional(),
});
export type PwaManifestIcon = z.infer<typeof PwaManifestIconSchema>;

export const TenantPwaConfigSchema = z.object({
  tenantId: z.string().min(1),
  name: z.string().min(1),
  shortName: z.string().min(1),
  themeColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  backgroundColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});
export type TenantPwaConfig = z.infer<typeof TenantPwaConfigSchema>;

export const PwaManifestSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  short_name: z.string().min(1),
  description: z.string().min(1),
  start_url: z.string().min(1),
  scope: z.string().min(1),
  display: z.literal('standalone'),
  display_override: z.array(z.string()).optional(),
  orientation: z.enum(['any', 'portrait', 'landscape']).optional(),
  background_color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  theme_color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  lang: z.string().min(2),
  dir: z.literal('ltr'),
  categories: z.array(z.string()).optional(),
  icons: z.array(PwaManifestIconSchema).min(3),
  shortcuts: z
    .array(
      z.object({
        name: z.string().min(1),
        short_name: z.string().min(1).optional(),
        url: z.string().min(1),
        icons: z.array(PwaManifestIconSchema).optional(),
      }),
    )
    .optional(),
});
export type PwaManifest = z.infer<typeof PwaManifestSchema>;

export const PWA_MANIFEST_ICONS: readonly PwaManifestIcon[] = [
  { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
  { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
  { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
  { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
];

export const PWA_PERSONA_START_URL: Record<PwaPersona, string> = {
  CLIENT: '/?source=pwa',
  CREATOR: '/merchant?source=pwa',
  ADMIN: '/admin/analytics?source=pwa',
};

export const PWA_PERSONA_LABEL: Record<PwaPersona, string> = {
  CLIENT: 'Client',
  CREATOR: 'Creator',
  ADMIN: 'Admin HQ',
};

// ---------- Offline queue / read progress / push meta ----------
export const PwaOfflineQueueItemSchema = z.object({
  id: z.string().uuid(),
  endpoint: z.string().min(1).startsWith('/'),
  method: z.enum(['POST', 'PATCH', 'PUT']),
  payload: z.unknown(),
  contextHeaders: PwaContextHeadersSchema,
  retryCount: z.number().int().nonnegative(),
  maxRetries: z.number().int().positive(),
  createdAt: z.number().int().positive(),
  lastTraceId: z.string().optional(),
});
export type PwaOfflineQueueItem = z.infer<typeof PwaOfflineQueueItemSchema>;

export const PwaReadProgressSchema = z.object({
  productId: z.string().min(1),
  tenantId: z.string().min(1),
  lastPageOrTimestamp: z.number().nonnegative(),
  updatedAt: z.number().int().positive(),
  synced: z.boolean(),
});
export type PwaReadProgress = z.infer<typeof PwaReadProgressSchema>;
export const PwaReadProgressRecordSchema = PwaReadProgressSchema.extend({
  key: z.string().min(1),
});
export type PwaReadProgressRecord = z.infer<typeof PwaReadProgressRecordSchema>;
export function readProgressKey(tenantId: string, productId: string): string {
  return `${tenantId}:${productId}`;
}

// ---------- Push notifications (D12/D19) ----------
export const PWA_PUSH_TOPICS_BY_PERSONA: Record<PwaPersona, readonly string[]> = {
  CLIENT: ['order_status', 'slip_result', 'flash_sale', 'live_start', 'security_alert'],
  CREATOR: ['new_order', 'hls_ready', 'payout_50tawi', 'low_stock', 'kyc_appeal', 'security_alert'],
  ADMIN: ['dlq_critical', 'slip_mismatch', 'kyc_sla_breach', 'dispute_escalated', 'pdpa_unmask', 'security_alert'],
};

export const PUSH_TOPICS = [
  'order_status',
  'slip_result',
  'flash_sale',
  'live_start',
  'security_alert',
  'new_order',
  'hls_ready',
  'payout_50tawi',
  'low_stock',
  'kyc_appeal',
  'dlq_critical',
  'slip_mismatch',
  'kyc_sla_breach',
  'dispute_escalated',
  'pdpa_unmask',
] as const;

export const PushTopicEnum = z.enum(PUSH_TOPICS);
export type PushTopic = z.infer<typeof PushTopicEnum>;

export const PUSH_CRITICAL_TOPIC: PushTopic = 'security_alert';

export const PushNotificationPayloadSchema = z.object({
  title: z.string().min(1),
  body: z.string(),
  icon: z.string().optional(),
  badge: z.string().optional(),
  tag: z.string().min(1),
  topic: PushTopicEnum,
  url: z.string().min(1).startsWith('/'),
  requireInteraction: z.boolean().optional(),
  unreadCount: z.number().int().nonnegative().optional(),
});
export type PushNotificationPayload = z.infer<typeof PushNotificationPayloadSchema>;

export const PushSubscriptionMetaSchema = z.object({
  endpoint: z.string().url(),
  tenantId: z.string().min(1),
  persona: PwaPersonaEnum,
  topics: z.array(PushTopicEnum),
  updatedAt: z.number().int().positive(),
});
export type PushSubscriptionMeta = z.infer<typeof PushSubscriptionMetaSchema>;
export const PushSubscriptionMetaRecordSchema = PushSubscriptionMetaSchema.extend({
  key: z.literal('current'),
});
export type PushSubscriptionMetaRecord = z.infer<typeof PushSubscriptionMetaRecordSchema>;

export const PushSubscriptionPayloadSchema = z.object({
  endpoint: z.string().url(),
  keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) }),
  expirationTime: z.number().nullable().optional(),
  tenantId: z.string().min(1),
  persona: PwaPersonaEnum,
  topics: z.array(PushTopicEnum).min(1),
});
export type PushSubscriptionPayload = z.infer<typeof PushSubscriptionPayloadSchema>;

export interface PwaPushTopicMeta {
  topic: PushTopic;
  label: string;
  description: string;
  critical: boolean;
  personas: readonly PwaPersona[];
}

export const PWA_PUSH_TOPIC_LABELS: readonly PwaPushTopicMeta[] = [
  { topic: 'order_status', label: 'สถานะคำสั่งซื้อ', description: 'อัปเดตเมื่อคำสั่งซื้อได้รับการยืนยันหรือจัดส่ง', critical: false, personas: ['CLIENT'] },
  { topic: 'slip_result', label: 'ผลตรวจสลิป', description: 'แจ้งผลการตรวจสลิปและการปลดล็อกคลัง', critical: false, personas: ['CLIENT'] },
  { topic: 'flash_sale', label: 'Flash Sale', description: 'แจ้งเตือนโปรโมชันและดีลเวลาจำกัด', critical: false, personas: ['CLIENT'] },
  { topic: 'live_start', label: 'ไลฟ์เริ่มแล้ว', description: 'แจ้งเมื่อห้องเรียนสดหรือไลฟ์เริ่มออกอากาศ', critical: false, personas: ['CLIENT'] },
  { topic: 'new_order', label: 'คำสั่งซื้อใหม่', description: 'แจ้งเมื่อมีผู้ซื้อคำสั่งซื้อใหม่', critical: false, personas: ['CREATOR'] },
  { topic: 'hls_ready', label: 'HLS พร้อมเล่น', description: 'แจ้งเมื่อวิดีโอประมวลผลเสร็จ', critical: false, personas: ['CREATOR'] },
  { topic: 'payout_50tawi', label: 'เอกสาร 50 ทวิ', description: 'แจ้งเตือนเอกสารภาษีและการจ่ายเงิน', critical: false, personas: ['CREATOR'] },
  { topic: 'low_stock', label: 'สต็อกใกล้หมด', description: 'แจ้งเมื่อสต็อกสินค้าต่ำกว่าเกณฑ์', critical: false, personas: ['CREATOR'] },
  { topic: 'kyc_appeal', label: 'อุทธรณ์ KYC', description: 'อัปเดตผลอุทธรณ์การยืนยันตัวตน', critical: false, personas: ['CREATOR'] },
  { topic: 'dlq_critical', label: 'DLQ วิกฤต', description: 'แจ้งคิวงานล้มเหลวที่ต้องแก้ไขเร่งด่วน', critical: false, personas: ['ADMIN'] },
  { topic: 'slip_mismatch', label: 'สลิปไม่ตรงยอด', description: 'แจ้งรายการสลิปที่ต้องตรวจสอบเพิ่มเติม', critical: false, personas: ['ADMIN'] },
  { topic: 'kyc_sla_breach', label: 'KYC เกิน SLA', description: 'แจ้งคิว KYC ที่รอเกินเวลามาตรฐาน', critical: false, personas: ['ADMIN'] },
  { topic: 'dispute_escalated', label: 'ข้อพิพาทยกระดับ', description: 'แจ้งข้อพิพาทที่ต้องตัดสินใจ', critical: false, personas: ['ADMIN'] },
  { topic: 'pdpa_unmask', label: 'คำขอ PDPA Unmask', description: 'แจ้งคำขอเปิดเผยข้อมูลตามสิทธิ์', critical: false, personas: ['ADMIN'] },
  { topic: 'security_alert', label: 'ความปลอดภัย (Critical)', description: 'แจ้งเตือนอุปกรณ์/IP ผิดปกติ — เปิดเสมอ', critical: true, personas: ['CLIENT', 'CREATOR', 'ADMIN'] },
];

export function topicsForPersona(persona: PwaPersona, enabled: readonly string[] = []): PushTopic[] {
  const allowed = new Set(PWA_PUSH_TOPICS_BY_PERSONA[persona]);
  const chosen = new Set<string>(enabled.filter((t) => allowed.has(t)));
  // Critical security alerts are always enabled (D19).
  chosen.add(PUSH_CRITICAL_TOPIC);
  return [...chosen] as PushTopic[];
}

export const PushTopicToggleSchema = z.object({
  topic: PushTopicEnum,
  enabled: z.boolean(),
  critical: z.boolean().optional(),
});

// ---------- Telemetry (D18) ----------
export const PwaTelemetryEventEnum = z.enum([
  'pwa_web_vitals',
  'sw_install_success',
  'sw_activate',
  'offline_queue_enqueued',
  'offline_queue_synced',
  'offline_queue_failed',
  'push_opt_in',
  'push_opt_out',
]);
export type PwaTelemetryEventName = z.infer<typeof PwaTelemetryEventEnum>;

export const PwaTelemetryEventSchema = z.object({
  event: PwaTelemetryEventEnum,
  timestamp: z.number().int().positive().optional(),
  tenantId: z.string().optional(),
  persona: PwaPersonaEnum.optional(),
  route: z.string().optional(),
  data: z.record(z.union([z.string(), z.number(), z.boolean(), z.null()])).optional(),
});
export type PwaTelemetryEvent = z.infer<typeof PwaTelemetryEventSchema>;

// ---------- Caching strategy matrix (D8) + purge helpers (D7) ----------
export const PwaCacheStrategyEnum = z.enum([
  'CacheFirst',
  'StaleWhileRevalidate',
  'NetworkFirst',
  'NetworkOnly',
]);
export type PwaCacheStrategy = z.infer<typeof PwaCacheStrategyEnum>;

export const PwaCacheRouteSchema = z.object({
  pattern: z.string().min(1),
  strategy: PwaCacheStrategyEnum,
  cacheName: z.string().nullable(),
  maxEntries: z.number().int().nonnegative(),
  maxAgeSeconds: z.number().int().nonnegative(),
  timeoutMs: z.number().int().nonnegative().optional(),
  reason: z.string().min(1),
});
export type PwaCacheRoute = z.infer<typeof PwaCacheRouteSchema>;

export const PWA_CACHE_POLICY_MATRIX: readonly PwaCacheRoute[] = [
  {
    pattern: '/_next/static/*|/icons/*|/fonts/*',
    strategy: 'CacheFirst',
    cacheName: PWA_CACHE_STATIC_ASSETS,
    maxEntries: 150,
    maxAgeSeconds: 30 * 24 * 60 * 60,
    reason: 'Fast LCP < 2.5s for immutable shell assets',
  },
  {
    pattern: '/api/catalog/*|/api/categories/*|/storefront',
    strategy: 'StaleWhileRevalidate',
    cacheName: PWA_CACHE_TENANT_CATALOG,
    maxEntries: 80,
    maxAgeSeconds: 24 * 60 * 60,
    reason: 'Catalog opens instantly while offline',
  },
  {
    pattern: '/api/library/*|/api/orders/*|/cart',
    strategy: 'NetworkFirst',
    cacheName: PWA_CACHE_TENANT_USER_DATA,
    maxEntries: 50,
    maxAgeSeconds: 12 * 60 * 60,
    timeoutMs: 3000,
    reason: 'Always fresh when online, timeout fallback 3s',
  },
  {
    pattern: '/checkout/*|/finance/*|/admin/*|/api/auth/*|/api/payments/*',
    strategy: 'NetworkOnly',
    cacheName: null,
    maxEntries: 0,
    maxAgeSeconds: 0,
    reason: 'Zero Stale Financial Data & PDPA zero-leak cache',
  },
] as const;

/** Paths that must never enter Cache Storage / IndexedDB caches. */
export const PWA_NETWORK_ONLY_PATTERNS: readonly RegExp[] = [
  /^\/checkout(?:\/|$)/,
  /^\/finance(?:\/|$)/,
  /^\/admin(?:\/|$)/,
  /^\/api\/auth(?:\/|$)/,
  /^\/api\/payments(?:\/|$)/,
  /^\/api\/v1\/auth(?:\/|$)/,
  /^\/api\/v1\/payment(?:\/|$)/,
  /^\/api\/v1\/cart(?:\/|$)/,
  /^\/api\/v1\/kyc(?:\/|$)/,
  /^\/api\/v1\/admin(?:\/|$)/,
  /^\/api\/v1\/finance(?:\/|$)/,
  /^\/api\/v1\/payout(?:\/|$)/,
  /^\/api\/v1\/creator\/payout(?:\/|$)/,
  /^\/api\/v1\/affiliate\/payout(?:\/|$)/,
  /^\/api\/pwa\/push-subscription(?:\/|$)/,
  /^\/wallet(?:\/|$)/,
  /^\/receipt(?:s)?(?:\/|$)/,
  /^\/api\/checkout(?:\/|$)/,
  /^\/api\/wallet(?:\/|$)/,
  /^\/api\/receipts(?:\/|$)/,
  /^\/api\/v1\/wallet(?:\/|$)/,
  /^\/api\/v1\/receipts(?:\/|$)/,
  /^\/financial-clearinghouse(?:\/|$)/,
  /^\/api\/v1\/clearing(?:\/|$)/,
  /^\/api\/v1\/audit(?:\/|$)/,
  /^\/api\/v1\/slips(?:\/|$)/,
  /^\/api\/notifications(?:\/|$)/,
];

export function isNetworkOnlyPath(pathname: string): boolean {
  return PWA_NETWORK_ONLY_PATTERNS.some((re) => re.test(pathname));
}

export const PWA_CACHE_PURGE_PREFIXES = ['tenant-', 'api-'] as const;
export const PWA_PUSH_BADGE_ICON = '/icons/badge-72.png';
export const PWA_TELEMETRY_ENDPOINT = '/api/telemetry/pwa';
export const PWA_PUSH_SUBSCRIPTION_ENDPOINT = '/api/pwa/push-subscription';
