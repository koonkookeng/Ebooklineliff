// SSOT Phase 096 — LIFF squads hub (my squads + leaderboard)
// Canonical: apps/frontend/app/(liff)/squads/page.tsx
'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useSquads } from '../../../hooks/useSquads';
import { StudySquadDashboard } from '../../../components/squad/StudySquadDashboard';
import { SquadLeaderboard } from '../../../components/squad/SquadLeaderboard';
import { squadApi } from '../../../lib/squad/squad-client';
import styles from '../group5.module.css';

function SquadsInner() {
  const params = useSearchParams();
  const slug = params.get('tenant') ?? 'default';
  const tenantQ = `?tenant=${encodeURIComponent(slug)}`;
  const { status, error, mine, detail, load, open, retry } = useSquads();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [invite, setInvite] = useState<{ flexMessageJson: string; inviteUrl: string } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function create() {
    if (busy || name.trim().length < 3) return;
    setBusy(true);
    setActionError(null);
    try {
      const created = await squadApi().create({ name: name.trim(), maxMembers: 5 });
      setInvite({ flexMessageJson: created.flexMessageJson, inviteUrl: created.inviteUrl });
      setName('');
      await load();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'สร้างกลุ่มไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb}><Link href={`/profile${tenantQ}`}>โปรไฟล์</Link><span className={styles.breadcrumbSep}>/</span><span>Squads</span></div>
            <p className={styles.kicker}><span className={styles.kickerDot} aria-hidden="true" />Social Learning</p>
            <h1 className={styles.title}>Study Squads</h1>
            <p className={styles.subtitle}>สร้างกลุ่มเรียน ชวนเพื่อน และติดตามอันดับของทีมแบบเรียลไทม์</p>
          </div>
          <div className={styles.badgeRow}>
            <span className={`${styles.badge} ${styles.badgeEmerald}`}>{mine.length} กลุ่มของฉัน</span>
          </div>
        </header>

        {(status === 'LIFF_INIT' || status === 'LOADING') && !detail && (
          <div className={styles.note} aria-busy="true">กำลังโหลดกลุ่ม…</div>
        )}
        {actionError && (
          <div className={`${styles.note} ${styles.noteDanger}`} role="alert">{actionError}</div>
        )}
        {invite && !actionError && (
          <div className={styles.note} role="status">
            สร้างกลุ่มสำเร็จแล้ว — แชร์ลิงก์เชิญเพื่อน: <span className={styles.mono} style={{ wordBreak: 'break-all' }}>{invite.inviteUrl}</span>
          </div>
        )}
        {status === 'ERROR' && (
          <div className={`${styles.note} ${styles.noteDanger}`} role="alert">
            {error ?? 'โหลดไม่สำเร็จ'}{' '}
            <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={retry} style={{ marginLeft: 8 }}>ลองใหม่</button>
          </div>
        )}

        <div className={styles.grid2}>
          <div className={styles.stack}>
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>สร้างกลุ่มใหม่</h2>
                  <p className={styles.cardDesc}>ตั้งชื่อกลุ่มแล้วเชิญเพื่อนเข้าร่วม (ขั้นต่ำ 3 ตัวอักษร)</p>
                </div>
              </div>
              <div className={styles.formStack}>
                <label className={styles.field}>
                  <span className={styles.label}>ชื่อกลุ่ม</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder="เช่น AI Masterminds" maxLength={30} aria-label="ชื่อกลุ่ม" className={styles.input} />
                </label>
                <div className={styles.actionRow}>
                  <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => void create()} disabled={busy || name.trim().length < 3}>
                    {busy ? 'กำลังสร้าง…' : 'สร้างกลุ่ม & เชิญเพื่อน'}
                  </button>
                </div>
              </div>
            </section>

            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>กลุ่มของฉัน</h2>
                  <p className={styles.cardDesc}>เลือกกลุ่มเพื่อดูความคืบหน้าและกระดานทีม</p>
                </div>
              </div>
              {mine.length === 0 ? (
                <p className={styles.dim} style={{ fontSize: 13 }}>ยังไม่มีกลุ่ม — สร้างกลุ่มแรกของคุณได้เลย</p>
              ) : (
                <ul className={styles.list}>
                  {mine.map((s) => (
                    <li key={s.id} className={styles.listRow}>
                      <span className={styles.listRowMain}>
                        <span className={styles.listRowTitle}>{s.name}</span>
                        <span className={styles.listRowMeta}>Squad ID: <span className={styles.mono}>{s.id.slice(0, 8)}…</span></span>
                      </span>
                      <div className={styles.actionRow} style={{ marginTop: 0 }}>
                        <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={() => void open(s.id)}>เปิดดู</button>
                        <Link href={`/squads/${encodeURIComponent(s.id)}${tenantQ}`} className={`${styles.btn} ${styles.btnPrimary}`}>เข้าห้อง</Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {detail && (
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <div>
                    <h2 className={styles.cardTitle}>ภาพรวมกลุ่มที่เลือก</h2>
                    <p className={styles.cardDesc}>สรุปล่าสุดจากกลุ่มที่คุณเปิดดู</p>
                  </div>
                  <Link href={`/squads/${encodeURIComponent(detail.id)}${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>เปิดเต็มหน้า</Link>
                </div>
                <StudySquadDashboard squad={detail} flexMessageJson={invite?.flexMessageJson} inviteUrl={invite?.inviteUrl} />
              </section>
            )}
          </div>

          <div className={styles.stack}>
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.cardTitle}>ลีดเดอร์บอร์ดรายสัปดาห์</h2>
                  <p className={styles.cardDesc}>อันดับรวมจากทุกกลุ่ม (Global Weekly)</p>
                </div>
              </div>
              <SquadLeaderboard scope="GLOBAL" timeframe="WEEKLY" />
            </section>

            <section className={styles.card}>
              <h2 className={styles.cardTitle}>เคล็ดลับ</h2>
              <div className={styles.stack} style={{ marginTop: 12 }}>
                <div className={styles.note}>ชวนเพื่อนเข้า Squad เพื่อเพิ่มแรงจูงใจและรักษา streak ไปด้วยกัน</div>
                <Link href={`/gamification${tenantQ}`} className={styles.navCard}>
                  <span className={styles.navIcon} aria-hidden="true">🎯</span>
                  <span><span className={styles.navLabel}>ดูภารกิจและรางวัล</span><span className={styles.navMeta}>เชื่อมความคืบหน้ากับ Gamification Hub</span></span>
                </Link>
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LiffSquadsPage() {
  return (
    <Suspense fallback={<main className={styles.page}><div className={styles.shell}><div className={styles.stateCard}><div className={styles.spinner} aria-hidden="true" /><p className={styles.stateTitle}>กำลังเตรียม Study Squads…</p></div></div></main>}>
      <SquadsInner />
    </Suspense>
  );
}
