import React from 'react';
import Link from 'next/link';
import { VerifyCertClient } from '../../../../../components/learning/VerifyCertClient';
import styles from '../../../../../components/learning/verify-cert.module.css';

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function LiffVerifyCertPage({ params }: PageProps) {
  const { id: rawId } = await params;
  const id = Array.isArray(rawId) ? rawId[0] : rawId;

  if (!id) {
    return (
      <main className={styles.page} data-ui-state="ERROR">
        <div className={styles.shell}>
          <div className={styles.panel}>
            <div className={styles.panelPad}>
              <div className={styles.stateBox}>
                <div className={`${styles.stateIcon} ${styles.stateIconError}`} aria-hidden="true">!</div>
                <h1 className={styles.stateTitle}>ไม่พบรหัสใบรับรอง</h1>
                <p className={styles.stateText}>ลิงก์ตรวจสอบใบรับรองไม่ถูกต้อง หรือไม่มีรหัสอ้างอิง</p>
                <div className={styles.actions} style={{ justifyContent: 'center' }}>
                  <Link className={`${styles.btn} ${styles.btnPrimary}`} href="/library">กลับคลังของฉัน</Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return <VerifyCertClient id={id} />;
}
