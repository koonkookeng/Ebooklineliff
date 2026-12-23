// SSOT Phase 166 §5.1 (Task 3) — Badge primitive
// Canonical: apps/frontend/components/ui/Badge.tsx
import React from 'react';
import styles from './ui.module.css';

export type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger';

export function Badge({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={[styles.badge, styles[`badge_${tone}`], className].filter(Boolean).join(' ')}>
      {children}
    </span>
  );
}

export default Badge;
