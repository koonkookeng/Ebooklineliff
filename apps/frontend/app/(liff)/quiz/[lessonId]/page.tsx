// SSOT Phase 093 — LIFF adaptive quiz page
// Canonical: apps/frontend/app/(liff)/quiz/[lessonId]/page.tsx
'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { AdaptiveQuizRunner } from '../../../../components/quiz/AdaptiveQuizRunner';
import styles from '../../../../components/learning/learning.module.css';

function QuizInner() {
  const params = useParams<{ lessonId: string }>();
  const [mastery, setMastery] = useState<number | null>(null);
  return (
    <main className={styles.page} data-ui-state={mastery != null ? 'SUCCESS' : 'IDLE'}>
      <div className={styles.shellNarrow}>
        <div className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb}>
              <Link href="/library">คลังของฉัน</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <Link href={`/player/${params.lessonId}`}>บทเรียน</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <span>แบบทดสอบ</span>
            </div>
            <div className={styles.titleRow}>
              <div className={styles.crest} aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M9 11l2 2 4-4"/><path d="M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z"/></svg>
              </div>
              <div>
                <h1 className={styles.title}>แบบทดสอบปรับระดับ</h1>
                <p className={styles.subtitle}>ประเมินความเข้าใจจากบทเรียน เพื่อปรับคำแนะนำการเรียนให้เหมาะกับคุณ</p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            <span className={`${styles.badge} ${styles.badgeEmerald}`}>AI ADAPTIVE</span>
            <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} href={`/player/${params.lessonId}`}>กลับไปบทเรียน</Link>
          </div>
        </div>

        <div className={styles.grid2}>
          <div className={styles.panel}>
            <div className={styles.panelHeader}>
              <div>
                <h2 className={styles.panelTitle}>เริ่มทำแบบทดสอบ</h2>
                <p className={styles.panelSub}>คำตอบและคะแนนถูกบันทึกฝั่งเซิร์ฟเวอร์</p>
              </div>
            </div>
            <div className={styles.panelPad} style={{ color: '#d7e3f3' }}>
              <AdaptiveQuizRunner lessonId={params.lessonId} onCompleted={setMastery} />
            </div>
          </div>

          <div className={styles.stack}>
            <div className={styles.panel}>
              <div className={styles.panelHeader}><h2 className={styles.panelTitle}>ผลลัพธ์</h2></div>
              <div className={styles.panelPad}>
                {mastery == null ? (
                  <p className={styles.muted} style={{ margin: 0, fontSize: 13 }}>ยังไม่มีผลลัพธ์ ทำแบบทดสอบให้เสร็จเพื่อดูระดับความเข้าใจ</p>
                ) : (
                  <div>
                    <div className={styles.dim} style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '.5px' }}>Mastery</div>
                    <div style={{ fontSize: 34, fontWeight: 800, color: '#6ee7b7', marginTop: 6 }}>{mastery.toFixed(1)}%</div>
                    <p className={styles.muted} style={{ fontSize: 13, marginTop: 8 }}>บันทึกความเข้าใจแล้ว ระบบจะใช้ผลนี้เพื่อแนะนำบทเรียนถัดไป</p>
                  </div>
                )}
              </div>
            </div>
            <div className={styles.panel}>
              <div className={styles.panelPad}>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>ทางลัด</div>
                <div className={styles.linkRow} style={{ marginTop: 0 }}>
                  <Link className={styles.navLink} href="/library">คลังของฉัน</Link>
                  <Link className={styles.navLink} href={`/player/${params.lessonId}`}>เล่นบทเรียน</Link>
                  <Link className={styles.navLink} href="/support">ช่วยเหลือ</Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LiffQuizPage() {
  return (
    <Suspense fallback={<main style={{ minHeight: '100dvh', background: '#070d1a' }} aria-busy="true" />}>
      <QuizInner />
    </Suspense>
  );
}
