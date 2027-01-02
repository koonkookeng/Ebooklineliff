// SSOT Phase 169 — Creator / Merchant PWA domain types & policy guards
// Canonical: apps/frontend/domain/creator/creator.types.ts
// - 20 shared creator routes (web portal + LINE Mini App share one URL set).
// - Presentation / client NEVER calculates Platform Fee, WHT (3%/5%), CV/PV or
//   Bundle discounts; financial numbers are rendered verbatim from the server.
// - PDPA masking helpers live here so every thermal label / grading surface
//   uses the same field-level guard.

export const CREATOR_PWA_DB_NAME = 'omni-apex-chunk-v1';
export const CREATOR_PWA_DB_VERSION = 1;
export const CREATOR_CHUNK_STORE = 'chunk_manifests';
export const CREATOR_DEFAULT_CHUNK_SIZE = 5 * 1024 * 1024;
export const CREATOR_DEFAULT_MAX_RETRIES = 3;
export const CREATOR_SYNC_TAG = 'sync-chunk-upload';

export const CREATOR_ROUTE_GROUPS = {
  studio: ['/merchant', '/merchant/products', '/merchant/orders', '/merchant/analytics', '/merchant/payouts', '/merchant/studio'],
  inventory: ['/inventory', '/inventory/batch', '/inventory/labels'],
  fulfillment: ['/fulfillment', '/fulfillment/print'],
  finance: ['/seller/finance', '/seller/payout', '/payout-center'],
  creative: ['/corporate', '/creator/co-pilot', '/builder', '/courses/[id]/builder'],
  compliance: ['/creator/appeals', '/creator/kyc'],
} as const;

export const ALL_CREATOR_ROUTES = [
  ...CREATOR_ROUTE_GROUPS.studio,
  ...CREATOR_ROUTE_GROUPS.inventory,
  ...CREATOR_ROUTE_GROUPS.fulfillment,
  ...CREATOR_ROUTE_GROUPS.finance,
  ...CREATOR_ROUTE_GROUPS.creative,
  ...CREATOR_ROUTE_GROUPS.compliance,
] as const;
export type CreatorRoute = (typeof ALL_CREATOR_ROUTES)[number];

/** Phase 169 §1.1 — 5-tab creator bottom navigation contract. */
export interface CreatorNavTab {
  href: string;
  label: string;
  icon: 'studio' | 'box' | 'upload' | 'orders' | 'finance';
  matchPrefixes: readonly string[];
}

export const CREATOR_NAV_TABS: readonly CreatorNavTab[] = [
  { href: '/merchant', label: 'สตูดิโอ', icon: 'studio', matchPrefixes: ['/merchant'] },
  { href: '/merchant/products', label: 'สินค้า/คอร์ส', icon: 'box', matchPrefixes: ['/merchant/products', '/builder', '/courses'] },
  { href: '/merchant/studio', label: 'อัปโหลด', icon: 'upload', matchPrefixes: ['/merchant/studio'] },
  { href: '/fulfillment', label: 'ออเดอร์/ส่งของ', icon: 'orders', matchPrefixes: ['/fulfillment'] },
  { href: '/seller/finance', label: 'การเงิน', icon: 'finance', matchPrefixes: ['/seller/finance', '/seller/payout', '/payout-center'] },
];

/** Creator push trigger matrix — payloads carry only refs/tenant, never PII. */
export interface CreatorPushTrigger {
  type: string;
  topic: string;
  deepLink: string;
  critical: boolean;
  requiresStepUp?: boolean;
}

export const CREATOR_PUSH_TRIGGERS: readonly CreatorPushTrigger[] = [
  { type: 'NEW_ORDER', topic: 'new_order', deepLink: '/fulfillment', critical: false },
  { type: 'HLS_READY', topic: 'hls_ready', deepLink: '/courses/[id]/builder', critical: false },
  { type: 'PAYOUT_READY', topic: 'payout_50tawi', deepLink: '/seller/finance', critical: false, requiresStepUp: true },
  { type: 'LOW_STOCK', topic: 'low_stock', deepLink: '/inventory', critical: false },
  { type: 'KYC_APPEAL_RESULT', topic: 'kyc_appeal', deepLink: '/creator/appeals', critical: true },
];

export const CREATOR_GUARDRAILS = {
  clientComputesFees: false,
  clientComputesWht: false,
  clientComputesCvPv: false,
  networkOnlyPrefixes: ['/seller/finance', '/seller/payout', '/payout-center'],
  pushPayloadAllowlist: ['tenantId', 'orderRef', 'caseId', 'courseId', 'sku', 'threshold', 'unreadCount'] as const,
} as const;

export type ChunkPartStatus = 'PENDING' | 'UPLOADING' | 'UPLOADED' | 'COMMITTED' | 'FAILED';

export interface ChunkPartManifest {
  partIndex: number;
  startByte: number;
  endByte: number;
  etag?: string;
  status: ChunkPartStatus;
  retryCount: number;
}

export interface ChunkUploadManifest {
  key: string;
  uploadId: string;
  tenantId: string;
  fileName: string;
  fileSize: number;
  contentType: string;
  chunkSize: number;
  totalParts: number;
  objectKey?: string;
  /** Two-stage transparency: client parts vs server transcoding queue. */
  transcodeStatus: 'NOT_QUEUED' | 'QUEUED' | 'PROCESSING' | 'READY';
  lessonId?: string;
  courseId?: string;
  createdAt: number;
  updatedAt: number;
  parts: ChunkPartManifest[];
}

export type UploadStage = 'PART_UPLOAD' | 'TRANSCODE_HLS_QUEUE';

export interface UploadProgress {
  stage: UploadStage;
  uploadedParts: number;
  totalParts: number;
  percent: number;
  paused: boolean;
  retryScheduled: boolean;
}

/** Payout eligibility is policy only — amounts are always server-provided. */
export function canRequestPayout(input: {
  kycActive: boolean;
  stepUpVerified: boolean;
  serverSaysAvailable: boolean;
}): { allowed: boolean; reason?: string } {
  if (!input.kycActive) return { allowed: false, reason: 'KYC_NOT_ACTIVE' };
  if (!input.serverSaysAvailable) return { allowed: false, reason: 'NO_AVAILABLE_BALANCE' };
  if (!input.stepUpVerified) return { allowed: false, reason: 'STEP_UP_REQUIRED' };
  return { allowed: true };
}

export function canSwitchTenant(currentTenantId: string, nextTenantId: string): boolean {
  return Boolean(nextTenantId) && nextTenantId !== currentTenantId;
}

export function assertTenantIsolation(recordTenantId: string, activeTenantId: string): void {
  if (recordTenantId !== activeTenantId) {
    throw new Error(`Cross-tenant access denied: ${recordTenantId} != ${activeTenantId}`);
  }
}

/** PDPA masking helpers (display only, no raw PII persistence). */
export function maskName(fullName: string): string {
  const clean = fullName.trim();
  if (!clean) return '';
  const parts = clean.split(/\s+/);
  return parts.map((p) => (p.length <= 1 ? p : `${p[0]}${'•'.repeat(Math.max(1, p.length - 1))}`)).join(' ');
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '••••';
  return `${'•'.repeat(Math.max(2, digits.length - 4))}${digits.slice(-4)}`;
}

export function maskAddress(address: string): string {
  const clean = address.trim();
  if (!clean) return '••••';
  const tail = clean.slice(-6);
  return `${'•'.repeat(Math.max(4, clean.length - 6))} ${tail}`;
}

export function maskThermalLabelAddress(input: {
  recipientName: string;
  phone: string;
  addressLine: string;
}): { recipientName: string; phone: string; addressLine: string } {
  return {
    recipientName: maskName(input.recipientName),
    phone: maskPhone(input.phone),
    addressLine: maskAddress(input.addressLine),
  };
}

export const THERMAL_LABEL_PRINT_CONSENT = 'PDPA_THERMAL_LABEL_AUTHORIZED';
