// SSOT Phase 083 Task 6-8 — Gamification Hub (streak + badges + catalog)
// Canonical: apps/frontend/app/(liff)/gamification/page.tsx
'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useGamificationHub } from '../../../hooks/useGamificationHub';
import { DailyAttendanceCalendar } from '../../../components/gamification/DailyAttendanceCalendar';
import { BadgeGallery } from '../../../components/gamification/BadgeGallery';
import { RewardCatalogDrawer } from '../../../components/reward/RewardCatalogDrawer';
import { gameApi, type CheckinResult } from '../../../lib/gamification/gamification-client';
import styles from '../group5.module.css';

function GamificationInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const tenantQ = `?tenant=${encodeURIComponent(slug)}`;
  const { status, error, profile, badges, catalog, setProfile, retry } = useGamificationHub(slug);
  const [toast, setToast] = useState<string | null>(null);
  const [unlocked, setUnlocked] = useState<CheckinResult['badgeUnlocked']>(null);

  if (status === 'LIFF_INIT' || status === 'LOADING') {
    return (
      <main className={styles.page}>
        <div className={styles.shell}>
          <div className={styles.stateCard}>
            <div className={styles.spinner} aria-hidden="true" />
            <p className={styles.stateTitle}>กำลังโหลด Gamification Hub</p>
            <p className={styles.stateDesc}>กำลังดึง streak, badges และ reward catalog</p>
          </div>
        </div>
      </main>
    );
  }

  if (status === 'ERROR' || !profile) {
    return (
      <main className={styles.page}>
        <div className={styles.shell}>
          <div className={styles.stateCard} role="alert">
            <p className={styles.stateTitle}>โหลดข้อมูลไม่สำเร็จ</p>
            <p className={styles.stateDesc}>{error ?? 'ไม่สามารถโหลด Gamification Hub ได้'}</p>
            <div className={styles.actionRow} style={{ justifyContent: 'center' }}>
              <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={retry}>ลองใหม่</button>
              <Link href={`/profile${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>กลับโปรไฟล์</Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  async function doCheckin(): Promise<CheckinResult> {
    const data = await gameApi(slug).checkin();
    setProfile((p) =>
      p ? { ...p, currentStreak: data.currentStreak, rewardPoints: p.rewardPoints + data.pointsEarned, hasCheckedInToday: true } : p,
    );
    return data;
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb}><Link href={`/profile${tenantQ}`}>โปรไฟล์</Link><span className={styles.breadcrumbSep}>/</span><span>Gamification</span></div>
            <p className={styles.kicker}><span className={styles.kickerDot} aria-hidden="true" />Rewards & Progress</p>
            <h1 className={styles.title}>Gamification Hub</h1>
            <p className={styles.subtitle}>สะสม streak ปลดล็อก badges และแลกรางวัลจากภารกิจการใช้งานของคุณ</p>
          </div>
          <div className={styles.badgeRow}>
            <span className={`${styles.badge} ${styles.badgeGold}`}>{profile.rewardPoints.toLocaleString()} pts</span>
            <span className={`${styles.badge} ${styles.badgeEmerald}`}>Streak {profile.currentStreak} วัน</span>
          </div>
        </header>

        {toast && <div className={styles.note} role="status">{toast}</div>}

        <div className={styles.grid2}>
          <div className={styles.stack}>
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>เช็กอินประจำวัน</h2>
                  <p className={styles.cardDesc}>รักษาความต่อเนื่องเพื่อรับแต้มและปลดล็อกความสำเร็จ</p>
                </div>
                <span className={`${styles.badge} ${profile.hasCheckedInToday ? styles.badgeEmerald : styles.badgeWarn}`}>
                  {profile.hasCheckedInToday ? 'เช็กอินแล้ววันนี้' : 'ยังไม่ได้เช็กอิน'}
                </span>
              </div>
              <DailyAttendanceCalendar
                currentStreak={profile.currentStreak}
                hasCheckedInToday={profile.hasCheckedInToday}
                onCheckin={async () => {
                  const res = await doCheckin();
                  setToast(res.message);
                  setUnlocked(res.badgeUnlocked);
                }}
              />
            </section>

            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>Badge Gallery</h2>
                  <p className={styles.cardDesc}>ความสำเร็จที่ปลดล็อกแล้วและเป้าหมายถัดไป</p>
                </div>
              </div>
              <BadgeGallery badges={badges} streakDays={profile.currentStreak} />
            </section>
          </div>

          <div className={styles.stack}>
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>แลกรางวัล</h2>
                  <p className={styles.cardDesc}>ใช้แต้มสะสมแลกสิทธิพิเศษหรือของรางวัล</p>
                </div>
              </div>
              <RewardCatalogDrawer
                slug={slug}
                items={catalog}
                walletPoints={profile.rewardPoints}
                onRedeemed={(remaining) => setProfile((p) => (p ? { ...p, rewardPoints: remaining } : p))}
              />
            </section>

            <section className={styles.card}>
              <h2 className={styles.cardTitle}>ลิงก์ที่เกี่ยวข้อง</h2>
              <div className={styles.stack} style={{ marginTop: 12 }}>
                <Link href={`/squads${tenantQ}`} className={styles.navCard}>
                  <span className={styles.navIcon} aria-hidden="true">👥</span>
                  <span><span className={styles.navLabel}>Study Squads</span><span className={styles.navMeta}>เข้ากลุ่มเรียนและแข่งลีดเดอร์บอร์ด</span></span>
                </Link>
                <Link href={`/profile${tenantQ}`} className={styles.navCard}>
                  <span className={styles.navIcon} aria-hidden="true">👤</span>
                  <span><span className={styles.navLabel}>กลับโปรไฟล์</span><span className={styles.navMeta}>ดูสรุปบัญชีและสิทธิ์ของคุณ</span></span>
                </Link>
              </div>
            </section>
          </div>
        </div>

        {unlocked && (
          <div className={styles.note} role="dialog" aria-label="Badge unlocked" style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <div>
              <strong>ปลดล็อก Badge ใหม่!</strong> {unlocked.badgeName}
            </div>
            <button type="button" className={`${styles.btn} ${styles.btnGold}`} onClick={() => setUnlocked(null)}>
              รับทราบ
            </button>
          </div>
        )}
      </div>
    </main>
  );
}

export default function LiffGamificationPage() {
  return (
    <Suspense fallback={<main className={styles.page}><div className={styles.shell}><div className={styles.stateCard}><div className={styles.spinner} aria-hidden="true" /><p className={styles.stateTitle}>กำลังโหลด Gamification Hub…</p></div></div></main>}>
      <GamificationInner />
    </Suspense>
  );
}
