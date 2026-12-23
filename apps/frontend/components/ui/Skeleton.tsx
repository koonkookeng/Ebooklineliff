// SSOT Phase 166 §5.1 (Task 3) — Skeleton primitive (LOADING state)
// Canonical: apps/frontend/components/ui/Skeleton.tsx
import React from 'react';
import styles from './ui.module.css';

export type SkeletonVariant = 'text' | 'card' | 'avatar';

export function Skeleton({
  variant = 'text',
  width,
  count = 1,
}: {
  variant?: SkeletonVariant;
  width?: string | number;
  count?: number;
}) {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          aria-hidden="true"
          className={[styles.skeleton, styles[`skeleton_${variant}`]].join(' ')}
          style={width !== undefined ? { width } : undefined}
        />
      ))}
    </>
  );
}

export default Skeleton;
