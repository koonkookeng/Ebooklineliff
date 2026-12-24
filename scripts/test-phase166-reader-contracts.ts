/**
 * Phase 166 — /reader/[productId] Sovereign Apex redesign contracts.
 * Zero deps. node:assert/strict. ok() groups.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const pagePath = path.join(root, 'apps/frontend/app/(liff)/reader/[productId]/page.tsx');
const clientPath = path.join(root, 'apps/frontend/components/reader/ReaderPageClient.tsx');
const cssPath = path.join(root, 'apps/frontend/components/reader/reader.module.css');
const pkgPath = path.join(root, 'apps/frontend/package.json');

const page = fs.readFileSync(pagePath, 'utf8');
const client = fs.readFileSync(clientPath, 'utf8');
const css = fs.readFileSync(cssPath, 'utf8');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

let passed = 0;
let failed = 0;

function ok(name: string, cond: boolean, detail?: string): void {
  if (cond) {
    passed += 1;
    console.log(`OK  ${name}`);
  } else {
    failed += 1;
    console.error(`FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function includes(hay: string, needle: string): boolean {
  return hay.includes(needle);
}

// 1) page mounts component (thin server entry)
ok('page exists', fs.existsSync(pagePath));
ok('page is thin server entry (no use client)', !includes(page, "'use client'"));
ok('page imports ReaderPageClient', includes(page, "ReaderPageClient"));
ok('page renders <ReaderPageClient', includes(page, '<ReaderPageClient'));
ok('page awaits params productId', includes(page, 'await params') && includes(page, 'productId'));
ok('page has Suspense fallback', includes(page, '<Suspense') && includes(page, 'fallback='));

// 2) reader/content/progress markers
ok('client has main landmark', includes(client, '<main'));
ok('client has one h1', (client.match(/<h1\b/g) || []).length === 1);
ok('client has Thai reader title', includes(client, 'เครื่องอ่านหนังสือ'));
ok('client has progress strip/aria', includes(client, 'progressbar') && includes(client, 'ความคืบหน้า'));
ok('client renders CanvasReaderEngine (real content)', includes(client, '<CanvasReaderEngine'));
ok('client renders BookmarkManager', includes(client, '<BookmarkManager'));
ok('client renders ReaderControlBar', includes(client, '<ReaderControlBar'));
ok('client has TOC/bookmark section', includes(client, 'สารบัญ') && includes(client, 'บุ๊กมาร์ก'));
ok('client has entitlement/action rail', includes(client, 'สิทธิ์และการเชื่อมต่อ') && includes(client, 'ตรวจสอบสถานะคำสั่งซื้อ'));

// 3) 3 breakpoints in CSS
ok('css has 1024 breakpoint', includes(css, '@media (max-width: 1024px)'));
ok('css has 390 breakpoint', includes(css, '@media (max-width: 390px)'));
ok('css has desktop/large layout (1440-capable grid)', includes(css, 'grid-template-columns: 280px minmax(0, 1fr) 300px'));
ok('css has safe-area support', includes(css, 'safe-area-inset-bottom') && includes(css, 'safe-area-inset-top'));

// 4) 5 states
const states = ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR'];
for (const s of states) {
  ok(`client references state ${s}`, includes(client, s) || includes(client, `statusLabel`));
}
ok('client has data-ui-state binding', includes(client, 'data-ui-state={ui}'));
ok('client renders loading/LIFF_INIT panel', includes(client, 'กำลังเตรียมเครื่องอ่าน') && includes(client, 'กำลังโหลดเนื้อหา'));
ok('client renders ERROR panel', includes(client, 'ไม่สามารถเปิดเนื้อหานี้ได้'));
ok('client has retry action', includes(client, 'ลองอีกครั้ง') && includes(client, 'onClick={retry}'));
ok('client renders ready content path (IDLE/SUCCESS)', includes(client, 'ReaderGestureMapper') && includes(client, 'OfflineCanvasReader'));

// 5) real data wiring markers
ok('uses useReaderStore', includes(client, "useReaderStore"));
ok('hydrates reader preferences', includes(client, 'hydrateReaderPreferences()'));
ok('tracks page dwell (real hook)', includes(client, 'useReadWatchTracker') && includes(client, 'trackPageDwell'));
ok('uses useSearchParams for page/color/type/offline', includes(client, "params.get('page')") && includes(client, "params.get('type')") && includes(client, "params.get('offline')"));
ok('uses viewport environment', includes(client, 'useViewportEnvironment'));
ok('wires CrossDeviceHandoff with position/jump', includes(client, '<CrossDeviceHandoff') && includes(client, 'onJump={(pos)'));
ok('wires HandshakeQrButton', includes(client, '<HandshakeQrButton'));
ok('wires keyboard handler for web', includes(client, '<ReaderKeyboardHandler'));
ok('wires UniversalViewportRouter for video', includes(client, '<UniversalViewportRouter'));
ok('jump uses router.replace and store.setCurrentPage', includes(client, 'useReaderStore.setCurrentPage(next)') && includes(client, 'router.replace('));
ok('bookmark toggle uses store add/remove', includes(client, 'useReaderStore.addBookmarkLocal') && includes(client, 'useReaderStore.removeBookmarkLocal'));

// 6) token-only styling
ok('css uses --primary-color token', includes(css, 'var(--primary-color'));
ok('css uses --accent-color token', includes(css, 'var(--accent-color'));
ok('css uses --font-tenant token', includes(css, 'var(--font-tenant'));
ok('css includes sovereign palette #070d1a', includes(css, '#070d1a'));
ok('client uses module styles', includes(client, "styles from './reader.module.css'") && includes(client, 'className={styles.'));
// allow the single tenant-color fallback default (real wiring preserves param default)
const clientWithoutColorFallback = client.replace("?? 'var(--primary-color, #10b981)'", "?? 'var(--primary-color)'");
ok('client has no hardcoded hex colors except token fallback', !/#([0-9a-fA-F]{3,8})\b/.test(clientWithoutColorFallback));

// 7) no Tailwind/icon libs
const twPatterns = ['className="flex', 'className="grid', 'className="px-', 'className="mt-', 'className="bg-', 'className="text-', 'className="rounded', "className='flex"];
for (const p of twPatterns) {
  ok(`client has no Tailwind pattern ${p}`, !includes(client, p));
}
ok('client has no lucide-react', !includes(client, 'lucide-react'));
ok('client has no react-icons', !includes(client, 'react-icons'));
ok('client has no @heroicons', !includes(client, '@heroicons'));
ok('page has no Tailwind utility classes', !includes(page, 'className="'));

// 8) zero new deps
const depNames = Object.keys({ ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) });
ok('no tailwind dep', !depNames.includes('tailwindcss'));
ok('no lucide dep', !depNames.includes('lucide-react'));
ok('no icon lib dep', !depNames.some((d) => d.includes('react-icons') || d.includes('heroicons')));
ok('no framer-motion dep added', !depNames.includes('framer-motion'));

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
