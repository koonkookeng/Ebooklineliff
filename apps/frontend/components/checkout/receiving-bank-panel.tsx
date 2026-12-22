// SSOT Phase 153 §2.3/§6 Task 153.09 — LIFF checkout receiving-bank panel.
// Canonical: apps/frontend/components/checkout/receiving-bank-panel.tsx
// Reads the SSOT whitelist projection (active + slip-verified only) so the
// PromptPay account shown to the buyer is exactly the one HR-04 checks.
'use client';

import React, { useEffect, useState } from 'react';
import { bankLabel, type FinanceUiState } from '@/lib/finance/receiving-bank-client';

export interface CheckoutReceivingBank {
  id: string;
  bankCode: string;
  maskedAccountNumber: string;
  accountNameTh: string;
  promptPayId: string | null;
  isPrimary: boolean;
}

export function ReceivingBankPanel({ tenantId }: { tenantId: string }) {
  const [state, setState] = useState<FinanceUiState>('LIFF_INIT');
  const [accounts, setAccounts] = useState<CheckoutReceivingBank[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setState('LOADING');
    fetch(`/api/v1/payment/receiving-banks?tenant=${encodeURIComponent(tenantId)}`, {
      headers: { Accept: 'application/json' },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(`receiving banks ${response.status}`);
        return (await response.json()) as CheckoutReceivingBank[];
      })
      .then((rows) => {
        if (cancelled) return;
        setAccounts(Array.isArray(rows) ? rows : []);
        setState('IDLE');
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setError(cause instanceof Error ? cause.message : 'โหลดบัญชีรับเงินไม่สำเร็จ');
        setState('ERROR');
      });
    return () => {
      cancelled = true;
    };
  }, [tenantId]);

  if (state === 'LIFF_INIT') return <p role="status">กำลังเตรียมข้อมูลบัญชีรับเงิน…</p>;
  if (state === 'LOADING') return <p role="status">กำลังโหลดบัญชีรับเงิน…</p>;
  if (state === 'ERROR') {
    return (
      <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800">
        {error ?? 'โหลดบัญชีรับเงินไม่สำเร็จ'}
      </p>
    );
  }

  const primary = accounts.find((account) => account.isPrimary) ?? accounts[0];
  return (
    <section className="flex flex-col gap-2 rounded-xl border p-3 text-sm" aria-label="บัญชีรับเงิน">
      <h2 className="font-semibold">บัญชีรับเงินของร้าน</h2>
      {primary ? (
        <p data-testid="primary-receiving-bank">
          {bankLabel(primary.bankCode)} · {primary.maskedAccountNumber} · {primary.accountNameTh}
          {primary.promptPayId ? ` · พร้อมเพย์ ${primary.promptPayId}` : ''}
        </p>
      ) : (
        <p className="text-slate-500">ยังไม่มีบัญชีรับเงินที่เปิดใช้งาน</p>
      )}
      {accounts.length > 1 && (
        <details>
          <summary>บัญชีอื่นที่เปิดรับโอน ({accounts.length - 1})</summary>
          <ul className="mt-1 list-disc pl-5">
            {accounts
              .filter((account) => account.id !== primary?.id)
              .map((account) => (
                <li key={account.id}>
                  {bankLabel(account.bankCode)} · {account.maskedAccountNumber}
                </li>
              ))}
          </ul>
        </details>
      )}
    </section>
  );
}
