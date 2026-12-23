// SSOT Phase 166 §5.1/§2.2 (Task 3) — ErrorState primitive (ERROR state)
// Canonical: apps/frontend/components/ui/ErrorState.tsx
'use client';

import React from 'react';
import { Button } from './Button';
import styles from './ui.module.css';

export function ErrorState({
  title = 'เกิดข้อผิดพลาด',
  description = 'ไม่สามารถโหลดข้อมูลได้ในขณะนี้',
  onRetry,
  supportHref = '/support',
  supportLabel = 'ติดต่อฝ่ายสนับสนุน',
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
  supportHref?: string;
  supportLabel?: string;
}) {
  return (
    <div className={styles.state} role="alert">
      <p className={styles.stateTitle}>{title}</p>
      <p className={styles.stateText}>{description}</p>
      <div className={styles.stateActions}>
        {onRetry && (
          <Button variant="primary" size="sm" onClick={onRetry}>
            ลองใหม่
          </Button>
        )}
        <a className={styles.stateText} href={supportHref}>
          {supportLabel}
        </a>
      </div>
    </div>
  );
}

export default ErrorState;
