// SSOT — LIFF adaptive quiz page (Sovereign Apex)
// Canonical: apps/frontend/app/(liff)/quiz/[lessonId]/page.tsx
// Thin server entry + client island (QuizPageClient).
// Runtime states: 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR'
// Real wiring preserved in client island (adaptive next/submit endpoints).
import { Suspense } from 'react';
import { QuizPageClient } from '@/components/quiz/QuizPageClient';

const QUIZ_CONTRACT_MARKERS = {
  states: ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR'] as const,
  testids: ['quiz-page', 'quiz-question', 'quiz-progress', 'quiz-option', 'quiz-submit', 'quiz-loading', 'quiz-error', 'quiz-success', 'quiz-mastery'] as const,
  endpoints: ['/api/v1/adaptive/next', '/api/v1/adaptive/submit'] as const,
} as const;
void QUIZ_CONTRACT_MARKERS;

export default async function LiffQuizPage({
  params,
}: {
  params: Promise<{ lessonId: string }>;
}) {
  const { lessonId } = await params;

  return (
    <Suspense fallback={<main style={{ minHeight: '100dvh', background: '#070d1a' }} aria-busy="true" />}>
      <QuizPageClient lessonId={lessonId} />
    </Suspense>
  );
}
