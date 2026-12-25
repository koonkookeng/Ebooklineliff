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

import React, { Suspense } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { PERSONA_DEFINITIONS, personaHomePath, type PersonaId } from '../../lib/personas';
import { personaRouteOwner } from '../../lib/persona-routes';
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
  return (
    <label className={s.tenantSwitch}>
      {label}
      <select
        aria-label="เลือก Tenant / บริษัท"
        value={tenant}
        onChange={(e) => {
          const next = new URLSearchParams(window.location.search);
          next.set('tenant', e.target.value);
          router.replace(`${pathname}?${next.toString()}`);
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

export function ClientMainTemplate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '/';
  return (
    <div className={`${s.shell} ${s.shellLight}`} data-persona-template="CLIENT">
      <header className={s.topbar}>
        <Link className={s.brand} href="/storefront">
          <span className={s.brandMark} aria-hidden="true">S</span>
          <span className={s.brandText}><strong>Sovereign Apex</strong><small>นักอ่าน / ผู้เรียน · Ebook · Course · Ecommerce</small></span>
        </Link>
        <div className={s.topActions}>
          <Link className={s.pill} href="/flash-sale">⚡ Flash Sale</Link>
          <Link className={s.pill} href="/library">📚 คลังของฉัน</Link>
          <Link className={s.pill} href="/login/client">เข้าสู่ระบบ</Link>
        </div>
      </header>
      <div className={`${s.layout} ${s.layoutStudio}`}>
        <SidebarNav persona="CLIENT" tenant={useTenantParamSafe()} />
        <div className={s.main}>
          <MobileNav persona="CLIENT" tenant={useTenantParamSafe()} />
          <main className={`${s.content} ${s.clientContent}`}>{children}</main>
          <div className={s.clientBottomSpacer} aria-hidden="true" />
        </div>
      </div>
      <nav className={s.bottomBar} aria-label="เมนูหลักมือถือ">
        <ul className={s.bottomBarList}>
          {CLIENT_BOTTOM.map((t) => {
            const active = pathname === t.href || pathname.startsWith(`${t.href}/`) || (t.href === '/storefront' && pathname === '/');
            return (
              <li key={t.href}><Link href={t.href} className={`${s.bottomLink} ${active ? s.bottomLinkActive : ''}`} aria-current={active ? 'page' : undefined}><span className={s.bottomIcon} aria-hidden="true">{t.icon}</span>{t.label}</Link></li>
            );
          })}
        </ul>
      </nav>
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
    <div className={`${s.shell} ${s.shellLight}`} data-persona-template="CREATOR">
      <header className={s.topbar}>
        <Link className={s.brand} href="/merchant">
          <span className={s.brandMark} aria-hidden="true">S</span>
          <span className={s.brandText}><strong>Creator Studio</strong><small>ผู้สร้าง / ผู้ขาย / Merchant · Multi-Company</small></span>
        </Link>
        <div className={s.topActions}>
          <TenantSwitcher label="Tenant:" />
          <Link className={s.pill} href={`/merchant/studio${q}`}>⬆ Media / Chunk Queue</Link>
          <Link className={s.pill} href={`/seller/finance${q}`}>Ledger · WHT 3%/5% · 50 ทวิ</Link>
          <Link className={s.pill} href="/login/creator">เข้าสู่ระบบ Creator</Link>
        </div>
      </header>
      <div className={`${s.layout} ${s.layoutStudio}`}>
        <SidebarNav persona="CREATOR" tenant={tenant} />
        <div className={s.main}>
          <MobileNav persona="CREATOR" tenant={tenant} />
          <main className={s.content}>{children}</main>
        </div>
      </div>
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
  return (
    <div className={`${s.shell} ${s.shellDark}`} data-persona-template="ADMIN">
      <header className={s.topbar}>
        <Link className={s.brand} href="/admin">
          <span className={s.brandMark} aria-hidden="true">S</span>
          <span className={s.brandText}><strong>Admin HQ</strong><small>Tenant HQ · Enterprise Control Panel</small></span>
        </Link>
        <div className={s.topActions}>
          <TenantSwitcher label="Tenant Context:" />
          <span className={s.pill} title="กรองตามช่วงวันที่/สกุลเงินที่หน้า Analytics">📅 Global Date/Currency Filter</span>
          <span className={`${s.pill} ${s.pillOk}`}><span className={s.dot} aria-hidden="true" />SLA 99.9%+</span>
          <span className={s.pill}>Circuit Breaker: ปกติ</span>
          <Link className={s.pill} href="/login/admin">เข้าสู่ระบบ Admin</Link>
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
    </div>
  );
}

/** Dispatcher: picks the persona shell from the URL (same 92-route set on web + LINE). */
export function PersonaMainTemplate({ children, persona }: { children: React.ReactNode; persona?: PersonaId }) {
  const pathname = usePathname() ?? '/';
  if (isImmersiveRoute(pathname)) return <>{children}</>;
  // /merchant/* keeps its existing DashboardShell/MerchantSidebar (Creator shell)
  // to avoid a nested second sidebar; all other creator routes use CreatorMainTemplate.
  if (persona === 'CREATOR') return <CreatorMainTemplate>{children}</CreatorMainTemplate>;
  if (persona === 'ADMIN') return <AdminMainTemplate>{children}</AdminMainTemplate>;
  if (persona === 'CLIENT') return <ClientMainTemplate>{children}</ClientMainTemplate>;
  const owner = personaRouteOwner(pathname) ?? 'CLIENT';
  if (pathname.startsWith('/merchant')) return <>{children}</>;
  if (owner === 'ADMIN') return <AdminMainTemplate>{children}</AdminMainTemplate>;
  if (owner === 'CREATOR') return <CreatorMainTemplate>{children}</CreatorMainTemplate>;
  return <ClientMainTemplate>{children}</ClientMainTemplate>;
}

export default PersonaMainTemplate;
