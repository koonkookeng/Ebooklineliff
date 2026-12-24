// SSOT Phase 017 §6 — Web wallet page (Sovereign Apex / Deep Navy Slate)
// Canonical: apps/frontend/app/(web)/wallet/page.tsx
import { Suspense } from 'react';
import WalletClient from '../../../components/wallet/WalletClient';
import styles from '../../../components/wallet/wallet.module.css';

export default function WebWalletPage() {
  return (
    <Suspense
      fallback={
        <main className={styles.page} aria-busy="true">
          <div className={styles.shell}>
            <div className={styles.skeleton} />
          </div>
        </main>
      }
    >
      <WalletClient />
    </Suspense>
  );
}
