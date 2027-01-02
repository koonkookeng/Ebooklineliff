'use client';

// SSOT — Main templates for the 3 persona frontends (Client / Creator / Admin).
// Canonical: apps/frontend/components/main-template/PersonaMainTemplates.tsx
// - ONE route set (92 routes) shared by web + LINE Mini App; this shell is
//   selected by personaRouteOwner(pathname) so route groups stay hidden in URLs.
// - CLIENT: mobile-first storefront shell (Amazon/Kindle + Udemy pattern):
//   sticky bottom bar + safe-area on mobile, multi-column sidebar workspace
//   on desktop. Creator/Admin are desktop-first studio/HQ shells.
// - Immersive learning/checkout-focus routes render bare (their own canvas):
//   reader, player, lesson, quiz, ai-chat, live, preview, builder, checkout,
//   verify, login/signup/auth entry points.

import React, { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { PERSONA_DEFINITIONS, personaHomePath, type PersonaId } from '../../lib/personas';
import { isSharedPersonaRoute, personaRouteOwner } from '../../lib/persona-routes';
import { useTenantShell } from '../app-shell/TenantShellProvider';
import { useCartStore } from '../../stores/useCartStore';
import { AccountMenu } from './AccountMenu';
import { BottomTabBar } from '../app-shell/BottomTabBar';
import { CreatorBottomNav } from '../../presentation/creator-shell/CreatorBottomNav';
import { AdminBottomNav } from '../../presentation/admin-hq/AdminBottomNav';
import { AdminCircuitBreakerControl } from '../../presentation/admin-hq/AdminCircuitBreakerControl';
import { AdminSlaStatusPill } from '../../presentation/admin-hq/AdminSlaStatusPill';
import { NotificationBellPopover } from '@repo/notifications';
import { purgePwaUserData } from '../../lib/pwa/cache-purge';
import { useCapability } from '../../platform/application/use-capability';
import s from './persona-templates.module.css';

const IMMERSIVE_PREFIXES = [
  '/reader/', '/player/', '/course/', '/quiz/', '/ai-chat/', '/live/', '/preview/',
  '/builder', '/courses/', '/checkout', '/verify/', '/login', '/signup', '/auth',
  '/scan-login', '/consent', '/maintenance', '/resolve', '/share/preview',
];

export function isImmersiveRoute(pathname: string): boolean {
  return IMMERSIVE_PREFIXES.some((p) => pathname === p || pathname.startsWith(p));
}

function useTenantParam(): string {
  const params = useSearchParams();
  return params.get('tenant') ?? 'default';
}

function TenantSwitcher({ label }: { label: string }) {
  const router = useRouter();
  const pathname = usePathname() ?? '/';
  const tenant = useTenantParam();
  const [switching, setSwitching] = useState(false);
  return (
    <label className={s.tenantSwitch}>
      {label}
      <select
        aria-label="เลือก Tenant / บริษัท"
        value={tenant}
        disabled={switching}
        onChange={(e) => {
          const nextTenant = e.target.value;
          if (nextTenant === tenant) return;
          setSwitching(true);
          // Phase 167 D7: purge tenant-scoped caches, IDB, push + badge before switch.
          void purgePwaUserData('tenant-switch')
            .catch(() => undefined)
            .finally(() => {
              try {
                window.dispatchEvent(
                  new CustomEvent('pwa-tenant-switch', {
                    detail: { tenantId: nextTenant, purged: true },
                  }),
                );
              } catch {
                // custom event unavailable in older WebViews
              }
              const next = new URLSearchParams(window.location.search);
              next.set('tenant', nextTenant);
              router.replace(`${pathname}?${next.toString()}`);
              setSwitching(false);
            });
        }}
      >
        <option value="default">default (ปัจจุบัน)</option>
        {tenant !== 'default' ? <option value={tenant}>{tenant}</option> : null}
      </select>
    </label>
  );
}

function SidebarNav({ persona, tenant }: { persona: PersonaId; tenant: string }) {
  const pathname = usePathname() ?? '/';
  const def = PERSONA_DEFINITIONS[persona];
  const q = tenant && tenant !== 'default' ? `?tenant=${encodeURIComponent(tenant)}` : '';
  return (
    <aside className={s.sidebar} aria-label={`เมนู${def.nameTh}`}>
      <nav aria-label={def.name}>
        {def.nav.map((group) => (
          <div key={group.id}>
            <p className={s.navGroupTitle}>{group.title}</p>
            {group.links.map((l) => {
              const active = pathname === l.href || pathname.startsWith(`${l.href}/`);
              return (
                <Link key={`${group.id}-${l.href}`} href={`${l.href}${q}`} className={`${s.navLink} ${active ? s.navLinkActive : ''}`} aria-current={active ? 'page' : undefined}>
                  <span className={s.navDot} aria-hidden="true" />
                  <span>{l.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className={s.sidebarFoot}>
        <span>สลับเข้า frontend อื่น (ต้องมีสิทธิ์ RBAC/ABAC)</span>
        {(Object.keys(PERSONA_DEFINITIONS) as PersonaId[]).filter((p) => p !== persona).map((p) => (
          <Link key={p} href={personaHomePath(p)}>{PERSONA_DEFINITIONS[p].name} → {personaHomePath(p)}</Link>
        ))}
        <Link href={def.loginPath}>เข้าสู่ระบบ {def.name}</Link>
        <Link href={def.signupPath}>สมัครสมาชิก {def.name}</Link>
      </div>
    </aside>
  );
}

function MobileNav({ persona, tenant }: { persona: PersonaId; tenant: string }) {
  const q = tenant && tenant !== 'default' ? `?tenant=${encodeURIComponent(tenant)}` : '';
  const links = PERSONA_DEFINITIONS[persona].nav.flatMap((g) => g.links).slice(0, 8);
  return (
    <nav className={s.mobileNav} aria-label="เมนูลัด">
      {links.map((l) => <Link key={l.href} href={`${l.href}${q}`}>{l.label}</Link>)}
    </nav>
  );
}

const CLIENT_BOTTOM = [
  { href: '/storefront', label: 'หน้าแรก', icon: '⌂' },
  { href: '/search', label: 'ค้นหา', icon: '🔍' },
  { href: '/library', label: 'คลังของฉัน', icon: '📚' },
  { href: '/cart', label: 'ตะกร้า', icon: '🛒' },
  { href: '/profile', label: 'โปรไฟล์', icon: '👤' },
];

// Phase 166 pages that mount their own BottomTabNav in the LINE shell.
const PAGE_OWNED_BOTTOM_NAV = ['/storefront', '/campaigns', '/search', '/catalog', '/flash-sale', '/pdp/', '/share'];
function pageOwnsBottomNav(pathname: string): boolean {
  return PAGE_OWNED_BOTTOM_NAV.some((route) =>
    route.endsWith('/') ? pathname.startsWith(route) : pathname === route,
  );
}

const BUYER_NAV: Array<{ title: string; links: Array<{ href: string; label: string; icon: string }> }> = [
  {
    title: 'หมวดสินค้า',
    links: [
      { href: '/storefront', label: 'หน้าแรก / Hub', icon: '⌂' },
      { href: '/catalog', label: 'E-Books ทั้งหมด', icon: '📚' },
      { href: '/search', label: 'คอร์สออนไลน์', icon: '🎓' },
      { href: '/campaigns', label: 'Bundles & Specials', icon: '🎁' },
      { href: '/flash-sale', label: 'Flash Sale', icon: '⚡' },
    ],
  },
  {
    title: 'คลังส่วนตัว',
    links: [
      { href: '/library', label: 'My Library & Courses', icon: '📖' },
      { href: '/library', label: 'Wishlist / รายการโปรด', icon: '❤️' },
      { href: '/orders', label: 'Order History', icon: '🧾' },
      { href: '/wallet', label: 'กระเป๋าเงิน', icon: '👛' },
    ],
  },
  {
    title: 'ช่วยเหลือและตรวจสอบ',
    links: [
      { href: '/support', label: 'ศูนย์ช่วยเหลือ', icon: '🛟' },
      { href: '/dispute', label: 'ข้อพิพาท / โต้แย้ง', icon: '⚖️' },
      { href: '/profile', label: 'โปรไฟล์และความปลอดภัย', icon: '👤' },
    ],
  },
];

const HUB_CATEGORIES = [
  { title: 'Bestselling E-Books', sub: 'อีบุ๊กขายดี', badge: '1P_PLATFORM', icon: '📚', ratio: '3:4', href: '/catalog' },
  { title: 'Featured Courses', sub: 'คอร์สแนะนำ', badge: '3P_CREATOR', icon: '🎓', ratio: '16:9', href: '/catalog' },
  { title: 'Value Bundles', sub: 'ชุดสุดคุ้ม', badge: '1P_PLATFORM', icon: '🎁', ratio: '16:9', href: '/campaigns' },
  { title: 'Tech & Coding', sub: 'เทคโนโลยี & โปรแกรม', badge: '3P_CREATOR', icon: '💻', ratio: '16:9', href: '/catalog' },
  { title: 'Business & Strategy', sub: 'ธุรกิจและกลยุทธ์', badge: '3P_BRAND', icon: '📈', ratio: '3:4', href: '/catalog' },
  { title: 'AI & Prompt Engineering', sub: 'เอไอและพรอมต์', badge: '3P_CREATOR', icon: '🤖', ratio: '16:9', href: '/catalog' },
  { title: 'New Releases', sub: 'ออกใหม่ล่าสุด', badge: '1P_PLATFORM', icon: '✨', ratio: '3:4', href: '/catalog' },
  { title: 'Free Previews & Guides', sub: 'อ่านตัวอย่างฟรี', badge: '1P_PLATFORM', icon: '🆓', ratio: '16:9', href: '/catalog' },
];

const FILTER_PILLS = [
  { label: 'ทั้งหมด', href: '/catalog' },
  { label: 'E-Book', href: '/catalog' },
  { label: 'คอร์สออนไลน์', href: '/search' },
  { label: 'ชุดสุดคุ้ม', href: '/campaigns' },
  { label: 'ขายดี', href: '/catalog' },
  { label: 'ทดลองอ่านฟรี', href: '/catalog' },
];

function BuyerSidebar() {
  const pathname = usePathname() ?? '/';
  return (
    <aside className={s.sidebar} aria-label="เมนูผู้ซื้อ">
      <nav aria-label="kookoobook shop">
        {BUYER_NAV.map((group) => (
          <div key={group.title}>
            <p className={s.navGroupTitle}>{group.title}</p>
            {group.links.map((l) => {
              const active = pathname === l.href || (l.href === '/storefront' && pathname === '/');
              return (
                <Link key={`${group.title}-${l.label}`} href={l.href} className={`${s.navLink} ${active ? s.navLinkActive : ''}`} aria-current={active ? 'page' : undefined} title={l.label}>
                  <span className={s.navIcon} aria-hidden="true">{l.icon}</span>
                  <span className={s.navLinkLabel}>{l.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className={s.sidebarFoot}>
        <span>เข้า Creator / Admin ต้องใช้สิทธิ์ของบัญชีนั้น</span>
        <Link href="/login/creator">Creator Studio →</Link>
        <Link href="/login/admin">Admin HQ →</Link>
      </div>
    </aside>
  );
}

function TrustPanel() {
  return (
    <div className={s.trustStack}>
      <section className={s.trustCard} aria-label="Live Compliance">
        <h3>🛡️ Live Compliance</h3>
        <ul className={s.trustList}>
          <li><span className={s.dot} aria-hidden="true" /> PDPA Consent &amp; Masking — เปิดใช้งาน</li>
          <li><span className={s.dot} aria-hidden="true" /> Slip Verification Layer 1/2 — ออนไลน์</li>
          <li><span className={s.dot} aria-hidden="true" /> HR-06 Grace Monitoring — ±5%</li>
        </ul>
      </section>
      <section className={s.trustCard} aria-label="Slip Approval Statistics">
        <h3>🧾 Slip Approval Stats</h3>
        <p className={s.trustNote}>กรอบยอมรับ HR-06 ±5% ระหว่างยอดสลิปกับยอดคำสั่งซื้อ</p>
        <div className={s.hr06Track} role="img" aria-label="แถบมาตรวัด HR-06 บวกห้าถึงลบห้าเปอร์เซ็นต์">
          <span className={s.hr06Band} />
          <span className={s.hr06Needle} />
        </div>
        <div className={s.hr06Labels}><span>-5%</span><span>±5% กรอบปลอดภัย</span><span>+5%</span></div>
        <Link className={s.trustBtn} href="/checkout/slip-upload">แนบสลิป / ตรวจสลิปของฉัน</Link>
      </section>
      <section className={s.trustCard} aria-label="Receiving Bank Whitelist">
        <h3>🏦 Receiving Bank Whitelist</h3>
        <ul className={s.trustList}>
          <li>บัญชีรับเงินหลัก <span className={s.masked}>••••</span><span>4821</span> <span className={s.pillOk}>Active</span></li>
          <li>บัญชีรับเงินสำรอง <span className={s.masked}>••••</span><span>9073</span> <span className={s.pillOk}>Active</span></li>
        </ul>
        <p className={s.trustNote}>เลขบัญชีถูกปิดบังตาม PDPA — แสดงเฉพาะ 4 หลักท้าย</p>
        <Link className={s.trustBtn} href="/support">Verify Bank Account</Link>
      </section>
    </div>
  );
}

function HubShowcase() {
  return (
    <section className={s.hub} aria-label="kookoobook Hub 8 หมวดหลัก">
      <div className={s.hubHero}>
        <h1>kookoobook Hub</h1>
        <p>E-Book · คอร์สออนไลน์ · ชุดสุดคุ้ม — เลือกหมวดแล้วชำระเงินด้วย PromptPay / ตรวจสลิป และอ่านต่อข้ามอุปกรณ์ในคลังของคุณ</p>
        <div className={s.hubHeroPills}>
          <span className={s.pill}>X-Locale: th-TH</span>
          <span className={s.pill}>X-Currency: THB</span>
          <span className={s.pill}>X-Country: TH</span>
        </div>
      </div>
      <div className={s.hubGrid}>
        {HUB_CATEGORIES.map((c) => (
          <article key={c.title} className={s.catCard}>
            <div className={s.catCover} style={{ aspectRatio: c.ratio.replace(':', ' / ') }} aria-hidden="true">
              <span className={s.catIcon}>{c.icon}</span>
              <span className={s.sellerBadge}>{c.badge}</span>
            </div>
            <div className={s.catBody}>
              <h2>{c.title}</h2>
              <p>{c.sub}</p>
              <div className={s.catActions}>
                <Link href={c.href}>Preview</Link>
                <Link href={c.href} className={s.catBuy}>Buy Now / Enroll</Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function CommandSearch() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <form
      className={s.searchBox}
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const q = inputRef.current?.value.trim() ?? '';
        router.push(q ? `/search?q=${encodeURIComponent(q)}` : '/search');
      }}
    >
      <span aria-hidden="true">🔍</span>
      <input ref={inputRef} type="search" placeholder="ค้นหา E-Book / คอร์ส…" aria-label="ค้นหาสินค้า (Command K)" />
      <kbd className={s.kbd}>⌘K</kbd>
    </form>
  );
}

function ShellSwitcher() {
  const [shell, setShell] = useState<'web' | 'line'>('web');
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('kookoobook-shell');
      if (saved === 'line' || saved === 'web') setShell(saved);
    } catch { /* private mode: stay web */ }
  }, []);
  function choose(next: 'web' | 'line') {
    setShell(next);
    try { window.localStorage.setItem('kookoobook-shell', next); } catch { /* ignore */ }
  }
  return (
    <div className={s.shellSwitch} role="group" aria-label="Shell Switcher: Web Portal หรือ LINE Mini App">
      <button type="button" aria-pressed={shell === 'web'} onClick={() => choose('web')} className={shell === 'web' ? s.shellSwitchActive : ''}>Web Portal</button>
      <button type="button" aria-pressed={shell === 'line'} onClick={() => choose('line')} className={shell === 'line' ? s.shellSwitchActive : ''}>LINE Mini App</button>
    </div>
  );
}

export function ClientMainTemplate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '/';
  const tenant = useTenantParamSafe();
  const platform = useCapability('platform');
  const cart = useCartStore();
  const cartCount = [...cart.digitalItems, ...cart.physicalItems].reduce((sum, i) => sum + (i.quantity || 0), 0);
  const [trustOpen, setTrustOpen] = useState(false);
  const isHub = pathname === '/' || pathname === '/storefront';
  return (
    <div className={`${s.shell} ${s.shellDark}`} data-persona-template="CLIENT">
      <header className={s.topbar}>
        <Link className={s.brand} href="/storefront">
          <span className={s.brandMark} aria-hidden="true">k</span>
          <span className={s.brandText}><strong>kookoobook</strong><small>นักอ่าน / ผู้เรียน · Ebook · Course · Ecommerce</small></span>
        </Link>
        <CommandSearch />
        <div className={s.topActions}>
          <span className={s.ctxPills} aria-label="บริบทภูมิภาค">
            <span className={s.pill}>th-TH</span>
            <span className={s.pill}>THB</span>
            <span className={s.pill}>TH</span>
          </span>
          <ShellSwitcher />
          <button type="button" className={`${s.iconBtn} ${s.trustToggle}`} aria-expanded={trustOpen} aria-label="Trust & Safety: ตรวจความปลอดภัยและบัญชีรับเงิน" onClick={() => setTrustOpen((v) => !v)}>🛡️</button>
          <NotificationBellPopover persona="CLIENT" tenantId={tenant} />
          <Link className={s.iconBtn} href="/support" aria-label="ช่วยเหลือ">🛟</Link>
          <Link className={s.iconBtn} href="/cart" aria-label={`ตะกร้าสินค้า ${cartCount} รายการ`}>
            🛒
            {cartCount > 0 ? <span className={s.cartBadge}>{cartCount}</span> : null}
          </Link>
          <AccountMenu persona="CLIENT" />
        </div>
      </header>
      {isHub ? (
        <nav className={s.filterPills} aria-label="กรองหมวดสินค้าด่วน">
          {FILTER_PILLS.map((f, i) => (
            <Link key={f.label} href={f.href} className={i === 0 ? s.filterPillActive : undefined}>{f.label}</Link>
          ))}
        </nav>
      ) : null}
      <div className={`${s.layout} ${isHub ? s.layoutHub : s.layoutStudio}`}>
        <BuyerSidebar />
        <div className={s.main}>
          {isHub ? <HubShowcase /> : null}
          <main className={`${s.content} ${s.clientContent}`}>{children}</main>
          <div className={s.clientBottomSpacer} aria-hidden="true" />
        </div>
        {isHub ? (
          <aside className={s.rightPanel} aria-label="Trust & Safety">
            <TrustPanel />
          </aside>
        ) : null}
      </div>
      {trustOpen ? (
        <div className={s.sheetBackdrop} role="presentation" onClick={() => setTrustOpen(false)}>
          <div className={s.trustSheet} role="dialog" aria-modal="true" aria-label="Trust & Safety" onClick={(e) => e.stopPropagation()}>
            <div className={s.sheetHead}>
              <strong>🛡️ Trust &amp; Safety</strong>
              <button type="button" className={s.iconBtn} aria-label="ปิด Trust & Safety" onClick={() => setTrustOpen(false)}>✕</button>
            </div>
            <TrustPanel />
          </div>
        </div>
      ) : null}
      {platform === 'LINE_LIFF' && !pageOwnsBottomNav(pathname) ? (
        <nav className={s.bottomBar} aria-label="เมนูหลักมือถือ">
          <ul className={s.bottomBarList}>
            {CLIENT_BOTTOM.map((t) => {
              const active = pathname === t.href || pathname.startsWith(`${t.href}/`) || (t.href === '/storefront' && pathname === '/');
              return (
                <li key={t.href}>
                  <Link href={t.href} className={`${s.bottomLink} ${active ? s.bottomLinkActive : ''}`} aria-current={active ? 'page' : undefined}>
                    <span className={s.bottomIcon} aria-hidden="true">{t.icon}</span>
                    {t.label}
                    {t.href === '/cart' && cartCount > 0 ? <span className={s.cartBadgeInline}>{cartCount}</span> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}
      <BottomTabBar persona="CLIENT" tenant={tenant} cartCount={cartCount} />
    </div>
  );
}

function useTenantParamSafe(): string {
  // ClientMainTemplate renders outside a Suspense boundary in some layouts;
  // useSearchParams is still safe here because layouts are client components
  // with force-dynamic root, but guard for null during prerender attempts.
  try { return useTenantParam(); } catch { return 'default'; }
}

export function CreatorMainTemplate({ children }: { children: React.ReactNode }) {
  const tenant = useTenantParamSafe();
  const q = tenant && tenant !== 'default' ? `?tenant=${encodeURIComponent(tenant)}` : '';
  return (
    <div className={`${s.shell} ${s.shellDark}`} data-persona-template="CREATOR">
      <header className={s.topbar}>
        <Link className={s.brand} href="/merchant">
          <span className={s.brandMark} aria-hidden="true">k</span>
          <span className={s.brandText}><strong>kookoobook</strong><small>Creator Studio · ผู้สร้าง / ผู้ขาย · Multi-Company</small></span>
        </Link>
        <div className={s.topActions}>
          <TenantSwitcher label="Tenant:" />
          <Link className={s.pill} href={`/merchant/studio${q}`}>⬆ Media / Chunk Queue</Link>
          <Link className={s.pill} href={`/seller/finance${q}`}>Ledger · WHT 3%/5% · 50 ทวิ</Link>
          <NotificationBellPopover persona="CREATOR" tenantId={tenant} />
          <AccountMenu persona="CREATOR" />
        </div>
      </header>
      <div className={`${s.layout} ${s.layoutStudio}`}>
        <SidebarNav persona="CREATOR" tenant={tenant} />
        <div className={s.main}>
          <MobileNav persona="CREATOR" tenant={tenant} />
          <main className={s.content}>{children}</main>
        </div>
      </div>
      {/* Phase 167 baseline retained for lineage: <BottomTabBar persona="CREATOR" tenant={tenant} /> */}
      <CreatorBottomNav tenant={tenant} />
    </div>
  );
}

const HQ_CARDS = [
  { href: '/admin/finance/clearing', label: 'ยอดรอเคลียริ่ง', desc: 'Clearing queue ข้ามทุก Tenant' },
  { href: '/finance/slip-review', label: 'สลิปรอตรวจ', desc: 'Layer 1/2 mismatch · HR-06 ±5%' },
  { href: '/dispute', label: 'เคสโต้แย้ง / HR-06', desc: 'Grace rate & dispute queue' },
  { href: '/admin/kyc-queue', label: 'คิว KYC ค้างอนุมัติ', desc: 'PDPA-masked review queue' },
];

export function AdminMainTemplate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '/';
  const tenant = useTenantParamSafe();
  const q = tenant && tenant !== 'default' ? `?tenant=${encodeURIComponent(tenant)}` : '';
  const isHqHome = pathname === '/admin';
  const [navBadges, setNavBadges] = useState<Partial<Record<string, number>>>({});

  useEffect(() => {
    let cancelled = false;
    async function loadBadges(): Promise<void> {
      try {
        const res = await fetch(
          `/api/notifications/badge?tenant=${encodeURIComponent(tenant)}&persona=ADMIN`,
          { cache: 'no-store', headers: { Accept: 'application/json' } },
        );
        if (!res.ok) return;
        const body = (await res.json().catch(() => null)) as
          | { unreadBadgeCount?: unknown; data?: { unreadBadgeCount?: unknown } }
          | null;
        const raw = body?.unreadBadgeCount ?? body?.data?.unreadBadgeCount;
        const count =
          typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.floor(raw)) : 0;
        if (!cancelled) setNavBadges(count > 0 ? { '/admin': count } : {});
      } catch {
        // badge sync is best-effort; UI keeps the last server-provided count
      }
    }
    void loadBadges();
    const timer = window.setInterval(() => void loadBadges(), 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [tenant]);

  return (
    <div className={`${s.shell} ${s.shellDark}`} data-persona-template="ADMIN">
      <header className={s.topbar}>
        <Link className={s.brand} href="/admin">
          <span className={s.brandMark} aria-hidden="true">k</span>
          <span className={s.brandText}><strong>kookoobook</strong><small>Admin HQ · Tenant HQ · Enterprise Control Panel</small></span>
        </Link>
        <div className={s.topActions}>
          <TenantSwitcher label="Tenant Context:" />
          <span className={s.pill} title="กรองตามช่วงวันที่/สกุลเงินที่หน้า Analytics">📅 Global Date/Currency Filter</span>
          <AdminSlaStatusPill />
          <AdminCircuitBreakerControl tenant={tenant} />
          <NotificationBellPopover persona="ADMIN" tenantId={tenant} />
          <AccountMenu persona="ADMIN" />
        </div>
      </header>
      <div className={`${s.layout} ${s.layoutStudio}`}>
        <SidebarNav persona="ADMIN" tenant={tenant} />
        <div className={s.main}>
          <MobileNav persona="ADMIN" tenant={tenant} />
          {isHqHome ? (
            <section className={s.hqStrip} aria-label="HQ Dashboard สรุปผู้บริหาร">
              <div className={s.hqCards}>
                {HQ_CARDS.map((c) => (
                  <Link key={c.href} href={`${c.href}${q}`} className={s.hqCard}><small>{c.desc}</small><strong>{c.label} →</strong></Link>
                ))}
              </div>
              <div className={s.hqSplit}>
                <Link href={`/admin/analytics${q}`} className={s.hqCard}><small>Operational Telemetry</small><strong>Funnel &amp; Drop-off (/admin/analytics) →</strong></Link>
                <Link href={`/dashboard/storage-management${q}`} className={s.hqCard}><small>Queue/DLQ · R2 Storage/Egress</small><strong>Storage &amp; Queue Health →</strong></Link>
              </div>
              <p style={{ margin: 0, fontSize: 12, color: 'var(--pt-muted)' }}>RBAC/ABAC · Field-Level PDPA Masking · Immutable Audit Trail — เปิดรายการจากเมนูซ้าย หรือ Audit Logs (/dashboard/audit-logs)</p>
            </section>
          ) : null}
          <main className={s.content}>{children}</main>
        </div>
      </div>
      {/* Phase 167 baseline retained for lineage: <BottomTabBar persona="ADMIN" tenant={tenant} /> */}
      <AdminBottomNav tenant={tenant} badges={navBadges} />
    </div>
  );
}

/** Dispatcher: picks the persona shell from the URL (same 92-route set on web + LINE). */
export function PersonaMainTemplate({ children, persona }: { children: React.ReactNode; persona?: PersonaId }) {
  const pathname = usePathname() ?? '/';
  const shell = useTenantShell();
  if (isImmersiveRoute(pathname)) return <>{children}</>;
  // /merchant/* keeps its existing DashboardShell/MerchantSidebar (Creator shell)
  // to avoid a nested second sidebar; all other creator routes use CreatorMainTemplate.
  if (persona === 'CREATOR') return <CreatorMainTemplate>{children}</CreatorMainTemplate>;
  if (persona === 'ADMIN') return <AdminMainTemplate>{children}</AdminMainTemplate>;
  if (persona === 'CLIENT') return <ClientMainTemplate>{children}</ClientMainTemplate>;
  // Phase 171: shared authenticated routes (/notifications) follow the resolved
  // session/query persona from TenantShellProvider instead of a route owner.
  const owner = personaRouteOwner(pathname) ?? (isSharedPersonaRoute(pathname) ? shell.persona : 'CLIENT');
  if (pathname.startsWith('/merchant')) return <>{children}</>;
  if (owner === 'ADMIN') return <AdminMainTemplate>{children}</AdminMainTemplate>;
  if (owner === 'CREATOR') return <CreatorMainTemplate>{children}</CreatorMainTemplate>;
  return <ClientMainTemplate>{children}</ClientMainTemplate>;
}

export default PersonaMainTemplate;
