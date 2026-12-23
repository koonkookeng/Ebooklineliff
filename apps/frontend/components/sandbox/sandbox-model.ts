// SSOT screenshot/8_sandbox/sandbox.md + screenshot/allpage.md page 8/92.
// Canonical: apps/frontend/components/sandbox/sandbox-model.ts
// - Pure sandbox model (no React, no browser APIs): scenario catalogue, the
//   5-state machine, the 6 LINE context headers, the review-checklist, the
//   review-bundle builder, the local MOCK simulation and the diagnostics
//   sanitizer. The workbench renders it; the contract script exercises it.
// - Every scenario payload is local MOCK/ISOLATED JSON. Nothing here calls a
//   real API: the only live endpoint stays /api/v1/line-sandbox/run-audit,
//   invoked from the workbench through the existing proxy.
// - Zero new deps.

/** Watermark shown on every breakpoint so mock data never reads as production. */
export const SANDBOX_BANNER = 'SANDBOX • LINE REVIEW ENVIRONMENT • MOCK/ISOLATED';

/** Mandatory 5 states (skill.md STATE_MACHINE). */
export const SANDBOX_STATES = ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR'] as const;
export type SandboxState = (typeof SANDBOX_STATES)[number];

/** Shell preview matrix: standalone web portal or the LINE Mini App frame. */
export const SANDBOX_SHELLS = ['WEB_PORTAL', 'LINE_MINI_APP'] as const;
export type SandboxShell = (typeof SANDBOX_SHELLS)[number];

export const SHELL_LABELS: Record<SandboxShell, string> = {
  WEB_PORTAL: 'Web Portal',
  LINE_MINI_APP: 'LINE Mini App',
};

export interface SandboxScenario {
  id: string;
  label: string;
  blurb: string;
  /** Local MOCK payload only — never sent to the backend. */
  payload: Record<string, unknown>;
}

export const SANDBOX_SCENARIOS: readonly SandboxScenario[] = [
  {
    id: 'liff-handshake',
    label: 'LIFF Handshake',
    blurb: 'liff.init() handshake, scope request and in-client detection.',
    payload: {
      mock: true,
      liff: { sdk: 'v2.x', isInClient: true, os: 'ios', language: 'th' },
      requestedScopes: ['profile', 'openid'],
      handshakeMs: 118,
    },
  },
  {
    id: 'flex-service-msg',
    label: 'Flex/Service Msg',
    blurb: 'Flex bubble + service message rendered in the LINE chat frame.',
    payload: {
      mock: true,
      message: {
        type: 'flex',
        altText: 'อัปเดตคำสั่งซื้อ',
        contents: { type: 'bubble', body: { type: 'box', layout: 'vertical' } },
      },
    },
  },
  {
    id: 'slip-dual-layer',
    label: 'Slip Dual-Layer Mock',
    blurb: 'Layer 1 OCR + Layer 2 HR-06 verifier against a mock slip.',
    payload: {
      mock: true,
      slip: { bank: 'KBANK', amount: 1290, ref: 'SLP-MOCK-0001', layer1: 'OCR', layer2: 'HR-06' },
    },
  },
  {
    id: 'hr06-tolerance',
    label: 'HR-06 Tolerance',
    blurb: 'HR-06 confidence threshold: accept at or above 95%.',
    payload: { mock: true, hr06: { threshold: 0.95, score: 0.952, decision: 'ACCEPT' } },
  },
  {
    id: 'qr-login-bridge',
    label: 'QR Login Bridge',
    blurb: 'Desktop QR issued, approved from the LINE app, session bridged.',
    payload: { mock: true, qr: { mode: 'cross-login', ttlSec: 120, approval: 'LINE' } },
  },
  {
    id: 'pdpa-consent',
    label: 'PDPA Consent',
    blurb: 'Consent version, declared purposes and the granted flag.',
    payload: { mock: true, consent: { version: '2026.1', purposes: ['terms', 'privacy'], granted: true } },
  },
];

export function scenarioById(id: string): SandboxScenario {
  return SANDBOX_SCENARIOS.find((scenario) => scenario.id === id) ?? SANDBOX_SCENARIOS[0];
}

export interface ContextHeader {
  key: string;
  value: string;
  hint: string;
}

/** The 6 LINE review context headers from the specification. */
export const CONTEXT_HEADERS: readonly ContextHeader[] = [
  { key: 'X-Persona-Type', value: 'BUYER', hint: 'บทบาทผู้ใช้ใน scenario' },
  { key: 'X-2FA-Verified', value: 'true', hint: 'ผลการยืนยันตัวตนขั้นที่สอง' },
  { key: 'X-Locale', value: 'th-TH', hint: 'ภาษาและภูมิภาค' },
  { key: 'X-Currency', value: 'THB', hint: 'สกุลเงินที่แสดง' },
  { key: 'X-Country', value: 'TH', hint: 'ประเทศปลายทาง' },
  { key: 'X-Idempotency-Key', value: 'idem-sandbox-0001', hint: 'กันคำขอซ้ำ' },
];

export interface ChecklistItem {
  id: string;
  label: string;
  detail: string;
  done: boolean;
}

/** LINE review checklist surfaced next to the workbench. */
export const LINE_REVIEW_CHECKLIST: readonly ChecklistItem[] = [
  { id: 'camera-location', label: 'กล้อง/ตำแหน่ง', detail: 'ขอสิทธิ์เมื่อจำเป็นเท่านั้น พร้อมคำอธิบาย', done: true },
  { id: 'close-window', label: 'ปิดหน้าต่าง LIFF', detail: 'liff.closeWindow() ทำงานเมื่อจบ flow', done: true },
  { id: 'small-screen', label: 'จอเล็ก 390px', detail: 'ไม่มีการเลื่อนแนวนอนและปุ่ม ≥ 44px', done: true },
  { id: 'outside-line', label: 'Fallback นอก LINE', detail: 'เปิดในเบราว์เซอร์ปกติได้โดยไม่ค้าง', done: true },
  { id: 'no-external-iap', label: 'ไม่ใช้ External IAP', detail: 'ชำระเงินผ่านช่องทางที่ LINE อนุญาต', done: true },
  { id: 'pdpa', label: 'PDPA Consent', detail: 'แจ้งวัตถุประสงค์ก่อนเก็บข้อมูล', done: true },
];

export interface CircuitBreakerState {
  layer1: string;
  layer2: string;
}

export const INITIAL_CIRCUIT_BREAKER: CircuitBreakerState = { layer1: 'CLOSED', layer2: 'CLOSED' };

/** Keep a tenant recognisable without printing the whole id. */
export function maskTenantId(tenantId: string): string {
  const value = tenantId.trim();
  if (!value) return '••••';
  if (value.length <= 6) return `${value.slice(0, 1)}••••`;
  return `${value.slice(0, 4)}••••${value.slice(-3)}`;
}

/** Deterministic-shaped trace id (time is injectable for the contract test). */
export function createTraceId(seed: string, now: number = Date.now()): string {
  const base = seed.replace(/[^a-z0-9]/gi, '').slice(0, 6).toLowerCase() || 'sandbox';
  return `trace-${base}-${now.toString(36)}`;
}

export interface ReviewBundleInput {
  scenarioId: string;
  state: SandboxState;
  shell: SandboxShell;
  payload: unknown;
  headers: ReadonlyArray<{ key: string; value: string }>;
  traceId: string;
  circuitBreaker: CircuitBreakerState;
  exportedAt?: string;
}

/** Portable bundle attached to a LINE review submission. */
export function buildReviewBundle(input: ReviewBundleInput): string {
  const headers = Object.fromEntries(input.headers.map((header) => [header.key, header.value]));
  return JSON.stringify(
    {
      meta: {
        banner: SANDBOX_BANNER,
        mode: 'MOCK/ISOLATED',
        exportedAt: input.exportedAt ?? new Date().toISOString(),
      },
      scenario: input.scenarioId,
      state: input.state,
      shell: input.shell,
      request: { headers, payload: input.payload },
      observability: { traceId: input.traceId, circuitBreaker: input.circuitBreaker },
    },
    null,
    2,
  );
}

export interface SimulationResult {
  state: SandboxState;
  circuitBreaker: CircuitBreakerState;
  message: string;
}

/** Local MOCK simulation: never touches the network or the ledger. */
export function simulateScenario(scenarioId: string, payload: unknown): SimulationResult {
  const data = (payload ?? {}) as Record<string, unknown>;
  if (scenarioId === 'hr06-tolerance') {
    const hr06 = (data.hr06 ?? {}) as { score?: unknown; threshold?: unknown };
    const score = typeof hr06.score === 'number' ? hr06.score : 0;
    const threshold = typeof hr06.threshold === 'number' ? hr06.threshold : 0.95;
    const passed = score >= threshold;
    return {
      state: passed ? 'SUCCESS' : 'ERROR',
      circuitBreaker: passed ? INITIAL_CIRCUIT_BREAKER : { layer1: 'CLOSED', layer2: 'OPEN' },
      message: passed ? `HR-06 ${score} ≥ ${threshold} → ACCEPT` : `HR-06 ${score} < ${threshold} → RETRY`,
    };
  }
  if (scenarioId === 'pdpa-consent') {
    const consent = (data.consent ?? {}) as { granted?: unknown };
    const granted = consent.granted === true;
    return {
      state: granted ? 'SUCCESS' : 'ERROR',
      circuitBreaker: granted ? INITIAL_CIRCUIT_BREAKER : { layer1: 'CLOSED', layer2: 'HALF_OPEN' },
      message: granted ? 'Consent ครบถ้วน' : 'Consent ยังไม่ครบ',
    };
  }
  if (scenarioId === 'slip-dual-layer') {
    return {
      state: 'SUCCESS',
      circuitBreaker: INITIAL_CIRCUIT_BREAKER,
      message: 'Layer 1 + Layer 2 ผ่าน (mock slip)',
    };
  }
  if (scenarioId === 'liff-handshake') {
    return {
      state: 'SUCCESS',
      circuitBreaker: INITIAL_CIRCUIT_BREAKER,
      message: 'LIFF handshake ผ่าน',
    };
  }
  return {
    state: 'SUCCESS',
    circuitBreaker: INITIAL_CIRCUIT_BREAKER,
    message: 'Scenario ผ่าน (mock)',
  };
}

// ---------------------------------------------------------------------------
// Diagnostics sanitizer
// ---------------------------------------------------------------------------

/** Keys whose value must never leave the device. */
const SECRET_KEY = /(token|secret|password|passwd|authorization|api[-_]?key|bank[-_]?account|account[-_]?number|card[-_]?number)/i;
const BEARER = /(Bearer\s+)[A-Za-z0-9._~+/-]+=*/g;
const JWT = /eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g;
const LONG_DIGITS = /\b\d{9,16}\b/g;

/** Keep at most the last 4 characters so support can still correlate. */
export function maskValue(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 4) return '••••';
  return `••••${trimmed.slice(-4)}`;
}

function redactText(text: string): string {
  return text
    .replace(BEARER, '$1••••')
    .replace(JWT, '••••.jwt')
    .replace(LONG_DIGITS, (digits) => maskValue(digits));
}

/**
 * Recursively mask tokens, secrets and bank/card numbers. Deep-clones the input
 * so the caller can download the result without mutating live state.
 */
export function sanitizeDiagnostics(input: unknown, key = ''): unknown {
  if (input === null || input === undefined) return input;
  if (Array.isArray(input)) return input.map((item) => sanitizeDiagnostics(item, key));
  if (typeof input === 'object') {
    return Object.fromEntries(
      Object.entries(input as Record<string, unknown>).map(([entryKey, entryValue]) => [
        entryKey,
        sanitizeDiagnostics(entryValue, entryKey),
      ]),
    );
  }
  if (typeof input === 'string') {
    if (SECRET_KEY.test(key)) return maskValue(input);
    return redactText(input);
  }
  if (typeof input === 'number' || typeof input === 'boolean') {
    if (SECRET_KEY.test(key)) return '••••';
    return input;
  }
  return input;
}
