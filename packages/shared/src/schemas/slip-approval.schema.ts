// SSOT Phase 153 §3/§5.2/§6 — Internal slip approval, HR-06 amount policy,
// receiving-bank whitelist and 100-point scoring domain contract.
// Canonical: packages/shared/src/schemas/slip-approval.schema.ts
// - Pure functions only (zod is the sole dependency): the backend, the LIFF
//   checkout and the contract suites all import the SAME rules.
// - HR-06 (owner directive): overpayment approves; shortfall <= 5% of the real
//   payable amount approves; shortfall > 5% rejects. Missing amount rejects in
//   enforcing mode.
// - sdid-contract.ts stays READ-ONLY per .rule BOUNDARIES; this phase owns a
//   dedicated contract file instead and re-exports through the shared barrel.
import { z } from 'zod';

// ---------------------------------------------------------------------------
// Enumerations
// ---------------------------------------------------------------------------

export const SlipBankCodeEnum = z.enum([
  'KBANK',
  'SCB',
  'BBL',
  'KTB',
  'BAY',
  'TTB',
  'GSB',
  'PROMPTPAY',
]);
export type SlipBankCode = z.infer<typeof SlipBankCodeEnum>;

export const PromptPayTypeEnum = z.enum(['PHONE', 'TAX_ID', 'EWALLET']);
export type PromptPayType = z.infer<typeof PromptPayTypeEnum>;

export const VerificationLayerEnum = z.enum([
  'THIRD_PARTY_API',
  'INTERNAL_ENGINE',
  'MANUAL_ADMIN',
]);
export type VerificationLayer = z.infer<typeof VerificationLayerEnum>;

export const VerificationDecisionEnum = z.enum([
  'AUTO_APPROVED',
  'APPROVED_BY_GRACE',
  'REJECTED',
]);
export type VerificationDecision = z.infer<typeof VerificationDecisionEnum>;

export const HardRejectCodeEnum = z.enum([
  'HR-01',
  'HR-02',
  'HR-03',
  'HR-04',
  'HR-05',
  'HR-06',
  // Deprecated: slip age is unlimited (owner directive). Kept so historical
  // ledger rows and audit exports still parse.
  'HR-07',
]);
export type HardRejectCode = z.infer<typeof HardRejectCodeEnum>;

export const ReverifyStatusEnum = z.enum([
  'NONE',
  'PENDING',
  'RETRY',
  'VERIFIED',
  'MISMATCH',
]);
export type ReverifyStatus = z.infer<typeof ReverifyStatusEnum>;

export const ReceivingBankChangeActionEnum = z.enum([
  'CREATED',
  'UPDATED',
  'ACTIVATED',
  'DEACTIVATED',
  'PRIMARY_SWITCHED',
]);
export type ReceivingBankChangeAction = z.infer<typeof ReceivingBankChangeActionEnum>;

// ---------------------------------------------------------------------------
// Policy constants (single source for backend + UI copy)
// ---------------------------------------------------------------------------

export const SLIP_ORDER_WINDOW_MINUTES = 15;
export const SLIP_CLOCK_DRIFT_MINUTES = 2;
export const SLIP_MAX_SHORTFALL_RATIO = 0.05;
/** Owner directive (Phase 153 amendment): a valid slip never expires. */
export const SLIP_AGE_POLICY = 'UNLIMITED' as const;
export const SLIP_AUTO_APPROVE_MIN_SCORE = 85;
export const SLIP_GRACE_MIN_SCORE = 65;
export const SLIP_MAX_FILE_BYTES = 5 * 1024 * 1024;
export const SLIP_MIN_DIMENSION = 320;
export const SLIP_ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const RECEIVING_BANKS_CACHE_TTL_SEC = 300;

// ---------------------------------------------------------------------------
// Money helpers (AR-08 locale normalization)
// ---------------------------------------------------------------------------

const THAI_DIGITS = '๐๑๒๓๔๕๖๗๘๙';

/** Round to satang (2 decimals) without binary float drift. */
export function toMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * AR-08: normalize Thai digits, "บาท"/THB/฿, commas and spaces into a satang
 * number. Returns null when the text is not a single unambiguous amount.
 */
export function normalizeThaiAmount(input: string | number | null | undefined): number | null {
  if (typeof input === 'number') return Number.isFinite(input) ? toMoney(input) : null;
  if (input === null || input === undefined) return null;
  let text = String(input).trim();
  if (!text) return null;
  text = text.replace(/[๐-๙]/g, (digit) => String(THAI_DIGITS.indexOf(digit)));
  text = text.replace(/(บาท|thb|฿)/gi, '').replace(/\s+/g, '');
  if (!/^-?[\d,]+(?:\.\d+)?$/.test(text)) return null;
  const negative = text.startsWith('-');
  text = text.replace(/-/g, '').replace(/,/g, '');
  if (!/^\d+(?:\.\d+)?$/.test(text)) return null;
  const parsed = Number(text);
  if (!Number.isFinite(parsed)) return null;
  return toMoney(negative ? -parsed : parsed);
}

// ---------------------------------------------------------------------------
// HR-06 amount policy (overpayment approves, <=5% shortfall approves)
// ---------------------------------------------------------------------------

export const AmountPolicyResultSchema = z.object({
  passed: z.boolean(),
  code: z.enum(['HR-06_UNDERPAID_EXCEEDS_5_PCT', 'HR-06_MISSING_AMOUNT']).optional(),
  isOverpaid: z.boolean(),
  isWithinShortfallTolerance: z.boolean(),
  varianceAmount: z.number(),
  varianceRatio: z.number(),
  shortfallToleranceAmount: z.number(),
});
export type AmountPolicyResult = z.infer<typeof AmountPolicyResultSchema>;

export function evaluateAmountHr06(
  expectedAmount: number,
  slipAmount?: number | null,
  maxShortfallRatio = SLIP_MAX_SHORTFALL_RATIO,
): AmountPolicyResult {
  const expected = Number.isFinite(expectedAmount) ? toMoney(Math.max(0, expectedAmount)) : 0;
  const tolerance = toMoney(expected * maxShortfallRatio);

  if (
    slipAmount === null ||
    slipAmount === undefined ||
    !Number.isFinite(slipAmount) ||
    slipAmount <= 0
  ) {
    return {
      passed: false,
      code: 'HR-06_MISSING_AMOUNT',
      isOverpaid: false,
      isWithinShortfallTolerance: false,
      varianceAmount: -expected,
      varianceRatio: -1,
      shortfallToleranceAmount: tolerance,
    };
  }

  const slip = toMoney(slipAmount);
  const minAcceptable = toMoney(expected * (1 - maxShortfallRatio));
  const varianceAmount = toMoney(slip - expected);
  const varianceRatio = expected > 0 ? varianceAmount / expected : 0;

  if (slip < minAcceptable) {
    return {
      passed: false,
      code: 'HR-06_UNDERPAID_EXCEEDS_5_PCT',
      isOverpaid: false,
      isWithinShortfallTolerance: false,
      varianceAmount,
      varianceRatio,
      shortfallToleranceAmount: tolerance,
    };
  }

  return {
    passed: true,
    isOverpaid: slip > expected,
    isWithinShortfallTolerance: slip < expected && slip >= minAcceptable,
    varianceAmount,
    varianceRatio,
    shortfallToleranceAmount: tolerance,
  };
}

// ---------------------------------------------------------------------------
// AR-01 masked name / account matching
// ---------------------------------------------------------------------------

/** Digits-only account normalization (formats: 123-4-56789-0 / spaces). */
export function normalizeAccountDigits(value: string): string {
  return value.replace(/\D/g, '');
}

/** Display masking: keep the last 4 digits, mask everything before them. */
export function maskAccountNumber(value: string): string {
  const digits = normalizeAccountDigits(value);
  if (!digits) return '';
  return `${'*'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;
}

/** AR-01: `*`, `x` and `X` runs are wildcards; everything else is literal. */
export function maskedNameRegex(pattern: string): RegExp {
  const normalized = pattern.trim().toLowerCase().replace(/\s+/g, ' ');
  let source = '';
  for (let i = 0; i < normalized.length; i++) {
    const char = normalized[i];
    if (char === '*' || char === 'x') {
      while (i + 1 < normalized.length && (normalized[i + 1] === '*' || normalized[i + 1] === 'x')) i++;
      source += '.*';
    } else {
      source += char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  return new RegExp(`^${source}$`, 'u');
}

export function maskedNameMatches(
  pattern: string,
  candidates: string | readonly string[],
): boolean {
  const list = typeof candidates === 'string' ? [candidates] : candidates;
  let regex: RegExp;
  try {
    regex = maskedNameRegex(pattern);
  } catch {
    return false;
  }
  return list.some((candidate) => regex.test(candidate.trim().toLowerCase().replace(/\s+/g, ' ')));
}

// ---------------------------------------------------------------------------
// AR-02 EMVCo TLV + CRC-16/CCITT-FALSE
// ---------------------------------------------------------------------------

/** CRC16-CCITT-FALSE over the payload including the trailing "6304". */
export function crc16CcittFalse(data: string): string {
  let crc = 0xffff;
  for (let i = 0; i < data.length; i++) {
    let x = ((crc >> 8) ^ data.charCodeAt(i)) & 0xff;
    x ^= x >> 4;
    crc = ((crc << 8) ^ (x << 12) ^ (x << 5) ^ x) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export interface EmvCoField {
  tag: string;
  length: number;
  value: string;
}

/** Strict TLV walk: every field is 2-digit tag + 2-digit length + value. */
export function parseEmvCoTlv(payload: string): EmvCoField[] | null {
  const fields: EmvCoField[] = [];
  let cursor = 0;
  while (cursor < payload.length) {
    if (cursor + 4 > payload.length) return null;
    const tag = payload.slice(cursor, cursor + 2);
    const lengthText = payload.slice(cursor + 2, cursor + 4);
    if (!/^\d{2}$/.test(tag) || !/^\d{2}$/.test(lengthText)) return null;
    const length = Number(lengthText);
    const value = payload.slice(cursor + 4, cursor + 4 + length);
    if (value.length !== length) return null;
    fields.push({ tag, length, value });
    cursor += 4 + length;
  }
  return fields;
}

export const EmvCoValidationResultSchema = z.object({
  valid: z.boolean(),
  reason: z.string().optional(),
  tags: z.record(z.string()),
});
export type EmvCoValidationResult = z.infer<typeof EmvCoValidationResultSchema>;

/** AR-02: structural TLV + CRC check so a QR edit can never pass silently. */
export function validateEmvCoPayload(payload: string): EmvCoValidationResult {
  const fields = parseEmvCoTlv(payload);
  if (!fields) return { valid: false, reason: 'MALFORMED_TLV', tags: {} };
  const tags: Record<string, string> = {};
  for (const field of fields) tags[field.tag] = field.value;
  const last = fields[fields.length - 1];
  if (!last || last.tag !== '63' || last.length !== 4) {
    return { valid: false, reason: 'MISSING_CRC', tags };
  }
  const crcAnchor = payload.lastIndexOf('6304');
  if (crcAnchor < 0) return { valid: false, reason: 'MISSING_CRC', tags };
  const expected = crc16CcittFalse(payload.slice(0, crcAnchor + 4));
  if (expected !== last.value.toUpperCase()) {
    return { valid: false, reason: 'CRC_MISMATCH', tags };
  }
  if (!tags['00']) return { valid: false, reason: 'MISSING_PAYLOAD_FORMAT', tags };
  return { valid: true, tags };
}

// ---------------------------------------------------------------------------
// Layer 0 pre-flight (cheap rejects before spending provider quota)
// ---------------------------------------------------------------------------

export const SlipPreflightInputSchema = z.object({
  mimeType: z.string(),
  /** AR-07: first bytes of the upload; a mismatch or unknown container rejects. */
  magicBytes: z.array(z.number().int().min(0).max(255)).optional(),
  byteSize: z.number().int().nonnegative(),
  orderCreatedAt: z.coerce.date(),
  expiresAt: z.coerce.date().optional(),
  now: z.coerce.date(),
  slipTimestamp: z.coerce.date().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
});
export type SlipPreflightInput = z.input<typeof SlipPreflightInputSchema>;

export const SlipPreflightResultSchema = z.object({
  passed: z.boolean(),
  code: z
    .enum([
      'PREFLIGHT_BAD_MIME',
      'PREFLIGHT_FILE_TOO_LARGE',
      'PREFLIGHT_LOW_RESOLUTION',
      'PREFLIGHT_VELOCITY_LIMIT',
    ])
    .optional(),
  /** Kept for UI countdowns; NOT a rejection condition. */
  expiresAt: z.date(),
  /** Informational only: how old the slip claims to be. */
  ageMinutes: z.number().nonnegative().nullable(),
  agePolicy: z.literal('UNLIMITED'),
});
export type SlipPreflightResult = z.infer<typeof SlipPreflightResultSchema>;

/** AR-07: PNG / JPEG / WebP only; anything else (zip, polyglot, SVG) is null. */
export function detectImageMimeType(bytes: ReadonlyArray<number> | Uint8Array): string | null {
  const b = Array.from(bytes);
  if (
    b.length >= 8 &&
    b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
    b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (
    b.length >= 12 &&
    String.fromCharCode(...b.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...b.slice(8, 12)) === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export function evaluateSlipPreflight(raw: SlipPreflightInput): SlipPreflightResult {
  const input = SlipPreflightInputSchema.parse(raw);
  const expiresAt =
    input.expiresAt ??
    new Date(input.orderCreatedAt.getTime() + SLIP_ORDER_WINDOW_MINUTES * 60_000);
  // Age is informational only: a genuine, unmatched, unspent slip is accepted
  // no matter how old it is (owner directive). Only structural checks reject.
  const ageMinutes = input.slipTimestamp
    ? Math.max(0, Math.floor((input.now.getTime() - input.slipTimestamp.getTime()) / 60_000))
    : null;
  const base = { expiresAt, ageMinutes, agePolicy: SLIP_AGE_POLICY };

  if (!(SLIP_ALLOWED_MIME_TYPES as readonly string[]).includes(input.mimeType)) {
    return { passed: false, code: 'PREFLIGHT_BAD_MIME', ...base };
  }
  if (input.magicBytes && input.magicBytes.length > 0) {
    const detected = detectImageMimeType(input.magicBytes);
    if (detected === null || detected !== input.mimeType) {
      return { passed: false, code: 'PREFLIGHT_BAD_MIME', ...base };
    }
  }
  if (input.byteSize <= 0 || input.byteSize > SLIP_MAX_FILE_BYTES) {
    return { passed: false, code: 'PREFLIGHT_FILE_TOO_LARGE', ...base };
  }
  if (
    (input.width !== undefined && input.width < SLIP_MIN_DIMENSION) ||
    (input.height !== undefined && input.height < SLIP_MIN_DIMENSION)
  ) {
    return { passed: false, code: 'PREFLIGHT_LOW_RESOLUTION', ...base };
  }
  return { passed: true, ...base };
}

// ---------------------------------------------------------------------------
// 100-point scorer (25/25/20/15/10/5) + decision thresholds
// ---------------------------------------------------------------------------

export const SlipEvidenceSchema = z.object({
  qrValid: z.boolean(),
  thaiKeywords: z.boolean(),
  layoutMatched: z.boolean(),
  bankCodeMatched: z.boolean(),
  accountMatched: z.boolean(),
  nameMatched: z.boolean(),
  amount: AmountPolicyResultSchema,
  transRefUnique: z.boolean(),
  qrHashUnique: z.boolean(),
  phashUnique: z.boolean(),
  metadataClean: z.boolean(),
  elaNormal: z.boolean(),
  baselineAligned: z.boolean(),
  timestampTrusted: z.boolean(),
});
export type SlipEvidence = z.infer<typeof SlipEvidenceSchema>;

export const SlipScoreBreakdownSchema = z.object({
  authenticity: z.number().min(0).max(25),
  receivingAccount: z.number().min(0).max(25),
  amountConsistency: z.number().min(0).max(20),
  uniqueness: z.number().min(0).max(15),
  antiTampering: z.number().min(0).max(10),
  timestampSanity: z.number().min(0).max(5),
});
export type SlipScoreBreakdown = z.infer<typeof SlipScoreBreakdownSchema>;

export const SlipScoreResultSchema = z.object({
  score: z.number().min(0).max(100),
  breakdown: SlipScoreBreakdownSchema,
});
export type SlipScoreResult = z.infer<typeof SlipScoreResultSchema>;

export function scoreSlip(rawEvidence: SlipEvidence): SlipScoreResult {
  const evidence = SlipEvidenceSchema.parse(rawEvidence);

  // Amount: exact/over = full 20; tolerated shortfall scales with variance.
  const amountConsistency = evidence.amount.passed
    ? Math.min(20, Math.max(0, Math.round(20 * (1 + evidence.amount.varianceRatio))))
    : 0;

  const breakdown: SlipScoreBreakdown = {
    authenticity: (evidence.qrValid ? 10 : 0) + (evidence.thaiKeywords ? 8 : 0) + (evidence.layoutMatched ? 7 : 0),
    receivingAccount:
      (evidence.bankCodeMatched ? 8 : 0) + (evidence.accountMatched ? 12 : 0) + (evidence.nameMatched ? 5 : 0),
    amountConsistency,
    uniqueness:
      (evidence.transRefUnique ? 6 : 0) + (evidence.qrHashUnique ? 5 : 0) + (evidence.phashUnique ? 4 : 0),
    antiTampering:
      (evidence.metadataClean ? 4 : 0) + (evidence.elaNormal ? 3 : 0) + (evidence.baselineAligned ? 3 : 0),
    timestampSanity: evidence.timestampTrusted ? 5 : 0,
  };

  const score = Object.values(breakdown).reduce((sum, value) => sum + value, 0);
  return SlipScoreResultSchema.parse({ score, breakdown });
}

/**
 * Decision matrix: any hard reject wins. >=85 auto, 65-84 grace (unless the
 * risk cap or an abuse history blocks it), <65 rejected.
 */
export function decideSlip(
  score: number,
  hardRejectCodes: readonly string[] = [],
  options: { graceRiskCapExceeded?: boolean; abuseHistory?: boolean } = {},
): VerificationDecision {
  if (hardRejectCodes.length > 0) return 'REJECTED';
  if (score >= SLIP_AUTO_APPROVE_MIN_SCORE) return 'AUTO_APPROVED';
  if (
    score >= SLIP_GRACE_MIN_SCORE &&
    !options.graceRiskCapExceeded &&
    !options.abuseHistory
  ) {
    return 'APPROVED_BY_GRACE';
  }
  return 'REJECTED';
}

export const HardRejectInputSchema = z.object({
  isSlip: z.boolean(),
  duplicate: z.boolean(),
  forged: z.boolean(),
  accountMismatch: z.boolean(),
  bankMismatch: z.boolean(),
  amount: AmountPolicyResultSchema,
});
export type HardRejectInput = z.infer<typeof HardRejectInputSchema>;

/**
 * HR-01..HR-06 in fixed order; any entry forces REJECTED regardless of score.
 * HR-07 (slip age) is retired: an old but genuine slip is accepted.
 */
export function detectHardRejects(raw: HardRejectInput): HardRejectCode[] {
  const input = HardRejectInputSchema.parse(raw);
  const codes: HardRejectCode[] = [];
  if (!input.isSlip) codes.push('HR-01');
  if (input.duplicate) codes.push('HR-02');
  if (input.forged) codes.push('HR-03');
  if (input.accountMismatch) codes.push('HR-04');
  if (input.bankMismatch) codes.push('HR-05');
  if (!input.amount.passed) codes.push('HR-06');
  return codes;
}

// ---------------------------------------------------------------------------
// Receiving bank SSOT contracts
// ---------------------------------------------------------------------------

export const ReceivingBankAccountInputSchema = z.object({
  id: z.string().uuid().optional(),
  tenantId: z.string().min(1),
  bankCode: SlipBankCodeEnum,
  accountNumber: z.string().regex(/^[0-9-]{8,20}$/, 'Invalid bank account number'),
  accountNameTh: z.string().min(2).max(160),
  accountNameEn: z.string().max(160).optional(),
  nameAliases: z.array(z.string().min(1)).default([]),
  promptPayId: z.string().max(32).optional(),
  promptPayType: PromptPayTypeEnum.optional(),
  isPrimary: z.boolean().default(false),
  isActive: z.boolean().default(true),
  slipVerifyEnabled: z.boolean().default(true),
  maxShortfallRatio: z.number().min(0).max(SLIP_MAX_SHORTFALL_RATIO).default(SLIP_MAX_SHORTFALL_RATIO),
});
export type ReceivingBankAccountInput = z.infer<typeof ReceivingBankAccountInputSchema>;

export const ReceivingBankAccountViewSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string(),
  bankCode: SlipBankCodeEnum,
  maskedAccountNumber: z.string(),
  accountNumberLast4: z.string().length(4),
  accountNameTh: z.string(),
  accountNameEn: z.string().nullable(),
  nameAliases: z.array(z.string()),
  promptPayId: z.string().nullable(),
  promptPayType: PromptPayTypeEnum.nullable(),
  isPrimary: z.boolean(),
  isActive: z.boolean(),
  slipVerifyEnabled: z.boolean(),
  maxShortfallRatio: z.number(),
  updatedAt: z.string(),
});
export type ReceivingBankAccountView = z.infer<typeof ReceivingBankAccountViewSchema>;

/** Cached whitelist entry (never contains the plain account number). */
export const ReceivingBankWhitelistEntrySchema = z.object({
  id: z.string().uuid(),
  bankCode: SlipBankCodeEnum,
  accountNumberHash: z.string().min(8),
  accountNumberLast4: z.string().length(4),
  names: z.array(z.string()),
  promptPayId: z.string().nullable(),
  maxShortfallRatio: z.number(),
});
export type ReceivingBankWhitelistEntry = z.infer<typeof ReceivingBankWhitelistEntrySchema>;

export const ReceivingBankWhitelistSchema = z.object({
  tenantId: z.string(),
  syncedAt: z.string(),
  accounts: z.array(ReceivingBankWhitelistEntrySchema),
});
export type ReceivingBankWhitelist = z.infer<typeof ReceivingBankWhitelistSchema>;

export function receivingBanksCacheKey(tenantId: string): string {
  return `tenant:${tenantId}:receiving_banks`;
}

const BANK_ALIASES: ReadonlyArray<readonly [Exclude<SlipBankCode, 'PROMPTPAY'>, readonly string[]]> = [
  ['KBANK', ['kbank', 'kasikorn', 'กสิกร', 'k-plus', 'kplus']],
  ['SCB', ['scb', 'siam commercial', 'ไทยพาณิชย์', 'ไทยพาณิช']],
  ['BBL', ['bbl', 'bangkok bank', 'กรุงเทพ']],
  ['KTB', ['ktb', 'krungthai', 'กรุงไทย']],
  ['BAY', ['bay', 'krungsri', 'ayudhya', 'กรุงศรี', 'อยุธยา']],
  ['TTB', ['ttb', 'tmb', 'thanachart', 'ทหารไทย', 'ธนชาต']],
  ['GSB', ['gsb', 'government savings', 'ออมสิน']],
];

/** Map a provider's free-text bank name/code onto the canonical BankCode. */
export function normalizeBankCode(value: string | null | undefined): SlipBankCode | null {
  if (!value) return null;
  const needle = value.trim().toLowerCase();
  if (!needle) return null;
  if (needle.includes('promptpay') || needle.includes('พร้อมเพย์')) return 'PROMPTPAY';
  for (const [code, aliases] of BANK_ALIASES) {
    if (aliases.some((alias) => needle.includes(alias))) return code;
  }
  return null;
}

/** AR-04: per-order / per-user upload budget + cooldown keys. */
export function slipVelocityKey(scope: 'order' | 'user', id: string): string {
  return `slip:velocity:${scope}:${id}`;
}

/** AR-05: deterministic QR payload / image hashes used for replay checks. */
export function slipReplayKey(kind: 'transRef' | 'qr' | 'phash', hash: string): string {
  return `slip:replay:${kind}:${hash}`;
}

// ---------------------------------------------------------------------------
// Verification result contract
// ---------------------------------------------------------------------------

export const SlipApprovalResultSchema = z.object({
  verificationId: z.string().uuid(),
  orderId: z.string().uuid(),
  layer: VerificationLayerEnum,
  decision: VerificationDecisionEnum,
  score: z.number().min(0).max(100),
  matchedBankAccountId: z.string().uuid().nullable(),
  expectedAmount: z.number().nonnegative(),
  slipAmount: z.number().nonnegative().nullable(),
  varianceAmount: z.number(),
  overpaidAmount: z.number().nonnegative(),
  shortfallAmount: z.number().nonnegative(),
  hardRejectCodes: z.array(z.string()),
  auditFlagged: z.boolean(),
  entitlementGranted: z.boolean(),
});
export type SlipApprovalResult = z.infer<typeof SlipApprovalResultSchema>;

/** Overpaid / shortfall split derived from the HR-06 policy result. */
export function amountSplit(
  expectedAmount: number,
  policy: AmountPolicyResult,
): { overpaidAmount: number; shortfallAmount: number } {
  if (!policy.passed) return { overpaidAmount: 0, shortfallAmount: 0 };
  if (policy.isOverpaid) return { overpaidAmount: toMoney(policy.varianceAmount), shortfallAmount: 0 };
  if (policy.isWithinShortfallTolerance) {
    return { overpaidAmount: 0, shortfallAmount: toMoney(Math.abs(policy.varianceAmount)) };
  }
  return { overpaidAmount: 0, shortfallAmount: 0 };
}
