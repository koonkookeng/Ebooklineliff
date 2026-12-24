// SSOT Phase 090 Task 5 — Group room page (preview → join → reader)
// Canonical: apps/frontend/app/(liff)/group-buy/[roomId]/page.tsx
'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { useGroupBuy } from '../../../../hooks/useGroupBuy';
import { BuddyPassShareCard } from '../../../../components/group-buying/BuddyPassShareCard';
import styles from '../../group5.module.css';

function statusLabel(s?: string): string {
  const map: Record<string, string> = {
    WAITING_FOR_MEMBERS: 'รอสมาชิกครบ',
    COMPLETED: 'ครบแล้ว',
    EXPIRED: 'หมดเวลา',
    CANCELLED: 'ยกเลิก',
  };
  return s ? (map[s] ?? s) : '—';
}

function GroupRoomInner() {
  const params = useParams<{ roomId: string }>();
  const search = useSearchParams();
  const slug = search.get('tenant') ?? 'default';
  const tenantQ = `?tenant=${encodeURIComponent(slug)}`;
  const roomId = params.roomId;
  const { status, error, detail, completedProductId, join, retry } = useGroupBuy(roomId);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function copyRoomLink() {
    const url = typeof window !== 'undefined' ? window.location.href : `/group-buy/${roomId}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function onJoin() {
    setBusy(true);
    try {
      await join(`slip:${roomId}:${Date.now()}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb}><Link href={`/storefront${tenantQ}`}>หน้าร้าน</Link><span className={styles.breadcrumbSep}>/</span><span>Group Buy</span></div>
            <p className={styles.kicker}><span className={styles.kickerDot} aria-hidden="true" />Buddy Pass Room</p>
            <h1 className={styles.title}>ห้องรวมซื้อ</h1>
            <p className={styles.subtitle}>รวมเพื่อนเพื่อปลดล็อกราคาพิเศษ — เมื่อครบจำนวน ระบบจะปลดล็อกสิทธิ์ให้ทุกคน</p>
          </div>
          <div className={styles.badgeRow}>
            <span className={`${styles.badge} ${styles.mono}`}>Room: {roomId?.slice(0, 10) ?? '—'}…</span>
            {detail && <span className={`${styles.badge} ${detail.status === 'WAITING_FOR_MEMBERS' ? styles.badgeWarn : detail.status === 'COMPLETED' ? styles.badgeEmerald : styles.badgeDanger}`}>{statusLabel(detail.status)}</span>}
            <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={() => void copyRoomLink()}>{copied ? 'คัดลอกลิงก์แล้ว ✓' : 'คัดลอกลิงก์ห้อง'}</button>
          </div>
        </header>

        <div className={styles.grid2}>
          <section className={styles.card}>
            {(status === 'LIFF_INIT' || status === 'LOADING') && (
              <div className={styles.stateCard} aria-busy="true">
                <div className={styles.spinner} aria-hidden="true" />
                <p className={styles.stateTitle}>กำลังโหลดห้อง Group Buy…</p>
                <p className={styles.stateDesc}>กำลังตรวจสอบสิทธิ์และสถานะห้อง</p>
              </div>
            )}

            {status === 'SUCCESS' && completedProductId && (
              <div className={styles.stateCard} role="status">
                <p className={styles.stateTitle}>ห้องครบแล้ว! ปลดล็อกสิทธิ์เรียบร้อย 🎉</p>
                <p className={styles.stateDesc}>คุณสามารถเข้าอ่าน/เรียนได้ทันที</p>
                <div className={styles.actionRow} style={{ justifyContent: 'center' }}>
                  <Link href={`/reader/${completedProductId}${tenantQ}`} className={`${styles.btn} ${styles.btnPrimary}`}>เริ่มอ่าน/เริ่มเรียนทันที</Link>
                  <Link href={`/library${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>ไปคลังของฉัน</Link>
                </div>
              </div>
            )}

            {(status === 'ERROR' || (!detail && status === 'IDLE')) && (
              <div className={styles.stateCard}>
                <p className={styles.stateTitle}>เข้าห้องไม่ได้</p>
                <p className={styles.stateDesc} role="alert">{error ?? 'ห้องเต็มแล้วหรือหมดเวลา'}</p>
                <div className={styles.actionRow} style={{ justifyContent: 'center' }}>
                  <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={retry}>ลองใหม่</button>
                  <Link href={`/storefront${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>กลับหน้าร้าน</Link>
                </div>
              </div>
            )}

            {status === 'IDLE' && detail && (
              <div className={styles.stack}>
                {detail.coverImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={detail.coverImageUrl} alt={detail.productTitle} loading="lazy" className={styles.heroMedia} />
                ) : null}
                <div>
                  <h2 className={styles.cardTitle} style={{ fontSize: 22 }}>{detail.productTitle}</h2>
                  <p className={styles.subtitle} style={{ marginTop: 8 }}>
                    ฿{detail.discountedPrice.toLocaleString('th-TH')} <span className={styles.dim}>(จาก ฿{detail.originalPrice.toLocaleString('th-TH')})</span>
                  </p>
                </div>
                <div className={styles.statRow}>
                  <div className={styles.stat}><span className={styles.statValue}>{detail.currentMembersCount}/{detail.requiredMembers}</span><span className={styles.statLabel}>สมาชิกในห้อง</span></div>
                  <div className={styles.stat}><span className={`${styles.statValue} ${styles.statValueGold}`}>฿{detail.discountedPrice.toLocaleString('th-TH')}</span><span className={styles.statLabel}>ราคากลุ่ม</span></div>
                  <div className={styles.stat}><span className={styles.statValue} style={{ fontSize: 14 }}>{new Date(detail.expiresAt).toLocaleString('th-TH')}</span><span className={styles.statLabel}>หมดเวลา</span></div>
                </div>
                <div className={styles.actionRow}>
                  <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => void onJoin()} disabled={busy || detail.status !== 'WAITING_FOR_MEMBERS'}>
                    {busy ? 'กำลังเข้าร่วม…' : detail.status === 'WAITING_FOR_MEMBERS' ? 'ชำระเงิน & เข้าร่วมห้อง' : `สถานะ: ${statusLabel(detail.status)}`}
                  </button>
                  <Link href={`/support${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>ขอความช่วยเหลือ</Link>
                </div>
              </div>
            )}
          </section>

          <div className={styles.stack}>
            {detail && (
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <div>
                    <h2 className={styles.cardTitle}>ชวนเพื่อนเข้าห้อง</h2>
                    <p className={styles.cardDesc}>แชร์ลิงก์นี้เพื่อให้ห้องครบเร็วขึ้น</p>
                  </div>
                </div>
                <BuddyPassShareCard
                  roomId={detail.roomId}
                  productTitle={detail.productTitle}
                  discountedPrice={detail.discountedPrice}
                  originalPrice={detail.originalPrice}
                  expiresAt={detail.expiresAt}
                  currentMembers={detail.currentMembersCount}
                  requiredMembers={detail.requiredMembers}
                  flexMessageJson={JSON.stringify({ invite: detail.roomId })}
                  inviteUrl={`/group-buy/${detail.roomId}`}
                />
              </section>
            )}
            <section className={styles.card}>
              <h2 className={styles.cardTitle}>เงื่อนไข</h2>
              <div className={styles.stack} style={{ marginTop: 12 }}>
                <div className={styles.note}>สิทธิ์จะปลดล็อกเมื่อห้องครบตามจำนวนและผ่านเงื่อนไขการชำระเงินที่ระบบกำหนด</div>
                <Link href={`/dispute${tenantQ}`} className={styles.navCard}><span className={styles.navIcon} aria-hidden="true">⚖️</span><span><span className={styles.navLabel}>มีปัญหาการชำระเงิน?</span><span className={styles.navMeta}>เปิดเคสโต้แย้งหรือขอความช่วยเหลือ</span></span></Link>
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function LiffGroupRoomPage() {
  return (
    <Suspense fallback={<main className={styles.page}><div className={styles.shell}><div className={styles.stateCard}><div className={styles.spinner} aria-hidden="true" /><p className={styles.stateTitle}>กำลังโหลดห้อง Group Buy…</p></div></div></main>}>
      <GroupRoomInner />
    </Suspense>
  );
}
