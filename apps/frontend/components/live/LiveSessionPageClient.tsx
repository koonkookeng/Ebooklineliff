'use client';

import React from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useLiveSession } from '../../hooks/useLiveSession';
import { LivePlayerWithVODFallback } from '../stream/LivePlayerWithVODFallback';
import { LiveInteractionOverlay } from './LiveInteractionOverlay';
import styles from './live.module.css';

type UiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

function LiveCrestIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h8A2.5 2.5 0 0 1 17 7.5v6a2.5 2.5 0 0 1-2.5 2.5h-8A2.5 2.5 0 0 1 4 13.5v-6Z" stroke="currentColor" strokeWidth="1.6" />
      <path d="m17 9 3-2v7l-3-2V9Z" fill="currentColor" opacity=".9" />
      <circle cx="9" cy="10.5" r="1.2" fill="currentColor" />
    </svg>
  );
}

function WarnIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3 20.5 19H3.5L12 3Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 9v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="12" cy="16" r="1" fill="currentColor" />
    </svg>
  );
}

function IdleIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12 8v4l2.5 2.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function statusLabel(state: UiState): string {
  switch (state) {
    case 'LIFF_INIT':
      return 'กำลังเริ่มต้น';
    case 'IDLE':
      return 'พร้อมเชื่อมต่อ';
    case 'LOADING':
      return 'กำลังตรวจสอบสิทธิ์';
    case 'SUCCESS':
      return 'LIVE';
    case 'ERROR':
      return 'เข้าไม่ได้';
  }
}

function badgeClass(state: UiState): string {
  switch (state) {
    case 'SUCCESS':
      return `${styles.badge} ${styles.badgeLive}`;
    case 'ERROR':
      return `${styles.badge} ${styles.badgeErr}`;
    case 'IDLE':
      return `${styles.badge} ${styles.badgeWarn}`;
    default:
      return `${styles.badge} ${styles.badgeOk}`;
  }
}

export function LiveSessionPageClient() {
  const params = useParams();
  const search = useSearchParams();
  const sessionId = typeof params.sessionId === 'string' ? params.sessionId : null;
  // VOD status is keyed by lesson; the LIFF deep link may carry it explicitly,
  // otherwise the session id is the binding used at STREAM_END ingest.
  const lessonId = search.get('lessonId') ?? sessionId ?? '';
  const { status, error, access, retry } = useLiveSession(sessionId);

  // Explicit 5-state surface: hook emits LIFF_INIT/LOADING/SUCCESS/ERROR.
  // Missing sessionId is surfaced as IDLE (no join attempted) to keep the
  // mandatory state model visible and actionable.
  const uiState: UiState = !sessionId ? 'IDLE' : status;
  const isLoading = uiState === 'LIFF_INIT' || uiState === 'LOADING';
  const showError = uiState === 'ERROR' || (uiState === 'SUCCESS' && !access);
  const showLive = uiState === 'SUCCESS' && !!access;

  return (
    <main className={styles.page} data-ui-state={uiState} data-testid="live-session-page">
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div>
            <nav className={styles.breadcrumb} aria-label="เส้นทางนำทาง">
              <Link href="/library">คลังของฉัน</Link>
              <span className={styles.sep} aria-hidden="true">/</span>
              <span>Live Session</span>
            </nav>
            <div className={styles.titleRow}>
              <div className={styles.crest} aria-hidden="true">
                {showLive ? <span className={styles.liveDot} /> : <LiveCrestIcon />}
              </div>
              <div>
                <p className={styles.subtitle} style={{ margin: 0, marginBottom: 4, fontSize: 11, letterSpacing: '.08em', textTransform: 'uppercase', color: 'var(--lv-dim)' }}>
                  Sovereign Live Classroom
                </p>
                <h1 className={styles.title}>ห้องเรียน Live</h1>
                <p className={styles.subtitle}>
                  สตรีมสดพร้อมแชท โพล และการโต้ตอบแบบเรียลไทม์ ระบบตรวจสอบสิทธิ์จากเซิร์ฟเวอร์ก่อนเข้าใช้งานทุกครั้ง
                </p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            <span className={badgeClass(uiState)} data-testid="live-state-badge">
              {showLive ? <span className={styles.liveDot} aria-hidden="true" style={{ width: 7, height: 7, boxShadow: 'none' }} /> : null}
              {statusLabel(uiState)}
            </span>
            <Link className={`${styles.btn} ${styles.btnGhost}`} href="/library">คลังของฉัน</Link>
          </div>
        </header>

        {isLoading && (
          <section className={styles.panel} aria-busy="true" aria-label="กำลังโหลดห้อง Live">
            <div className={styles.panelPad}>
              <div className={`${styles.skeleton} ${styles.skeletonPlayer}`} />
              <div className={`${styles.skeleton} ${styles.skeletonLine}`} />
              <div className={`${styles.skeleton} ${styles.skeletonLineSm}`} />
              <p className={styles.loadingMeta} data-testid="live-loading-message">
                กำลังเชื่อมต่อสตรีมสดและตรวจสอบสิทธิ์การเข้าชม กรุณารอสักครู่...
              </p>
            </div>
          </section>
        )}

        {uiState === 'IDLE' && (
          <section className={styles.panel} data-testid="live-idle-state">
            <div className={styles.stateBox}>
              <div className={`${styles.stateIcon} ${styles.stateIconIdle}`} aria-hidden="true">
                <IdleIcon />
              </div>
              <h2 className={styles.stateTitle}>พร้อมเข้าเรียนสด</h2>
              <p className={styles.stateText}>
                ไม่พบรหัสเซสชันสำหรับเข้าห้อง Live โดยตรง กรุณาเปิดจากลิงก์ในคลังของฉันหรือหน้าคอร์สที่คุณลงทะเบียนไว้
              </p>
              <div className={styles.stateActions}>
                <Link href="/library" className={`${styles.btn} ${styles.btnPrimary}`}>ไปที่คลังของฉัน</Link>
                <Link href="/catalog" className={`${styles.btn} ${styles.btnGhost}`}>ดูคอร์สที่เปิดเรียน</Link>
              </div>
            </div>
          </section>
        )}

        {showError && (
          <section className={styles.panel} data-testid="live-error-state">
            <div className={styles.stateBox}>
              <div className={`${styles.stateIcon} ${styles.stateIconError}`} aria-hidden="true">
                <WarnIcon />
              </div>
              <h2 className={styles.stateTitle}>เข้าไม่ถึงห้อง Live</h2>
              <p className={styles.stateText} role="alert">
                {error ?? 'ไม่พบสิทธิ์เข้าชมหรือเซสชันนี้ไม่พร้อมใช้งานในขณะนี้'}
              </p>
              <div className={styles.stateActions}>
                <button type="button" onClick={retry} className={`${styles.btn} ${styles.btnPrimary}`} data-testid="live-retry">
                  ลองใหม่อีกครั้ง
                </button>
                <Link href="/catalog" className={`${styles.btn} ${styles.btnGhost}`}>ดูคอร์ส/สิทธิ์เข้าชม</Link>
              </div>
              <div className={styles.linkRow} style={{ justifyContent: 'center' }}>
                <Link className={styles.quickLink} href="/library">คลังของฉัน</Link>
                <Link className={styles.quickLink} href="/support">ติดต่อฝ่ายช่วยเหลือ</Link>
              </div>
            </div>
          </section>
        )}

        {showLive && access && (
          <div className={styles.contentSplit} data-testid="live-success-state">
            <div className={styles.stack}>
              <section className={styles.panel} aria-label="เครื่องเล่น Live">
                <div className={styles.panelHeader}>
                  <div>
                    <h2 className={styles.panelTitle}>Live Player</h2>
                    <p className={styles.panelSub}>เมื่อไลฟ์จบ ระบบจะเปลี่ยนไปเป็นวิดีโอย้อนหลัง (VOD) อัตโนมัติเมื่อพร้อม</p>
                  </div>
                  <span className={`${styles.badge} ${styles.badgeLive}`}>
                    <span className={styles.liveDot} aria-hidden="true" style={{ width: 7, height: 7, boxShadow: 'none' }} />
                    กำลังถ่ายทอดสด
                  </span>
                </div>
                <div className={styles.playerFrame} data-testid="live-player-frame">
                  <LivePlayerWithVODFallback
                    lessonId={lessonId}
                    initialStreamUrl={access.playbackUrl}
                    isLive
                    watermarkText={access.watermarkData.text}
                  />
                </div>
                <div className={styles.playerMeta}>
                  <span className={styles.metaItem}>
                    <span className={styles.metaDot} aria-hidden="true" />
                    การเชื่อมต่อได้รับการตรวจสอบสิทธิ์แล้ว
                  </span>
                  <span className={styles.metaItem}>
                    เซสชัน: <span className={styles.mono}>{access.sessionId}</span>
                  </span>
                </div>
              </section>

              <div className={styles.note} data-testid="live-watermark-note">
                เนื้อหาถ่ายทอดสดนี้มีลายน้ำระบุตัวตนและตรวจสอบสิทธิ์แบบ server-side ทุกครั้ง ห้ามบันทึกหรือเผยแพร่ต่อโดยไม่ได้รับอนุญาต
              </div>
            </div>

            <div className={styles.stack}>
              <section className={styles.panel} aria-label="การโต้ตอบสด">
                <div className={styles.panelHeader}>
                  <div>
                    <h2 className={styles.panelTitle}>การโต้ตอบ</h2>
                    <p className={styles.panelSub}>แชทสด โพล สติกเกอร์ และยกมือถามคำถาม</p>
                  </div>
                  <span className={`${styles.badge} ${styles.badgeOk}`}>Realtime</span>
                </div>
                <div className={styles.chatWrap} data-testid="live-chat-panel">
                  {access.playbackToken ? (
                    <LiveInteractionOverlay sessionId={access.sessionId} token={access.playbackToken} />
                  ) : (
                    <div className={styles.emptyChat} data-testid="live-chat-unavailable">
                      ระบบยังไม่เปิดช่องโต้ตอบสำหรับเซสชันนี้ในขณะนี้ คุณยังสามารถรับชมสตรีมสดได้ตามปกติ
                    </div>
                  )}
                </div>
              </section>

              <section className={styles.panel} aria-label="รายละเอียดเซสชัน">
                <div className={styles.panelPad}>
                  <h2 className={styles.panelTitle} style={{ marginBottom: 12 }}>รายละเอียดเซสชัน</h2>
                  <div className={styles.infoList}>
                    <div className={styles.infoRow}>
                      <span className={styles.infoKey}>สถานะ</span>
                      <span className={styles.infoVal}>กำลังถ่ายทอดสด</span>
                    </div>
                    <div className={styles.infoRow}>
                      <span className={styles.infoKey}>ผู้ให้บริการสตรีม</span>
                      <span className={styles.infoVal}>{access.vendor || 'Live Stream'}</span>
                    </div>
                    <div className={styles.infoRow}>
                      <span className={styles.infoKey}>หมดอายุสิทธิ์</span>
                      <span className={`${styles.infoVal} ${styles.mono}`}>{access.expiresAt}</span>
                    </div>
                  </div>
                  <div className={`${styles.note} ${styles.noteGold}`} style={{ marginTop: 16 }}>
                    หากพบปัญหาในการรับชมหรือการโต้ตอบ สามารถกดลองใหม่หรือแจ้งทีมช่วยเหลือได้ทันที
                  </div>
                  <div className={styles.linkRow}>
                    <Link className={styles.quickLink} href="/library">คลังของฉัน</Link>
                    <Link className={styles.quickLink} href="/orders">คำสั่งซื้อ</Link>
                    <Link className={styles.quickLink} href="/support">ช่วยเหลือ</Link>
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}

        <div className={styles.mobileBar} aria-label="การทำงานด่วน">
          {showError ? (
            <button type="button" onClick={retry} className={`${styles.btn} ${styles.btnPrimary}`}>ลองใหม่</button>
          ) : (
            <Link href="/library" className={`${styles.btn} ${styles.btnPrimary}`}>คลังของฉัน</Link>
          )}
          <Link href="/support" className={`${styles.btn} ${styles.btnGhost}`}>ช่วยเหลือ</Link>
        </div>
      </div>
    </main>
  );
}

export default LiveSessionPageClient;
