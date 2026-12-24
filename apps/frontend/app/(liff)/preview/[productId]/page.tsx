// SSOT Phase 051 §6.1 — LIFF ebook preview route (trial funnel entry)
// Canonical: apps/frontend/app/(liff)/preview/[productId]/page.tsx
'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { CanvasPreviewReader } from '../../../../components/reader/CanvasPreviewReader';
import styles from '../../../../components/learning/learning.module.css';

function LiffPreviewInner() {
  const params = useParams<{ productId: string }>();
  const search = useSearchParams();
  const productId = Array.isArray(params.productId) ? params.productId[0] : params.productId;
  const title = search.get('title') ?? 'เนื้อหาตัวอย่าง';
  const price = Number(search.get('price') ?? 0);
  const discount = search.get('discount') ? Number(search.get('discount')) : undefined;
  const cover = search.get('cover') ?? '/covers/default.png';

  if (!productId) {
    return (
      <main className={styles.page}>
        <div className={styles.shellNarrow}>
          <div className={styles.panel}><div className={styles.stateBox} role="alert"><div className={styles.stateIcon}>!</div><h1 className={styles.stateTitle}>ไม่พบสินค้าที่ต้องการทดลองอ่าน</h1><Link className={`${styles.btn} ${styles.btnPrimary}`} href="/storefront" style={{ marginTop: 16 }}>กลับหน้าร้าน</Link></div></div>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.page} data-ui-state="IDLE">
      <div className={styles.shellWide}>
        <div className={styles.topBar} style={{ marginBottom: 12 }}>
          <div>
            <div className={styles.breadcrumb}>
              <Link href="/storefront">ร้านค้า</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <span>ตัวอย่างเนื้อหา</span>
            </div>
            <div className={styles.titleRow}>
              <div className={`${styles.crest} ${styles.crestGold}`} aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
              </div>
              <div>
                <h1 className={styles.title}>ทดลองอ่านก่อนซื้อ</h1>
                <p className={styles.subtitle}>{title} • ตัวอย่างถูกจำกัดตามสิทธิ์และเซิร์ฟเวอร์กำหนด</p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            <span className={`${styles.badge} ${styles.badgeGold}`}>PREVIEW ONLY</span>
            <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} href={`/pdp/${productId}`}>ดูรายละเอียดสินค้า</Link>
            <Link className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} href="/cart">ไปตะกร้า</Link>
          </div>
        </div>
        <div className={styles.panel} style={{ overflow: 'hidden' }}>
          <CanvasPreviewReader
            productId={productId}
            productTitle={title}
            price={Number.isFinite(price) ? price : 0}
            discountPrice={discount && Number.isFinite(discount) ? discount : undefined}
            coverImageUrl={cover}
          />
        </div>
        <div className={styles.linkRow}>
          <Link className={styles.navLink} href="/library">คลังของฉัน</Link>
          <Link className={styles.navLink} href="/storefront">ร้านค้า</Link>
          <Link className={styles.navLink} href="/share">แชร์สินค้า</Link>
          <Link className={styles.navLink} href="/dispute">แจ้งปัญหา/โต้แย้ง</Link>
          <Link className={styles.navLink} href="/support">ช่วยเหลือ</Link>
          <Link className={styles.navLink} href="/consent">ความเป็นส่วนตัว</Link>
        </div>
      </div>
    </main>
  );
}

export default function LiffPreviewPage() {
  return (
    <Suspense fallback={<main style={{ minHeight: '100dvh', background: '#070d1a' }} aria-busy="true" />}>
      <LiffPreviewInner />
    </Suspense>
  );
}
