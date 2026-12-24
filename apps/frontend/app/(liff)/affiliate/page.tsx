// SSOT Phase 079 Task 4 + Phase 166 §2.3 (A9) — LIFF Affiliate Partner Hub
// Canonical: apps/frontend/app/(liff)/affiliate/page.tsx
'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useAffiliateHub } from '../../../hooks/useAffiliateHub';
import { AffiliateDashboard } from '../../../components/affiliate/AffiliateDashboard';
import { LineFlexShareButton } from '../../../components/affiliate/LineFlexShareButton';
import { EmptyState, ErrorState, Skeleton } from '../../../components/ui';
import styles from '../group5.module.css';

function AffiliateInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const tenantQ = `?tenant=${encodeURIComponent(slug)}`;
  const [productId, setProductId] = useState(params.get('product') ?? '');
  const { status, error, dashboard, retry } = useAffiliateHub(slug);

  if (status === 'LIFF_INIT' || status === 'LOADING') {
    return (
      <main className={styles.page} aria-busy="true">
        <div className={styles.shell}>
          <div className={styles.stateCard}>
            <div className={styles.spinner} aria-hidden="true" />
            <p className={styles.stateTitle}>กำลังโหลด Affiliate Hub</p>
            <p className={styles.stateDesc}>กำลังดึงข้อมูลพาร์ทเนอร์และคอมมิชชัน</p>
          </div>
          <div className={styles.card}>
            <Skeleton width="40%" />
            <div style={{ height: 12 }} />
            <Skeleton variant="card" count={2} />
          </div>
        </div>
      </main>
    );
  }

  if (status === 'ERROR') {
    return (
      <main className={styles.page}>
        <div className={styles.shell}>
          <div className={styles.card}>
            <ErrorState
              title="โหลด Affiliate Hub ไม่สำเร็จ"
              description={error ?? 'กรุณาลองใหม่อีกครั้ง'}
              onRetry={retry}
            />
            <div className={styles.actionRow}>
              <Link href={`/support${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>ติดต่อซัพพอร์ต</Link>
              <Link href={`/profile${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>กลับโปรไฟล์</Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (!dashboard) {
    return (
      <main className={styles.page}>
        <div className={styles.shell}>
          <header className={styles.topBar}>
            <div>
              <div className={styles.breadcrumb}><Link href={`/profile${tenantQ}`}>โปรไฟล์</Link><span className={styles.breadcrumbSep}>/</span><span>Affiliate</span></div>
              <p className={styles.kicker}><span className={styles.kickerDot} aria-hidden="true" />Partner Program</p>
              <h1 className={styles.title}>Affiliate Partner Hub</h1>
            </div>
          </header>
          <div className={styles.card}>
            <EmptyState
              title="ยังไม่มีข้อมูลพาร์ทเนอร์"
              description="เริ่มแชร์ลิงก์สินค้าของคุณเพื่อสร้างรายได้ค่าคอมมิชชัน"
            />
            <div className={styles.actionRow}>
              <Link href={`/storefront${tenantQ}`} className={`${styles.btn} ${styles.btnPrimary}`}>เลือกสินค้าที่จะแชร์</Link>
              <Link href={`/profile${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>กลับโปรไฟล์</Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb}><Link href={`/profile${tenantQ}`}>โปรไฟล์</Link><span className={styles.breadcrumbSep}>/</span><span>Affiliate</span></div>
            <p className={styles.kicker}><span className={styles.kickerDot} aria-hidden="true" />Partner Program</p>
            <h1 className={styles.title}>Affiliate Partner Hub</h1>
            <p className={styles.subtitle}>ติดตามผลงาน แชร์ลิงก์สินค้า และรับค่าคอมมิชชันอย่างโปร่งใสตามเงื่อนไขที่ระบบกำหนด</p>
          </div>
          <div className={styles.badgeRow}>
            <span className={`${styles.badge} ${styles.badgeEmerald}`}>Partner Active</span>
            <span className={styles.badge}>Tenant: {slug}</span>
          </div>
        </header>

        <div className={styles.grid2}>
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>ภาพรวมพาร์ทเนอร์</h2>
                <p className={styles.cardDesc}>สรุปผลลัพธ์และสถานะคอมมิชชันของคุณ</p>
              </div>
            </div>
            <AffiliateDashboard slug={slug} initial={dashboard} />
          </section>

          <div className={styles.stack}>
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>สร้างข้อความแชร์สินค้า</h2>
                  <p className={styles.cardDesc}>ใส่ Product ID เพื่อสร้างข้อความ/ลิงก์สำหรับแชร์</p>
                </div>
              </div>
              <div className={styles.formStack}>
                <label className={styles.field}>
                  <span className={styles.label}>Product ID</span>
                  <input
                    aria-label="Product ID สำหรับสร้างข้อความแชร์"
                    placeholder="เช่น product-uuid"
                    value={productId}
                    onChange={(e) => setProductId(e.target.value)}
                    className={styles.input}
                  />
                </label>
                {productId ? (
                  <LineFlexShareButton slug={slug} productId={productId} productTitle="แนะนำสิ่งนี้ให้คุณ" />
                ) : (
                  <p className={styles.dim} style={{ fontSize: 12 }}>กรอก Product ID เพื่อเปิดปุ่มแชร์</p>
                )}
              </div>
            </section>

            <section className={styles.card}>
              <h2 className={styles.cardTitle}>ลิงก์ที่เกี่ยวข้อง</h2>
              <div className={styles.stack} style={{ marginTop: 12 }}>
                <Link href={`/storefront${tenantQ}`} className={styles.navCard}>
                  <span className={styles.navIcon} aria-hidden="true">🛍️</span>
                  <span><span className={styles.navLabel}>เลือกสินค้าจากหน้าร้าน</span><span className={styles.navMeta}>ค้นหาสินค้าที่เหมาะกับกลุ่มเป้าหมาย</span></span>
                </Link>
                <Link href={`/tax${tenantQ}`} className={styles.navCard}>
                  <span className={styles.navIcon} aria-hidden="true">🧾</span>
                  <span><span className={styles.navLabel}>เอกสารภาษี/50 ทวิ</span><span className={styles.navMeta}>ตรวจสอบเอกสารเมื่อมีรายได้ถอนเงิน</span></span>
                </Link>
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LiffAffiliatePage() {
  return (
    <Suspense
      fallback={
        <main className={styles.page}>
          <div className={styles.shell}>
            <div className={styles.stateCard}>
              <div className={styles.spinner} aria-hidden="true" />
              <p className={styles.stateTitle}>กำลังโหลด Affiliate Hub…</p>
            </div>
          </div>
        </main>
      }
    >
      <AffiliateInner />
    </Suspense>
  );
}
