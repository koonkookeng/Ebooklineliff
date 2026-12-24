/**
 * Phase 166 — /orders/[id]/tracking (group 4) Sovereign Apex contracts.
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

console.log('Phase 166 — /orders/[id]/tracking contracts\n');

const page = read('apps/frontend/app/(liff)/orders/[id]/tracking/page.tsx');
const client = read('apps/frontend/components/orders/TrackingClient.tsx');
const css = read('apps/frontend/components/orders/tracking.module.css');
const hook = read('apps/frontend/hooks/useShipmentTracking.ts');
const stepper = read('apps/frontend/components/fulfillment/TrackingStepper.tsx');
const pkg = JSON.parse(read('apps/frontend/package.json')) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

console.log('[mount] page mounts component');
ok('mount', 'page is a thin server entry (no use client)', !/^['"]use client['"]/m.test(page));
ok('mount', 'page imports TrackingClient', page.includes("import TrackingClient from '../../../../../components/orders/TrackingClient'"));
ok('mount', 'page renders <TrackingClient />', page.includes('<TrackingClient />'));
ok('mount', 'page wraps in Suspense', page.includes('<Suspense') && page.includes('</Suspense>'));
ok('mount', 'Suspense fallback has aria-busy', page.includes('aria-busy="true"'));
ok('mount', 'client is a client component', /^['"]use client['"]/m.test(client));
ok('mount', 'client exports default TrackingClient', /export\s+default\s+function\s+TrackingClient/.test(client));

console.log('\n[data wiring] real backend wiring preserved');
ok('data', 'client imports useShipmentTracking hook', client.includes("useShipmentTracking") && client.includes("../../hooks/useShipmentTracking"));
ok('data', 'client imports TrackingStepper', client.includes('TrackingStepper') && client.includes('../fulfillment/TrackingStepper'));
ok('data', 'client reads tenant from useSearchParams', client.includes("useSearchParams") && client.includes("query.get('tenant')"));
ok('data', 'client reads order id from useParams', client.includes('useParams') && client.includes('params?.id'));
ok('data', 'client calls useShipmentTracking(slug, orderId)', client.includes('useShipmentTracking(slug, orderId)'));
ok('data', 'hook calls logisticsApi().tracking(orderId)', hook.includes('logisticsApi(slug).tracking(orderId)'));
ok('data', 'hook exposes retry', hook.includes('retry: () => setNonce'));
ok('data', 'no fake/mock/hardcoded tracking data', !/const\s+tracking\s*=\s*\{/.test(client) && !/mockTracking|fakeTracking|dummyTracking/i.test(client));
ok('data', 'stepper uses real shared trackingStages/carrierBrand', stepper.includes("trackingStages") && stepper.includes("carrierBrand") && stepper.includes("@repo/shared"));

console.log('\n[states] 5 mandatory UI states');
for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR'] as const) {
  ok('states', `state ${state} is represented`, client.includes(`'${state}'`) || client.includes(`"${state}"`) || hook.includes(`'${state}'`));
}
ok('states', 'root main has data-ui-state bound to status', client.includes('data-ui-state={status}'));
ok('states', 'loading/skeleton rendered for LIFF_INIT or LOADING', client.includes('status === \'LIFF_INIT\' || status === \'LOADING\'') && client.includes('skeleton'));
ok('states', 'error state has retry action', client.includes('ลองใหม่') && client.includes('onClick={retry}'));
ok('states', 'idle state rendered', client.includes("status === 'IDLE'") && client.includes('พร้อมตรวจสอบสถานะพัสดุ'));
ok('states', 'success empty (no tracking) state rendered', client.includes("status === 'SUCCESS' && !tracking") && client.includes('ยังไม่มีข้อมูลการจัดส่ง'));
ok('states', 'success with tracking renders timeline/stepper', client.includes("status === 'SUCCESS' && tracking") && client.includes('<TrackingStepper'));

console.log('\n[markers] tracking timeline/status/order markers');
ok('markers', 'order number marker present', client.includes('tracking.orderNumber') && client.includes('เลขคำสั่งซื้อ'));
ok('markers', 'tracking number marker present', client.includes('tracking.trackingNumber') && client.includes('เลขพัสดุ'));
ok('markers', 'carrier marker present', client.includes('tracking.carrier') && client.includes('ผู้ให้บริการขนส่ง'));
ok('markers', 'tracking status marker present', client.includes('{tracking.status}') && client.includes('สถานะพัสดุ'));
ok('markers', 'timeline section present', client.includes('ประวัติการเคลื่อนไหว') && client.includes('styles.timeline'));
ok('markers', 'timeline maps history events', client.includes('tracking.history.map') && client.includes('timelineItem'));
ok('markers', 'history status text rendered', client.includes('event.statusText') && client.includes('event.statusCode'));
ok('markers', 'history location rendered', client.includes('event.location'));
ok('markers', 'history timestamp rendered', client.includes('event.eventTimestamp') && client.includes('formatEventTime'));
ok('markers', 'empty history fallback present', client.includes('ยังไม่มีประวัติเคลื่อนไหว'));

console.log('\n[layout/a11y] structure and accessibility');
ok('a11y', 'one h1 on page', (client.match(/<h1[\s>]/g) ?? []).length === 1);
ok('a11y', 'h1 contains Thai title', client.includes('ติดตามการจัดส่ง'));
ok('a11y', 'main landmark present', client.includes('<main'));
ok('a11y', 'breadcrumb nav has aria-label', client.includes('aria-label="เส้นทางนำทาง"'));
ok('a11y', 'error uses role=alert', client.includes('role="alert"'));
ok('a11y', 'loading area is aria-busy', client.includes('aria-busy="true"'));
ok('a11y', 'links to real routes only', ['/orders', '/checkout/payment', '/support', '/dispute'].every((href) => client.includes(`href="${href}"`)));
ok('a11y', 'receipt link uses real route shape', client.includes('/receipt/${orderId}'));

console.log('\n[css] Sovereign Apex tokens and responsive breakpoints');
ok('css', 'uses var(--primary-color)', css.includes('var(--primary-color'));
ok('css', 'uses var(--accent-color)', css.includes('var(--accent-color'));
ok('css', 'uses var(--font-tenant)', css.includes('var(--font-tenant'));
ok('css', 'Deep Navy Slate background token #070d1a', css.includes('#070d1a'));
ok('css', 'emerald/gold palette present', css.includes('#10b981') && css.includes('#f5c451'));
ok('css', 'breakpoint 1440 present', css.includes('1440'));
ok('css', 'breakpoint 1024 present', css.includes('@media (max-width: 1024px)'));
ok('css', 'breakpoint 390 present', css.includes('@media (max-width: 390px)'));
ok('css', 'safe-area inset present', css.includes('env(safe-area-inset-bottom'));
ok('css', '44px min touch targets', css.includes('min-height: 44px'));

console.log('\n[constraints] no Tailwind / no icon libs / zero new deps');
const combined = page + '\n' + client + '\n' + stepper;
ok('constraints', 'no Tailwind utility class patterns', !/\b(className\s*=\s*"[^"]*(?:flex|grid|px-|py-|text-|bg-|rounded-|mt-|mb-|gap-)\b)/.test(combined));
ok('constraints', 'no lucide-react import', !combined.includes('lucide-react'));
ok('constraints', 'no react-icons import', !combined.includes('react-icons'));
ok('constraints', 'no @heroicons import', !combined.includes('@heroicons'));
ok('constraints', 'no font-awesome import', !combined.includes('font-awesome') && !combined.includes('fa-'));
ok('constraints', 'inline SVGs used', client.includes('<svg'));
ok('constraints', 'no emoji icon in rendered markup', !/[📦🚚]/u.test(page + '\n' + client));

const depNames = Object.keys({ ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) });
ok('constraints', 'no tailwind dependency in frontend package', !depNames.some((d) => d.includes('tailwind')));
ok('constraints', 'no icon lib dependency in frontend package', !depNames.some((d) => /lucide|react-icons|heroicons|font-awesome/.test(d)));

console.log('\nAll Phase 166 /orders/[id]/tracking contracts passed.');
