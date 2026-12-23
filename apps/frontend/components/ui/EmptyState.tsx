// SSOT Phase 166 §5.1/§2.2 (Task 3) — EmptyState primitive
// Canonical: apps/frontend/components/ui/EmptyState.tsx
import React from 'react';
import { Button } from './Button';
import styles from './ui.module.css';

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className={styles.state}>
      <p className={styles.stateTitle}>{title}</p>
      {description && <p className={styles.stateText}>{description}</p>}
      {actionLabel && onAction && (
        <div className={styles.stateActions}>
          <Button variant="primary" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}

export default EmptyState;
