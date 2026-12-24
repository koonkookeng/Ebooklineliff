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

function countMatches(haystack: string, re: RegExp): number {
  return (haystack.match(re) || []).length;
}

function main() {
  console.log('Phase 166 /player/[lessonId] contracts');

  const page = read('apps/frontend/app/(liff)/player/[lessonId]/page.tsx');
  const workspace = read('apps/frontend/components/learning/SecurePlayerWorkspace.tsx');
  const playerCss = read('apps/frontend/components/learning/player.module.css');
  const learningCss = read('apps/frontend/components/learning/learning.module.css');
  const pkg = JSON.parse(read('apps/frontend/package.json')) as {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
  };

  // 1) Thin server entry mounts client island
  ok('page is thin server entry (no use client)', !page.includes("'use client'") && !page.includes('"use client"'));
  ok('page imports SecurePlayerWorkspace', page.includes("SecurePlayerWorkspace"));
  ok('page renders SecurePlayerWorkspace', page.includes('<SecurePlayerWorkspace'));
  ok('page has Suspense fallback', page.includes('<Suspense') && page.includes('fallback='));
  ok('workspace is client island', workspace.includes("'use client'"));

  // 2) 5 states
  const states = ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR'];
  for (const s of states) {
    ok(`page marker includes state ${s}`, page.includes(`'${s}'`));
    ok(`workspace handles state ${s}`, workspace.includes(`'${s}'`) || workspace.includes(`"${s}"`) || workspace.includes(s));
  }
  ok('workspace exposes data-ui-state', workspace.includes('data-ui-state={state}'));
  ok('workspace renders state badge', workspace.includes('data-testid="player-state-badge"'));

  // 3) Player / lesson / progress markers
  includesAll(workspace, [
    'data-testid="secure-player"',
    'data-testid="forensic-overlay"',
    'data-testid="play-button"',
    'data-testid="playback-ticket"',
    'data-testid="playback-position"',
  ], 'workspace');
  ok('workspace renders lessonId context', workspace.includes('{lessonId}'));
  ok('workspace renders video element', workspace.includes('<video'));
  ok('workspace has progress/position marker', workspace.includes('ตำแหน่ง') && workspace.includes('formatPos'));
  ok('workspace has sync/heartbeat copy', workspace.includes('5 วินาที') || workspace.includes('ทุก 5 วิ'));
  ok('workspace has session checklist/progress markers', workspace.includes('เช็กลิสต์เซสชัน') && workspace.includes('heartbeat'));
  ok('workspace has Thai player heading (one h1)', (workspace.match(/<h1\b/g) || []).length === 1 && workspace.includes('เครื่องเล่นบทเรียน'));
  ok('workspace has main landmark', workspace.includes('<main'));

  // 4) Real data wiring markers (no fake data)
  includesAll(workspace, [
    "collectDeviceFingerprint",
    "deviceSessionApi",
    "subscribeEvictions",
    "DeviceEvictionModal",
    "handshake(",
    "streamKey(",
    "heartbeat(",
    "evictOther(",
    "collectDeviceFingerprint()",
  ], 'wiring');
  ok('workspace uses lessonId param', workspace.includes("useParams<{ lessonId: string }>()") || workspace.includes("params.lessonId"));
  ok('workspace reads src/tenant from query (real route input)', workspace.includes("query.get('tenant')") && workspace.includes("query.get('src')"));
  ok('workspace uses 5000ms heartbeat cadence', workspace.includes('5000'));
  ok('workspace subscribes to eviction events', workspace.includes('subscribeEvictions(sessionToken'));
  ok('workspace pauses on eviction', workspace.includes('videoRef.current?.pause()'));

  // 5) Responsive / breakpoints
  const breakpoints = playerCss.match(/@media\s*\(max-width:\s*(1024px|700px|390px)\)/g) || [];
  ok('player CSS has 3 breakpoints (1024/700/390)', breakpoints.length >= 3, `found ${breakpoints.length}`);
  ok('player CSS includes 1024px breakpoint', playerCss.includes('max-width: 1024px'));
  ok('player CSS includes 700px breakpoint', playerCss.includes('max-width: 700px'));
  ok('player CSS includes 390px breakpoint', playerCss.includes('max-width: 390px'));
  ok('player CSS has safe-area inset', playerCss.includes('env(safe-area-inset-bottom)'));
  ok('player CSS has mobile action bar', playerCss.includes('.mobileActionBar'));
  ok('learning CSS keeps token base', learningCss.includes('--g4-emerald: var(--primary-color'));
  ok('learning CSS has responsive rules', learningCss.includes('@media (max-width: 1100px)'));

  // 6) Token-only styling / no Tailwind / no icon libs
  const tokenNeedles = ['var(--primary-color', 'var(--accent-color', 'var(--font-tenant'];
  for (const t of tokenNeedles) {
    ok(`player CSS uses token ${t}`, playerCss.includes(t));
    ok(`learning CSS uses token ${t}`, learningCss.includes(t));
  }
  ok('no tailwind in player workspace', !workspace.includes('className="tw-') && !workspace.includes('tailwind') && !workspace.includes('@apply'));
  ok('no tailwind in player css', !playerCss.includes('@apply') && !playerCss.includes('tailwind'));
  ok('no icon library imports in workspace', !workspace.includes('lucide-react') && !workspace.includes('react-icons') && !workspace.includes('@heroicons') && !workspace.includes('fontawesome'));
  ok('uses inline SVG only (no img icons required)', workspace.includes('<svg'));
  ok('touch targets >= 44px in CSS/markup', playerCss.includes('min-height: 44px') && workspace.includes('minHeight: 44'));

  // 7) Real existing route links only (no fake routes)
  const hrefs = Array.from(workspace.matchAll(/href="([^"]+)"/g)).map((m) => m[1]);
  const allowed = new Set(['/library', '/support', '/dispute', '/consent', '/orders']);
  for (const href of hrefs) {
    ok(`link is allowed real route: ${href}`, allowed.has(href), `unexpected href ${href}`);
  }
  ok('has link to /library', hrefs.includes('/library'));
  ok('has link to /support', hrefs.includes('/support'));
  ok('has link to /dispute', hrefs.includes('/dispute'));
  ok('has link to /consent', hrefs.includes('/consent'));

  // 8) Zero new deps
  const allDeps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
  const forbidden = ['tailwind', '@tailwind', 'lucide-react', 'react-icons', '@heroicons', 'framer-motion', 'styled-components', '@emotion'];
  for (const name of forbidden) {
    const hit = Object.keys(allDeps).find((k) => k === name || k.startsWith(name + '/'));
    ok(`no forbidden dep ${name}`, !hit, hit ? `found ${hit}` : undefined);
  }
  // no new deps is also validated by absence of package.json change in this task; this is a guard.

  console.log('All phase 166 player contracts passed.');
}

main();
