// SSOT Phase 093 §6.2 — Adaptive quiz runner (dep-free, LIFF-first)
// Canonical: apps/frontend/components/quiz/AdaptiveQuizRunner.tsx
// - RISK_CALL: no shadcn (spec asks it) — native buttons keep LIFF RAM
//   <30MB (Gate 5). Single-question viewport (no list virtualization
//   needed); mastery readout on completion.
// - Zero-dep (React only). Real wiring: useAdaptiveQuiz -> /api/v1/adaptive/*
'use client';

import React, { useEffect, useState } from 'react';
import { useAdaptiveQuiz } from '../../hooks/useAdaptiveQuiz';
import styles from './quiz.module.css';

export function AdaptiveQuizRunner(props: { lessonId: string; onCompleted?: (mastery: number) => void }) {
  const { lessonId, onCompleted } = props;
  const { status, error, question, completed, submit, retry } = useAdaptiveQuiz(lessonId);
  const [selected, setSelected] = useState<string | null>(null);

  // Fire completion callback from state (not post-await closure — React
  // state updates are async, so `completed` read after `await submit()`
  // would still hold the pre-submit value and the callback never fires).
  useEffect(() => {
    if (completed) onCompleted?.(completed.mastery);
  }, [completed, onCompleted]);

  async function onSubmit() {
    if (!selected) return;
    const answer = selected;
    setSelected(null);
    await submit(answer);
  }

  if (status === 'LIFF_INIT' || (status === 'LOADING' && !question && !completed)) {
    return (
      <div className={styles.loadingWrap} aria-busy="true" data-ui-state={status} data-testid="quiz-loading">
        <div className={styles.progressRow}>
          <span className={styles.metaPill}><span className={styles.metaDot} aria-hidden="true" />กำลังเตรียมแบบทดสอบ</span>
        </div>
        <div className={`${styles.skeleton} ${styles.skeletonLineLg}`} />
        <div className={`${styles.skeleton} ${styles.skeletonLine}`} style={{ width: '92%' }} />
        <div className={`${styles.skeleton} ${styles.skeletonLine}`} style={{ width: '68%', marginBottom: 20 }} />
        <div className={`${styles.skeleton} ${styles.skeletonOption}`} />
        <div className={`${styles.skeleton} ${styles.skeletonOption}`} />
        <div className={`${styles.skeleton} ${styles.skeletonOption}`} />
        <div className={`${styles.skeleton} ${styles.skeletonOption}`} />
        <p className={styles.stateText} style={{ marginTop: 16, textAlign: 'left', marginLeft: 0 }}>
          {status === 'LIFF_INIT' ? 'กำลังเชื่อมต่อระบบแบบทดสอบ…' : 'AI กำลังเลือกข้อสอบที่เหมาะกับคุณ…'}
        </p>
      </div>
    );
  }

  if (status === 'SUCCESS' && completed) {
    return (
      <div className={styles.stateBox} data-ui-state="SUCCESS" data-testid="quiz-success">
        <div className={`${styles.stateIcon} ${styles.stateIconEmerald}`} aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 11l2 2 4-4" />
            <path d="M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z" />
          </svg>
        </div>
        <h3 className={styles.stateTitle}>การประเมินเสร็จสมบูรณ์</h3>
        <p className={styles.stateText} role="status">
          ระบบบันทึกระดับความเข้าใจของคุณแล้ว: {completed.mastery.toFixed(1)}% (ค่า θ {completed.theta.toFixed(2)})
        </p>
        <div className={styles.stateActions}>
          <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={retry} data-testid="quiz-retry">
            ทำแบบทดสอบอีกครั้ง
          </button>
        </div>
      </div>
    );
  }

  if (status === 'ERROR' || !question) {
    return (
      <div className={styles.stateBox} data-ui-state="ERROR" data-testid="quiz-error">
        <div className={`${styles.stateIcon} ${styles.stateIconDanger}`} aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="8" />
            <path d="M12 8v4" />
            <path d="M12 15h.01" />
          </svg>
        </div>
        <h3 className={styles.stateTitle}>โหลดแบบทดสอบไม่สำเร็จ</h3>
        <p className={styles.stateText} role="alert">{error ?? 'ไม่พบคำถามในขณะนี้ กรุณาลองใหม่อีกครั้ง'}</p>
        <div className={styles.stateActions}>
          <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={retry} data-testid="quiz-retry">
            ลองใหม่
          </button>
        </div>
      </div>
    );
  }

  const isSubmitting = status === 'LOADING';

  return (
    <div data-ui-state={status === 'IDLE' ? 'IDLE' : 'LOADING'} data-testid="quiz-question">
      <div className={styles.progressRow} aria-label="ความคืบหน้าแบบทดสอบ">
        <span className={styles.metaPill} data-testid="quiz-progress">
          <span className={styles.metaDot} aria-hidden="true" />
          <strong>กำลังประเมิน</strong>
          <span>ปรับระดับตามคำตอบ</span>
        </span>
        <span className={styles.metaPill}>
          ค่า θ <strong>{question.currentTheta.toFixed(2)}</strong>
        </span>
        <span className={styles.metaPill}>
          เข้าใจโดยประมาณ <strong>{question.estimatedMasteryPercent.toFixed(1)}%</strong>
        </span>
      </div>

      <div className={styles.questionBlock}>
        <div className={styles.questionLabel}>คำถาม</div>
        <h2 className={styles.questionText}>{question.questionText}</h2>
      </div>

      <div className={styles.options} role="radiogroup" aria-label="ตัวเลือกคำตอบ">
        {question.options.map((opt, index) => {
          const isSelected = selected === opt.id;
          const letter = String.fromCharCode(65 + index);
          return (
            <button
              key={opt.id}
              type="button"
              className={`${styles.optionBtn} ${isSelected ? styles.optionBtnSelected : ''}`}
              onClick={() => setSelected(opt.id)}
              aria-pressed={isSelected}
              data-testid="quiz-option"
              disabled={isSubmitting}
            >
              <span className={styles.optionIndex} aria-hidden="true">{letter}</span>
              <span className={styles.optionText}>{opt.text}</span>
            </button>
          );
        })}
      </div>

      <div className={styles.submitRow}>
        <p className={styles.submitHint}>
          {isSubmitting ? 'AI กำลังประมวลผลคำตอบและเลือกข้อถัดไป…' : 'เลือกคำตอบที่ตรงที่สุด แล้วกดส่งคำตอบ'}
        </p>
        <button
          type="button"
          className={`${styles.btn} ${styles.btnPrimary}`}
          onClick={() => void onSubmit()}
          disabled={!selected || isSubmitting}
          data-testid="quiz-submit"
        >
          {isSubmitting ? 'กำลังประมวลผล AI...' : 'ส่งคำตอบ'}
        </button>
      </div>
    </div>
  );
}

export default AdaptiveQuizRunner;
