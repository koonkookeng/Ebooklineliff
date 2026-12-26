'use client';

// SSOT screenshot/2_login/login.md § /login/success progress bar.
// Canonical: apps/frontend/app/login/success/success-redirect.tsx
// - 3-second countdown to the role's persona frontend with a visible progress
//   bar; the user can leave immediately or sign out. Cleans its timer on unmount.
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogoutButton } from './logout-button';
import styles from '../login.module.css';

const TOTAL_SEC = 3;

export function SuccessRedirect({
  destination,
  personaLabel,
}: {
  destination: string;
  personaLabel: string;
}) {
  const router = useRouter();
  const [remaining, setRemaining] = useState(TOTAL_SEC);

  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => {
      const left = Math.max(0, TOTAL_SEC - (Date.now() - started) / 1000);
      setRemaining(left);
      if (left <= 0) {
        clearInterval(timer);
        router.replace(destination);
      }
    }, 100);
    return () => clearInterval(timer);
  }, [destination, router]);

  const pct = Math.round(((TOTAL_SEC - remaining) / TOTAL_SEC) * 100);

  return (
    <>
      <div className={styles.progressWrap}>
        <div
          className={styles.progressTrack}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          aria-label={`ความคืบหน้ากลับไปยัง ${personaLabel} Frontend`}
        >
          <div className={styles.progressFill} style={{ width: `${pct}%` }} />
        </div>
        <p className={styles.progressCaption}>
          <span>กำลังพาไปยัง {personaLabel} Frontend…</span>
          <span>{Math.ceil(remaining)} วินาที</span>
        </p>
      </div>
      <div className={styles.successActions}>
        <a className={`${styles.button} ${styles.primary}`} href={destination}>
          ไปยัง {personaLabel} Frontend
        </a>
        <LogoutButton />
      </div>
    </>
  );
}

export default SuccessRedirect;
