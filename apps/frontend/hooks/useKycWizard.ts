// SSOT Phase 085 §2.2 — KYC wizard hook (3-step + 5-state machine)
// Canonical: apps/frontend/hooks/useKycWizard.ts
// - Steps: 1 ID card (+laser) → 2 selfie → 3 bank account. Each image is
//   watermarked + compressed + vault-uploaded before submit (<2MB, Gate 5).
// - Phase 111: the LIFF lane now uses the 111 base64 pipeline
//   (processKycDocumentToBase64: WebP 0.85 / ≤1920x1080 / watermark / RAM
//   guard) and submits through the submitCreatorKyc111 GraphQL intent, which
//   persists via the shared 085 KYC service. Legacy applyKycWatermark /
//   presigned-PUT lane is no longer used here.
// - Zero-dep beyond the existing Apollo client + kyc client.
'use client';

import { useCallback, useEffect, useState } from 'react';
import { gql } from '@apollo/client';
import { apolloClient } from '../lib/apollo-client';
import { kycApi, type KycStatus, type KycStatusResponse, type KycSubmitResponse } from '../lib/kyc/kyc-client';
import { KYC_DOC_WATERMARK, processKycDocumentToBase64 } from '../lib/kyc/kyc-document-processor';

const SUBMIT_KYC_111 = gql`
  mutation SubmitCreatorKyc111($input: KycSubmissionInputPayload!) {
    submitCreatorKyc111(input: $input)
  }
`;

export type KycStep = 1 | 2 | 3;

export function useKycWizard(slug: string, tenantName: string, userId: string) {
  const [status, setStatus] = useState<KycStatus>('LIFF_INIT');
  const [step, setStep] = useState<KycStep>(1);
  const [error, setError] = useState<string | null>(null);
  const [current, setCurrent] = useState<KycStatusResponse | null>(null);
  const [result, setResult] = useState<KycSubmitResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [nonce, setNonce] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const s = await kycApi(slug).status();
      setCurrent(s);
      setStatus('IDLE');
    } catch (e) {
      setError((e as Error).message);
      setStatus('ERROR');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, nonce]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function uploadDocument(kind: 'id-card' | 'selfie' | 'bookbank', file: File): Promise<string> {
    void kind;
    setBusy(true);
    setError(null);
    try {
      // 111 base64 lane: resize ≤1920x1080, dynamic watermark, WebP 0.85,
      // immediate raster/object-URL release for the <30MB RAM guard.
      const watermark =
        tenantName && tenantName !== 'default'
          ? `${KYC_DOC_WATERMARK} [${tenantName}]`
          : KYC_DOC_WATERMARK;
      return await processKycDocumentToBase64(file, watermark);
    } catch (e) {
      setError((e as Error).message);
      throw e;
    } finally {
      setBusy(false);
    }
  }

  async function submit(form: Record<string, string>): Promise<KycSubmitResponse> {
    setStatus('LOADING');
    setError(null);
    try {
      const { data } = await apolloClient.mutate<{ submitCreatorKyc111: boolean }>({
        mutation: SUBMIT_KYC_111,
        variables: { input: form },
      });
      const accepted = data?.submitCreatorKyc111 === true;
      // The 111 intent resolves to Boolean; the verdict/tier is computed by
      // the persistence service and surfaced via getMyKycStatus111.
      const outcome: KycSubmitResponse = {
        success: accepted,
        kycId: '',
        nameMatchScore: 0,
        tier: 'REVIEW',
      };
      setResult(outcome);
      if (!accepted) throw new Error('ส่ง e-KYC ไม่สำเร็จ');
      setStatus('SUCCESS');
      void refresh();
      return outcome;
    } catch (e) {
      setError((e as Error).message);
      setStatus('ERROR');
      throw e;
    }
  }

  return {
    status,
    step,
    setStep,
    error,
    current,
    result,
    busy,
    uploadDocument,
    submit,
    retry: () => {
      setError(null);
      setNonce((n) => n + 1);
    },
  };
}
