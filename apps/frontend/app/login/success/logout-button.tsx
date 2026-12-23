'use client';

// SSOT Phase 131 §6.10 + screenshot/2_login/login.md — sign-out control.
import { useState } from 'react';
import styles from '../login.module.css';

export function LogoutButton() {
  const [busy, setBusy] = useState(false);

  async function signOut(): Promise<void> {
    if (busy) return;
    setBusy(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } finally {
      window.location.href = '/login';
    }
  }

  return (
    <button className={styles.ghostButton} type="button" onClick={signOut} disabled={busy}>
      {busy ? 'กำลังออกจากระบบ…' : 'ออกจากระบบ'}
    </button>
  );
}

export default LogoutButton;
