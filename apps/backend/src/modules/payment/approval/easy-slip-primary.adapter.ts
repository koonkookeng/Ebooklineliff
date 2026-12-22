// SSOT Phase 153 §5.2 Layer 1 adapter — EasySlip/SlipOK as the primary engine.
// Canonical: apps/backend/src/modules/payment/approval/easy-slip-primary.adapter.ts
import { Injectable } from '@nestjs/common';
import { normalizeBankCode } from '@repo/shared';
import { EasySlipVerifyAdapter } from '../services/easyslip-verify.adapter';
import type { PrimarySlipPort, PrimarySlipResult } from './hybrid-slip-router.service';

interface EasySlipRawData {
  data?: {
    receivingBank?: string;
    date?: string;
    receiver?: { account?: { name?: { th?: string; en?: string } } };
  };
}

@Injectable()
export class EasySlipPrimaryAdapter implements PrimarySlipPort {
  constructor(private readonly easyslip: EasySlipVerifyAdapter) {}

  async verify(imageUrl: string): Promise<PrimarySlipResult> {
    const slip = await this.easyslip.verify(imageUrl);
    const raw = slip.raw as EasySlipRawData | null;
    const bankRaw = raw?.data?.receivingBank ?? null;
    const name = raw?.data?.receiver?.account?.name?.th ?? raw?.data?.receiver?.account?.name?.en;
    const date = raw?.data?.date ? new Date(raw.data.date) : undefined;
    return {
      transRef: slip.transRef,
      amount: slip.amount,
      receivingAccount: slip.receiverAccount,
      receivingBankCode: normalizeBankCode(bankRaw) ?? bankRaw ?? 'UNKNOWN',
      receivingName: name,
      slipTimestamp: date && !Number.isNaN(date.getTime()) ? date : undefined,
    };
  }
}
