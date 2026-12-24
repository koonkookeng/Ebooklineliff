// SSOT Phase 103 Task 6 — Support page (LIFF & Web)
// Canonical: apps/frontend/app/(liff)/support/page.tsx
'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { SupportChat } from '../../../components/support/SupportChat';
import styles from '../group5.module.css';

function SupportInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const tenantQ = `?tenant=${encodeURIComponent(slug)}`;

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb}>
              <Link href={`/profile${tenantQ}`}>โปรไฟล์</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <span>ศูนย์ช่วยเหลือ</span>
            </div>
            <p className={styles.kicker}><span className={styles.kickerDot} aria-hidden="true" />Support Center</p>
            <h1 className={styles.title}>ศูนย์ช่วยเหลือและติดตามปัญหา</h1>
            <p className={styles.subtitle}>
              สอบถามปัญหา ติดตามตั๋ว และรับความช่วยเหลือจากทีมงานหรือผู้ช่วย AI — พร้อมลิงก์ไปยังเคสที่เกี่ยวข้อง
            </p>
          </div>
          <div className={styles.badgeRow}>
            <span className={`${styles.badge} ${styles.badgeEmerald}`}>AI Assistant พร้อมช่วย</span>
            <span className={styles.badge}>ตอบกลับตามลำดับคิว</span>
          </div>
        </header>

        <div className={styles.grid2}>
          <section className={styles.card} style={{ padding: 0, overflow: 'hidden', minHeight: 620 }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid rgba(148,163,184,0.16)', display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div>
                <h2 className={styles.cardTitle}>แชทซัพพอร์ต</h2>
                <p className={styles.cardDesc}>เลือกหัวข้อหรือเปิดตั๋วเดิมเพื่อดำเนินการต่อ</p>
              </div>
              <span className={`${styles.badge} ${styles.badgeWarn}`}>ข้อมูลอ่อนไหวจะถูกปกปิดตาม PDPA</span>
            </div>
            <div style={{ minHeight: 560 }}>
              <SupportChat />
            </div>
          </section>

          <div className={styles.stack}>
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>ทางลัดที่เกี่ยวข้อง</h2>
                  <p className={styles.cardDesc}>ไปยังหน้าที่มักเกี่ยวข้องกับปัญหาที่พบบ่อย</p>
                </div>
              </div>
              <div className={styles.stack}>
                <Link href={`/dispute${tenantQ}`} className={styles.navCard}>
                  <span className={styles.navIcon} aria-hidden="true">⚖️</span>
                  <span><span className={styles.navLabel}>เปิดเคสโต้แย้งคำสั่งซื้อ</span><span className={styles.navMeta}>กรณียอดชำระ/สลิป/สินค้าไม่ตรง</span></span>
                </Link>
                <Link href={`/orders${tenantQ}`} className={styles.navCard}>
                  <span className={styles.navIcon} aria-hidden="true">📦</span>
                  <span><span className={styles.navLabel}>คำสั่งซื้อของฉัน</span><span className={styles.navMeta}>ตรวจสอบสถานะและรายละเอียดคำสั่งซื้อ</span></span>
                </Link>
                <Link href={`/security/unusual-activity${tenantQ}`} className={styles.navCard}>
                  <span className={styles.navIcon} aria-hidden="true">🔐</span>
                  <span><span className={styles.navLabel}>ความปลอดภัยบัญชี</span><span className={styles.navMeta}>รายงานกิจกรรมผิดปกติหรือถูกล็อก</span></span>
                </Link>
                <Link href={`/profile${tenantQ}`} className={styles.navCard}>
                  <span className={styles.navIcon} aria-hidden="true">👤</span>
                  <span><span className={styles.navLabel}>กลับไปโปรไฟล์</span><span className={styles.navMeta}>จัดการข้อมูลบัญชีและที่อยู่</span></span>
                </Link>
              </div>
            </section>

            <section className={styles.card}>
              <h2 className={styles.cardTitle}>ก่อนติดต่อซัพพอร์ต</h2>
              <ul className={styles.list} style={{ marginTop: 12 }}>
                <li className={styles.listRow}><span className={styles.listRowMain}><span className={styles.listRowTitle}>เตรียมเลขคำสั่งซื้อ</span><span className={styles.listRowMeta}>ช่วยให้ทีมงานตรวจสอบได้เร็วขึ้น</span></span><span className={styles.badge}>Order Ref</span></li>
                <li className={styles.listRow}><span className={styles.listRowMain}><span className={styles.listRowTitle}>แนบหลักฐานที่จำเป็น</span><span className={styles.listRowMeta}>เช่น สลิป เวลาโอน หรือภาพปัญหา</span></span><span className={styles.badge}>Evidence</span></li>
                <li className={styles.listRow}><span className={styles.listRowMain}><span className={styles.listRowTitle}>อย่าแชร์ข้อมูลอ่อนไหว</span><span className={styles.listRowMeta}>ไม่ต้องส่งรหัสผ่านหรือ OTP ในแชท</span></span><span className={`${styles.badge} ${styles.badgeWarn}`}>PDPA</span></li>
              </ul>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LiffSupportPage() {
  return (
    <Suspense
      fallback={
        <main className={styles.page}>
          <div className={styles.shell}>
            <div className={styles.stateCard}>
              <div className={styles.spinner} aria-hidden="true" />
              <p className={styles.stateTitle}>กำลังโหลดศูนย์ช่วยเหลือ…</p>
            </div>
          </div>
        </main>
      }
    >
      <SupportInner />
    </Suspense>
  );
}
