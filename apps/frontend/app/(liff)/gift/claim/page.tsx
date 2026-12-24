// SSOT Phase 089 Task 6 — Gift claim page (preview → claim → reader)
// Canonical: apps/frontend/app/(liff)/gift/claim/page.tsx
'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useGiftClaim } from '../../../../hooks/useGiftClaim';
import styles from '../../group5.module.css';

function GiftClaimInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const tenantQ = `?tenant=${encodeURIComponent(slug)}`;
  const code = params.get('code');
  const { status, error, detail, claimedProductId, claim, retry } = useGiftClaim(code);
  const [busy, setBusy] = useState(false);

  async function onClaim() {
    setBusy(true);
    try {
      await claim();
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb}><Link href={`/storefront${tenantQ}`}>หน้าร้าน</Link><span className={styles.breadcrumbSep}>/</span><span>รับของขวัญ</span></div>
            <p className={styles.kicker}><span className={styles.kickerDot} aria-hidden="true" />Gift Claim</p>
            <h1 className={styles.title}>เปิดกล่องของขวัญ</h1>
            <p className={styles.subtitle}>ตรวจสอบของขวัญที่ได้รับและกดรับเพื่อเพิ่มสิทธิ์เข้าคลังของคุณ</p>
          </div>
          <div className={styles.badgeRow}>
            {code ? <span className={`${styles.badge} ${styles.mono}`}>Code: {code.slice(0, 10)}{code.length > 10 ? '…' : ''}</span> : <span className={`${styles.badge} ${styles.badgeWarn}`}>ไม่มีรหัสของขวัญ</span>}
          </div>
        </header>

        <div className={styles.grid2}>
          <section className={styles.card}>
            {(status === 'LIFF_INIT' || status === 'LOADING') && (
              <div className={styles.stateCard} aria-busy="true">
                <div className={styles.spinner} aria-hidden="true" />
                <p className={styles.stateTitle}>กำลังแกะกล่องของขวัญ…</p>
                <p className={styles.stateDesc}>กำลังตรวจสอบสิทธิ์และสถานะของขวัญ</p>
              </div>
            )}

            {status === 'SUCCESS' && claimedProductId && (
              <div className={styles.stateCard} role="status">
                <p className={styles.stateTitle}>รับของขวัญสำเร็จ! 🎉</p>
                <p className={styles.stateDesc}>สิทธิ์ถูกเพิ่มเข้าบัญชีของคุณแล้ว</p>
                <div className={styles.actionRow} style={{ justifyContent: 'center' }}>
                  <Link href={`/reader/${claimedProductId}${tenantQ}`} className={`${styles.btn} ${styles.btnPrimary}`}>เข้าอ่าน/เรียนทันที</Link>
                  <Link href={`/library${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>ไปคลังของฉัน</Link>
                </div>
              </div>
            )}

            {!code && status !== 'LOADING' && status !== 'LIFF_INIT' && (
              <div className={styles.stateCard}>
                <p className={styles.stateTitle}>ไม่พบรหัสของขวัญ</p>
                <p className={styles.stateDesc} role="alert">ลิงก์รับของขวัญไม่ครบถ้วน กรุณาตรวจสอบลิงก์ที่ได้รับอีกครั้ง</p>
                <div className={styles.actionRow} style={{ justifyContent: 'center' }}>
                  <Link href={`/storefront${tenantQ}`} className={`${styles.btn} ${styles.btnPrimary}`}>ไปหน้าร้าน</Link>
                  <Link href={`/support${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>ติดต่อซัพพอร์ต</Link>
                </div>
              </div>
            )}

            {code && (status === 'ERROR' || (!detail && status === 'IDLE')) && (
              <div className={styles.stateCard}>
                <p className={styles.stateTitle}>ไม่สามารถรับของขวัญได้</p>
                <p className={styles.stateDesc} role="alert">{error ?? 'ของขวัญชิ้นนี้ถูกรับไปแล้วหรือไม่พร้อมใช้งาน'}</p>
                <div className={styles.actionRow} style={{ justifyContent: 'center' }}>
                  <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={retry}>ลองใหม่</button>
                  <Link href={`/storefront${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>ไปหน้าร้าน</Link>
                </div>
              </div>
            )}

            {status === 'IDLE' && detail && (
              <div className={styles.stack}>
                {detail.productCoverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={detail.productCoverUrl} alt={detail.productTitle} loading="lazy" className={styles.heroMedia} />
                ) : null}
                <div>
                  <p className={styles.kicker}><span className={styles.kickerDot} aria-hidden="true" />A gift for you</p>
                  <h2 className={styles.cardTitle} style={{ fontSize: 22 }}>{detail.productTitle}</h2>
                  <p className={styles.subtitle} style={{ marginTop: 10 }}>“{detail.greetingMessage}”</p>
                  <p className={styles.muted} style={{ marginTop: 10, fontSize: 13 }}>จาก {detail.senderName}</p>
                </div>
                <div className={styles.actionRow}>
                  <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => void onClaim()} disabled={busy || detail.status !== 'READY_TO_CLAIM'}>
                    {busy ? 'กำลังรับ…' : detail.status === 'READY_TO_CLAIM' ? '🎁 กดรับของขวัญ' : `สถานะ: ${detail.status}`}
                  </button>
                  <Link href={`/support${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>มีปัญหา?</Link>
                </div>
              </div>
            )}
          </section>

          <section className={styles.card}>
            <h2 className={styles.cardTitle}>ข้อมูลความปลอดภัย</h2>
            <div className={styles.stack} style={{ marginTop: 12 }}>
              <div className={styles.note}>ของขวัญแต่ละรหัสรับได้ตามเงื่อนไขที่ผู้ส่งกำหนด และตรวจสอบสิทธิ์ผ่านระบบ</div>
              <div className={styles.listRow}><span className={styles.listRowMain}><span className={styles.listRowTitle}>สถานะ</span><span className={styles.listRowMeta}>สถานะล่าสุดของของขวัญ</span></span><span className={styles.badge}>{detail?.status ?? (status === 'LIFF_INIT' || status === 'LOADING' ? 'กำลังตรวจสอบ' : status === 'ERROR' ? 'มีปัญหา' : 'พร้อมตรวจสอบ')}</span></div>
              <Link href={`/library${tenantQ}`} className={styles.navCard}><span className={styles.navIcon} aria-hidden="true">📚</span><span><span className={styles.navLabel}>คลังของฉัน</span><span className={styles.navMeta}>ดูสิทธิ์และคอนเทนต์ที่ได้รับ</span></span></Link>
              <Link href={`/profile${tenantQ}`} className={styles.navCard}><span className={styles.navIcon} aria-hidden="true">👤</span><span><span className={styles.navLabel}>โปรไฟล์</span><span className={styles.navMeta}>กลับไปศูนย์บัญชี</span></span></Link>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

export default function LiffGiftClaimPage() {
  return (
    <Suspense fallback={<main className={styles.page}><div className={styles.shell}><div className={styles.stateCard}><div className={styles.spinner} aria-hidden="true" /><p className={styles.stateTitle}>กำลังแกะกล่องของขวัญ…</p></div></div></main>}>
      <GiftClaimInner />
    </Suspense>
  );
}
