// SSOT — /ai-chat/[productId] (Group 4: Learning / AI Companion)
// Thin server entry. Real chat wiring lives in AiChatPageView (useAiCompanion hook).

import React, { Suspense } from 'react';
import AiChatPageView from '../../../../components/ai/AiChatPageView';

export default function LiffAiChatPage() {
  return (
    <Suspense
      fallback={<main style={{ minHeight: '100dvh', background: '#070d1a' }} aria-busy="true" aria-label="กำลังโหลด AI ผู้ช่วย" />}
    >
      <AiChatPageView />
    </Suspense>
  );
}
