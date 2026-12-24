/**
 * Phase 166 — /library (group 4) Sovereign Apex contracts.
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

console.log('Phase 166 — /library contracts\n');

const page = read('apps/frontend/app/(liff)/library/page.tsx');
const view = read('apps/frontend/components/library/MyLibraryView.tsx');
const card = read('apps/frontend/components/library/LibraryAssetCard.tsx');
const css = read('apps/frontend/components/learning/learning.module.css');
const lib = read('apps/frontend/lib/library.ts');
const pkg = JSON.parse(read('apps/frontend/package.json')) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

console.log('[mount] page mounts component');
ok('mount', 'page is a thin server entry (no use client)', !/^['"]use client['"]/m.test(page));
ok('mount', 'page imports MyLibraryView', page.includes("import { MyLibraryView } from '../../../components/library/MyLibraryView'"));
ok('mount', 'page renders <MyLibraryView />', page.includes('<MyLibraryView />'));
ok('mount', 'page wraps in Suspense', page.includes('<Suspense') && page.includes('</Suspense>'));
ok('mount', 'Suspense fallback has aria-busy', page.includes('aria-busy="true"'));
ok('mount', 'view is a client component', /^['"]use client['"]/m.test(view));
ok('mount', 'view exports MyLibraryView', /export\s+function\s+MyLibraryView/.test(view));
ok('mount', 'view imports LibraryAssetCard', view.includes('LibraryAssetCard'));

console.log('\n[data wiring] real backend wiring preserved');
ok('data', 'view imports fetchLibraryAssets', view.includes('fetchLibraryAssets') && view.includes("../../lib/library"));
ok('data', 'view imports loadLibrarySnapshot', view.includes('loadLibrarySnapshot'));
ok('data', 'view imports saveLibrarySnapshot', view.includes('saveLibrarySnapshot'));
ok('data', 'view calls fetchLibraryAssets()', view.includes('fetchLibraryAssets({'));
ok('data', 'view saves snapshot after load', view.includes('saveLibrarySnapshot(data)'));
ok('data', 'view falls back to snapshot on error', view.includes('loadLibrarySnapshot()') && view.includes('setStale(true)'));
ok('data', 'lib uses real /api/library/assets endpoint', lib.includes('/api/library/assets'));
ok('data', 'lib uses real /api/library/gate endpoint', lib.includes('/api/library/gate'));
ok('data', 'lib defines resumePath routing', lib.includes('export function resumePath'));
ok('data', 'no fake/mock/hardcoded asset list in view', !/const\s+assets\s*=\s*\[/.test(view) && !/mockAssets|fakeLibrary|dummyData/i.test(view));
ok('data', 'card uses real asset fields', card.includes('asset.title') && card.includes('asset.coverImageUrl') && card.includes('asset.progressPercentage'));

console.log('\n[states] 5 mandatory UI states');
for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR'] as const) {
  ok('states', `state ${state} is represented`, view.includes(`'${state}'`) || view.includes(`"${state}"`));
}
ok('states', 'root main has data-ui-state', view.includes('data-ui-state={uiState}'));
ok('states', 'LIFF_INIT/initial loading renders skeleton', view.includes("uiState === 'LIFF_INIT'") && view.includes('<SkeletonGrid'));
ok('states', 'ERROR state has retry action', view.includes('ลองอีกครั้ง') && view.includes('onClick={retry}'));
ok('states', 'ERROR state shows error message', view.includes('โหลดคลังไม่สำเร็จ'));
ok('states', 'empty state rendered', view.includes('ยังไม่มีรายการในคลัง'));
ok('states', 'offline stale snapshot notice rendered', view.includes('Offline Snapshot') && view.includes('setStale(true)'));

console.log('\n[markers] library grid/filter/continue-reading markers');
ok('markers', 'filter bar marker present', view.includes('data-library-filters="true"'));
ok('markers', 'grid marker present', view.includes('data-library-grid="true"'));
ok('markers', 'continue reading marker present', view.includes('data-library-continue="true"'));
ok('markers', 'shell context marker present', view.includes('data-library-shell="true"'));
ok('markers', 'mobile bottom bar marker present', view.includes('data-library-mobile-bar="true"'));
ok('markers', 'card marker carries asset id', card.includes('data-library-card={asset.id}'));
ok('markers', 'search input has aria-label', view.includes('aria-label="ค้นหาในคลัง"'));
ok('markers', 'tabs render as filter controls', view.includes('aria-pressed={tab === t.key}'));
ok('markers', 'continue reading CTA uses real resume href', view.includes('resumeHref') && view.includes('อ่านต่อหน้า'));
ok('markers', 'resume banner uses real asset title', view.includes('resumeAsset.title'));

console.log('\n[layout/a11y] structure and accessibility');
ok('a11y', 'one h1 on page', (view.match(/<h1[\s>]/g) ?? []).length === 1);
ok('a11y', 'h1 contains Thai title', view.includes('คลังความรู้ของฉัน'));
ok('a11y', 'main landmark present', view.includes('<main'));
ok('a11y', 'breadcrumb nav has aria-label', view.includes('aria-label="เส้นทางนำทาง"'));
ok('a11y', 'Thai copy present', ['คลังส่วนตัว', 'อ่านต่อ', 'เรียนต่อ', 'ทั้งหมด', 'E-Books', 'คอร์สเรียน'].every((t) => view.includes(t)));
ok('a11y', 'links to real routes only', ['/', '/storefront', '/catalog', '/orders', '/search', '/recommendations', '/flash-sale', '/support', '/share', '/library'].every((href) => view.includes(`href="${href}"`)));
ok('a11y', 'no unknown/fake routes', !/href="\/wallet\/topup"|href="\/library\/download"|href="\/profile\/library"/.test(view + card));
ok('a11y', 'mobile bar has 4 real nav items', view.includes('href="/library"') && view.includes('href="/storefront"') && view.includes('href="/search"') && view.includes('href="/share"'));

console.log('\n[css] Sovereign Apex tokens and responsive breakpoints');
ok('css', 'uses var(--primary-color)', css.includes('var(--primary-color'));
ok('css', 'uses var(--accent-color)', css.includes('var(--accent-color'));
ok('css', 'uses var(--font-tenant)', css.includes('var(--font-tenant'));
ok('css', 'Deep Navy Slate background token #070d1a', css.includes('#070d1a'));
ok('css', 'emerald palette token present', css.includes('#10b981'));
ok('css', 'gold palette token present', css.includes('#f5c451'));
ok('css', 'breakpoint 1440 present', /@media\s*\(min-width:\s*1440px\)/.test(css));
ok('css', 'breakpoint 1024 present', /@media\s*\(max-width:\s*1024px\)/.test(css));
ok('css', 'breakpoint 390 present', /@media\s*\(max-width:\s*390px\)/.test(css));
ok('css', 'safe-area inset present', css.includes('env(safe-area-inset-bottom)'));
ok('css', '44px min touch target present', /min-height:\s*44px/.test(css));
ok('css', 'no Tailwind @apply', !/@apply\b/.test(css));

console.log('\n[constraints] no Tailwind / no icon libs / zero new deps');
const combined = page + '\n' + view + '\n' + card;
ok('constraints', 'no Tailwind utility class patterns', !/\bclassName\s*=\s*"[^"]*(?:\bflex\b|\bgrid\b|px-|py-|text-|bg-|rounded-|mt-|mb-|gap-)/.test(combined));
ok('constraints', 'no lucide-react import', !combined.includes('lucide-react'));
ok('constraints', 'no react-icons import', !combined.includes('react-icons'));
ok('constraints', 'no @heroicons import', !combined.includes('@heroicons'));
ok('constraints', 'no font-awesome', !combined.includes('font-awesome') && !/fa-[a-z]/.test(combined));
ok('constraints', 'inline SVGs used in view', (view.match(/<svg\b/g) ?? []).length >= 4);
ok('constraints', 'no emoji icons in rendered markup', !/[📚🧾🛒🏪💬💰🔍]/u.test(combined));

const depNames = Object.keys({ ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) });
ok('constraints', 'no tailwind dependency in frontend package', !depNames.some((d) => d.includes('tailwind')));
ok('constraints', 'no icon lib dependency in frontend package', !depNames.some((d) => /lucide|react-icons|heroicons|font-awesome|@fortawesome/.test(d)));

console.log('\nAll Phase 166 /library contracts passed.');
