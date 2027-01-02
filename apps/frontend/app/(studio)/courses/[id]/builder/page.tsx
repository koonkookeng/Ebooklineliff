// SSOT Phase 078 Task 5 — Course builder workspace page
// Canonical: apps/frontend/app/(studio)/courses/[id]/builder/page.tsx
'use client';

import React, { Suspense, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useCourseStudio } from '../../../../../hooks/useCourseStudio';
import { CurriculumBuilder } from '../../../../../components/studio/curriculum-builder';
import { HlsUploader } from '../../../../../components/studio/hls-uploader';
import { QuizBuilder } from '../../../../../components/studio/quiz-builder';
import { SplitScreenGradingAnnotator } from '../../../../../presentation/creator-shell/SplitScreenAnnotator';
import { SovereignFrame } from '../../../../../components/dashboard/SovereignFrame';
import s from '../../../../../components/dashboard/dashboard.module.css';

function BuilderInner() {
  const params = useParams<{ id: string }>();
  const query = useSearchParams();
  const slug = query.get('tenant') ?? 'default';
  const { status, error, sections, retry } = useCourseStudio(slug, params.id);
  const [lessonId, setLessonId] = useState('');

  return (
    <SovereignFrame
      kicker="Course Studio"
      title="Course Builder"
      subtitle={`จัดการโครงสร้างบทเรียน อัปโหลดวิดีโอ HLS และสร้างแบบทดสอบสำหรับคอร์ส ${params.id}`}
    >
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <a className={s.bannerRetry} href="/merchant/products">← กลับรายการสินค้า</a>
        <a className={s.bannerRetry} href="/builder">Universal Builder</a>
        <span className={s.hint}>Tenant: <span className={s.mono}>{slug}</span> · Course: <span className={s.mono}>{params.id}</span></span>
      </div>
      {(status === 'STUDIO_INIT' || status === 'IDLE') && (
        <div className={s.panel}><div className={s.panelBody}><p className={s.hint}>กำลังโหลดโครงสร้างคอร์ส…</p></div></div>
      )}
      {status === 'ERROR' && (
        <div className={s.messageError} role="alert">
          โหลดไม่สำเร็จ: {error}{' '}
          <button type="button" className={s.bannerRetry} onClick={retry} style={{ marginLeft: 8 }}>ลองใหม่</button>
        </div>
      )}
      {status !== 'STUDIO_INIT' && status !== 'IDLE' && status !== 'ERROR' && (
        <>
          <section className={s.panel}>
            <div className={s.panelHeader}>
              <div>
                <h2 className={s.panelTitle}>โครงสร้างหลักสูตร</h2>
                <p className={s.panelSub}>จัดลำดับ section และ lesson</p>
              </div>
            </div>
            <div className={s.panelBody}>
              <CurriculumBuilder slug={slug} courseId={params.id} initial={sections} />
            </div>
          </section>

          <section className={s.panel}>
            <div className={s.panelHeader}>
              <div>
                <h2 className={s.panelTitle}>อัปโหลดวิดีโอ HLS</h2>
                <p className={s.panelSub}>ระบุ Lesson ID แล้วอัปโหลดไฟล์</p>
              </div>
            </div>
            <div className={s.panelBody}>
              <div className={s.form} style={{ maxWidth: 520 }}>
                <label className={s.field}>
                  <span className={s.label}>Lesson ID</span>
                  <input className={s.input} placeholder="lesson-id" value={lessonId} onChange={(e) => setLessonId(e.target.value)} />
                </label>
              </div>
              <div style={{ marginTop: 14 }}>
                {lessonId ? <HlsUploader slug={slug} lessonId={lessonId} /> : <p className={s.hint}>กรอก Lesson ID เพื่อเปิดเครื่องมืออัปโหลด</p>}
              </div>
            </div>
          </section>

          <section className={s.panel}>
            <div className={s.panelHeader}>
              <div>
                <h2 className={s.panelTitle}>Quiz Builder</h2>
                <p className={s.panelSub}>สร้างแบบทดสอบสำหรับ lesson ที่เลือก</p>
              </div>
            </div>
            <div className={s.panelBody}>
              {lessonId ? <QuizBuilder slug={slug} lessonId={lessonId} /> : <p className={s.hint}>กรอก Lesson ID เพื่อสร้างข้อสอบ</p>}
            </div>
          </section>

          <section className={s.panel}>
            <div className={s.panelHeader}>
              <div>
                <h2 className={s.panelTitle}>Split-Screen Grading Annotator</h2>
                <p className={s.panelSub}>ตรวจงานผู้เรียนพร้อม Rubric และ Append-Only Comments (PDPA Masked)</p>
              </div>
            </div>
            <div className={s.panelBody}>
              <SplitScreenGradingAnnotator submissionId={`${params.id}-submission`} />
            </div>
          </section>
        </>
      )}
    </SovereignFrame>
  );
}

export default function CourseBuilderPage() {
  return (
    <Suspense fallback={null}>
      <BuilderInner />
    </Suspense>
  );
}
