// SSOT Phase 153 §2.1/§2.2 Task 153.04 — Admin receiving-bank manager.
// Canonical: apps/frontend/components/finance/ReceivingBankManager.tsx
// 5 mandatory states: LIFF_INIT -> IDLE -> LOADING -> SUCCESS / ERROR.
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  bankLabel,
  receivingBankApi,
  type FinanceUiState,
  type ReceivingBankDryRun,
  type ReceivingBankView,
  type ReceivingBankWhitelistStatus,
} from '@/lib/finance/receiving-bank-client';

const BANK_CODES = ['KBANK', 'SCB', 'BBL', 'KTB', 'BAY', 'TTB', 'GSB', 'PROMPTPAY'] as const;

interface BankForm {
  id?: string;
  bankCode: string;
  accountNumber: string;
  accountNameTh: string;
  accountNameEn: string;
  nameAliases: string;
  promptPayId: string;
  isPrimary: boolean;
  isActive: boolean;
  slipVerifyEnabled: boolean;
  maxShortfallRatio: string;
}

const EMPTY_FORM: BankForm = {
  bankCode: 'KBANK',
  accountNumber: '',
  accountNameTh: '',
  accountNameEn: '',
  nameAliases: '',
  promptPayId: '',
  isPrimary: false,
  isActive: true,
  slipVerifyEnabled: true,
  maxShortfallRatio: '0.05',
};

export function ReceivingBankManager({ tenant }: { tenant: string }) {
  const [state, setState] = useState<FinanceUiState>('LIFF_INIT');
  const [banks, setBanks] = useState<ReceivingBankView[]>([]);
  const [whitelist, setWhitelist] = useState<ReceivingBankWhitelistStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState<BankForm>(EMPTY_FORM);
  const [dryRun, setDryRun] = useState<ReceivingBankDryRun | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(
    async (mode: 'load' | 'silent') => {
      if (mode === 'load') setState('LOADING');
      setError(null);
      try {
        const api = receivingBankApi(tenant);
        const [list, status] = await Promise.all([api.list(), api.whitelist()]);
        setBanks(list);
        setWhitelist(status);
        if (mode === 'load') setState('IDLE');
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'โหลดข้อมูลบัญชีรับเงินไม่สำเร็จ');
        setState('ERROR');
      }
    },
    [tenant],
  );

  useEffect(() => {
    void refresh('load');
  }, [refresh]);

  async function save(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setState('LOADING');
    setError(null);
    try {
      await receivingBankApi(tenant).upsert({
        ...(form.id ? { id: form.id } : {}),
        tenantId: tenant,
        bankCode: form.bankCode,
        accountNumber: form.accountNumber,
        accountNameTh: form.accountNameTh,
        ...(form.accountNameEn ? { accountNameEn: form.accountNameEn } : {}),
        nameAliases: form.nameAliases
          .split(',')
          .map((alias) => alias.trim())
          .filter(Boolean),
        ...(form.promptPayId ? { promptPayId: form.promptPayId } : {}),
        isPrimary: form.isPrimary,
        isActive: form.isActive,
        slipVerifyEnabled: form.slipVerifyEnabled,
        maxShortfallRatio: Number(form.maxShortfallRatio),
      });
      setMessage('บันทึกบัญชีรับเงินสำเร็จ · Slip whitelist ถูก sync แล้ว');
      setForm(EMPTY_FORM);
      setDryRun(null);
      await refresh('silent');
      setState('SUCCESS');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'บันทึกไม่สำเร็จ');
      setState('ERROR');
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(bank: ReceivingBankView): Promise<void> {
    setBusy(true);
    try {
      await receivingBankApi(tenant).setActive(bank.id, !bank.isActive);
      setMessage(`${bank.isActive ? 'ปิด' : 'เปิด'}รับโอนแล้ว: ${bank.maskedAccountNumber}`);
      await refresh('silent');
      setState('SUCCESS');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'อัปเดตสถานะไม่สำเร็จ');
      setState('ERROR');
    } finally {
      setBusy(false);
    }
  }

  async function makePrimary(bank: ReceivingBankView): Promise<void> {
    if (!window.confirm('สลับบัญชีหลักสำหรับสร้าง QR PromptPay? ต้องยืนยัน MFA ที่เซิร์ฟเวอร์')) return;
    setBusy(true);
    try {
      await receivingBankApi(tenant).setPrimary(bank.id);
      setMessage(`ตั้งเป็นบัญชีหลัก: ${bank.maskedAccountNumber}`);
      await refresh('silent');
      setState('SUCCESS');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'สลับบัญชีหลักไม่สำเร็จ (ต้อง MFA)');
      setState('ERROR');
    } finally {
      setBusy(false);
    }
  }

  async function runDryRun(): Promise<void> {
    setBusy(true);
    try {
      setDryRun(
        await receivingBankApi(tenant).dryRun({
          bankCode: form.bankCode,
          accountNumber: form.accountNumber,
          accountName: form.accountNameTh,
        }),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'ทดสอบจับคู่ไม่สำเร็จ');
      setState('ERROR');
    } finally {
      setBusy(false);
    }
  }

  if (state === 'LIFF_INIT') {
    return <p role="status">กำลังเริ่มต้นระบบจัดการบัญชีรับเงิน…</p>;
  }

  return (
    <section className="flex flex-col gap-4" aria-busy={state === 'LOADING'}>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">บัญชีธนาคารรับเงิน (Receiving Banks)</h1>
          <p className="text-sm text-slate-500">Admin HQ › การเงินและสลิป › บัญชีธนาคารรับเงิน</p>
        </div>
        <span
          data-testid="ssot-sync-badge"
          className="rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs text-emerald-700"
        >
          SSOT Sync · {whitelist?.activeCount ?? 0} บัญชี active
          {whitelist?.syncedAt ? ` · ${new Date(whitelist.syncedAt).toLocaleTimeString('th-TH')}` : ''}
        </span>
      </header>

      {state === 'LOADING' && <p role="status">กำลังโหลด / บันทึกข้อมูล…</p>}
      {state === 'SUCCESS' && message && (
        <p role="status" data-testid="bank-success" className="rounded-lg bg-emerald-50 p-3 text-emerald-800">
          {message}
        </p>
      )}
      {state === 'ERROR' && (
        <p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-800">
          {error ?? 'เกิดข้อผิดพลาด'}{' '}
          <button type="button" className="underline" onClick={() => void refresh('load')}>
            ลองใหม่
          </button>
        </p>
      )}

      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b text-slate-500">
            <th className="py-2">ธนาคาร</th>
            <th>เลขบัญชี (masked)</th>
            <th>ชื่อบัญชี</th>
            <th>พร้อมเพย์</th>
            <th>สถานะ</th>
            <th>ส่วนขาดสูงสุด</th>
            <th>จัดการ</th>
          </tr>
        </thead>
        <tbody>
          {banks.map((bank) => (
            <tr key={bank.id} className="border-b align-top">
              <td className="py-2">{bankLabel(bank.bankCode)}</td>
              <td>{bank.maskedAccountNumber}</td>
              <td>{bank.accountNameTh}</td>
              <td>{bank.promptPayId ?? '—'}</td>
              <td>
                {bank.isPrimary && <strong className="mr-2 text-emerald-700">หลัก</strong>}
                {bank.isActive ? 'เปิดรับโอน' : 'ปิด'}
              </td>
              <td>{(bank.maxShortfallRatio * 100).toFixed(2)}%</td>
              <td className="flex flex-wrap gap-2 py-2">
                <button type="button" className="underline" disabled={busy} onClick={() => void toggleActive(bank)}>
                  {bank.isActive ? 'ปิดรับโอน' : 'เปิดรับโอน'}
                </button>
                {!bank.isPrimary && (
                  <button type="button" className="underline" disabled={busy} onClick={() => void makePrimary(bank)}>
                    ตั้งเป็นหลัก
                  </button>
                )}
                <button
                  type="button"
                  className="underline"
                  onClick={() =>
                    setForm({
                      id: bank.id,
                      bankCode: bank.bankCode,
                      accountNumber: '',
                      accountNameTh: bank.accountNameTh,
                      accountNameEn: bank.accountNameEn ?? '',
                      nameAliases: bank.nameAliases.join(', '),
                      promptPayId: bank.promptPayId ?? '',
                      isPrimary: bank.isPrimary,
                      isActive: bank.isActive,
                      slipVerifyEnabled: bank.slipVerifyEnabled,
                      maxShortfallRatio: String(bank.maxShortfallRatio),
                    })
                  }
                >
                  แก้ไข
                </button>
              </td>
            </tr>
          ))}
          {banks.length === 0 && (
            <tr>
              <td colSpan={7} className="py-4 text-center text-slate-500">
                ยังไม่มีบัญชีรับเงิน — เพิ่มบัญชีแรกด้านล่าง
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <form onSubmit={(event) => void save(event)} className="grid grid-cols-1 gap-3 rounded-xl border p-4 md:grid-cols-2">
        <h2 className="md:col-span-2 font-semibold">{form.id ? 'แก้ไขบัญชีรับเงิน' : 'เพิ่มบัญชีรับเงิน'}</h2>
        <label className="flex flex-col gap-1 text-sm">
          ธนาคาร
          <select value={form.bankCode} onChange={(e) => setForm({ ...form, bankCode: e.target.value })}>
            {BANK_CODES.map((code) => (
              <option key={code} value={code}>
                {bankLabel(code)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          เลขบัญชี
          <input
            required
            inputMode="numeric"
            value={form.accountNumber}
            onChange={(e) => setForm({ ...form, accountNumber: e.target.value })}
            placeholder="123-4-56789-0"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          ชื่อบัญชี (ไทย)
          <input required value={form.accountNameTh} onChange={(e) => setForm({ ...form, accountNameTh: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          ชื่อบัญชี (EN)
          <input value={form.accountNameEn} onChange={(e) => setForm({ ...form, accountNameEn: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          ชื่อเพิ่มเติม (คั่นด้วยจุลภาค)
          <input value={form.nameAliases} onChange={(e) => setForm({ ...form, nameAliases: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          พร้อมเพย์ ID
          <input value={form.promptPayId} onChange={(e) => setForm({ ...form, promptPayId: e.target.value })} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          ส่วนขาดสูงสุด (0–0.05)
          <input
            type="number"
            min={0}
            max={0.05}
            step={0.001}
            value={form.maxShortfallRatio}
            onChange={(e) => setForm({ ...form, maxShortfallRatio: e.target.value })}
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.isPrimary} onChange={(e) => setForm({ ...form, isPrimary: e.target.checked })} />
          ตั้งเป็นบัญชีหลัก (ต้อง MFA)
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
          เปิดรับโอน
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.slipVerifyEnabled}
            onChange={(e) => setForm({ ...form, slipVerifyEnabled: e.target.checked })}
          />
          ใช้ตรวจสลิป (Whitelist)
        </label>
        <div className="md:col-span-2 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className="rounded-lg bg-emerald-600 px-4 py-2 text-white disabled:opacity-50">
            บันทึก
          </button>
          <button type="button" disabled={busy || !form.accountNumber} onClick={() => void runDryRun()} className="rounded-lg border px-4 py-2">
            ทดสอบจับคู่ชื่อ/เลขบัญชี (Dry-Run)
          </button>
          {form.id && (
            <button type="button" onClick={() => setForm(EMPTY_FORM)} className="underline">
              ยกเลิกแก้ไข
            </button>
          )}
        </div>
        {dryRun && (
          <p role="status" className="md:col-span-2 text-sm">
            Dry-run: {dryRun.matched ? 'พบบัญชีใน whitelist' : 'ไม่พบบัญชี'} · เลขบัญชี{' '}
            {dryRun.accountMatched ? 'ตรง' : 'ไม่ตรง'} · ชื่อ {dryRun.nameMatched ? 'ตรง' : 'ไม่ตรง'}
            {dryRun.reasons.length > 0 ? ` · ${dryRun.reasons.join(', ')}` : ''}
          </p>
        )}
      </form>
    </section>
  );
}
