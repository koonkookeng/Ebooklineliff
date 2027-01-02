// SSOT Phase 169 — Creator Studio API client (6 context headers + idempotency)
// Canonical: apps/frontend/infrastructure/chunk-storage/creator-api-client.ts
// - All mutations send X-Persona-Type: CREATOR + six context headers and a
//   UUID idempotency key. Financial responses are returned verbatim from the
//   server (no client-side fee/WHT math).
import { buildPwaContextHeaders, hasAllPwaContextHeaders } from '@repo/shared';
import { clientFetch, type ApiResponse } from '../client-pwa/api-client';

export interface CreatorApiOptions {
  tenantId: string;
  is2faVerified?: boolean;
  locale?: string;
  currency?: string;
  country?: string;
}

export interface CreatorPayoutPreview {
  grossAmount: number;
  taxAmount: number;
  netAmount: number;
  currency: string;
  traceId?: string;
}

export interface CreatorPayoutRequestResult {
  payoutId: string;
  status: string;
  netAmount: number;
  taxAmount: number;
  certificateUrl?: string;
  traceId?: string;
}

export interface CreatorDraftPayload {
  idempotencyKey: string;
  type: 'DIGITAL' | 'PHYSICAL' | 'HYBRID' | 'COURSE' | 'EBOOK';
  title: string;
  data: Record<string, unknown>;
}

export function buildCreatorHeaders(input: {
  tenantId: string;
  idempotencyKey: string;
  is2faVerified?: boolean;
  locale?: string;
  currency?: string;
  country?: string;
}): Record<string, string> {
  return {
    ...buildPwaContextHeaders({
      persona: 'CREATOR',
      idempotencyKey: input.idempotencyKey,
      twoFactorVerified: input.is2faVerified,
      locale: input.locale,
      currency: input.currency,
      country: input.country,
    }),
    'X-Tenant-Id': input.tenantId,
  };
}

export function createCreatorApi(options: CreatorApiOptions) {
  const base = {
    personaType: 'CREATOR' as const,
    is2faVerified: options.is2faVerified ?? false,
    locale: options.locale,
    currency: options.currency,
    country: options.country,
  };

  return {
    /** Server computes payout net/tax preview — client just displays it. */
    previewPayout(amount: number, idempotencyKey: string): Promise<ApiResponse<CreatorPayoutPreview>> {
      const headers = buildCreatorHeaders({
        tenantId: options.tenantId,
        idempotencyKey,
        is2faVerified: options.is2faVerified,
      });
      if (!hasAllPwaContextHeaders(headers)) throw new Error('Missing PWA context headers');
      return clientFetch<CreatorPayoutPreview>('/api/v1/creator/payout/preview', {
        ...base,
        method: 'POST',
        idempotencyKey,
        headers,
        body: JSON.stringify({ tenantId: options.tenantId, requestedAmount: amount }),
      });
    },

    /** Step-Up gated payout request. */
    requestPayout(
      amount: number,
      idempotencyKey: string,
      stepUpVerified: boolean,
    ): Promise<ApiResponse<CreatorPayoutRequestResult>> {
      if (!stepUpVerified) {
        return Promise.resolve({
          ok: false,
          status: 0,
          data: null,
          traceId: null,
          error: 'STEP_UP_REQUIRED',
        });
      }
      const headers = buildCreatorHeaders({
        tenantId: options.tenantId,
        idempotencyKey,
        is2faVerified: true,
      });
      return clientFetch<CreatorPayoutRequestResult>('/api/v1/creator/payout/request', {
        ...base,
        is2faVerified: true,
        method: 'POST',
        idempotencyKey,
        headers,
        body: JSON.stringify({ tenantId: options.tenantId, requestedAmount: amount }),
      });
    },

    /** Draft is validated/calculated by the server (bundle discounts/CV-PV). */
    validateDraft(draft: CreatorDraftPayload): Promise<ApiResponse<{ valid: boolean; traceId?: string }>> {
      const headers = buildCreatorHeaders({
        tenantId: options.tenantId,
        idempotencyKey: draft.idempotencyKey,
        is2faVerified: options.is2faVerified,
      });
      return clientFetch('/api/v1/creator/products/draft/validate', {
        ...base,
        method: 'POST',
        idempotencyKey: draft.idempotencyKey,
        headers,
        body: JSON.stringify({ ...draft, tenantId: options.tenantId }),
      });
    },

    /** Presigned resumable part URLs. */
    presignUploadParts(input: {
      uploadId: string;
      partNumbers: number[];
      idempotencyKey: string;
    }): Promise<ApiResponse<{ parts: Array<{ partNumber: number; url: string }> }>> {
      const headers = buildCreatorHeaders({
        tenantId: options.tenantId,
        idempotencyKey: input.idempotencyKey,
        is2faVerified: options.is2faVerified,
      });
      return clientFetch('/api/v1/merchant/studio/upload/parts/presign', {
        ...base,
        method: 'POST',
        idempotencyKey: input.idempotencyKey,
        headers,
        body: JSON.stringify({
          tenantId: options.tenantId,
          uploadId: input.uploadId,
          partNumbers: input.partNumbers,
        }),
      });
    },
  };
}
