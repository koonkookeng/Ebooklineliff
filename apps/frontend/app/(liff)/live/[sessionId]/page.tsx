// SSOT Phase 099 BDD-1/2 + Phase 101 §6.1 — LIFF live room entry (5-state)
// Canonical: apps/frontend/app/(liff)/live/[sessionId]/page.tsx
'use client';

import React, { Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useLiveSession } from '../../../../hooks/useLiveSession';
import { LivePlayerWithVODFallback } from '../../../../components/stream/LivePlayerWithVODFallback';
import { LiveInteractionOverlay } from '../../../../components/live/LiveInteractionOverlay';
import styles from '../../../../components/learning/learning.module.css';

function LiveRoomInner() {
  const params = useParams();
  const search = useSearchParams();
  const sessionId = typeof params.sessionId === 'string' ? params.sessionId : null;
  // VOD status is keyed by lesson; the LIFF deep link may carry it explicitly,
  // otherwise the session id is the binding used at STREAM_END ingest.
  const lessonId = search.get('lessonId') ?? sessionId ?? '';
  const { status, error, access, retry } = useLiveSession(sessionId);

  return (
    <main className={styles.page} data-ui-state={status}>
      <div className={styles.shellWide}>
        <div className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb}>
              <Link href="/library">คลังของฉัน</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <span>Live Session</span>
            </div>
            <div className={styles.titleRow}>
              <div className={styles.crest} aria-hidden="true">
                <span style={{ width: 10, height: 10, borderRadius: 999, background: status === 'SUCCESS' ? '#ef4444' : '#6b7f97', boxShadow: status === 'SUCCESS' ? '0 0 0 6px rgba(239,68,68,.16)' : 'none' }} />
              </div>
              <div>
                <h1 className={styles.title}>ห้องเรียน Live</h1>
                <p className={styles.subtitle}>สตรีมสดพร้อมแชท โพล และการโต้ตอบแบบเรียลไทม์ (สิทธิ์เข้าถึงตรวจสอบจากเซิร์ฟเวอร์)</p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            <span className={`${styles.badge} ${status === 'SUCCESS' ? styles.badgeDanger : styles.badgeEmerald}`}>
              {status === 'SUCCESS' ? 'LIVE' : status}
            </span>
            <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} href="/library">คลังของฉัน</Link>
          </div>
        </div>

        {(status === 'LIFF_INIT' || status === 'LOADING') && (
          <div className={styles.panel}>
            <div className={styles.panelPad} aria-busy="true">
              <div className={styles.skeleton} style={{ width: '100%', aspectRatio: '16 / 9', borderRadius: 12, marginBottom: 14 }} />
              <div className={styles.skeleton} style={{ height: 14, width: 260 }} />
              <p className={styles.muted} style={{ marginTop: 12, fontSize: 13 }}>กำลังเชื่อมต่อสตรีมสดและตรวจสอบสิทธิ์...</p>
            </div>
          </div>
        )}

        {(status === 'ERROR' || (!access && status !== 'LIFF_INIT' && status !== 'LOADING')) && (
          <div className={styles.panel}>
            <div className={styles.stateBox}>
              <div className={styles.stateIcon} style={{ color: '#fca5a5', borderColor: 'rgba(248,113,113,.25)', background: 'rgba(248,113,113,.08)' }}>!</div>
              <h2 className={styles.stateTitle}>เข้าไม่ถึงห้อง Live</h2>
              <p className={styles.stateText}>{error ?? 'ไม่พบสิทธิ์เข้าชมหรือเซสชันไม่พร้อมใช้งาน'}</p>
              <div className={styles.linkRow} style={{ justifyContent: 'center' }}>
                <button type="button" onClick={retry} className={`${styles.btn} ${styles.btnPrimary}`}>ลองใหม่</button>
                <Link href="/catalog" className={`${styles.btn} ${styles.btnGhost}`}>ดูคอร์ส/สิทธิ์เข้าชม</Link>
              </div>
            </div>
          </div>
        )}

        {status !== 'LIFF_INIT' && status !== 'LOADING' && status !== 'ERROR' && access && (
          <div className={styles.contentSplit}>
            <div className={styles.stack}>
              <div className={styles.panel} style={{ overflow: 'hidden' }}>
                <div className={styles.panelHeader}>
                  <div>
                    <h2 className={styles.panelTitle}>Live Player</h2>
                    <p className={styles.panelSub}>หากไลฟ์จบแล้ว ระบบจะ fallback ไป VOD เมื่อพร้อม</p>
                  </div>
                  <span className={`${styles.badge} ${styles.badgeDanger}`}>● LIVE</span>
                </div>
                <div style={{ background: '#000', minHeight: 240 }}>
                  <LivePlayerWithVODFallback
                    lessonId={lessonId}
                    initialStreamUrl={access.playbackUrl}
                    isLive
                    watermarkText={access.watermarkData.text}
                  />
                </div>
              </div>
              <div className={styles.note}>
                เนื้อหา Live ถูกปกป้องด้วย watermark และการตรวจสอบสิทธิ์แบบ server-side ห้ามเผยแพร่ต่อโดยไม่ได้รับอนุญาต
              </div>
            </div>
            <div className={styles.stack}>
              <div className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <h2 className={styles.panelTitle}>การโต้ตอบ</h2>
                    <p className={styles.panelSub}>แชท โพล สติกเกอร์ และยกมือ</p>
                  </div>
                </div>
                <div className={styles.panelPad} style={{ color: '#d7e3f3' }}>
                  {access.playbackToken && (
                    <LiveInteractionOverlay sessionId={access.sessionId} token={access.playbackToken} />
                  )}
                </div>
              </div>
              <div className={styles.panel}>
                <div className={styles.panelPad}>
                  <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}>ทางลัด</div>
                  <div className={styles.linkRow} style={{ marginTop: 0 }}>
                    <Link className={styles.navLink} href="/library">คลังของฉัน</Link>
                    <Link className={styles.navLink} href="/support">ช่วยเหลือ</Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default function LiffLiveRoomPage() {
  return (
    <Suspense fallback={<main style={{ minHeight: '100dvh', background: '#070d1a' }} aria-busy="true" />}>
      <LiveRoomInner />
    </Suspense>
  );
}
