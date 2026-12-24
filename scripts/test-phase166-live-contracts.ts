import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

function read(rel: string): string {
  return fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
}

function ok(name: string, cond: boolean, detail?: string): void {
  assert.ok(cond, detail ? `${name}: ${detail}` : name);
  console.log(`  [ok] ${name}`);
}

function includesAll(haystack: string, needles: string[], label: string): void {
  for (const n of needles) {
    ok(`${label} contains ${n}`, haystack.includes(n));
  }
}

function main() {
  console.log('Phase 166 /live/[sessionId] contracts');

  const page = read('apps/frontend/app/(liff)/live/[sessionId]/page.tsx');
  const client = read('apps/frontend/components/live/LiveSessionPageClient.tsx');
  const css = read('apps/frontend/components/live/live.module.css');
  const overlay = read('apps/frontend/components/live/LiveInteractionOverlay.tsx');
  const player = read('apps/frontend/components/stream/LivePlayerWithVODFallback.tsx');
  const hook = read('apps/frontend/hooks/useLiveSession.ts');
  const pkg = JSON.parse(read('apps/frontend/package.json')) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };

  // 1) Thin server entry mounts client island
  ok('page is thin server entry (no use client)', !page.includes("'use client'") && !page.includes('"use client"'));
  ok('page imports LiveSessionPageClient', page.includes("LiveSessionPageClient"));
  ok('page renders LiveSessionPageClient', page.includes('<LiveSessionPageClient'));
  ok('page has Suspense fallback', page.includes('<Suspense') && page.includes('fallback='));
  ok('client is client island', client.includes("'use client'"));

  // 2) 5 states
  const states = ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR'];
  for (const s of states) {
    ok(`page marker includes state ${s}`, page.includes(`'${s}'`));
    ok(`client handles state ${s}`, client.includes(`'${s}'`) || client.includes(`"${s}"`) || client.includes(s));
  }
  ok('client exposes data-ui-state', client.includes('data-ui-state={uiState}') || client.includes('data-ui-state={state}') || client.includes('data-ui-state={'));
  ok('client renders state badge testid', client.includes('data-testid="live-state-badge"'));
  ok('useLiveSession exports 5-state model', hook.includes("'LIFF_INIT'") && hook.includes("'LOADING'") && hook.includes("'SUCCESS'") && hook.includes("'ERROR'"));

  // 3) Live/session/player/chat markers
  includesAll(page, [
    'live-session-page',
    'live-player-frame',
    'live-chat-panel',
    'live-state-badge',
  ], 'page markers');
  includesAll(client, [
    'data-testid="live-session-page"',
    'data-testid="live-player-frame"',
    'data-testid="live-chat-panel"',
    'data-testid="live-loading-message"',
    'data-testid="live-idle-state"',
    'data-testid="live-error-state"',
    'data-testid="live-success-state"',
    'data-testid="live-retry"',
    'data-testid="live-watermark-note"',
  ], 'client markers');
  ok('client has one h1', (client.match(/<h1\b/g) || []).length === 1);
  ok('client h1 is Thai live room title', client.includes('ห้องเรียน Live'));
  ok('client has main landmark', client.includes('<main'));
  ok('client renders LiveInteractionOverlay', client.includes('<LiveInteractionOverlay'));
  ok('client renders LivePlayerWithVODFallback', client.includes('<LivePlayerWithVODFallback'));
  ok('overlay keeps liveChatWindow windowing', overlay.includes('liveChatWindow'));
  ok('overlay keeps raiseHand action', overlay.includes('raiseHand'));
  ok('player keeps VOD fallback states', player.includes('PROCESSING_VOD') && player.includes('SUCCESS_VOD_READY') && player.includes('ERROR'));

  // 4) Real data wiring markers (no fake data)
  includesAll(client, [
    'useLiveSession(sessionId)',
    'useParams',
    'useSearchParams',
    "search.get('lessonId')",
    'retry',
    'access.playbackUrl',
    'access.playbackToken',
    'access.sessionId',
    'access.watermarkData.text',
    'lessonId={lessonId}',
    'sessionId={access.sessionId}',
    'token={access.playbackToken}',
  ], 'wiring');
  ok('client does not fake hardcoded stream URL', !client.includes('https://example.com/stream') && !client.includes('mockPlayback'));
  ok('client uses server-verified access gate', client.includes('showLive') && client.includes('access'));

  // 5) Responsive / breakpoints
  const breakpoints = css.match(/@media\s*\(max-width:\s*(1024px|700px|390px)\)/g) || [];
  ok('CSS has 3 breakpoints (1024/700/390)', breakpoints.length >= 3, `found ${breakpoints.length}`);
  ok('CSS includes 1024px breakpoint', css.includes('max-width: 1024px'));
  ok('CSS includes 700px breakpoint', css.includes('max-width: 700px'));
  ok('CSS includes 390px breakpoint', css.includes('max-width: 390px'));
  ok('CSS has safe-area inset', css.includes('env(safe-area-inset-bottom)'));
  ok('CSS has mobile action bar', css.includes('.mobileBar'));

  // 6) Token-only styling / no Tailwind / no icon libs
  const tokenNeedles = ['var(--primary-color', 'var(--accent-color', 'var(--font-tenant'];
  for (const t of tokenNeedles) {
    ok(`CSS uses token ${t}`, css.includes(t));
  }
  ok('no tailwind in client', !client.includes('className="tw-') && !client.includes('tailwind') && !client.includes('@apply'));
  ok('no tailwind in css', !css.includes('@apply') && !css.includes('tailwind'));
  ok('no icon library imports in client', !client.includes('lucide-react') && !client.includes('react-icons') && !client.includes('@heroicons') && !client.includes('fontawesome'));
  ok('uses inline SVG only', client.includes('<svg'));
  ok('touch targets >= 44px in CSS', css.includes('min-height: 44px'));

  // 7) Real existing route links only
  const hrefs = Array.from(client.matchAll(/href="([^"]+)"/g)).map((m) => m[1]);
  const allowed = new Set(['/library', '/catalog', '/support', '/orders']);
  for (const href of hrefs) {
    ok(`link is allowed real route: ${href}`, allowed.has(href), `unexpected href ${href}`);
  }
  ok('has link to /library', hrefs.includes('/library'));
  ok('has link to /catalog', hrefs.includes('/catalog'));
  ok('has link to /support', hrefs.includes('/support'));

  // 8) Zero new deps
  const allDeps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  const forbidden = ['tailwind', '@tailwind', 'lucide-react', 'react-icons', '@heroicons', 'framer-motion', 'styled-components', '@emotion'];
  for (const name of forbidden) {
    const hit = Object.keys(allDeps).find((k) => k === name || k.startsWith(name + '/'));
    ok(`no forbidden dep ${name}`, !hit, hit ? `found ${hit}` : undefined);
  }

  console.log('All phase 166 live contracts passed.');
}

main();
