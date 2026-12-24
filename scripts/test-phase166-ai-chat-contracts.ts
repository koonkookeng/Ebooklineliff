/**
 * Phase 166 — /ai-chat/[productId] (group 4) Sovereign Apex contracts.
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

console.log('Phase 166 — /ai-chat/[productId] contracts\n');

const page = read('apps/frontend/app/(liff)/ai-chat/[productId]/page.tsx');
const view = read('apps/frontend/components/ai/AiChatPageView.tsx');
const css = read('apps/frontend/components/ai/ai-chat-page.module.css');
const hook = read('apps/frontend/hooks/useAiCompanion.ts');
const aiClient = read('apps/frontend/lib/ai/ai-client.ts');
const pkg = JSON.parse(read('apps/frontend/package.json')) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};
const rootPkg = JSON.parse(read('package.json')) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

console.log('[mount] page mounts component');
ok('mount', 'page is a thin server entry (no use client)', !/^['"]use client['"]/m.test(page));
ok('mount', 'page imports AiChatPageView', page.includes("import AiChatPageView from '../../../../components/ai/AiChatPageView'"));
ok('mount', 'page renders <AiChatPageView />', page.includes('<AiChatPageView />'));
ok('mount', 'page wraps in Suspense', page.includes('<Suspense') && page.includes('</Suspense>'));
ok('mount', 'Suspense fallback has aria-busy', page.includes('aria-busy="true"'));
ok('mount', 'fallback uses Deep Navy Slate background', page.includes("#070d1a"));
ok('mount', 'view is a client component', /^['"]use client['"]/m.test(view));
ok('mount', 'view exports default AiChatPageView', /export\s+default\s+function\s+AiChatPageView/.test(view));

console.log('\n[data wiring] real backend wiring preserved');
ok('data', 'view imports useAiCompanion hook', view.includes("import { useAiCompanion } from '../../hooks/useAiCompanion'"));
ok('data', 'view reads productId from route params', view.includes('useParams') && view.includes('productId'));
ok('data', 'view reads page from search params', view.includes('useSearchParams') && view.includes("search.get('page')"));
ok('data', 'view passes productId and currentPage to useAiCompanion', view.includes('useAiCompanion(productId, currentPage)'));
ok('data', 'view destructures real hook state/actions', ['status', 'error', 'messages', 'citations', 'warmed', 'ask', 'retry'].every((k) => view.includes(k)));
ok('data', 'view calls warmed() on mount', view.includes('warmed();') && view.includes('}, [warmed])'));
ok('data', 'view submits through ask()', view.includes('await ask(value)') || view.includes('await ask(text)'));
ok('data', 'retry action wired', view.includes('onClick={retry}'));
ok('data', 'hook uses real ai client (no fake data)', hook.includes("import { aiClient") && hook.includes("from '../lib/ai/ai-client'"));
ok('data', 'hook calls aiClient().chat', hook.includes('aiClient().chat('));
ok('data', 'hook uses SSE stream endpoint', hook.includes('/api/v1/ai/chat-stream'));
ok('data', 'ai client posts to real /api/v1/ai/chat', aiClient.includes("'/api/v1/ai/chat'") || aiClient.includes('"/api/v1/ai/chat"'));
ok('data', 'no mock/fake chat data in view', !/mockMessages|fakeMessages|dummyChat|sampleMessages/i.test(view));

console.log('\n[states] 5 mandatory UI states');
for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR'] as const) {
  ok('states', `state ${state} is represented`, view.includes(`'${state}'`) || view.includes(`"${state}"`) || view.includes(state));
}
ok('states', 'root main has data-ui-state bound to status', view.includes('data-ui-state={status}'));
ok('states', 'LIFF_INIT renders skeleton/loading context', view.includes("status === 'LIFF_INIT'") && view.includes('กำลังเตรียม'));
ok('states', 'LIFF_INIT branch disables input/send', view.includes('disabled={isLiffInit}') || view.includes('disabled={isLoading || isLiffInit}'));
ok('states', 'LOADING state shown (spinner/searching)', view.includes('กำลังค้นหา Vector RAG') && view.includes('aria-busy={isLoading || isLiffInit}'));
ok('states', 'ERROR state has alert role', view.includes('role="alert"') && view.includes('data-ai-error="true"'));
ok('states', 'ERROR state shows retry button', view.includes('ลองใหม่') && view.includes('data-ai-retry="true"'));
ok('states', 'ERROR state links to support', view.includes('href="/support"'));
ok('states', 'empty/IDLE-ready state rendered', view.includes('data-ai-empty="true"') && view.includes('เริ่มถามจากสิ่งที่กำลังเรียนอยู่'));
ok('states', 'SUCCESS/answer messages rendered from hook messages', view.includes('messages.map') && view.includes('data-ai-message'));

console.log('\n[markers] chat/input/history/send markers');
ok('markers', 'chat history marker present', view.includes('data-ai-history="true"'));
ok('markers', 'composer marker present', view.includes('data-ai-composer="true"'));
ok('markers', 'input marker present', view.includes('data-ai-input="true"'));
ok('markers', 'send marker present', view.includes('data-ai-send="true"'));
ok('markers', 'quick prompt markers present', view.includes('data-ai-quick-prompt="true"'));
ok('markers', 'context marker present', view.includes('data-ai-context="true"'));
ok('markers', 'citations marker present', view.includes('data-ai-citations="true"'));
ok('markers', 'status marker present', view.includes('data-ai-status={status}'));
ok('markers', 'input has Thai placeholder', view.includes('placeholder="ถาม AI เกี่ยวกับเนื้อหานี้..."'));
ok('markers', 'input has maxLength 1000 (matches hook/client constraint)', view.includes('maxLength={1000}'));
ok('markers', 'send button has aria-label', view.includes('aria-label="ส่งคำถาม"'));
ok('markers', 'Enter submits question', view.includes("e.key === 'Enter'") && view.includes('submit(draft)'));

console.log('\n[layout/a11y] structure and accessibility');
ok('a11y', 'one h1 on page', (view.match(/<h1[\s>]/g) ?? []).length === 1);
ok('a11y', 'h1 contains Thai title', view.includes('AI ผู้ช่วยเรียนรู้'));
ok('a11y', 'main landmark present', view.includes('<main'));
ok('a11y', 'breadcrumb nav has aria-label', view.includes('aria-label="เส้นทางนำทาง"'));
ok('a11y', 'chat section has aria-label', view.includes('aria-label="พื้นที่สนทนากับ AI"'));
ok('a11y', 'history region is aria-live polite', view.includes('aria-live="polite"'));
ok('a11y', 'input has label/aria-label', view.includes('htmlFor="ai-chat-input"') && view.includes('aria-label="ถาม AI เกี่ยวกับเนื้อหานี้"'));
ok('a11y', 'Thai learning copy present', ['บริบทการเรียน', 'คำถามแนะนำ', 'วิธีถามให้ได้คำตอบดี', 'ทางลัด'].every((t) => view.includes(t)));
ok('a11y', 'links to real routes only', ['/library', '/orders', '/support'].every((href) => view.includes(`href="${href}"`)) && view.includes('href={backToReaderHref}'));
ok('a11y', 'reader back link uses real product route', view.includes('`/reader/${productId}'));
ok('a11y', 'no unknown/fake routes', !/href="\/ai-chat\/history"|href="\/chat"|href="\/inbox"/.test(view));
ok('a11y', 'inline SVG only (no icon lib imports)', !/lucide-react|@heroicons|react-icons|@mui\/icons/.test(view));

console.log('\n[css] Sovereign Apex tokens and responsive breakpoints');
ok('css', 'uses var(--primary-color)', css.includes('var(--primary-color'));
ok('css', 'uses var(--accent-color)', css.includes('var(--accent-color'));
ok('css', 'uses var(--font-tenant)', css.includes('var(--font-tenant'));
ok('css', 'Deep Navy Slate background token #070d1a', css.includes('#070d1a'));
ok('css', 'emerald palette token present', css.includes('#10b981'));
ok('css', 'gold palette token present', css.includes('#f5c451'));
ok('css', 'mobile breakpoint 700px present', /@media\s*\(max-width:\s*700px\)/.test(css));
ok('css', 'tablet breakpoint 1100px present', /@media\s*\(max-width:\s*1100px\)/.test(css));
ok('css', 'desktop breakpoint 1440px present', /@media\s*\(min-width:\s*1440px\)/.test(css));
ok('css', 'safe-area inset on mobile present', css.includes('env(safe-area-inset-bottom'));
ok('css', '44px minimum touch targets present', css.includes('min-height: 44px'));
ok('css', 'no Tailwind @apply/directive', !/@apply|@tailwind/.test(css));
ok('css', 'no Tailwind utility class strings in view', !/className="[^"]*(?:\bflex\b|\bgrid-cols|\bbg-slate|\btext-white\b|\bpx-4\b|\bpy-2\b)/.test(view));

console.log('\n[deps] zero new dependencies');
const allDeps = {
  ...(pkg.dependencies ?? {}),
  ...(pkg.devDependencies ?? {}),
  ...(rootPkg.dependencies ?? {}),
  ...(rootPkg.devDependencies ?? {}),
};
ok('deps', 'no tailwind dependency', !Object.keys(allDeps).some((d) => d.includes('tailwind')));
ok('deps', 'no icon library dependency added', !Object.keys(allDeps).some((d) => ['lucide-react', '@heroicons/react', 'react-icons', '@mui/icons-material'].includes(d)));
ok('deps', 'no chat/ui kit dependency added', !Object.keys(allDeps).some((d) => ['stream-chat', '@chatscope/chat-ui-kit-react', 'react-chatbot-kit'].includes(d)));

console.log('\nAll Phase 166 /ai-chat contracts passed.');
