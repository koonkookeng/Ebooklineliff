// SSOT Phase 097 BDD-2 — LIFF B2B claim page
// Canonical: apps/frontend/app/(liff)/b2b/claim/page.tsx
'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CorporateClaimCard } from '../../../../components/b2b/CorporateClaimCard';
import styles from '../../group5.module.css';

function B2bClaimInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const tenantQ = `?tenant=${encodeURIComponent(slug)}`;
  const code = params.get('code');

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb}><Link href={`/profile${tenantQ}`}>โปรไฟล์</Link><span className={styles.breadcrumbSep}>/</span><span>B2B Claim</span></div>
            <p className={styles.kicker}><span className={styles.kickerDot} aria-hidden="true" />Corporate Access</p>
            <h1 className={styles.title}>รับสิทธิ์จากองค์กร</h1>
            <p className={styles.subtitle}>กรอกรหัสหรือเปิดลิงก์ที่องค์กรส่งให้เพื่อปลดล็อกสิทธิ์การเรียน/เนื้อหา</p>
          </div>
          <div className={styles.badgeRow}>
            <span className={`${styles.badge} ${code ? styles.badgeEmerald : styles.badgeWarn}`}>{code ? 'พบรหัสสิทธิ์' : 'รอรหัสสิทธิ์'}</span>
          </div>
        </header>

        <div className={styles.grid2}>
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>ยืนยันการรับสิทธิ์</h2>
                <p className={styles.cardDesc}>ตรวจสอบรายละเอียดสิทธิ์ก่อนกดยืนยัน</p>
              </div>
            </div>
            {!code ? (
              <div className={styles.stack}>
                <div className={`${styles.note} ${styles.noteDanger}`} role="alert">
                  ลิงก์รับสิทธิ์ไม่ถูกต้องหรือไม่มีรหัส (code) — กรุณาตรวจสอบลิงก์จากองค์กรอีกครั้ง
                </div>
                <div className={styles.actionRow}>
                  <Link href={`/support${tenantQ}`} className={`${styles.btn} ${styles.btnPrimary}`}>ติดต่อซัพพอร์ต</Link>
                  <Link href={`/profile${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>กลับโปรไฟล์</Link>
                </div>
              </div>
            ) : (
              <CorporateClaimCard code={code} />
            )}
          </section>

          <div className={styles.stack}>
            <section className={styles.card}>
              <h2 className={styles.cardTitle}>ต้องการความช่วยเหลือ?</h2>
              <div className={styles.stack} style={{ marginTop: 12 }}>
                <div className={styles.note}>หากรหัสใช้งานไม่ได้ อาจถูกใช้งานแล้ว หมดอายุ หรือไม่ตรงกับบัญชีนี้</div>
                <Link href={`/support${tenantQ}`} className={styles.navCard}>
                  <span className={styles.navIcon} aria-hidden="true">💬</span>
                  <span><span className={styles.navLabel}>ติดต่อซัพพอร์ต</span><span className={styles.navMeta}>แจ้งปัญหาการรับสิทธิ์องค์กร</span></span>
                </Link>
                <Link href={`/library${tenantQ}`} className={styles.navCard}>
                  <span className={styles.navIcon} aria-hidden="true">📚</span>
                  <span><span className={styles.navLabel}>ไปคลังของฉัน</span><span className={styles.navMeta}>ดูสิทธิ์ที่ได้รับแล้ว</span></span>
                </Link>
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LiffB2bClaimPage() {
  return (
    <Suspense fallback={<main className={styles.page}><div className={styles.shell}><div className={styles.stateCard}><div className={styles.spinner} aria-hidden="true" /><p className={styles.stateTitle}>กำลังเตรียมรับสิทธิ์องค์กร…</p></div></div></main>}>
      <B2bClaimInner />
    </Suspense>
  );
}
