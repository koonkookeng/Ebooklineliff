// SSOT Phase 153 §2/§5.2 Layer 2 self-hosted engine.
// Canonical: apps/backend/src/modules/payment/approval/internal-slip-engine.service.ts
// - Heavy CV/OCR (OpenCV wechat_qrcode + zbar + PaddleOCR + ELA) runs in the
//   Python worker; this adapter owns the TypeScript contract, EMVCo CRC
//   validation, Thai-slip heuristics and cross-source consistency.
// - No heavy LIFF deps ever enter this path.
import { Injectable } from '@nestjs/common';
import {
  normalizeThaiAmount,
  parseEmvCoTlv,
  validateEmvCoPayload,
} from '@repo/shared';
import type {
  InternalEngineEvidence,
  InternalSlipContext,
  InternalSlipPort,
} from './hybrid-slip-router.service';

export interface VisionExtraction {
  qrPayload: string | null;
  ocrText: string | null;
  ocrAmountText: string | null;
  ocrTimestamp: string | null;
  transRef: string | null;
  imagePhash: string | null;
  metadataSoftware: string | null;
  elaAnomalyScore: number;
  bankCode: string | null;
  accountNumber: string | null;
  accountName: string | null;
  baselineAligned: boolean;
  layoutMatched: boolean;
  width: number;
  height: number;
}

export interface SlipVisionPort {
  extract(imageUrl: string): Promise<VisionExtraction>;
}

export const THAI_SLIP_KEYWORDS = [
  'โอนเงินสำเร็จ',
  'โอนเงินเรียบร้อย',
  'รหัสอ้างอิง',
  'จำนวนเงิน',
  'วันที่',
  'บาท',
] as const;

/** Count of independent Thai slip markers present in OCR text. */
export function thaiSlipKeywordHits(text: string | null | undefined): number {
  if (!text) return 0;
  return THAI_SLIP_KEYWORDS.filter((keyword) => text.includes(keyword)).length;
}

/** A real slip needs at least two markers AND a currency marker. */
export function isThaiSlipText(text: string | null | undefined): boolean {
  return thaiSlipKeywordHits(text) >= 2 && Boolean(text?.includes('บาท'));
}

/** PromptPay merchant-account subtag (mobile / tax id / e-wallet). */
export function promptPayAccountFromQr(tags: Record<string, string>): string | null {
  const merchant = tags['29'] ?? tags['30'];
  if (!merchant) return null;
  const subtags = parseEmvCoTlv(merchant);
  if (!subtags) return null;
  const byTag: Record<string, string> = {};
  for (const field of subtags) byTag[field.tag] = field.value;
  return byTag['01'] ?? byTag['02'] ?? byTag['03'] ?? null;
}

/** AR-06: every present source must agree within one satang. */
export function crossSourceConsistency(
  values: ReadonlyArray<number | null | undefined>,
  tolerance = 0.01,
): boolean {
  const present = values.filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
  if (present.length < 2) return true;
  return Math.max(...present) - Math.min(...present) <= tolerance;
}

function safeDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

@Injectable()
export class InternalSlipEngine implements InternalSlipPort {
  constructor(private readonly vision: SlipVisionPort) {}

  async verify(imageUrl: string, _context: InternalSlipContext): Promise<InternalEngineEvidence> {
    const extraction = await this.vision.extract(imageUrl);
    const emv = extraction.qrPayload
      ? validateEmvCoPayload(extraction.qrPayload)
      : { valid: false, reason: 'NO_QR', tags: {} as Record<string, string> };
    const qrAmount =
      emv.valid && emv.tags['54'] ? normalizeThaiAmount(emv.tags['54']) : null;
    const qrAccount = emv.valid ? promptPayAccountFromQr(emv.tags) : null;
    const ocrAmount = normalizeThaiAmount(extraction.ocrAmountText);
    const amount = qrAmount ?? ocrAmount;
    const thaiKeywords = isThaiSlipText(extraction.ocrText);
    const receivingAccount = extraction.accountNumber ?? qrAccount;
    const crossSourceConsistent = crossSourceConsistency([qrAmount, ocrAmount]);
    const isSlip = emv.valid || (thaiKeywords && extraction.layoutMatched);

    return {
      isSlip,
      qrPayload: extraction.qrPayload,
      qrValid: emv.valid,
      qrAmount,
      ocrAmount,
      amount,
      thaiKeywords,
      layoutMatched: extraction.layoutMatched,
      transRef: extraction.transRef,
      imagePhash: extraction.imagePhash,
      elaAnomaly: extraction.elaAnomalyScore >= 0.6,
      metadataSoftware: extraction.metadataSoftware,
      receivingBankCode: extraction.bankCode,
      receivingAccount,
      receivingName: extraction.accountName,
      baselineAligned: extraction.baselineAligned,
      slipTimestamp: safeDate(extraction.ocrTimestamp),
      crossSourceConsistent,
    };
  }
}

/** Thin HTTP adapter to the Python slip worker (no CV deps in Node). */
@Injectable()
export class HttpSlipVisionAdapter implements SlipVisionPort {
  constructor(private readonly baseUrl = process.env.SLIP_INTERNAL_ENGINE_URL ?? '') {}

  async extract(imageUrl: string): Promise<VisionExtraction> {
    if (!this.baseUrl) throw new Error('SLIP_INTERNAL_ENGINE_URL is not configured');
    const response = await fetch(`${this.baseUrl.replace(/\/$/, '')}/extract`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ imageUrl }),
    });
    if (!response.ok) throw new Error(`Internal slip engine responded ${response.status}`);
    return (await response.json()) as VisionExtraction;
  }
}
