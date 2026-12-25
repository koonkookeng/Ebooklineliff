'use client';

// SSOT — Backward-compatible MainTemplate shim.
// Canonical: apps/frontend/components/main-template/MainTemplate.tsx
// The persistent persona shell (Client / Creator / Admin) now lives in the
// route-group layouts via PersonaMainTemplate, so this component only renders
// the per-page header + children. This fixes the previous missing default
// export (pages imported `MainTemplate` by default and failed to compile)
// and prevents a nested second sidebar. New pages should NOT wrap content in
// MainTemplate — the group layout already provides the persona main template.

import React from 'react';
import type { PersonaId } from '../../lib/personas';
import s from './persona-templates.module.css';

export type MainTemplateNavItem = { href: string; label: string; hint?: string; icon?: string };

export type MainTemplateProps = {
  children: React.ReactNode;
  /** @deprecated nav is owned by the persona layout shell; kept for compat. */
  navItems?: MainTemplateNavItem[];
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  activeHref?: string;
  kicker?: string;
  pageTitle?: string;
  pageSubtitle?: string;
  persona?: PersonaId;
};

export function MainTemplate({ children, title, subtitle, actions, kicker, pageTitle, pageSubtitle }: MainTemplateProps) {
  const heading = pageTitle ?? title;
  return (
    <>
      {heading ? (
        <div className={s.pageHead}>
          {kicker ? <span className={s.kicker}>{kicker}</span> : null}
          <h1>{heading}</h1>
          {(pageSubtitle ?? subtitle) ? <p>{pageSubtitle ?? subtitle}</p> : null}
          {actions}
        </div>
      ) : null}
      {children}
    </>
  );
}

export default MainTemplate;
