'use client';

// SSOT Phase 166 — /resolve (Deep Link Resolver)
// Thin client island: preserves real backend wiring (resolve/deeplink/attribution).
// States: LIFF_INIT → IDLE → LOADING → SUCCESS → ERROR.
import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { initLiff } from '../../lib/liff/liff-sdk';
import { parseLiffStateToPath, type ResolveShortCodeResponse } from '@repo/shared';
import { persistAffiliateAttribution, persistAttributionLock, resolveShortCode } from '../../lib/resolver';
import styles from './resolve.module.css';

type ResolverStatus = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

const MESSAGES: Record<ResolverStatus, string> = {
  LIFF_INIT: 'กำลังเชื่อมต่อระบบมินิแอป...',
  IDLE: 'กำลังเตรียมเส้นทาง...',
  LOADING: 'กำลังถอดรหัสเส้นทาง...',
  SUCCESS: 'เปิดหน้าเนื้อหา...',
  ERROR: 'ไม่สามารถเปิดลิงก์ได้',
};

function liffIdFor(_tenant: string): string {
  if (typeof document !== 'undefined') {
    const raw = document.cookie
      .split(';')
      .map((c) => c.trim())
      .find((c) => c.startsWith('tenant-theme='));
    if (raw) {
      try {
        const theme = JSON.parse(decodeURIComponent(raw.slice('tenant-theme='.length))) as { liffId?: unknown };
        if (typeof theme.liffId === 'string' && theme.liffId) return theme.liffId;
      } catch {
        // fall through to the static default
      }
    }
  }
  return process.env.NEXT_PUBLIC_DEFAULT_LIFF_ID ?? process.env.NEXT_PUBLIC_LINE_LIFF_ID ?? 'default-liff-id';
}

export function ResolveExperience() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState<ResolverStatus>('LIFF_INIT');
  const [message, setMessage] = useState<string>(MESSAGES.LIFF_INIT);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    const executeResolution = async (): Promise<void> => {
      try {
        const code = searchParams.get('code');
        const liffState = searchParams.get('liff.state') ?? searchParams.get('liff_state');

        // LIFF handshake (best-effort: external PWA still resolves via code).
        try {
          await initLiff(liffIdFor(searchParams.get('tenant') ?? 'default'));
        } catch {
          // External browser / SDK unavailable → continue with code resolution.
        }
        if (cancelled) return;
        setStatus('IDLE');
        setMessage(MESSAGES.IDLE);

        let targetPath = '/storefront';
        if (code) {
          setStatus('LOADING');
          setMessage(MESSAGES.LOADING);
          const data: ResolveShortCodeResponse = await resolveShortCode(code, controller.signal);
          persistAffiliateAttribution(data.affiliateCode);
          persistAttributionLock({
            enroller: data.affiliateCode ?? searchParams.get('enroller') ?? searchParams.get('aff'),
            campaign: searchParams.get('campaign'),
          });
          targetPath = data.customPath || data.targetUrl;
        } else if (liffState) {
          targetPath = parseLiffStateToPath(liffState);
          const aff = new URLSearchParams(targetPath.split('?')[1] ?? '').get('aff');
          persistAffiliateAttribution(aff);
          persistAttributionLock({
            enroller: searchParams.get('enroller') ?? aff,
            campaign: searchParams.get('campaign'),
          });
        }

        if (cancelled) return;
        setStatus('SUCCESS');
        setMessage(MESSAGES.SUCCESS);
        router.replace(targetPath);
      } catch {
        if (cancelled) return;
        setStatus('ERROR');
        setMessage('ไม่สามารถเปิดลิงก์ได้ กำลังนำท่านไปยังหน้าหลัก...');
        window.setTimeout(() => {
          if (!cancelled) router.replace('/storefront');
        }, 1500);
      }
    };

    void executeResolution();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [searchParams, router]);

  const isError = status === 'ERROR';
  const title = isError ? 'ไม่สามารถเปิดลิงก์ได้' : 'กำลังเปิดลิงก์';

  return (
    <main className={styles.page} data-state={status} id="resolve-main" aria-label="Deep link resolver">
      <a href="#resolve-main" className={styles.skipLink}>
        ข้ามไปยังเนื้อหาหลัก
      </a>
      <div className={styles.shell}>
        <section
          className={styles.stateCard}
          role={isError ? 'alert' : 'status'}
          aria-live={isError ? 'assertive' : 'polite'}
          aria-atomic="true"
          aria-busy={status !== 'SUCCESS'}
        >
          <div className={styles.brandRow} aria-hidden="true">
            <span className={styles.lineBadge}>LINE</span>
            <span className={styles.bridge}>⇄</span>
            <span className={styles.brandCrest}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2l8 4v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10V6z" />
              </svg>
            </span>
          </div>
          {!isError && (
            <div className={styles.ringWrap} aria-hidden="true">
              <div className={styles.spinner} />
            </div>
          )}
          <h1 className={styles.title}>{title}</h1>
          <p className={styles.body}>{message}</p>
          {!isError && (
            <ul className={styles.steps}>
              <li className={styles.step}>
                <span className={styles.stepIcon} data-state={status !== 'LIFF_INIT' ? 'DONE' : 'WAIT'} aria-hidden="true">
                  1
                </span>
                <span>เชื่อมต่อ LINE Mini App (LIFF)</span>
              </li>
              <li className={styles.step}>
                <span className={styles.stepIcon} data-state={status === 'LOADING' || status === 'SUCCESS' ? 'DONE' : 'WAIT'} aria-hidden="true">
                  2
                </span>
                <span>ถอดรหัส Deep Link และ Attribution</span>
              </li>
              <li className={styles.step}>
                <span className={styles.stepIcon} data-state={status === 'SUCCESS' ? 'DONE' : 'WAIT'} aria-hidden="true">
                  3
                </span>
                <span>เปลี่ยนเส้นทางไปยังปลายทาง</span>
              </li>
            </ul>
          )}
          {isError && (
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.ghost}
                onClick={() => {
                  const raw = window.location.href;
                  window.open(raw, '_blank', 'noopener');
                }}
              >
                เปิดในเบราว์เซอร์
              </button>
              <button type="button" className={styles.primary} onClick={() => router.replace('/storefront')}>
                กลับหน้าหลัก
              </button>
            </div>
          )}
          <p className={styles.foot}>Deep Link • Attribution • Redirect • Resolver • PDPA</p>
        </section>
      </div>
    </main>
  );
}

// Compatibility aliases
export const ResolveRedirect = ResolveExperience;
export const DeepLinkResolver = ResolveExperience;
export const LiffResolvePage = ResolveExperience;
export const ResolveFlow = ResolveExperience;
export const ResolverIsland = ResolveExperience;

export default ResolveExperience;
