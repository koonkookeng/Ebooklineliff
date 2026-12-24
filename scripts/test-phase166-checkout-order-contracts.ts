import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

function read(rel: string): string {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

function ok(name: string, cond: boolean, detail?: string): void {
  assert.ok(cond, detail ? `${name}: ${detail}` : name);
  console.log(`ok - ${name}`);
}

const page = read('apps/frontend/app/(liff)/checkout/[orderId]/page.tsx');
const comp = read('apps/frontend/components/checkout/OrderCheckout.tsx');
const css = read('apps/frontend/components/checkout/order-checkout.module.css');
const pkg = JSON.parse(read('apps/frontend/package.json')) as { dependencies?: Record<string, string>; devDependencies?: Record<string, string> };

{
  const group = 'page mounts component (thin server entry)';
  ok(group + ' - is server entry (no use client)', !/^['"]use client['"]/m.test(page));
  ok(group + ' - imports OrderCheckout', page.includes("import { OrderCheckout } from '@/components/checkout/OrderCheckout'"));
  ok(group + ' - renders OrderCheckout', page.includes('<OrderCheckout />'));
  ok(group + ' - has Suspense', page.includes('<Suspense') && page.includes('fallback='));
  ok(group + ' - has Thai fallback', page.includes('กำลังโหลดหน้าชำระเงิน'));
}

{
  const group = 'order summary/payment/status markers';
  ok(group + ' - order summary section marker', comp.includes('data-section="order-summary"'));
  ok(group + ' - payment section marker', comp.includes('data-section="payment"'));
  ok(group + ' - slip upload section marker', comp.includes('data-section="slip-upload"'));
  ok(group + ' - order id marker', comp.includes('data-marker="order-id"') && comp.includes('data-marker="order-id-value"'));
  ok(group + ' - order status marker', comp.includes('data-marker="order-status"'));
  ok(group + ' - payment status marker', comp.includes('data-marker="payment-status"'));
  ok(group + ' - payment amount marker', comp.includes('data-marker="payment-amount"'));
  ok(group + ' - shows net amount', comp.includes('netAmount.toLocaleString'));
  ok(group + ' - shows Thai labels', comp.includes('สรุปคำสั่งซื้อ') && comp.includes('สถานะคำสั่งซื้อ') && comp.includes('สถานะการชำระเงิน') && comp.includes('ยอดที่ต้องชำระสุทธิ'));
}

{
  const group = '3 breakpoints in CSS';
  ok(group + ' - has 1440 breakpoint', /@media\s*\(min-width:\s*1440px\)/.test(css));
  ok(group + ' - has 1024 breakpoint', /@media\s*\(max-width:\s*1024px\)/.test(css));
  ok(group + ' - has 390 breakpoint', /@media\s*\(max-width:\s*390px\)/.test(css));
  const mediaCount = (css.match(/@media/g) || []).length;
  ok(group + ' - at least 3 media rules', mediaCount >= 3, `found ${mediaCount}`);
}

{
  const group = '5 states';
  const states = ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR'];
  for (const s of states) {
    ok(`${group} - contains ${s}`, comp.includes(`'${s}'`) || comp.includes(`"${s}"`) || comp.includes(s));
  }
  ok(group + ' - LIFF_INIT skeleton render', comp.includes("uiState === 'LIFF_INIT'"));
  ok(group + ' - LOADING render', comp.includes("uiState === 'LOADING'"));
  ok(group + ' - SUCCESS render', comp.includes("uiState === 'SUCCESS'"));
  ok(group + ' - ERROR render', comp.includes("uiState === 'ERROR'"));
  ok(group + ' - IDLE render', comp.includes("uiState === 'IDLE'"));
  ok(group + ' - data-ui-state marker', comp.includes('data-ui-state={uiState}'));
}

{
  const group = 'real data wiring markers';
  ok(group + ' - fetchOrderDetail', comp.includes('fetchOrderDetail('));
  ok(group + ' - generateDynamicQR', comp.includes('generateDynamicQR('));
  ok(group + ' - writeCachedOrderStatus', comp.includes('writeCachedOrderStatus('));
  ok(group + ' - readCachedOrderStatus', comp.includes('readCachedOrderStatus('));
  ok(group + ' - useSlipVerification hook', comp.includes('useSlipVerification('));
  ok(group + ' - tryLiffChooseImage', comp.includes('tryLiffChooseImage('));
  ok(group + ' - emitSlipPickerAnalytics', comp.includes('emitSlipPickerAnalytics('));
  ok(group + ' - verifySlip call', comp.includes('verifySlip('));
  ok(group + ' - SLIP_PICKER_MAX_SOURCE_BYTES', comp.includes('SLIP_PICKER_MAX_SOURCE_BYTES'));
  ok(group + ' - redirects to library', comp.includes("router.push('/library')"));
  ok(group + ' - reads orderId from params', comp.includes('useParams') && comp.includes('orderId'));
  ok(group + ' - reads tenant from query', comp.includes("query.get('tenant')"));
  ok(group + ' - no fake hardcoded order data', !comp.includes('MOCK_ORDER') && !comp.includes('FAKE_ORDER'));
}

{
  const group = 'token-only styling';
  ok(group + ' - uses --primary-color', css.includes('var(--primary-color'));
  ok(group + ' - uses --accent-color', css.includes('var(--accent-color'));
  ok(group + ' - uses --font-tenant', css.includes('var(--font-tenant'));
  ok(group + ' - has sovereign bg #070d1a', css.includes('#070d1a'));
  ok(group + ' - has color-scheme dark', css.includes('color-scheme: dark'));
  ok(group + ' - uses CSS module import', comp.includes("import styles from './order-checkout.module.css'"));
  ok(group + ' - no inline tailwind class strings', !/className="[^"]*(?:bg-gray|text-gray|rounded-xl|mx-auto|max-w-md|px-4|py-6|flex-col|items-center|animate-pulse)/.test(comp));
}

{
  const group = 'no Tailwind/icon libs';
  ok(group + ' - no tailwind utility classes in tsx', !/\bclassName="[^"]*(?:sm:|md:|lg:|xl:|hover:bg-|focus:ring-|space-y-|grid-cols-)/.test(comp));
  ok(group + ' - no lucide-react', !comp.includes('lucide-react') && !page.includes('lucide-react'));
  ok(group + ' - no react-icons', !comp.includes('react-icons') && !page.includes('react-icons'));
  ok(group + ' - no @heroicons', !comp.includes('@heroicons') && !page.includes('@heroicons'));
  ok(group + ' - inline svg only', comp.includes('<svg') && comp.includes('aria-hidden="true"'));
  ok(group + ' - no tailwind @apply in css', !css.includes('@apply'));
}

{
  const group = 'a11y/responsive requirements';
  ok(group + ' - one h1', (comp.match(/<h1[\s>]/g) || []).length === 1, `h1 count=${(comp.match(/<h1[\s>]/g) || []).length}`);
  ok(group + ' - main landmark', comp.includes('<main'));
  ok(group + ' - Thai copy present', comp.includes('ชำระเงินคำสั่งซื้อ'));
  ok(group + ' - 44px targets in css', css.includes('min-height: 44px') || css.includes('min-height: 48px'));
  ok(group + ' - safe-area', css.includes('safe-area-inset-bottom'));
  ok(group + ' - safeBottom class used', comp.includes('safeBottom'));
  ok(group + ' - links to real routes only', comp.includes('href="/cart"') && comp.includes('href="/library"') && comp.includes('href="/orders"') && comp.includes('href="/support"'));
}

{
  const group = 'zero new deps';
  const allDeps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
  // react-qr-code must already exist (was pre-existing); our code only uses it + existing deps
  ok(group + ' - react-qr-code already present', !!allDeps['react-qr-code']);
  ok(group + ' - no tailwind dep added', !allDeps['tailwindcss']);
  ok(group + ' - no icon lib added', !allDeps['lucide-react'] && !allDeps['react-icons'] && !allDeps['@heroicons/react']);
  // ensure component imports resolve to known packages/locals
  const importLines = comp.split('\n').filter((l) => l.startsWith('import '));
  for (const line of importLines) {
    const m = line.match(/from '([^']+)'/);
    if (!m) continue;
    const spec = m[1];
    if (spec.startsWith('.') || spec.startsWith('@/') || spec.startsWith('react') || spec.startsWith('next/')) continue;
    ok(`${group} - import allowed: ${spec}`, ['react-qr-code', '@repo/shared'].includes(spec));
  }
}

console.log('\nAll phase166 checkout order contract checks passed.');
