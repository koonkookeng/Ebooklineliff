// SSOT screenshot/7_maintain/maintainance.md (page 7/92) — /maintenance entry.
// Canonical: apps/frontend/app/(liff)/maintenance/page.tsx
// - Thin entry: the Sovereign Apex maintenance island owns the 5 states,
//   the real readiness feed and every breakpoint.
// - Never white-screens: a branded fallback renders while the island loads.
import { Suspense } from 'react';
import { MaintenanceStatus } from '../../../components/maintenance/MaintenanceStatus';
import styles from '../../../components/maintenance/maintenance.module.css';

function MaintenanceFallback() {
  return (
    <main className={styles.page} aria-busy="true">
      <div className={styles.shell}>
        <p className={styles.fallbackText}>กำลังโหลดศูนย์สถานะระบบ…</p>
      </div>
    </main>
  );
}

export default function MaintenancePage() {
  return (
    <Suspense fallback={<MaintenanceFallback />}>
      <MaintenanceStatus />
    </Suspense>
  );
}
