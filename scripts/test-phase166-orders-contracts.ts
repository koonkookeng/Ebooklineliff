/**
 * Phase 166 — /orders (group 4) Sovereign Apex contracts.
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

console.log('Phase 166 — /orders contracts\n');

const page = read('apps/frontend/app/(liff)/orders/page.tsx');
const client = read('apps/frontend/components/orders/OrdersClient.tsx');
const list = read('apps/frontend/components/orders/OrderList.tsx');
const css = read('apps/frontend/components/orders/orders.module.css');
const pkg = JSON.parse(read('apps/frontend/package.json')) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

console.log('[mount] page mounts client island');
ok('mount', 'page is a thin server entry (no use client)', !/^['"]use client['"]/m.test(page));
ok('mount', 'page imports OrdersClient', page.includes("import OrdersClient from '../../../components/orders/OrdersClient'"));
ok('mount', 'page renders <OrdersClient />', page.includes('<OrdersClient />'));
ok('mount', 'page wraps in Suspense', page.includes('<Suspense') && page.includes('</Suspense>'));
ok('mount', 'Suspense fallback has aria-busy', page.includes('aria-busy="true"'));
ok('mount', 'client is a client component', /^['"]use client['"]/m.test(client));
ok('mount', 'client exports default OrdersClient', /export\s+default\s+function\s+OrdersClient/.test(client));

console.log('\n[data wiring] real backend wiring preserved');
ok('data', 'client imports fetchUserOrders from checkout lib', client.includes("fetchUserOrders") && client.includes("../../lib/checkout"));
ok('data', 'client imports Order type from checkout lib', client.includes("type Order") && client.includes("../../lib/checkout"));
ok('data', 'client calls fetchUserOrders(tenantId)', client.includes('fetchUserOrders(tenantId)'));
ok('data', 'client reads tenant from useSearchParams', client.includes("useSearchParams") && client.includes("params.get('tenant')"));
ok('data', 'no fake/mock/hardcoded order data', !/const\s+orders\s*=\s*\[/.test(client) && !/mockOrders|fakeOrders|dummyOrders/i.test(client));
ok('data', 'OrderList uses shared OrderStatusEnum', list.includes("OrderStatusEnumFromOrder") && list.includes("@repo/shared"));
ok('data', 'OrderList uses real Order type', list.includes("import type { Order } from '../../lib/checkout'"));
ok('data', 'OrderList links to real tracking route', list.includes('`/orders/${order.id}/tracking`'));
ok('data', 'OrderList links to real receipt route', list.includes('`/receipt/${order.id}`'));
ok('data', 'OrderList links to real reader/library route', list.includes('`/reader/${ebook.productId}`') && list.includes("'/library'"));

console.log('\n[states] 5 mandatory UI states');
for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR'] as const) {
  ok('states', `state ${state} is represented`, client.includes(`'${state}'`) || client.includes(`"${state}"`));
}
ok('states', 'root main has data-ui-state', client.includes('data-ui-state={uiState}'));
ok('states', 'loading skeleton rendered', client.includes('กำลังโหลดคำสั่งซื้อ') && client.includes('skeleton'));
ok('states', 'error state has retry action', client.includes('ลองใหม่') && client.includes('setReloadKey'));
ok('states', 'idle/empty state has storefront CTA', client.includes('ยังไม่มีคำสั่งซื้อ') && client.includes('href="/storefront"'));
ok('states', 'success renders OrderList', client.includes("uiState === 'SUCCESS'") && client.includes('<OrderList orders={orders} />'));

console.log('\n[markers] order list / status / filter markers');
ok('markers', 'OrderList renders tablist', list.includes('role="tablist"') && list.includes('aria-label="สถานะคำสั่งซื้อ"'));
ok('markers', 'tabs include ALL/PENDING/SHIPPING/COMPLETED/CANCELLED', ['ALL', 'PENDING', 'SHIPPING', 'COMPLETED', 'CANCELLED'].every((t) => list.includes(`'${t}'`)));
ok('markers', 'filter data attribute present', list.includes('data-filter={t.value}'));
ok('markers', 'tabpanel present', list.includes('role="tabpanel"'));
ok('markers', 'order status data attribute on card', list.includes('data-order-status={order.orderStatus}'));
ok('markers', 'status labels in Thai present', ['รอชำระเงิน', 'กำลังจัดส่ง', 'สำเร็จ', 'ยกเลิก'].every((s) => list.includes(s)));
ok('markers', 'order list marker present', list.includes('data-order-list="true"'));
ok('markers', 'summary stats rendered', client.includes('คำสั่งซื้อทั้งหมด') && client.includes('รอชำระ / ตรวจสอบ'));

console.log('\n[layout/a11y] structure and accessibility');
ok('a11y', 'one h1 on page', (client.match(/<h1[\s>]/g) ?? []).length === 1);
ok('a11y', 'h1 contains Thai title', client.includes('คำสั่งซื้อของฉัน'));
ok('a11y', 'main landmark present', client.includes('<main'));
ok('a11y', 'breadcrumb nav has aria-label', client.includes('aria-label="เส้นทางนำทาง"'));
ok('a11y', 'error uses role=alert', client.includes('role="alert"'));
ok('a11y', 'loading area is aria-busy', client.includes('aria-busy="true"'));
ok('a11y', 'links to real routes only', ['/cart', '/support', '/library', '/checkout/payment', '/dispute', '/storefront', '/'].every((href) => client.includes(`href="${href}"`)));

console.log('\n[css] Sovereign Apex tokens and responsive breakpoints');
ok('css', 'uses var(--primary-color)', css.includes('var(--primary-color'));
ok('css', 'uses var(--accent-color)', css.includes('var(--accent-color'));
ok('css', 'uses var(--font-tenant)', css.includes('var(--font-tenant'));
ok('css', 'Deep Navy Slate background token #070d1a', css.includes('#070d1a'));
ok('css', 'emerald/gold palette present', css.includes('#10b981') && css.includes('#f5c451'));
ok('css', 'breakpoint 1440 marker present', css.includes('1440'));
ok('css', 'breakpoint 1024 present', css.includes('@media (max-width: 1024px)'));
ok('css', 'breakpoint 390 present', css.includes('@media (max-width: 390px)'));
ok('css', 'safe-area inset on mobile', css.includes('env(safe-area-inset-bottom)'));
ok('css', '44px min touch targets', css.includes('min-height: 44px'));
ok('css', 'data-ui-state styling hook available via page attribute', client.includes('data-ui-state={uiState}'));

console.log('\n[constraints] no Tailwind / no icon libs / zero new deps');
const combined = page + '\n' + client + '\n' + list;
ok('constraints', 'no Tailwind utility class patterns', !/\b(className\s*=\s*"[^"]*(?:flex|grid|px-|py-|text-|bg-|rounded-|mt-|mb-|gap-)\b)/.test(combined));
ok('constraints', 'no lucide-react import', !combined.includes('lucide-react'));
ok('constraints', 'no react-icons import', !combined.includes('react-icons'));
ok('constraints', 'no @heroicons import', !combined.includes('@heroicons'));
ok('constraints', 'no font-awesome import', !combined.includes('font-awesome') && !combined.includes('fa-'));
ok('constraints', 'inline SVGs used', client.includes('<svg') && list.includes('<svg'));
ok('constraints', 'no emoji icon in rendered markup (uses SVG)', !/[🧾📦]/u.test(combined));

const depNames = Object.keys({ ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) });
ok('constraints', 'no tailwind dependency in frontend package', !depNames.some((d) => d.includes('tailwind')));
ok('constraints', 'no icon lib dependency in frontend package', !depNames.some((d) => /lucide|react-icons|heroicons|font-awesome/.test(d)));

console.log('\nAll Phase 166 /orders contracts passed.');
