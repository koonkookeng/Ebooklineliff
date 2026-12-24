/**
 * SSOT Phase 166 — Sovereign Apex /quiz/[lessonId] contracts.
 * Run: npx tsx scripts/test-phase166-quiz-contracts.ts
 * Covers: thin server page mounts client island, quiz/question/progress/submit markers,
 * 3 breakpoints in CSS, 5 states, real adaptive data wiring, token-only styling,
 * no Tailwind/icon libs, zero new deps.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

let passed = 0;
function ok(label: string): void {
  passed++;
  console.log(`  ✓ ${label}`);
}

const PAGE = 'apps/frontend/app/(liff)/quiz/[lessonId]/page.tsx';
const CLIENT = 'apps/frontend/components/quiz/QuizPageClient.tsx';
const RUNNER = 'apps/frontend/components/quiz/AdaptiveQuizRunner.tsx';
const CSS = 'apps/frontend/components/quiz/quiz.module.css';
const HOOK = 'apps/frontend/hooks/useAdaptiveQuiz.ts';
const API = 'apps/frontend/lib/adaptive/adaptive-client.ts';

function main(): void {
  // 1. Files exist
  {
    for (const f of [PAGE, CLIENT, RUNNER, CSS, HOOK, API]) assert.ok(existsSync(f), `missing ${f}`);
    ok('quiz page, client island, runner, CSS, hook, and adaptive client exist');
  }

  // 2. Page is a thin server entry mounting the component
  {
    const page = readFileSync(PAGE, 'utf8');
    assert.ok(page.includes("import { QuizPageClient }") || page.includes("import QuizPageClient"), 'page imports QuizPageClient');
    assert.ok(page.includes('<QuizPageClient'), 'page mounts QuizPageClient');
    assert.ok(page.includes('lessonId={lessonId}'), 'page passes lessonId to client island');
    assert.ok(!page.includes("'use client'"), 'page is a server entry (no use client)');
    assert.ok(!page.includes('useState'), 'page has no client state');
    assert.ok(!page.includes('useAdaptiveQuiz'), 'page does not call hook directly');
    assert.ok(!page.includes('adaptiveApi'), 'page does not fetch directly');
    assert.ok(page.includes('Suspense'), 'page uses Suspense fallback');
    ok('page.tsx is a thin server entry that mounts QuizPageClient');
  }

  // 3. Real data wiring preserved
  {
    const runner = readFileSync(RUNNER, 'utf8');
    const hook = readFileSync(HOOK, 'utf8');
    const api = readFileSync(API, 'utf8');
    assert.ok(runner.includes("'use client'"), 'runner is client component');
    assert.ok(runner.includes("useAdaptiveQuiz"), 'runner uses useAdaptiveQuiz hook');
    assert.ok(runner.includes("onCompleted?.(completed.mastery)"), 'runner reports mastery via callback');
    assert.ok(runner.includes('submit(answer)'), 'runner submits selected answer');
    assert.ok(runner.includes('retry'), 'runner exposes retry');
    assert.ok(hook.includes("adaptiveApi().next(lessonId)"), 'hook loads next question from real API');
    assert.ok(hook.includes('adaptiveApi().submit'), 'hook submits answer to real API');
    assert.ok(hook.includes('responseTimeMs'), 'hook measures response time');
    assert.ok(api.includes('/api/v1/adaptive/next'), 'adaptive client calls /api/v1/adaptive/next');
    assert.ok(api.includes('/api/v1/adaptive/submit'), 'adaptive client calls /api/v1/adaptive/submit');
    assert.ok(api.includes("fetch("), 'adaptive client uses fetch transport');
    ok('real adaptive wiring preserved (hook + adaptiveApi + next/submit endpoints)');
  }

  // 4. Five states handled
  {
    const runner = readFileSync(RUNNER, 'utf8');
    for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR']) {
      assert.ok(runner.includes(state), `state ${state} present in runner`);
    }
    assert.ok(runner.includes("data-ui-state={status}"), 'loading state exposes data-ui-state');
    assert.ok(runner.includes('data-ui-state="SUCCESS"'), 'success state marked');
    assert.ok(runner.includes('data-ui-state="ERROR"'), 'error state marked');
    assert.ok(runner.includes("data-ui-state={status === 'IDLE' ? 'IDLE' : 'LOADING'}"), 'question view exposes IDLE/LOADING state');
    assert.ok(runner.includes('กำลังเชื่อมต่อระบบแบบทดสอบ'), 'LIFF_INIT copy present');
    assert.ok(runner.includes('AI กำลังเลือกข้อสอบที่เหมาะกับคุณ'), 'loading copy present');
    assert.ok(runner.includes('การประเมินเสร็จสมบูรณ์'), 'success copy present');
    assert.ok(runner.includes('โหลดแบบทดสอบไม่สำเร็จ'), 'error copy present');
    assert.ok(runner.includes('ลองใหม่'), 'retry action present');
    ok('5 mandatory states (LIFF_INIT/IDLE/LOADING/SUCCESS/ERROR) handled');
  }

  // 5. Quiz/question/progress/submit markers
  {
    const runner = readFileSync(RUNNER, 'utf8');
    const client = readFileSync(CLIENT, 'utf8');
    assert.ok(runner.includes('data-testid="quiz-question"'), 'question marker present');
    assert.ok(runner.includes('data-testid="quiz-progress"'), 'progress marker present');
    assert.ok(runner.includes('data-testid="quiz-option"'), 'option marker present');
    assert.ok(runner.includes('data-testid="quiz-submit"'), 'submit marker present');
    assert.ok(runner.includes('data-testid="quiz-loading"'), 'loading marker present');
    assert.ok(runner.includes('data-testid="quiz-error"'), 'error marker present');
    assert.ok(runner.includes('data-testid="quiz-success"'), 'success marker present');
    assert.ok(client.includes('data-testid="quiz-page"'), 'page marker present');
    assert.ok(client.includes('data-testid="quiz-mastery-empty"'), 'mastery empty marker present');
    assert.ok(client.includes('data-testid="quiz-mastery"'), 'mastery result marker present');
    assert.ok(runner.includes('ส่งคำตอบ'), 'submit CTA present');
    assert.ok(runner.includes('role="radiogroup"'), 'options grouped as radiogroup');
    assert.ok(runner.includes('aria-pressed={isSelected}'), 'option selected state exposed');
    ok('quiz/question/progress/submit markers and mastery UI present');
  }

  // 6. Accessibility and landmarks
  {
    const client = readFileSync(CLIENT, 'utf8');
    const runner = readFileSync(RUNNER, 'utf8');
    assert.equal((client.match(/<h1[\s>]/g) ?? []).length, 1, 'exactly one h1');
    assert.ok(client.includes('<main'), 'main landmark present');
    assert.ok(client.includes('aria-label="เส้นทางนำทาง"'), 'breadcrumb nav labeled');
    assert.ok(runner.includes('role="status"'), 'success announced as status');
    assert.ok(runner.includes('role="alert"'), 'error announced as alert');
    assert.ok(client.includes('href={`/player/${lessonId}`}'), 'back-to-lesson link wired');
    assert.ok(client.includes('href="/library"'), 'library link wired');
    assert.ok(client.includes('href="/support"'), 'support link wired');
    ok('a11y: one h1, main landmark, labels, status/alert, real route links');
  }

  // 7. CSS: 3 breakpoints + safe-area + token styling
  {
    const css = readFileSync(CSS, 'utf8');
    assert.ok(css.includes('@media (max-width: 1440px)'), '1440 breakpoint present');
    assert.ok(css.includes('@media (max-width: 1024px)'), '1024 breakpoint present');
    assert.ok(css.includes('@media (max-width: 390px)'), '390 breakpoint present');
    assert.ok(css.includes('env(safe-area-inset-bottom'), 'safe-area inset present');
    assert.ok(css.includes('var(--primary-color'), 'uses --primary-color token');
    assert.ok(css.includes('var(--accent-color'), 'uses --accent-color token');
    assert.ok(css.includes('var(--font-tenant'), 'uses --font-tenant token');
    assert.ok(css.includes('min-height: 44px'), '44px touch targets present');
    assert.ok(css.includes('min-height: 100dvh'), 'mobile-safe viewport height used');
    assert.ok(css.includes('.questionText'), 'question style present');
    assert.ok(css.includes('.progressRow'), 'progress style present');
    assert.ok(css.includes('.optionBtn'), 'option style present');
    ok('CSS has 3 breakpoints (1440/1024/390), safe-area, tokens, 44px targets');
  }

  // 8. No Tailwind / no icon libs / no new deps in source
  {
    const files = [PAGE, CLIENT, RUNNER, CSS];
    for (const f of files) {
      const src = readFileSync(f, 'utf8');
      assert.ok(!src.includes('tailwind'), `${f} must not mention tailwind`);
      assert.ok(!src.includes('className="flex '), `${f} must not use Tailwind utility classes`);
      assert.ok(!src.includes('lucide-react'), `${f} must not import lucide-react`);
      assert.ok(!src.includes('@heroicons'), `${f} must not import heroicons`);
      assert.ok(!src.includes('react-icons'), `${f} must not import react-icons`);
    }
    // zero new deps: only local/react/next imports
    const runner = readFileSync(RUNNER, 'utf8');
    const client = readFileSync(CLIENT, 'utf8');
    for (const src of [runner, client]) {
      const imports = [...src.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
      for (const imp of imports) {
        const allowed =
          imp.startsWith('react') ||
          imp.startsWith('next/') ||
          imp.startsWith('@/') ||
          imp.startsWith('.') ||
          imp.startsWith('../../');
        assert.ok(allowed, `unexpected import (possible new dep): ${imp}`);
      }
    }
    ok('no Tailwind/icon libs and no new dependency imports');
  }

  console.log(`\nPassed: ${passed}`);
}

main();
