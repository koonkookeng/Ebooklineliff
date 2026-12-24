/**
 * Phase 166 — /wallet (web, group 3) Sovereign Apex contracts.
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

console.log('Phase 166 — /wallet contracts\n');

const page = read('apps/frontend/app/(web)/wallet/page.tsx');
const client = read('apps/frontend/components/wallet/WalletClient.tsx');
const card = read('apps/frontend/components/wallet/WalletBalanceCard.tsx');
const css = read('apps/frontend/components/wallet/wallet.module.css');
const walletLib = read('apps/frontend/lib/wallet.ts');
const pkg = JSON.parse(read('apps/frontend/package.json')) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};

console.log('[mount] page mounts component');
ok('mount', 'page is a thin server entry (no use client)', !/^['"]use client['"]/m.test(page));
ok('mount', 'page imports WalletClient', page.includes("import WalletClient from '../../../components/wallet/WalletClient'"));
ok('mount', 'page renders <WalletClient />', page.includes('<WalletClient />'));
ok('mount', 'page wraps in Suspense', page.includes('<Suspense') && page.includes('</Suspense>'));
ok('mount', 'Suspense fallback has aria-busy', page.includes('aria-busy="true"'));
ok('mount', 'client is a client component', /^['"]use client['"]/m.test(client));
ok('mount', 'client exports default WalletClient', /export\s+default\s+function\s+WalletClient/.test(client));
ok('mount', 'client imports WalletBalanceCard', client.includes("WalletBalanceCard") && client.includes("./WalletBalanceCard"));

console.log('\n[data wiring] real backend wiring preserved');
ok('data', 'client imports fetchWalletBalance from lib/wallet', client.includes('fetchWalletBalance') && client.includes("../../lib/wallet"));
ok('data', 'client imports fetchWalletLedger from lib/wallet', client.includes('fetchWalletLedger') && client.includes("../../lib/wallet"));
ok('data', 'client imports wallet types', client.includes('WalletBalanceResponse') && client.includes('WalletLedgerItem'));
ok('data', 'client calls fetchWalletBalance()', client.includes('fetchWalletBalance()'));
ok('data', 'client calls fetchWalletLedger(20)', client.includes('fetchWalletLedger(20)'));
ok('data', 'lib uses real /api/wallet/balance endpoint', walletLib.includes("fetch('/api/wallet/balance'"));
ok('data', 'lib uses real /api/wallet/ledger endpoint', walletLib.includes('/api/wallet/ledger?take='));
ok('data', 'no fake/mock/hardcoded ledger data', !/const\s+ledger\s*=\s*\[/.test(client) && !/mockLedger|fakeBalance|dummy/i.test(client));
ok('data', 'balance card renders real balance fields', card.includes('balance?.totalBalance') && card.includes('balance?.mainBalance') && card.includes('balance?.bonusBalance'));
ok('data', 'balance card uses shared WalletBalanceResponse type', card.includes("import type { WalletBalanceResponse } from '../../lib/wallet'"));

console.log('\n[states] 5 mandatory UI states');
for (const state of ['LIFF_INIT', 'IDLE', 'LOADING', 'SUCCESS', 'ERROR'] as const) {
  ok('states', `state ${state} is represented`, client.includes(`'${state}'`) || client.includes(`"${state}"`));
}
ok('states', 'root main has data-ui-state', client.includes('data-ui-state={uiState}'));
ok('states', 'LIFF_INIT renders loading skeleton', client.includes("uiState === 'LIFF_INIT'") && client.includes('กำลังโหลดกระเป๋าเงิน'));
ok('states', 'ERROR state has retry action', client.includes('ลองใหม่') && client.includes("load('init')"));
ok('states', 'ERROR state links to support', client.includes('href="/support"'));
ok('states', 'SUCCESS/refresh notice shown', client.includes("uiState === 'SUCCESS'") && client.includes('อัปเดตยอดเงินและรายการล่าสุดแล้ว'));
ok('states', 'empty ledger state rendered', client.includes('ยังไม่มีรายการธุรกรรม'));

console.log('\n[markers] balance/history/action markers');
ok('markers', 'balance marker present', client.includes('data-wallet-balance="true"'));
ok('markers', 'ledger/history marker present', client.includes('data-wallet-ledger="true"'));
ok('markers', 'actions marker present', client.includes('data-wallet-actions="true"'));
ok('markers', 'links action marker present', client.includes('data-wallet-actions="links"'));
ok('markers', 'refresh action exists', client.includes('รีเฟรชยอดเงิน') && client.includes("load('refresh')"));
ok('markers', 'ledger rows carry data-ledger-id', client.includes('data-ledger-id={i.id}'));
ok('markers', 'balance card aria label present', card.includes('aria-label="ยอดคงเหลือกระเป๋าเงิน"'));

console.log('\n[layout/a11y] structure and accessibility');
ok('a11y', 'one h1 on page', (client.match(/<h1[\s>]/g) ?? []).length === 1);
ok('a11y', 'h1 contains Thai title', client.includes('กระเป๋าเงิน'));
ok('a11y', 'main landmark present', client.includes('<main'));
ok('a11y', 'breadcrumb nav has aria-label', client.includes('aria-label="เส้นทางนำทาง"'));
ok('a11y', 'error uses role=alert', client.includes('role="alert"'));
ok('a11y', 'loading area is aria-busy', client.includes('aria-busy="true"'));
ok('a11y', 'Thai copy present', ['ยอดคงเหลือ', 'ประวัติธุรกรรม', 'ภาพรวมรายการล่าสุด'].every((t) => client.includes(t)));
ok('a11y', 'links to real routes only', ['/', '/orders', '/cart', '/storefront', '/support'].every((href) => client.includes(`href="${href}"`)));
ok('a11y', 'no unknown/fake routes', !/href="\/wallet\/topup"|href="\/wallet\/withdraw"|href="\/credits"/.test(client));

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
ok('css', 'focus-visible styling present', css.includes(':focus-visible'));
ok('css', 'no Tailwind @apply', !/@apply\b/.test(css));

console.log('\n[constraints] no Tailwind / no icon libs / zero new deps');
const combined = page + '\n' + client + '\n' + card;
ok('constraints', 'no Tailwind utility class patterns', !/\bclassName\s*=\s*"[^"]*(?:\bflex\b|\bgrid\b|px-|py-|text-|bg-|rounded-|mt-|mb-|gap-)/.test(combined));
ok('constraints', 'no lucide-react import', !combined.includes('lucide-react'));
ok('constraints', 'no react-icons import', !combined.includes('react-icons'));
ok('constraints', 'no @heroicons import', !combined.includes('@heroicons'));
ok('constraints', 'no font-awesome', !combined.includes('font-awesome') && !/fa-[a-z]/.test(combined));
ok('constraints', 'inline SVGs used in client', (client.match(/<svg\b/g) ?? []).length >= 4);
ok('constraints', 'no emoji icons in rendered markup', !/[🧾🛒🏪💬💰]/u.test(combined));

const depNames = Object.keys({ ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) });
ok('constraints', 'no tailwind dependency in frontend package', !depNames.some((d) => d.includes('tailwind')));
ok('constraints', 'no icon lib dependency in frontend package', !depNames.some((d) => /lucide|react-icons|heroicons|font-awesome|@fortawesome/.test(d)));
ok('constraints', 'no new wallet-specific deps added', !depNames.some((d) => /wallet|recharts|chart|framer-motion/.test(d)));

console.log('\nAll Phase 166 /wallet contracts passed.');
