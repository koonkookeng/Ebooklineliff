// SSOT Phase 089 Task 6 — Gift send page (studio mount)
// Canonical: apps/frontend/app/(liff)/gift/send/page.tsx
'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { GiftCreatorStudio } from '../../../../components/gift/GiftCreatorStudio';
import styles from '../../group5.module.css';

function GiftSendInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const tenantQ = `?tenant=${encodeURIComponent(slug)}`;
  const productId = params.get('productId') ?? '';
  const [done, setDone] = useState<string | null>(null);

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb}><Link href={`/storefront${tenantQ}`}>หน้าร้าน</Link><span className={styles.breadcrumbSep}>/</span><span>ส่งของขวัญ</span></div>
            <p className={styles.kicker}><span className={styles.kickerDot} aria-hidden="true" />Digital Gifting</p>
            <h1 className={styles.title}>ส่งของขวัญดิจิทัล</h1>
            <p className={styles.subtitle}>เลือกสินค้า ใส่ข้อความ และแชร์ลิงก์ให้ผู้รับเปิดกล่องของขวัญ</p>
          </div>
          <div className={styles.badgeRow}>
            <span className={`${styles.badge} ${productId ? styles.badgeEmerald : styles.badgeWarn}`}>{productId ? 'พร้อมสร้างของขวัญ' : 'ต้องเลือกสินค้า'}</span>
          </div>
        </header>

        <div className={styles.grid2}>
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>สร้างของขวัญ</h2>
                <p className={styles.cardDesc}>ปรับแต่งข้อความและสร้างลิงก์รับของขวัญ</p>
              </div>
            </div>
            {!productId ? (
              <div className={`${styles.note} ${styles.noteWarn}`} role="alert">
                เลือกสินค้าก่อนส่งของขวัญ — กลับไปหน้าสินค้าแล้วกด "ส่งเป็นของขวัญ"
                <div className={styles.actionRow}>
                  <Link href={`/storefront${tenantQ}`} className={`${styles.btn} ${styles.btnPrimary}`}>ไปหน้าร้าน</Link>
                </div>
              </div>
            ) : (
              <GiftCreatorStudio
                slug={slug}
                productId={productId}
                productTitle={params.get('title') ?? 'ของขวัญดิจิทัล'}
                productCoverUrl={params.get('cover') ?? ''}
                price={Number(params.get('price')) || 0}
                onCreated={(claimCode) => setDone(claimCode)}
              />
            )}
            {done && (
              <div className={styles.note} role="status" style={{ marginTop: 14 }}>
                <p style={{ margin: 0 }}>สร้างของขวัญ <span className={styles.mono}>{done}</span> แล้ว — แชร์ให้เพื่อนเลย!</p>
                <div className={styles.actionRow}>
                  <Link href={`/gift/claim${tenantQ}&code=${encodeURIComponent(done)}`} className={`${styles.btn} ${styles.btnPrimary}`}>เปิดหน้ารับของขวัญ</Link>
                </div>
              </div>
            )}
          </section>

          <section className={styles.card}>
            <h2 className={styles.cardTitle}>วิธีทำงาน</h2>
            <ul className={styles.list} style={{ marginTop: 12 }}>
              <li className={styles.listRow}><span className={styles.listRowMain}><span className={styles.listRowTitle}>1. เลือกสินค้า</span><span className={styles.listRowMeta}>จากหน้าสินค้าที่รองรับการส่งของขวัญ</span></span></li>
              <li className={styles.listRow}><span className={styles.listRowMain}><span className={styles.listRowTitle}>2. ใส่ข้อความ</span><span className={styles.listRowMeta}>ปรับแต่งการ์ดของขวัญให้ผู้รับ</span></span></li>
              <li className={styles.listRow}><span className={styles.listRowMain}><span className={styles.listRowTitle}>3. แชร์ลิงก์</span><span className={styles.listRowMeta}>ผู้รับกดรับผ่านหน้า /gift/claim</span></span></li>
            </ul>
            <div className={styles.actionRow}>
              <Link href={`/gift/claim${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>หน้ารับของขวัญ</Link>
              <Link href={`/support${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>ซัพพอร์ต</Link>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

export default function LiffGiftSendPage() {
  return (
    <Suspense fallback={<main className={styles.page}><div className={styles.shell}><div className={styles.stateCard}><div className={styles.spinner} aria-hidden="true" /><p className={styles.stateTitle}>กำลังโหลดห้องส่งของขวัญ…</p></div></div></main>}>
      <GiftSendInner />
    </Suspense>
  );
}
