// SSOT Phase 096 — LIFF squad room page (detail + board)
// Canonical: apps/frontend/app/(liff)/squads/[squadId]/page.tsx
'use client';

import React, { Suspense, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useSquads } from '../../../../hooks/useSquads';
import { StudySquadDashboard } from '../../../../components/squad/StudySquadDashboard';
import { SquadLeaderboard } from '../../../../components/squad/SquadLeaderboard';
import styles from '../../group5.module.css';

function SquadRoomInner() {
  const params = useParams<{ squadId: string }>();
  const search = useSearchParams();
  const slug = search.get('tenant') ?? 'default';
  const tenantQ = `?tenant=${encodeURIComponent(slug)}`;
  const { status, error, detail, open, retry } = useSquads();

  useEffect(() => {
    void open(params.squadId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.squadId]);

  if (status === 'ERROR' || (!detail && status !== 'LOADING' && status !== 'LIFF_INIT')) {
    return (
      <main className={styles.page}>
        <div className={styles.shell}>
          <div className={styles.stateCard} role="alert">
            <p className={styles.stateTitle}>ไม่พบกลุ่มนี้</p>
            <p className={styles.stateDesc}>{error ?? 'กลุ่มอาจถูกลบหรือคุณไม่มีสิทธิ์เข้าถึง'}</p>
            <div className={styles.actionRow} style={{ justifyContent: 'center' }}>
              <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={retry}>ลองใหม่</button>
              <Link href={`/squads${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>กลับหน้ารวมกลุ่ม</Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (!detail) {
    return (
      <main className={styles.page} aria-busy="true">
        <div className={styles.shell}>
          <div className={styles.stateCard}>
            <div className={styles.spinner} aria-hidden="true" />
            <p className={styles.stateTitle}>กำลังโหลดห้องกลุ่ม</p>
            <p className={styles.stateDesc}>กำลังดึงข้อมูลสมาชิกและความคืบหน้า</p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb}>
              <Link href={`/profile${tenantQ}`}>โปรไฟล์</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <Link href={`/squads${tenantQ}`}>Squads</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <span>{detail.name}</span>
            </div>
            <p className={styles.kicker}><span className={styles.kickerDot} aria-hidden="true" />Squad Room</p>
            <h1 className={styles.title}>{detail.name}</h1>
            <p className={styles.subtitle}>ติดตามความคืบหน้าของทีม แชร์กำลังใจ และดูอันดับภายในกลุ่ม</p>
          </div>
          <div className={styles.badgeRow}>
            <span className={`${styles.badge} ${styles.badgeEmerald}`}>Active Squad</span>
            <span className={`${styles.badge} ${styles.mono}`}>{params.squadId.slice(0, 10)}…</span>
          </div>
        </header>

        <div className={styles.grid2}>
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>ภาพรวมกลุ่ม</h2>
                <p className={styles.cardDesc}>สมาชิก กิจกรรม และความคืบหน้าล่าสุด</p>
              </div>
            </div>
            <StudySquadDashboard squad={detail} />
          </section>

          <div className={styles.stack}>
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>อันดับในกลุ่ม (สัปดาห์นี้)</h2>
                  <p className={styles.cardDesc}>เปรียบเทียบผลงานภายใน Squad</p>
                </div>
              </div>
              <SquadLeaderboard scope="SQUAD" timeframe="WEEKLY" />
            </section>
            <section className={styles.card}>
              <h2 className={styles.cardTitle}>การนำทาง</h2>
              <div className={styles.actionRow}>
                <Link href={`/squads${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>กลับหน้ารวมกลุ่ม</Link>
                <Link href={`/gamification${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>Gamification Hub</Link>
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LiffSquadRoomPage() {
  return (
    <Suspense fallback={<main className={styles.page}><div className={styles.shell}><div className={styles.stateCard}><div className={styles.spinner} aria-hidden="true" /><p className={styles.stateTitle}>กำลังโหลดกลุ่ม…</p></div></div></main>}>
      <SquadRoomInner />
    </Suspense>
  );
}
