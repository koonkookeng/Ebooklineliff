// SSOT Phase 085 Task 6 — Creator e-KYC page (LIFF, 5-state)
// Canonical: apps/frontend/app/(liff)/creator/kyc/page.tsx
'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useKycWizard } from '../../../../hooks/useKycWizard';
import { KycWizard } from '../../../../components/kyc/KycWizard';
import styles from '../../group5.module.css';

function CreatorKycInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const tenantQ = `?tenant=${encodeURIComponent(slug)}`;
  const tenantName = params.get('tenantName') ?? slug;
  const userId = params.get('uid') ?? 'me';
  const { status, step, setStep, error, current, result, busy, uploadDocument, submit, retry } = useKycWizard(
    slug,
    tenantName,
    userId,
  );

  if (status === 'LIFF_INIT') {
    return (
      <main className={styles.page}>
        <div className={styles.shell}>
          <div className={styles.stateCard}>
            <div className={styles.spinner} aria-hidden="true" />
            <p className={styles.stateTitle}>กำลังโหลดศูนย์ยืนยันตัวตน</p>
            <p className={styles.stateDesc}>กำลังตรวจสอบสถานะ KYC ล่าสุดของคุณ</p>
          </div>
        </div>
      </main>
    );
  }

  if (status === 'LOADING') {
    return (
      <main className={styles.page}>
        <div className={styles.shell}>
          <div className={styles.stateCard} aria-busy="true">
            <div className={styles.spinner} aria-hidden="true" />
            <p className={styles.stateTitle}>กำลังตรวจสอบและส่งข้อมูล</p>
            <p className={styles.stateDesc}>ระบบกำลังตรวจ OCR และส่งแบบฟอร์ม กรุณาอย่าปิดหน้านี้</p>
          </div>
        </div>
      </main>
    );
  }

  if (status === 'SUCCESS' && result) {
    return (
      <main className={styles.page}>
        <div className={styles.shell}>
          <div className={styles.stateCard} role="status">
            <p className={styles.stateTitle}>ส่ง e-KYC สำเร็จ</p>
            <p className={styles.stateDesc}>สถานะ: รอแอดมินอนุมัติภายใน 24 ชม. เราจะแจ้งผลเมื่อการตรวจสอบเสร็จสิ้น</p>
            <div className={styles.actionRow} style={{ justifyContent: 'center' }}>
              <Link href={`/profile${tenantQ}`} className={`${styles.btn} ${styles.btnPrimary}`}>กลับโปรไฟล์</Link>
              <Link href={`/support${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>ติดต่อซัพพอร์ต</Link>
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
            <div className={styles.breadcrumb}><Link href={`/profile${tenantQ}`}>โปรไฟล์</Link><span className={styles.breadcrumbSep}>/</span><span>ยืนยันตัวตน</span></div>
            <p className={styles.kicker}><span className={styles.kickerDot} aria-hidden="true" />Identity Verification</p>
            <h1 className={styles.title}>ยืนยันตัวตน (e-KYC)</h1>
            <p className={styles.subtitle}>ยืนยันตัวตนเพื่อปลดล็อกฟีเจอร์ Creator/การรับเงิน และเพิ่มความน่าเชื่อถือให้บัญชี</p>
          </div>
          <div className={styles.badgeRow}>
            <span className={`${styles.badge} ${current?.kycStatus === 'APPROVED' ? styles.badgeEmerald : styles.badgeWarn}`}>
              {current?.kycStatus ?? 'ยังไม่ยืนยัน'}
            </span>
            {current?.payoutStatus ? <span className={styles.badge}>Payout: {current.payoutStatus}</span> : null}
          </div>
        </header>

        {current?.rejectionReason && (
          <div className={`${styles.note} ${styles.noteDanger}`} role="alert">
            <strong>ถูกปฏิเสธ:</strong> {current.rejectionReason} — แก้ไขข้อมูลแล้วส่งใหม่ได้
          </div>
        )}
        {status === 'ERROR' && error && (
          <div className={`${styles.note} ${styles.noteDanger}`} role="alert">
            {error}
          </div>
        )}

        <div className={styles.grid2}>
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>ขั้นตอนการยืนยันตัวตน</h2>
                <p className={styles.cardDesc}>กรอกข้อมูลตามขั้นตอนและอัปโหลดเอกสารที่ชัดเจน</p>
              </div>
            </div>
            <KycWizard step={step} setStep={setStep} busy={busy} error={error} onFile={uploadDocument} onSubmit={submit} />
            {status === 'ERROR' && (
              <div className={styles.actionRow}>
                <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={retry}>ลองใหม่</button>
              </div>
            )}
          </section>

          <div className={styles.stack}>
            <section className={styles.card}>
              <h2 className={styles.cardTitle}>สถานะปัจจุบัน</h2>
              <div className={styles.stack} style={{ marginTop: 12 }}>
                <div className={styles.listRow}><span className={styles.listRowMain}><span className={styles.listRowTitle}>KYC Status</span><span className={styles.listRowMeta}>สถานะการยืนยันตัวตน</span></span><span className={`${styles.badge} ${current?.kycStatus === 'APPROVED' ? styles.badgeEmerald : styles.badgeWarn}`}>{current?.kycStatus ?? 'PENDING'}</span></div>
                <div className={styles.listRow}><span className={styles.listRowMain}><span className={styles.listRowTitle}>บัญชีรับเงิน</span><span className={styles.listRowMeta}>สถานะการตั้งค่ารับเงิน</span></span><span className={styles.badge}>{current?.payoutStatus ?? '—'}</span></div>
              </div>
            </section>

            <section className={styles.card}>
              <h2 className={styles.cardTitle}>คำแนะนำ</h2>
              <div className={styles.stack} style={{ marginTop: 12 }}>
                <div className={styles.note}>ถ่ายเอกสารให้ชัด ไม่มีแสงสะท้อน และข้อมูลตรงกับบัญชี</div>
                <div className={styles.noteWarn + ' ' + styles.note}>ข้อมูลเอกสารจะถูกใช้เพื่อการยืนยันตัวตนตาม PDPA เท่านั้น</div>
                <Link href={`/consent${tenantQ}`} className={styles.navCard}><span className={styles.navIcon} aria-hidden="true">📜</span><span><span className={styles.navLabel}>ความยินยอม PDPA</span><span className={styles.navMeta}>ตรวจสอบการใช้ข้อมูลส่วนบุคคล</span></span></Link>
                <Link href={`/support${tenantQ}`} className={styles.navCard}><span className={styles.navIcon} aria-hidden="true">💬</span><span><span className={styles.navLabel}>ซัพพอร์ต</span><span className={styles.navMeta}>ขอความช่วยเหลือเรื่อง KYC</span></span></Link>
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LiffCreatorKycPage() {
  return (
    <Suspense fallback={<main className={styles.page}><div className={styles.shell}><div className={styles.stateCard}><div className={styles.spinner} aria-hidden="true" /><p className={styles.stateTitle}>กำลังโหลดศูนย์ยืนยันตัวตน…</p></div></div></main>}>
      <CreatorKycInner />
    </Suspense>
  );
}
