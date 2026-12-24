'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AdaptiveQuizRunner } from './AdaptiveQuizRunner';
import styles from './quiz.module.css';

export function QuizPageClient({ lessonId }: { lessonId: string }) {
  const [mastery, setMastery] = useState<number | null>(null);

  return (
    <main className={styles.page} data-ui-state={mastery != null ? 'SUCCESS' : 'IDLE'} data-testid="quiz-page">
      <div className={styles.shell}>
        <div className={styles.topBar}>
          <div>
            <nav className={styles.breadcrumb} aria-label="เส้นทางนำทาง">
              <Link href="/library">คลังของฉัน</Link>
              <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
              <Link href={`/player/${lessonId}`}>บทเรียน</Link>
              <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
              <span className={styles.breadcrumbCurrent}>แบบทดสอบ</span>
            </nav>
            <div className={styles.titleRow}>
              <div className={styles.crest} aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 11l2 2 4-4" />
                  <path d="M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z" />
                </svg>
              </div>
              <div>
                <p className={styles.questionLabel} style={{ marginBottom: 4 }}>Sovereign Adaptive Assessment</p>
                <h1 className={styles.title}>แบบทดสอบปรับระดับ</h1>
                <p className={styles.subtitle}>ประเมินความเข้าใจจากบทเรียนแบบเรียลไทม์ เพื่อปรับคำแนะนำการเรียนให้เหมาะกับคุณ</p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            <span className={`${styles.badge} ${styles.badgeEmerald}`}>AI ADAPTIVE</span>
            <Link className={`${styles.btn} ${styles.btnGhost}`} href={`/player/${lessonId}`}>
              กลับไปบทเรียน
            </Link>
          </div>
        </div>

        <div className={styles.grid}>
          <section className={styles.panel} aria-labelledby="quiz-main-title">
            <div className={styles.panelHeader}>
              <div>
                <h2 id="quiz-main-title" className={styles.panelTitle}>คำถามประเมินความเข้าใจ</h2>
                <p className={styles.panelSub}>คำตอบและคะแนนถูกบันทึกฝั่งเซิร์ฟเวอร์ผ่านระบบ Adaptive Quiz</p>
              </div>
              <span className={`${styles.badge} ${styles.badgeGold}`}>บันทึกอัตโนมัติ</span>
            </div>
            <div className={styles.panelPad}>
              <AdaptiveQuizRunner lessonId={lessonId} onCompleted={setMastery} />
            </div>
          </section>

          <div className={styles.stack}>
            <aside className={styles.panel} aria-labelledby="quiz-result-title">
              <div className={styles.panelHeader}>
                <h2 id="quiz-result-title" className={styles.panelTitle}>ผลลัพธ์ความเข้าใจ</h2>
              </div>
              <div className={styles.panelPad}>
                {mastery == null ? (
                  <div className={styles.resultCard} data-testid="quiz-mastery-empty">
                    <p className={styles.resultEmpty}>ยังไม่มีผลลัพธ์ ทำแบบทดสอบให้เสร็จเพื่อดูระดับความเข้าใจ (Mastery) และค่าประเมินล่าสุด</p>
                  </div>
                ) : (
                  <div className={styles.resultCard} data-testid="quiz-mastery">
                    <div className={styles.resultLabel}>Mastery</div>
                    <div className={styles.resultValue}>
                      {mastery.toFixed(1)}<span className={styles.resultUnit}>%</span>
                    </div>
                    <p className={styles.resultNote}>บันทึกความเข้าใจแล้ว ระบบจะใช้ผลนี้เพื่อแนะนำบทเรียนถัดไปให้เหมาะกับคุณ</p>
                  </div>
                )}
              </div>
            </aside>

            <div className={styles.panel}>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>ขั้นตอนถัดไป</h2>
              </div>
              <div className={styles.panelPad}>
                <div className={styles.note} style={{ marginBottom: 14 }}>
                  <span className={styles.noteTitle}>เคล็ดลับ</span>
                  ตอบตามความเข้าใจจริง ระบบจะปรับระดับความยากให้เหมาะกับคุณโดยอัตโนมัติ
                </div>
                <div className={styles.linkList}>
                  <Link className={styles.navLink} href="/library">
                    <span>กลับไปคลังของฉัน</span>
                    <span className={styles.navLinkArrow} aria-hidden="true">→</span>
                  </Link>
                  <Link className={styles.navLink} href={`/player/${lessonId}`}>
                    <span>เล่นบทเรียนนี้ต่อ</span>
                    <span className={styles.navLinkArrow} aria-hidden="true">→</span>
                  </Link>
                  <Link className={styles.navLink} href="/support">
                    <span>ติดต่อช่วยเหลือ</span>
                    <span className={styles.navLinkArrow} aria-hidden="true">→</span>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

export default QuizPageClient;
