// SSOT Phase 153 §2.1/§2.2/§6 — Admin receiving-bank + slip audit client.
// Canonical: apps/frontend/lib/finance/receiving-bank-client.ts
// Zero-dep fetch only; the 5-state machine lives in the components.
export type FinanceUiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

export interface ReceivingBankView {
  id: string;
  tenantId: string;
  bankCode: string;
  maskedAccountNumber: string;
  accountNumberLast4: string;
  accountNameTh: string;
  accountNameEn: string | null;
  nameAliases: string[];
  promptPayId: string | null;
  promptPayType: string | null;
  isPrimary: boolean;
  isActive: boolean;
  slipVerifyEnabled: boolean;
  maxShortfallRatio: number;
  updatedAt: string;
}

export interface ReceivingBankWhitelistStatus {
  tenantId: string;
  activeCount: number;
  syncedAt: string;
}

export interface ReceivingBankDryRun {
  matched: boolean;
  accountId: string | null;
  bankCodeMatched: boolean;
  accountMatched: boolean;
  nameMatched: boolean;
  reasons: string[];
}

export interface SlipAuditRow {
  id: string;
  orderId: string;
  tenantId: string;
  reason: string;
  status: string;
  attempts: number;
  nextRetryAt: string | null;
  createdAt: string;
  verification?: {
    id: string;
    scoreTotal: number;
    decision: string;
    expectedAmount: string | number;
    slipAmount: string | number | null;
    overpaidAmount: string | number;
    shortfallAmount: string | number;
    hardRejectCodes: string[];
  } | null;
}

export const BANK_LABELS: Record<string, string> = {
  KBANK: 'ธนาคารกสิกรไทย',
  SCB: 'ธนาคารไทยพาณิชย์',
  BBL: 'ธนาคารกรุงเทพ',
  KTB: 'ธนาคารกรุงไทย',
  BAY: 'ธนาคารกรุงศรีอยุธยา',
  TTB: 'ธนาคารทหารไทยธนชาต',
  GSB: 'ธนาคารออมสิน',
  PROMPTPAY: 'พร้อมเพย์',
};

export function bankLabel(code: string): string {
  return BANK_LABELS[code] ?? code;
}

export function formatThb(amount: number | string | null | undefined): string {
  const parsed = typeof amount === 'string' ? Number(amount) : amount;
  if (parsed === null || parsed === undefined || !Number.isFinite(parsed)) return '฿0.00';
  return `฿${parsed.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function amountVarianceLabel(overpaid: number | string, shortfall: number | string): string {
  const over = Number(overpaid) || 0;
  const short = Number(shortfall) || 0;
  if (over > 0) return `โอนเกิน ${formatThb(over)} (อนุมัติได้)`;
  if (short > 0) return `โอนขาด ${formatThb(short)} (อยู่ในเกณฑ์ 5%)`;
  return 'ตรงยอด';
}

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { Accept: 'application/json', ...(init?.headers ?? {}) },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(body?.message ?? `finance ${response.status}`);
  }
  return (await response.json().catch(() => null)) as T;
}

export function receivingBankApi(tenant: string) {
  const qs = `tenant=${encodeURIComponent(tenant)}`;
  const base = '/api/v1/admin/finance';
  return {
    list: () => json<ReceivingBankView[]>(`${base}/receiving-banks?${qs}`),
    whitelist: () => json<ReceivingBankWhitelistStatus>(`${base}/receiving-banks/whitelist?${qs}`),
    upsert: (body: Record<string, unknown>) =>
      json<ReceivingBankView>(`${base}/receiving-banks?${qs}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    setActive: (id: string, isActive: boolean) =>
      json<ReceivingBankView>(`${base}/receiving-banks/${encodeURIComponent(id)}/active?${qs}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive }),
      }),
    setPrimary: (id: string) =>
      json<ReceivingBankView>(`${base}/receiving-banks/${encodeURIComponent(id)}/primary?${qs}`, {
        method: 'PATCH',
      }),
    dryRun: (body: { accountNumber: string; accountName: string; bankCode?: string }) =>
      json<ReceivingBankDryRun>(`${base}/receiving-banks/dry-run?${qs}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    slipQueue: (limit = 50) =>
      json<SlipAuditRow[]>(`${base}/slips/queue?${qs}&limit=${limit}`),
    override: (id: string, decision: 'AUTO_APPROVED' | 'APPROVED_BY_GRACE' | 'REJECTED', reason: string) =>
      json<unknown>(`${base}/slips/${encodeURIComponent(id)}/override?${qs}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, reason }),
      }),
    reverify: () =>
      json<{ processed: number; verified: number; mismatch: number; retry: number }>(
        `${base}/slips/reverify?${qs}`,
        { method: 'POST' },
      ),
  };
}

export function nextUiState(current: FinanceUiState, event: 'load' | 'ok' | 'fail'): FinanceUiState {
  if (event === 'load') return 'LOADING';
  if (event === 'ok') return 'SUCCESS';
  if (event === 'fail') return 'ERROR';
  return current;
}
