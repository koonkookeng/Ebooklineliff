'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { SHARE_PREVIEW_MAX_PAGE } from '@repo/shared';
import { persistAffiliateAttribution } from '../../lib/resolver';
import styles from './share-preview.module.css';

type PreviewStatus = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

interface PreviewData {
  shareLogId: string;
  productId: string;
  productTitle: string;
  productType: string;
  coverImageUrl: string;
}

function maskToken(token: string): string {
  if (token.length <= 10) return `${token.slice(0, 2)}••${token.slice(-2)}`;
  return `${token.slice(0, 6)}••••${token.slice(-4)}`;
}

function maskId(value: string): string {
  if (value.length <= 8) return value;
  return `${value.slice(0, 4)}••••${value.slice(-4)}`;
}

function statusLabel(status: PreviewStatus): string {
  switch (status) {
    case 'LIFF_INIT':
      return 'LIFF_INIT';
    case 'IDLE':
      return 'IDLE';
    case 'LOADING':
      return 'LOADING';
    case 'SUCCESS':
      return 'SUCCESS';
    case 'ERROR':
      return 'ERROR';
  }
}

function StatusPill({ tone, label }: { tone: 'ok' | 'warn' | 'muted' | 'danger'; label: string }) {
  return (
    <span className={styles.statusPill} data-tone={tone}>
      <span className={styles.statusDot} aria-hidden="true" />
      {label}
    </span>
  );
}

function ProductGlyph() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19.5V6.8A1.8 1.8 0 0 1 5.8 5H19" />
      <path d="M4 19.5A1.5 1.5 0 0 1 5.5 18H19V4.5A1.5 1.5 0 0 0 17.5 3H5.8A2.8 2.8 0 0 0 3 5.8v12.7A2.5 2.5 0 0 0 5.5 21H19" />
      <path d="M8 8h6" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V5z" />
      <path d="m9 12 2 2 4-5" />
    </svg>
  );
}

function LinkIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 13a5 5 0 0 0 7.07 0l3.54-3.54a5 5 0 0 0-7.07-7.07l-2.03 2.02" />
      <path d="M14 11a5 5 0 0 0-7.07 0l-3.54 3.54a5 5 0 1 0 7.07 7.07l2.02-2.02" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function PreviewSkeleton() {
  return (
    <div className={styles.workspace} aria-hidden="true">
      <section className={styles.skeletonCard}>
        <div className={styles.skeletonHeader} />
        <div className={styles.skeletonBody}>
          <div className={styles.skeletonGrid}>
            <div className={styles.skeletonBlock} />
            <div className={styles.skeletonLines}>
              <div className={styles.skeletonLineShort} />
              <div className={styles.skeletonLine} />
              <div className={styles.skeletonLine} />
              <div className={styles.skeletonLineShort} />
              <div className={styles.skeletonButton} />
            </div>
          </div>
        </div>
      </section>
      <section className={styles.skeletonCard}>
        <div className={styles.skeletonHeader} />
        <div className={styles.skeletonBody}>
          <div className={styles.skeletonLines}>
            <div className={styles.skeletonLine} />
            <div className={styles.skeletonLine} />
            <div className={styles.skeletonLine} />
            <div className={styles.skeletonLineShort} />
            <div className={styles.skeletonLine} />
          </div>
        </div>
      </section>
    </div>
  );
}

export function SharePreviewLanding() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [status, setStatus] = useState<PreviewStatus>('LIFF_INIT');
  const [preview, setPreview] = useState<PreviewData | null>(null);

  const st = searchParams.get('st') ?? '';
  const ref = searchParams.get('ref') ?? '';

  useEffect(() => {
    let cancelled = false;

    const load = async (): Promise<void> => {
      if (ref) {
        persistAffiliateAttribution(ref);
      }

      if (!st) {
        setStatus('IDLE');
        router.replace('/storefront');
        return;
      }

      // Move through the explicit state machine (LIFF_INIT -> IDLE -> LOADING).
      setStatus('IDLE');
      setStatus('LOADING');

      try {
        const res = await fetch(`/api/v1/social-share/preview?st=${encodeURIComponent(st)}`);
        if (!res.ok) {
          throw new Error('preview unavailable');
        }
        const data = (await res.json()) as PreviewData | null;
        if (cancelled) return;

        if (!data?.productId) {
          router.replace('/storefront');
          return;
        }

        setPreview(data);
        setStatus('SUCCESS');
      } catch {
        if (!cancelled) {
          setStatus('ERROR');
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [router, st, ref]);

  const pdpHref = useMemo(() => {
    if (!preview) return '/store';
    const nextRef = ref ? `&ref=${encodeURIComponent(ref)}` : '';
    return `/pdp/${preview.productId}?preview=1${nextRef}`;
  }, [preview, ref]);

  const tokenState = st ? 'ACTIVE / VERIFYING' : 'MISSING TOKEN';
  const tokenTone: 'ok' | 'warn' | 'muted' | 'danger' = !st
    ? 'danger'
    : status === 'SUCCESS'
      ? 'ok'
      : status === 'ERROR'
        ? 'danger'
        : 'warn';

  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#share-preview-main">
        ข้ามไปยังเนื้อหาหลัก
      </a>

      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div className={styles.topBarLeft}>
            <p className={styles.breadcrumb} aria-label="breadcrumb">
              <a href="/storefront">Storefront</a>
              <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
              <a href="/share">Share</a>
              <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
              <span>Preview</span>
            </p>
            <p className={styles.eyebrow}>Share Preview &amp; Attribution Inspector</p>
            <h1 className={styles.title} id="share-preview-title">ตัวอย่างลิงก์ที่เพื่อนแชร์มาให้</h1>
            <p className={styles.subtitle}>
              ตรวจทานตัวอย่างสินค้า (OG / Flex preview) ก่อนเปิดอ่านจริง ระบบยืนยัน token จากเซิร์ฟเวอร์
              และคง attribution แบบปลอดภัยตามกติกา PDPA โดยไม่เปิดเผยข้อมูลส่วนบุคคลหรือค่าคอมมิชชันลับ
            </p>
          </div>
          <div className={styles.topBarActions}>
            <span className={styles.shellPill}>
              <span className={styles.shellDot} aria-hidden="true" />
              Sovereign Apex Share Preview
            </span>
            <span className={styles.shellPill}>สถานะ: {statusLabel(status)}</span>
          </div>
        </header>

        <main id="share-preview-main" aria-labelledby="share-preview-title">
          {(status === 'LIFF_INIT' || status === 'IDLE' || status === 'LOADING') && (
            <section aria-label="กำลังโหลดตัวอย่าง" aria-busy="true">
              <div className={styles.stateCard}>
                <div className={styles.stateIcon} aria-hidden="true">
                  <span className={styles.spinner} />
                </div>
                <p className={styles.stateTitle}>กำลังเปิดตัวอย่างที่เพื่อนแชร์มา...</p>
                <p className={styles.stateBody}>
                  ระบบกำลังตรวจสอบ share token และโหลดข้อมูลตัวอย่างจากเซิร์ฟเวอร์ (preview API)
                  เพื่อให้คุณเห็นหน้าตัวอย่างที่ปลอดภัยก่อนเข้าสู่เนื้อหา
                </p>
                <div className={styles.stateMeta}>
                  <div>Token: <code>{st ? maskToken(st) : 'ไม่พบ token (st)'}</code></div>
                  <div>Flow: LIFF_INIT → IDLE → LOADING → SUCCESS / ERROR</div>
                </div>
              </div>
              <div style={{ marginTop: 20 }}>
                <PreviewSkeleton />
              </div>
            </section>
          )}

          {status === 'ERROR' && (
            <section aria-label="ไม่สามารถเปิดตัวอย่างได้">
              <div className={styles.stateCard}>
                <div className={styles.stateIcon} data-tone="danger">
                  <AlertIcon />
                </div>
                <p className={styles.stateTitle}>เปิดตัวอย่างไม่ได้</p>
                <p className={styles.stateBody}>
                  ลิงก์อาจหมดอายุ ถูกเพิกถอน หรือไม่สามารถตรวจสอบ token ได้ในขณะนี้
                  ลองขอให้เพื่อนส่งลิงก์ใหม่อีกครั้ง หรือกลับไปเลือกสินค้าจากหน้าร้าน
                </p>
                <div className={styles.stateActions}>
                  <button
                    type="button"
                    className={styles.primaryCta}
                    onClick={() => router.replace('/storefront')}
                  >
                    กลับหน้าร้าน
                  </button>
                  <a className={styles.secondaryCta} href="/share">
                    กลับไปหน้าแชร์
                  </a>
                  <a className={styles.secondaryCta} href="/support">
                    ติดต่อช่วยเหลือ
                  </a>
                  <a className={styles.secondaryCta} href="/dispute">
                    แจ้งปัญหา/ข้อพิพาท
                  </a>
                </div>
                <div className={styles.stateMeta}>
                  <div>Token: <code>{st ? maskToken(st) : 'ไม่พบ token'}</code></div>
                  <div>สถานะ: ERROR (preview unavailable) • ไม่มีการเดาข้อมูลสินค้าแทนเซิร์ฟเวอร์</div>
                </div>
              </div>
            </section>
          )}

          {status === 'SUCCESS' && preview && (
            <div className={styles.workspace}>
              <section className={styles.panel} aria-label="ตัวอย่างลิงก์แชร์">
                <div className={styles.panelHeader}>
                  <div>
                    <p className={styles.panelEyebrow}>Live Channel Preview</p>
                    <h2 className={styles.panelTitle}>ตัวอย่างการ์ดที่ผู้รับจะเห็น (OG / Flex Preview)</h2>
                    <p className={styles.panelHint}>
                      ข้อมูลชื่อสินค้า รูปปก และประเภทสินค้ามาจากผลตอบกลับของ preview API จริง
                    </p>
                  </div>
                  <div className={styles.channelTabs} aria-label="ช่องทางตัวอย่าง">
                    <span className={styles.channelTab} data-active="true">Flex Card</span>
                    <span className={styles.channelTab}>OG Card</span>
                    <span className={styles.channelTab}>Deep Link</span>
                  </div>
                </div>

                <div className={styles.panelBody}>
                  <div className={styles.previewStage}>
                    <div className={styles.coverFrame}>
                      {preview.coverImageUrl ? (
                        <img
                          src={preview.coverImageUrl}
                          alt={preview.productTitle}
                          className={styles.coverImage}
                          loading="eager"
                          decoding="async"
                        />
                      ) : (
                        <div className={styles.coverFallback}>
                          <ProductGlyph />
                          <span>ไม่พบรูปปกจากข้อมูลตัวอย่าง</span>
                        </div>
                      )}
                      <span className={styles.coverBadge}>
                        <span aria-hidden="true">●</span>
                        Share Preview
                      </span>
                    </div>

                    <div className={styles.previewMeta}>
                      <p className={styles.sharedBy}>
                        <span aria-hidden="true">✦</span>
                        เพื่อนแชร์มาให้ลอง
                      </p>
                      <span className={styles.productType}>{preview.productType || 'PRODUCT'}</span>
                      <p className={styles.productTitle}>{preview.productTitle}</p>
                      <p className={styles.previewNote}>
                        หน้านี้เป็นตัวอย่างก่อนเข้าอ่านจริง (preview landing) เพื่อให้ผู้รับตรวจสอบสินค้าได้อย่างปลอดภัย
                        และรักษา attribution ของผู้แชร์ตามเงื่อนไขระบบ
                      </p>

                      <div className={styles.ctaRow}>
                        <a className={styles.primaryCta} href={pdpHref}>
                          อ่านตัวอย่างฟรี ({SHARE_PREVIEW_MAX_PAGE} หน้าแรก)
                        </a>
                        <a className={styles.secondaryCta} href="/storefront">
                          ดูร้านค้าเพิ่มเติม
                        </a>
                      </div>

                      <p className={styles.attributionNote}>
                        <ShieldIcon />
                        <span>
                          ซื้อผ่านลิงก์นี้หลังดูตัวอย่าง ระบบจะบันทึก attribution ให้ผู้แชร์ตามกติกาที่กำหนด
                          (ข้อมูลส่วนบุคคลและค่าคอมมิชชันถูกปกปิด) และไม่เปลี่ยนโครงสร้าง Lineage
                        </span>
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              <div className={styles.rail} aria-label="ข้อมูล token และ attribution">
                <section className={styles.panel} aria-label="Token & attribution inspector">
                  <div className={styles.panelHeader}>
                    <div>
                      <p className={styles.panelEyebrow}>Metadata &amp; Lineage Guard</p>
                      <h2 className={styles.panelTitle}>สถานะ Token / Attribution</h2>
                      <p className={styles.panelHint}>ตรวจสอบข้อมูลที่ใช้จริงจากลิงก์นี้ (masked)</p>
                    </div>
                    <StatusPill tone={tokenTone} label={tokenState} />
                  </div>
                  <div className={styles.panelBody}>
                    <dl className={styles.kvList}>
                      <div className={styles.kvRow}>
                        <dt className={styles.kvKey}>Share token (st)</dt>
                        <dd className={`${styles.kvVal} ${styles.kvMono}`}>{st ? maskToken(st) : '—'}</dd>
                      </div>
                      <div className={styles.kvRow}>
                        <dt className={styles.kvKey}>Share log ID</dt>
                        <dd className={`${styles.kvVal} ${styles.kvMono}`}>{maskId(preview.shareLogId)}</dd>
                      </div>
                      <div className={styles.kvRow}>
                        <dt className={styles.kvKey}>Product ID</dt>
                        <dd className={`${styles.kvVal} ${styles.kvMono}`}>{maskId(preview.productId)}</dd>
                      </div>
                      <div className={styles.kvRow}>
                        <dt className={styles.kvKey}>Ref attribution</dt>
                        <dd className={styles.kvVal}>
                          {ref ? <StatusPill tone="ok" label="บันทึก ref แล้ว" /> : <StatusPill tone="muted" label="ไม่มี ref" />}
                        </dd>
                      </div>
                      <div className={styles.kvRow}>
                        <dt className={styles.kvKey}>แหล่งข้อมูล</dt>
                        <dd className={styles.kvVal}>Server preview API (SSOT)</dd>
                      </div>
                      <div className={styles.kvRow}>
                        <dt className={styles.kvKey}>สถานะหน้า</dt>
                        <dd className={styles.kvVal}>
                          <StatusPill tone="ok" label="SUCCESS" />
                        </dd>
                      </div>
                    </dl>
                  </div>
                </section>

                <section className={styles.panel} aria-label="นโยบายความปลอดภัย">
                  <div className={styles.panelHeader}>
                    <div>
                      <p className={styles.panelEyebrow}>Safety &amp; PDPA</p>
                      <h2 className={styles.panelTitle}>การปกป้อง attribution</h2>
                    </div>
                  </div>
                  <div className={styles.panelBody}>
                    <ul className={styles.policyList}>
                      <li className={styles.policyItem}>
                        <span className={styles.policyIcon}><ShieldIcon /></span>
                        <span>Enroller Lineage Safe: ลิงก์แชร์ใช้สำหรับ attribution เท่านั้น ไม่ทับ binary placements และไม่สร้าง loop</span>
                      </li>
                      <li className={styles.policyItem}>
                        <span className={styles.policyIcon}><LinkIcon /></span>
                        <span>ลิงก์ตัวอย่างนี้ตรวจสอบผ่าน token (st) กับเซิร์ฟเวอร์ก่อนแสดงข้อมูลสินค้า</span>
                      </li>
                      <li className={styles.policyItem}>
                        <span className={styles.policyIcon}><ShieldIcon /></span>
                        <span>แสดงข้อมูลเท่าที่จำเป็นตาม PDPA: ไม่เปิดเผยคอมมิชชันลับหรือข้อมูลส่วนบุคคลของผู้แชร์</span>
                      </li>
                      <li className={styles.policyItem}>
                        <span className={styles.policyIcon}><ShieldIcon /></span>
                        <span>สิทธิ์ดิจิทัลปลดล็อกหลังคำสั่งซื้อเคลียร์ 3 เงื่อนไขตามระบบ (ไม่คำนวณบน Client)</span>
                      </li>
                    </ul>
                    <div className={styles.ctaRow} style={{ marginTop: 16 }}>
                      <a className={styles.secondaryCta} href="/share">กลับไปหน้าแชร์</a>
                      <a className={styles.secondaryCta} href="/support">ช่วยเหลือ</a>
                      <a className={styles.secondaryCta} href="/dispute">ข้อพิพาท</a>
                    </div>
                  </div>
                </section>
              </div>
            </div>
          )}
        </main>

        <p className={styles.footerNote}>
          Share preview ใช้ข้อมูลจริงจากระบบ Sovereign Apex • รองรับ Web Portal / LINE Mini App • โทน Deep Navy Slate / Emerald / Gold
        </p>
      </div>
    </div>
  );
}
