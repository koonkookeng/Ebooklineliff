// Canonical: apps/frontend/app/(liff)/course/[courseId]/lesson/[lessonId]/page.tsx
// Thin server entry — client island owns lesson player wiring (fetchLessonState,
// heartbeat, checkpoints/quiz, scrubbing, notes). Sovereign Apex UI.

import { Suspense } from 'react';
import { CourseLessonClient } from '../../../../../../components/learning/CourseLessonClient';

export default async function LiffLessonPage({
  params,
}: {
  params: Promise<{ courseId: string; lessonId: string }>;
}) {
  const { courseId, lessonId } = await params;

  return (
    <Suspense
      fallback={
        <main
          data-ui-state="LIFF_INIT"
          style={{ minHeight: '100dvh', background: '#070d1a', color: '#e8eef7' }}
          aria-busy="true"
          aria-label="กำลังโหลดบทเรียน"
        />
      }
    >
      <CourseLessonClient courseId={courseId} lessonId={lessonId} />
    </Suspense>
  );
}
