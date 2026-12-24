/**
 * Phase 166 — /course/[courseId]/lesson/[lessonId] (group 4) Sovereign Apex contracts.
 * Zero deps. node:assert/strict. ok() groups.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

function read(rel: string): string {
  return fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
}

function ok(group: string, name: string, cond: boolean, detail?: string): void {
  assert.ok(cond, `[${group}] ${name}${detail ? ` — ${detail}` : ''}`);
  console.log(`  ✓ ${name}`);
}

console.log('Phase 166 — /course/[courseId]/lesson/[lessonId] contracts\n');

const page = read('apps/frontend/app/(liff)/course/[courseId]/lesson/[lessonId]/page.tsx');
const client = read('apps/frontend/components/learning/CourseLessonClient.tsx');
const css = read('apps/frontend/components/learning/course-lesson.module.css');
const pkg = JSON.parse(read('apps/frontend/package.json')) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

console.log('[mount] page mounts component');
ok('mount', 'page is a thin server entry (no use client)', !/^['"]use client['"]/m.test(page));
ok('mount', 'page imports CourseLessonClient', page.includes("import { CourseLessonClient } from '../../../../../../components/learning/CourseLessonClient'"));
ok('mount', 'page renders <CourseLessonClient />', page.includes('<CourseLessonClient'));
ok('mount', 'page passes courseId and lessonId props', page.includes('courseId={courseId}') && page.includes('lessonId={lessonId}'));
ok('mount', 'page wraps in Suspense', page.includes('<Suspense') && page.includes('</Suspense>'));
ok('mount', 'Suspense fallback has aria-busy', page.includes('aria-busy="true"'));
ok('mount', 'Suspense fallback uses LIFF_INIT marker', page.includes('data-ui-state="LIFF_INIT"'));
ok('mount', 'client is a client component', /^['"]use client['"]/m.test(client));
ok('mount', 'client exports CourseLessonClient', /export\s+function\s+CourseLessonClient/.test(client));

console.log('\n[data wiring] real backend wiring preserved');
ok('data', 'imports fetchLessonState', client.includes('fetchLessonState') && client.includes('lesson-stream-client'));
ok('data', 'imports reportLessonHeartbeat', client.includes('reportLessonHeartbeat'));
ok('data', 'imports fetchScrubbingManifest', client.includes('fetchScrubbingManifest') && client.includes('scrubbing-client'));
ok('data', 'imports fetchCheckpoints', client.includes('fetchCheckpoints') && client.includes('quiz-client'));
ok('data', 'imports useReadWatchTracker', client.includes('useReadWatchTracker') && client.includes('useReadWatchTracker'));
ok('data', 'calls fetchLessonState(lessonId)', client.includes('fetchLessonState(lessonId)'));
ok('data', 'calls fetchCheckpoints(lessonId)', client.includes('fetchCheckpoints(lessonId)'));
ok('data', 'calls fetchScrubbingManifest(lessonId)', client.includes('fetchScrubbingManifest(lessonId)'));
ok('data', 'reports heartbeat with lessonId/watchedSec/durationSec/isCompleted', client.includes('reportLessonHeartbeat({ lessonId: payload.lessonId, watchedSec, durationSec: payload.durationSec, isCompleted })'));
ok('data', 'tracks video pulse', client.includes('trackVideoPulse(watchedSec, payload.durationSec)'));
ok('data', 'reads accent color from query param', client.includes("params.get('color')"));
ok('data', 'no fake/mock payload data', !/const\s+payload\s*=\s*\{/.test(client) && !/mockLesson|fakeLesson|dummyPayload/i.test(client));

console.log('\n[player/progress markers] lesson player, scrubber, notes, progress');
ok('player', 'renders HlsVideoPlayer', client.includes('<HlsVideoPlayer'));
ok('player', 'passes masterManifestUrl from payload', client.includes('masterManifestUrl={payload.hlsManifestUrl}'));
ok('player', 'passes securityToken from payload', client.includes('securityToken={payload.signedEdgeToken}'));
ok('player', 'passes onProgressSync handler', client.includes('onProgressSync={handleProgress}'));
ok('player', 'passes initialTime from lastWatchedSec', client.includes('initialTime={payload.lastWatchedSec}'));
ok('player', 'passes durationSec', client.includes('durationSec={payload.durationSec}'));
ok('player', 'renders VideoScrubbingBar', client.includes('<VideoScrubbingBar'));
ok('player', 'scrub seek updates current time / video element', client.includes('video.currentTime') && client.includes('handleScrubSeek'));
ok('player', 'renders InVideoNoteEngine', client.includes('<InVideoNoteEngine'));
ok('player', 'note engine wired to lessonId + seek/pause/time callbacks', client.includes('lessonId={payload.lessonId}') && client.includes('getCurrentTimeSec={getNoteTime}') && client.includes('seekToSeconds={handleScrubSeek}') && client.includes('pauseVideo={pauseNoteVideo}'));
ok('player', 'quiz path preserved via HlsQuizPlayer', client.includes('<HlsQuizPlayer') && client.includes('quizzes={quizzes}'));
ok('player', 'quiz tokenized URL preserved', client.includes("token=${encodeURIComponent(payload.signedEdgeToken)}"));

console.log('\n[states] 5 mandatory UI states');
for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR'] as const) {
  ok('states', `state ${state} is represented`, client.includes(`'${state}'`) || client.includes(`"${state}"`));
}
ok('states', 'root main has data-ui-state', client.includes('data-ui-state={state}'));
ok('states', 'LIFF_INIT/LOADING renders loading UI', client.includes("state === 'LIFF_INIT'") && client.includes("state === 'LOADING'"));
ok('states', 'SUCCESS/IDLE treated as ready state', client.includes("state === 'SUCCESS' || state === 'IDLE'"));
ok('states', 'ERROR state has retry action', client.includes('ลองอีกครั้ง') && client.includes('setAttempt'));
ok('states', 'error alert role present', client.includes('role="alert"'));
ok('states', 'loading area is aria-busy', client.includes('aria-busy="true"'));

console.log('\n[layout/a11y] structure and accessibility');
ok('a11y', 'one h1 on page', (client.match(/<h1[\s>]/g) ?? []).length === 1);
ok('a11y', 'h1 contains Thai title', client.includes('บทเรียนคอร์ส'));
ok('a11y', 'main landmark present', client.includes('<main'));
ok('a11y', 'breadcrumb nav has aria-label', client.includes('aria-label="เส้นทางนำทาง"'));
ok('a11y', 'Thai learning copy present', ['กลับคลัง', 'ทำแบบทดสอบ', 'บันทึกความคืบหน้า', 'โน้ตระหว่างเรียน'].every((t) => client.includes(t)));
ok('a11y', 'links to real routes only', client.includes('href="/library"') && client.includes('href={`/quiz/${lessonId}`}'));
ok('a11y', 'no unknown/fake routes', !/href="\/course\/\[courseId\]"|href="\/courses\/"|href="\/lessons\/"/.test(client + page));

console.log('\n[css] Sovereign Apex tokens and responsive breakpoints');
ok('css', 'uses var(--primary-color)', css.includes('var(--primary-color'));
ok('css', 'uses var(--accent-color)', css.includes('var(--accent-color'));
ok('css', 'uses var(--font-tenant)', css.includes('var(--font-tenant'));
ok('css', 'Deep Navy Slate background token #070d1a', css.includes('#070d1a'));
ok('css', 'emerald palette token present', css.includes('#10b981'));
ok('css', 'gold palette token present', css.includes('#f5c451'));
ok('css', '1440 context present (max-width shell)', css.includes('max-width: 1440px'));
ok('css', 'breakpoint 1024 present', /@media\s*\(max-width:\s*1024px\)/.test(css));
ok('css', 'breakpoint 390 present', /@media\s*\(max-width:\s*390px\)/.test(css));
ok('css', 'safe-area inset present', css.includes('env(safe-area-inset-bottom'));
ok('css', '44px min touch target present', /min-height:\s*44px/.test(css));
ok('css', 'focus-visible styling present', css.includes(':focus-visible'));
ok('css', 'no Tailwind @apply', !/@apply\b/.test(css));

console.log('\n[constraints] no Tailwind / no icon libs / zero new deps');
const combined = page + '\n' + client;
ok('constraints', 'no Tailwind utility class patterns in page/client markup', !/\bclassName\s*=\s*"[^"]*(?:\bflex\b|\bgrid\b|px-|py-|text-sm|text-white|bg-black|rounded-xl|mt-|mb-|gap-|border-b-2|min-h-screen|sticky)/.test(combined));
ok('constraints', 'no lucide-react import', !combined.includes('lucide-react'));
ok('constraints', 'no react-icons import', !combined.includes('react-icons'));
ok('constraints', 'no @heroicons import', !combined.includes('@heroicons'));
ok('constraints', 'no font-awesome', !combined.includes('font-awesome') && !/fa-[a-z]/.test(combined));
ok('constraints', 'inline SVGs used in client', (client.match(/<svg\b/g) ?? []).length >= 2);
ok('constraints', 'no emoji icons in rendered markup', !/[🎬📚✅❌⚠️]/u.test(combined));

const depNames = Object.keys({ ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) });
ok('constraints', 'no tailwind dependency in frontend package', !depNames.some((d) => d.includes('tailwind')));
ok('constraints', 'no icon lib dependency in frontend package', !depNames.some((d) => /lucide|react-icons|heroicons|font-awesome|@fortawesome/.test(d)));
ok('constraints', 'no new lesson/player deps added', !depNames.some((d) => /plyr|videojs|mux-player|shaka|jwplayer/.test(d)));

console.log('\nAll Phase 166 /course/[courseId]/lesson/[lessonId] contracts passed.');
