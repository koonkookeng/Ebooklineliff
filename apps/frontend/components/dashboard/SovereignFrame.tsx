'use client';

import React from 'react';
import { AccountMenu } from '../main-template/AccountMenu';
import s from './dashboard.module.css';

type NavItem = { href: string; label: string };

export function SovereignFrame({
  kicker,
  title,
  subtitle,
  nav,
  actions,
  children,
}: {
  kicker: string;
  title: string;
  subtitle?: string;
  nav?: NavItem[];
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className={s.shell} style={{ gridTemplateColumns: '1fr' }}>
      <div className={s.main}>
        <header className={s.topbar}>
          <div className={s.topbarLeft}>
            <div className={s.brandMark} aria-hidden="true">S</div>
            <div>
              <div className={s.topbarTitle}>{title}</div>
              {subtitle ? <div className={s.topbarSub}>{subtitle}</div> : null}
            </div>
          </div>
          <div className={s.topbarRight}>
            {actions}
            <span className={s.envPill}><span className={s.envDot} aria-hidden="true" />SOVEREIGN</span>
            <AccountMenu />
          </div>
        </header>
        {nav && nav.length > 0 ? (
          <div style={{ padding: '0 24px', borderBottom: '1px solid rgba(148,163,184,0.16)', background: 'rgba(10,18,31,0.55)' }}>
            <nav style={{ display: 'flex', gap: 8, flexWrap: 'wrap', padding: '10px 0' }} aria-label="เมนูย่อย">
              {nav.map((item) => (
                <a key={item.href} href={item.href} className={s.btnSecondary} style={{ textDecoration: 'none', padding: '8px 12px' }}>
                  {item.label}
                </a>
              ))}
            </nav>
          </div>
        ) : null}
        <main className={s.content}>
          <div className={s.page}>
            <div className={s.pageHeader}>
              <div className={s.pageHeaderText}>
                <span className={s.kicker}>{kicker}</span>
                <h1 className={s.title}>{title}</h1>
                {subtitle ? <p className={s.subtitle}>{subtitle}</p> : null}
              </div>
            </div>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

export { s as sovereignStyles };
