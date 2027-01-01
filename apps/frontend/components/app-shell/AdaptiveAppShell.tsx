// SSOT Phase 167 D4/D9/D10 — Adaptive app shell wrapper
// Canonical: apps/frontend/components/app-shell/AdaptiveAppShell.tsx
// - One DOM contract for the 3 responsive targets:
//   mobile 390px (single column + bottom bar), iPad 1024px (icon rail + main),
//   desktop 1440px (240px sidebar + main + 300px right panel).
// - Slots stay optional so pages can adopt it incrementally.
'use client';

import React from 'react';
import type { PwaPersona } from '@repo/shared';
import styles from './app-shell.module.css';

export interface AdaptiveAppShellProps {
  persona?: PwaPersona;
  header?: React.ReactNode;
  sidebar?: React.ReactNode;
  rightPanel?: React.ReactNode;
  bottomBar?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  contentId?: string;
  'data-persona-template'?: string;
}

export function AdaptiveAppShell({
  persona = 'CLIENT',
  header,
  sidebar,
  rightPanel,
  bottomBar,
  children,
  className,
  contentClassName,
  contentId = 'main-content',
  ...rest
}: AdaptiveAppShellProps) {
  const hasSidebar = Boolean(sidebar);
  const hasRight = Boolean(rightPanel);
  const hasBottom = Boolean(bottomBar);
  return (
    <div
      className={`${styles.adaptiveShell} ${className ?? ''}`}
      data-adaptive-shell={persona}
      data-shell-breakpoints="390,1024,1440"
      {...rest}
    >
      {header}
      <div
        className={`${styles.adaptiveLayout} ${hasRight ? styles.adaptiveLayoutWithRight : ''}`}
        data-has-sidebar={hasSidebar}
      >
        {hasSidebar ? (
          <div className={styles.adaptiveSidebar} data-shell-slot="sidebar">
            {sidebar}
          </div>
        ) : null}
        <main
          id={contentId}
          className={`${styles.adaptiveMain} ${
            !hasBottom ? styles.adaptiveMainNoBottomBar : ''
          } ${contentClassName ?? ''}`}
        >
          {children}
        </main>
        {hasRight ? (
          <aside className={styles.adaptiveRightPanel} data-shell-slot="right-panel">
            {rightPanel}
          </aside>
        ) : null}
      </div>
      {bottomBar}
    </div>
  );
}

export default AdaptiveAppShell;
