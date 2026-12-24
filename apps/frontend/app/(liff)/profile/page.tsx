// SSOT Phase 003 §2.2 — LIFF profile home (address book entry, 5-state)
// Canonical: apps/frontend/app/(liff)/profile/page.tsx
'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AddressBookManager } from '@/components/identity/AddressBookManager';
import { LevelBadge } from '@/components/identity/LevelBadge';
import { DailyAttendanceCalendar } from '@/components/gamification/DailyAttendanceCalendar';
import { Skeleton } from '@/components/ui';
import { gameApi, type GamificationProfile } from '@/lib/gamification/gamification-client';
import styles from '../group5.module.css';

function ProfileInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const tenantQ = `?tenant=${encodeURIComponent(slug)}`;
  const [profile, setProfile] = useState<GamificationProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    gameApi(slug)
      .profile()
      .then((p) => {
        if (!cancelled) setProfile(p);
      })
      .catch(() => {
        if (!cancelled) setError('โหลดข้อมูลโปรไฟล์ไม่สำเร็จ');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, reloadKey]);

  if (loading) {
    return (
      <main className={styles.page} aria-busy="true">
        <div className={styles.shell}>
          <div className={styles.stateCard}>
            <div className={styles.spinner} aria-hidden="true" />
            <p className={styles.stateTitle}>กำลังโหลดโปรไฟล์</p>
            <p className={styles.stateDesc}>กำลังดึงข้อมูลบัญชี สิทธิ์ และความปลอดภัยของคุณ</p>
          </div>
          <div className={styles.card}>
            <Skeleton variant="avatar" />
            <div style={{ height: 12 }} />
            <Skeleton width="50%" />
            <div style={{ height: 12 }} />
            <Skeleton variant="card" count={2} />
          </div>
        </div>
      </main>
    );
  }

  if (error) {
    return (
      <main className={styles.page}>
        <div className={styles.shell}>
          <div className={styles.stateCard} role="alert">
            <p className={styles.stateTitle}>โหลดข้อมูลโปรไฟล์ไม่สำเร็จ</p>
            <p className={styles.stateDesc}>{error}</p>
            <div className={styles.actionRow} style={{ justifyContent: 'center' }}>
              <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setReloadKey((k) => k + 1)}>
                ลองใหม่
              </button>
              <Link href={`/support${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>
                ติดต่อซัพพอร์ต
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const points = profile?.rewardPoints ?? 0;
  const streak = profile?.currentStreak ?? 0;

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb}>
              <Link href={`/storefront${tenantQ}`}>หน้าร้าน</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <span>โปรไฟล์</span>
            </div>
            <p className={styles.kicker}><span className={styles.kickerDot} aria-hidden="true" />Account Center</p>
            <h1 className={styles.title}>โปรไฟล์และศูนย์บัญชี</h1>
            <p className={styles.subtitle}>
              จัดการข้อมูลส่วนตัว ที่อยู่จัดส่ง ความปลอดภัย และสิทธิพิเศษของคุณในที่เดียว — สอดคล้องทั้ง Web และ LINE Mini App
            </p>
          </div>
          <div className={styles.badgeRow}>
            <span className={`${styles.badge} ${styles.badgeEmerald}`}>บัญชีใช้งานอยู่</span>
            <span className={styles.badge}>Tenant: {slug}</span>
          </div>
        </header>

        <div className={styles.grid2}>
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                <div
                  style={{ width: 64, height: 64, borderRadius: 20, display: 'grid', placeItems: 'center', background: 'linear-gradient(135deg, rgba(16,185,129,0.22), rgba(245,196,81,0.12))', border: '1px solid rgba(148,163,184,0.2)', fontSize: 28 }}
                  role="img"
                  aria-label="Avatar"
                >
                  👤
                </div>
                <div>
                  <h2 className={styles.cardTitle} style={{ fontSize: 20 }}>คุณ ผู้ใช้งาน</h2>
                  <p className={styles.cardDesc}>ID: #88293 · สมาชิก Sovereign Apex</p>
                </div>
              </div>
              <span className={`${styles.badge} ${styles.badgeGold}`}>VIP</span>
            </div>

            <div className={styles.statRow}>
              <div className={styles.stat}>
                <span className={styles.statValue}>{points.toLocaleString()}</span>
                <span className={styles.statLabel}>Reward Points</span>
              </div>
              <div className={styles.stat}>
                <span className={`${styles.statValue} ${styles.statValueGold}`}>{streak}</span>
                <span className={styles.statLabel}>Streak ต่อเนื่อง (วัน)</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.statValue}>{profile?.hasCheckedInToday ? 'แล้ว' : 'ยัง'}</span>
                <span className={styles.statLabel}>เช็กอินวันนี้</span>
              </div>
            </div>

            {profile && (
              <div style={{ marginTop: 16 }}>
                <LevelBadge level="VIP" xp={profile.rewardPoints % 100} nextLevelXp={100} />
              </div>
            )}
          </section>

          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>ความปลอดภัยและความยินยอม</h2>
                <p className={styles.cardDesc}>ทางลัดที่สำคัญสำหรับบัญชีของคุณ</p>
              </div>
            </div>
            <div className={styles.navGrid}>
              <Link href={`/profile/kyc${tenantQ}`} className={styles.navCard}>
                <span className={styles.navIcon} aria-hidden="true">🛡️</span>
                <span><span className={styles.navLabel}>ยืนยันตัวตน (KYC)</span><span className={styles.navMeta}>ยกระดับความน่าเชื่อถือและสิทธิ์</span></span>
              </Link>
              <Link href={`/security/unusual-activity${tenantQ}`} className={styles.navCard}>
                <span className={styles.navIcon} aria-hidden="true">🔐</span>
                <span><span className={styles.navLabel}>ความปลอดภัย</span><span className={styles.navMeta}>ตรวจสอบกิจกรรมผิดปกติ</span></span>
              </Link>
              <Link href={`/consent${tenantQ}`} className={styles.navCard}>
                <span className={styles.navIcon} aria-hidden="true">📜</span>
                <span><span className={styles.navLabel}>ความยินยอม PDPA</span><span className={styles.navMeta}>จัดการสิทธิ์ข้อมูลส่วนบุคคล</span></span>
              </Link>
              <Link href={`/support${tenantQ}`} className={styles.navCard}>
                <span className={styles.navIcon} aria-hidden="true">💬</span>
                <span><span className={styles.navLabel}>ศูนย์ช่วยเหลือ</span><span className={styles.navMeta}>แชทและติดตามปัญหา</span></span>
              </Link>
            </div>
          </section>
        </div>

        <div className={styles.grid2}>
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>ภารกิจประจำวัน</h2>
                <p className={styles.cardDesc}>เช็กอินเพื่อรักษา streak และรับแต้มสะสม</p>
              </div>
              <Link href={`/gamification${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>ดู Gamification</Link>
            </div>
            {actionMsg && <div className={`${styles.note} ${styles.noteWarn}`} role="status" style={{ marginBottom: 12 }}>{actionMsg}</div>}
            {profile && (
              <DailyAttendanceCalendar
                currentStreak={profile.currentStreak}
                hasCheckedInToday={profile.hasCheckedInToday}
                onCheckin={() => {
                  gameApi(slug)
                    .checkin()
                    .then((res) => {
                      if (res.success) {
                        setActionMsg(null);
                        setProfile((p) =>
                          p
                            ? {
                                ...p,
                                currentStreak: res.currentStreak,
                                hasCheckedInToday: true,
                                rewardPoints: p.rewardPoints + (res.pointsEarned ?? 0),
                              }
                            : p,
                        );
                      } else {
                        setActionMsg('ยังไม่สามารถเช็กอินได้ในขณะนี้');
                      }
                    })
                    .catch(() => {
                      setActionMsg('เช็กอินไม่สำเร็จ กรุณาลองใหม่');
                    });
                }}
              />
            )}
          </section>

          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>บริการและสิทธิพิเศษ</h2>
                <p className={styles.cardDesc}>เข้าถึงฟีเจอร์ชุมชน รายได้ และเอกสาร</p>
              </div>
            </div>
            <div className={styles.stack}>
              <Link href={`/affiliate${tenantQ}`} className={styles.navCard}>
                <span className={`${styles.navIcon} ${styles.navIconGold}`} aria-hidden="true">🤝</span>
                <span><span className={styles.navLabel}>Affiliate Partner Hub</span><span className={styles.navMeta}>แชร์ลิงก์และติดตามคอมมิชชัน</span></span>
              </Link>
              <Link href={`/tax${tenantQ}`} className={styles.navCard}>
                <span className={styles.navIcon} aria-hidden="true">🧾</span>
                <span><span className={styles.navLabel}>ศูนย์ภาษีและ 50 ทวิ</span><span className={styles.navMeta}>จัดการข้อมูลภาษีและดาวน์โหลดเอกสาร</span></span>
              </Link>
              <Link href={`/squads${tenantQ}`} className={styles.navCard}>
                <span className={styles.navIcon} aria-hidden="true">👥</span>
                <span><span className={styles.navLabel}>Study Squads</span><span className={styles.navMeta}>เรียนร่วมกลุ่มและแข่งขันลีดเดอร์บอร์ด</span></span>
              </Link>
              <Link href={`/orders${tenantQ}`} className={styles.navCard}>
                <span className={styles.navIcon} aria-hidden="true">📦</span>
                <span><span className={styles.navLabel}>คำสั่งซื้อของฉัน</span><span className={styles.navMeta}>ติดตามสถานะคำสั่งซื้อและการจัดส่ง</span></span>
              </Link>
              <Link href={`/library${tenantQ}`} className={styles.navCard}>
                <span className={styles.navIcon} aria-hidden="true">📚</span>
                <span><span className={styles.navLabel}>คลังของฉัน</span><span className={styles.navMeta}>เข้าอ่านและเรียนคอนเทนต์ที่ซื้อแล้ว</span></span>
              </Link>
            </div>
          </section>
        </div>

        <section className={styles.card}>
          <div className={styles.cardHeader}>
            <div>
              <h2 className={styles.cardTitle}>สมุดที่อยู่จัดส่ง</h2>
              <p className={styles.cardDesc}>จัดการที่อยู่สำหรับการจัดส่งสินค้าและใบเสร็จ — ข้อมูลถูกเก็บตามหลัก PDPA</p>
            </div>
          </div>
          <AddressBookManager />
        </section>

        <p className={styles.dim} style={{ fontSize: 11, textAlign: 'center' }}>
          ข้อมูลบัญชีแสดงตามสิทธิ์ของผู้ใช้ · การเปลี่ยนแปลงสำคัญอาจต้องยืนยันตัวตนอีกครั้ง
        </p>
      </div>
    </main>
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <main className={styles.page}>
          <div className={styles.shell}>
            <div className={styles.stateCard}>
              <div className={styles.spinner} aria-hidden="true" />
              <p className={styles.stateTitle}>กำลังโหลดโปรไฟล์…</p>
            </div>
          </div>
        </main>
      }
    >
      <ProfileInner />
    </Suspense>
  );
}
