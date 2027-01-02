'use client';

import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { collectDeviceFingerprint } from '@/lib/fingerprint/fingerprint-collector';
import { deviceSessionApi, subscribeEvictions, type DeviceSessionState } from '@/lib/fingerprint/device-session-client';
import { DeviceEvictionModal } from '@/components/security/device-eviction-modal';
import { EmptyState, ErrorState } from '@/components/ui';
import { broadcastMiniPlayerState } from '../../presentation/client-pwa/StickyMiniVideoPlayer';
import styles from './learning.module.css';
import p from './player.module.css';

type RailTab = 'session' | 'notes' | 'details';

function formatPos(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function stateLabel(state: DeviceSessionState): string {
  switch (state) {
    case 'LIFF_INIT':
      return 'LIFF_INIT';
    case 'IDLE':
      return 'พร้อมเล่น';
    case 'LOADING':
      return 'กำลังเชื่อมต่อ';
    case 'SUCCESS':
      return 'กำลังรับชม';
    case 'ERROR':
      return 'มีปัญหา';
  }
}

function stateBadgeClass(state: DeviceSessionState): string {
  switch (state) {
    case 'SUCCESS':
      return `${styles.badge} ${styles.badgeEmerald}`;
    case 'ERROR':
      return `${styles.badge} ${styles.badgeDanger}`;
    case 'LOADING':
    case 'LIFF_INIT':
      return `${styles.badge} ${styles.badgeWarn}`;
    default:
      return `${styles.badge} ${styles.badgeGold}`;
  }
}

export function SecurePlayerWorkspace() {
  const params = useParams<{ lessonId: string }>();
  const query = useSearchParams();
  const tenant = query.get('tenant') ?? 'default';
  const src = query.get('src') ?? '';
  const lessonId = params.lessonId;
  const [state, setState] = useState<DeviceSessionState>('LIFF_INIT');
  const [fingerprint, setFingerprint] = useState('');
  const [sessionToken, setSessionToken] = useState('');
  const [ticket, setTicket] = useState('');
  const [evicted, setEvicted] = useState<string | undefined>(undefined);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [position, setPosition] = useState(0);
  const [theater, setTheater] = useState(false);
  const [tab, setTab] = useState<RailTab>('session');
  const [note, setNote] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);

  const noteKey = useMemo(() => `player-note:${lessonId}`, [lessonId]);

  useEffect(() => {
    try {
      setNote(window.localStorage.getItem(noteKey) ?? '');
    } catch {
      setNote('');
    }
  }, [noteKey]);

  useEffect(() => {
    try {
      window.localStorage.setItem(noteKey, note);
    } catch {
      // local-only note; ignore storage failures
    }
  }, [noteKey, note]);

  const start = useCallback(async () => {
    setState('LOADING');
    setError(null);
    try {
      const sig = await collectDeviceFingerprint();
      setFingerprint(sig.fingerprintHash);
      const api = deviceSessionApi(tenant);
      const hs = await api.handshake({
        fingerprint: {
          canvasHash: sig.canvasHash,
          webglHash: sig.webglHash,
          audioHash: sig.audioHash,
          screenResolution: `${window.screen.width}x${window.screen.height}`,
          userAgent: navigator.userAgent,
          deviceType: 'WEB_MOBILE_BROWSER',
        },
        lessonId,
      });
      setSessionToken(hs.sessionToken);
      const key = await api.streamKey(hs.sessionToken, lessonId);
      setTicket(key.ticket);
      setState('IDLE');
    } catch (e) {
      const message = e instanceof Error ? e.message : 'เริ่มเล่นไม่สำเร็จ';
      setError(message);
      if (message.includes('locked') || message.includes('OTP')) setLocked(true);
      setState('ERROR');
    }
  }, [tenant, lessonId]);

  useEffect(() => {
    void start();
  }, [start]);

  useEffect(() => {
    if ((state !== 'IDLE' && state !== 'SUCCESS') || !sessionToken || !fingerprint) return;
    const api = deviceSessionApi(tenant);
    const timer = setInterval(() => {
      const pos = Math.floor(videoRef.current?.currentTime ?? position);
      setPosition(pos);
      emitMiniPlayer(!videoRef.current?.paused);
      void api
        .heartbeat({ lessonId, sessionToken, fingerprintHash: fingerprint, playbackPositionSec: pos })
        .then((r) => {
          if (r.takenOver && r.evictedDeviceId) setEvicted(r.evictedDeviceId);
        })
        .catch((e: Error) => {
          if (/evict|concurrent|locked|mismatch/i.test(e.message)) {
            setEvicted(undefined);
            setState('ERROR');
          }
        });
    }, 5000);
    const off = subscribeEvictions(sessionToken, (d) => setEvicted(d.evictedDeviceId));
    return () => {
      clearInterval(timer);
      off();
    };
  }, [state, sessionToken, fingerprint, tenant, lessonId, position]);

  useEffect(() => {
    if (evicted) videoRef.current?.pause();
  }, [evicted]);

  async function kickOther() {
    setBusy(true);
    try {
      await deviceSessionApi(tenant).evictOther();
      setEvicted(undefined);
      await start();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'เตะไม่สำเร็จ');
    } finally {
      setBusy(false);
    }
  }

  function emitMiniPlayer(playing: boolean) {
    const video = videoRef.current;
    broadcastMiniPlayerState({
      active: true,
      tenantId: tenant,
      lessonId,
      productId: lessonId,
      title: `บทเรียน ${lessonId}`,
      currentTime: Math.floor(video?.currentTime ?? position),
      duration: Math.floor(video?.duration ?? 0),
      playing,
      returnUrl: `/player/${lessonId}?tenant=${encodeURIComponent(tenant)}`,
    });
  }

  function handlePlay() {
    void videoRef.current?.play().catch(() => undefined);
    setState('SUCCESS');
    emitMiniPlayer(true);
  }

  function markPosition(playing: boolean = false) {
    const pos = Math.floor(videoRef.current?.currentTime ?? position);
    setPosition(pos);
    emitMiniPlayer(playing);
  }

  const isReady = state === 'IDLE' || state === 'SUCCESS';
  const isLoading = state === 'LIFF_INIT' || state === 'LOADING';
  const statusText = locked
    ? 'บัญชีถูกล็อกชั่วคราว ต้องยืนยัน OTP'
    : evicted !== undefined
      ? 'ตรวจพบการเปิดดูซ้อนบนอุปกรณ์อื่น'
      : error
        ? error
        : isReady
          ? 'เซสชันปลอดภัยพร้อมรับชม และซิงก์ตำแหน่งอัตโนมัติทุก 5 วินาที'
          : 'กำลังเตรียมเซสชันเล่นวิดีโออย่างปลอดภัย...';

  return (
    <main className={`${styles.page} ${theater ? p.theater : ''}`} data-ui-state={state}>
      <div className={styles.shellWide}>
        <div className={styles.topBar} style={{ marginBottom: 14 }}>
          <div>
            <div className={styles.breadcrumb}>
              <Link href="/library">คลังของฉัน</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <span>Player</span>
              <span className={styles.breadcrumbSep}>/</span>
              <span style={{ color: '#d7e3f3' }}>{lessonId}</span>
            </div>
            <div className={styles.titleRow}>
              <div className={styles.crest} aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <polygon points="5 3 19 12 5 21 5 3" />
                </svg>
              </div>
              <div>
                <p className={styles.subtitle} style={{ margin: '0 0 2px', fontSize: 11, letterSpacing: '.4px', textTransform: 'uppercase' }}>
                  Protected Lesson Player
                </p>
                <h1 className={styles.title} style={{ fontSize: 22 }}>เครื่องเล่นบทเรียน</h1>
                <p className={styles.subtitle}>เล่นวิดีโอแบบปลอดภัย พร้อมการตรวจสอบอุปกรณ์และ watermark</p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            <span className={stateBadgeClass(state)} data-testid="player-state-badge">{stateLabel(state)}</span>
            <span className={`${styles.badge} ${styles.badgeEmerald}`}>SECURE SESSION</span>
            <button
              type="button"
              className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`}
              onClick={() => setTheater((v) => !v)}
              aria-pressed={theater}
              aria-label={theater ? 'ปิดโหมดโรงภาพยนตร์' : 'เปิดโหมดโรงภาพยนตร์'}
              style={{ minHeight: 44 }}
            >
              {theater ? 'โหมดปกติ' : 'Theater'}
            </button>
            <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} href="/library" style={{ minHeight: 44 }}>
              กลับคลัง
            </Link>
          </div>
        </div>

        <div className={p.playerGrid}>
          <div className={p.stageCol}>
            <div className={styles.panel} style={{ overflow: 'hidden' }}>
              <div className={styles.panelPad} style={{ paddingBottom: 12 }}>
                <div className={p.stageFrame}>
                  {src ? (
                    <video
                      ref={videoRef}
                      src={src}
                      controls
                      className={p.video}
                      data-testid="secure-player"
                      playsInline
                      preload="metadata"
                      onPause={() => markPosition(false)}
                      onEnded={() => markPosition(false)}
                      onTimeUpdate={() => {
                        const v = videoRef.current;
                        if (!v) return;
                        // lightweight local marker; heartbeat owns server sync cadence (5s)
                        if (Math.floor(v.currentTime) !== position && Math.floor(v.currentTime) % 5 === 0) {
                          setPosition(Math.floor(v.currentTime));
                        }
                      }}
                    />
                  ) : (
                    <div className={p.stageEmpty}>
                      <div className={p.stageEmptyInner}>
                        <div className={p.stageEmptyIcon} aria-hidden="true">
                          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                            <polygon points="5 3 19 12 5 21 5 3" />
                          </svg>
                        </div>
                        <p className={p.stageEmptyTitle}>ไม่พบแหล่งวิดีโอ</p>
                        <p className={p.stageEmptyText}>
                          ลิงก์บทเรียนอาจไม่สมบูรณ์ (ไม่มีพารามิเตอร์ <code>?src=</code>) ระบบยังคงตรวจสอบเซสชันและสิทธิ์การเข้าถึงให้ก่อนเสมอ
                        </p>
                      </div>
                    </div>
                  )}

                  <div className={p.stageOverlay} aria-hidden="true">
                    <div className={p.watermark} data-testid="forensic-overlay">
                      <div>{fingerprint ? `${fingerprint.slice(0, 12)} · ${new Date().toISOString().slice(0, 10)}` : 'กำลังสร้างรหัสป้องกัน...'}</div>
                      <div style={{ opacity: 0.8 }}>lesson:{lessonId.slice(0, 8)}</div>
                    </div>
                    <div className={p.watermarkBadge}>
                      <span style={{ width: 6, height: 6, borderRadius: 999, background: '#34d399', display: 'inline-block' }} />
                      PROTECTED
                    </div>
                  </div>

                  {isLoading && src && (
                    <div className={p.stageEmpty} aria-busy="true">
                      <div className={p.stageEmptyInner}>
                        <div className={styles.skeleton} style={{ width: '100%', maxWidth: 280, height: 10, margin: '0 auto 10px' }} />
                        <div className={styles.skeleton} style={{ width: '70%', maxWidth: 200, height: 10, margin: '0 auto' }} />
                        <p className={styles.muted} style={{ marginTop: 14, fontSize: 13 }}>กำลังเตรียมเซสชันเล่นวิดีโออย่างปลอดภัย...</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className={p.transportBar} style={{ borderTop: '1px solid rgba(148,163,184,0.12)' }}>
                <div className={p.transportLeft}>
                  <span className={p.metaPill}>
                    <span className={p.metaLabel}>ตำแหน่ง</span>
                    <span data-testid="playback-position">{formatPos(position)}</span>
                  </span>
                  <span className={p.metaPill}>
                    <span className={p.metaLabel}>สถานะ</span>
                    <span>{stateLabel(state)}</span>
                  </span>
                  <span className={p.metaPill}>
                    <span className={p.metaLabel}>ซิงก์</span>
                    <span>ทุก 5 วิ</span>
                  </span>
                </div>
                <div className={p.transportRight}>
                  {state === 'IDLE' && src ? (
                    <button
                      type="button"
                      data-testid="play-button"
                      className={`${styles.btn} ${styles.btnPrimary}`}
                      onClick={handlePlay}
                      style={{ minHeight: 44, minWidth: 140 }}
                    >
                      เล่นวิดีโอ
                    </button>
                  ) : null}
                  {state === 'SUCCESS' ? (
                    <button
                      type="button"
                      className={`${styles.btn} ${styles.btnGhost}`}
                      onClick={() => markPosition(!videoRef.current?.paused)}
                      style={{ minHeight: 44 }}
                    >
                      บันทึกตำแหน่งล่าสุด
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnGhost}`}
                    onClick={() => void start()}
                    style={{ minHeight: 44 }}
                  >
                    เชื่อมต่อใหม่
                  </button>
                </div>
              </div>
            </div>

            <div className={styles.panel}>
              <div className={p.complianceStrip}>
                <div>
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#e8eef7' }}>ความปลอดภัยและการช่วยเหลือ</p>
                  <p style={{ margin: '4px 0 0', fontSize: 12, color: '#93a7bf', lineHeight: 1.7 }}>{statusText}</p>
                </div>
                <div className={p.complianceLinks}>
                  <Link className={p.complianceLink} href="/support">แจ้งปัญหา</Link>
                  <Link className={p.complianceLink} href="/dispute">ข้อพิพาท/สิทธิ์</Link>
                  <Link className={p.complianceLink} href="/consent">นโยบายความเป็นส่วนตัว</Link>
                  <Link className={p.complianceLink} href="/orders">คำสั่งซื้อ</Link>
                </div>
              </div>
            </div>

            {state === 'ERROR' && !evicted && (
              <div className={styles.panel}>
                <div className={styles.panelPad}>
                  <ErrorState
                    title={locked ? 'บัญชีถูกล็อกชั่วคราว' : 'เล่นวิดีโอไม่สำเร็จ'}
                    description={locked ? 'ยืนยัน OTP เพื่อปลดล็อก แล้วลองใหม่อีกครั้ง' : (error ?? 'เกิดข้อผิดพลาด')}
                    onRetry={() => void start()}
                  />
                </div>
              </div>
            )}

            {!src && state !== 'ERROR' && (
              <div className={styles.panel}>
                <div className={styles.panelPad}>
                  <EmptyState title="ยังไม่มีแหล่งวิดีโอสำหรับบทเรียนนี้" description="เปิดบทเรียนจากหน้าคลังหรือหน้าคอร์สที่มีลิงก์วิดีโอแบบครบถ้วน เพื่อเริ่มเล่นอย่างปลอดภัย" />
                </div>
              </div>
            )}
          </div>

          <aside className={p.railCol} aria-label="แผงข้อมูลบทเรียน">
            <div className={styles.panel}>
              <div className={p.tabList} role="tablist" aria-label="แท็บข้อมูลผู้เล่น">
                {([
                  ['session', 'เซสชัน'],
                  ['notes', 'บันทึก'],
                  ['details', 'รายละเอียด'],
                ] as const).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={tab === id}
                    className={`${p.tabBtn} ${tab === id ? p.tabBtnActive : ''}`}
                    onClick={() => setTab(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className={styles.panelPad}>
                {tab === 'session' && (
                  <div className={styles.stack} style={{ gap: 14 }}>
                    <div>
                      <p className={styles.panelTitle} style={{ marginBottom: 4 }}>สถานะการเล่นที่ปลอดภัย</p>
                      <p className={styles.panelSub}>ข้อมูลจากเซสชันจริงของอุปกรณ์นี้ (ไม่คำนวณสิทธิ์ฝั่ง client)</p>
                    </div>
                    <div className={p.infoGrid}>
                      <div className={p.infoItem}>
                        <div className={p.infoLabel}>บทเรียน</div>
                        <div className={`${p.infoValue} ${p.infoMono}`}>{lessonId}</div>
                      </div>
                      <div className={p.infoItem}>
                        <div className={p.infoLabel}>สถานะ</div>
                        <div className={p.infoValue}>{stateLabel(state)}</div>
                      </div>
                      <div className={p.infoItem}>
                        <div className={p.infoLabel}>ตำแหน่งล่าสุด</div>
                        <div className={p.infoValue}>{formatPos(position)}</div>
                      </div>
                      <div className={p.infoItem}>
                        <div className={p.infoLabel}>ลายนิ้วมืออุปกรณ์</div>
                        <div className={`${p.infoValue} ${p.infoMono}`}>{fingerprint ? `${fingerprint.slice(0, 12)}…` : 'กำลังสร้าง'}</div>
                      </div>
                    </div>

                    <div>
                      <p className={styles.panelTitle} style={{ marginBottom: 10 }}>เช็กลิสต์เซสชัน</p>
                      <div className={p.checkRow}>
                        <span className={`${p.checkDot} ${fingerprint ? p.checkDotOk : ''}`} aria-hidden="true">{fingerprint ? '✓' : '•'}</span>
                        <span>สร้างลายนิ้วมืออุปกรณ์ (fingerprint)</span>
                      </div>
                      <div className={p.checkRow}>
                        <span className={`${p.checkDot} ${sessionToken ? p.checkDotOk : ''}`} aria-hidden="true">{sessionToken ? '✓' : '•'}</span>
                        <span>จับมือเซสชันกับระบบความปลอดภัย (handshake)</span>
                      </div>
                      <div className={p.checkRow}>
                        <span className={`${p.checkDot} ${ticket ? p.checkDotOk : ''}`} aria-hidden="true">{ticket ? '✓' : '•'}</span>
                        <span>ออก playback ticket สำหรับการเล่น</span>
                      </div>
                      <div className={p.checkRow}>
                        <span className={`${p.checkDot} ${state === 'SUCCESS' ? p.checkDotOk : ''}`} aria-hidden="true">{state === 'SUCCESS' ? '✓' : '•'}</span>
                        <span>ซิงก์ตำแหน่งการรับชมอัตโนมัติ (heartbeat 5 วินาที)</span>
                      </div>
                    </div>
                  </div>
                )}

                {tab === 'notes' && (
                  <div className={styles.stack} style={{ gap: 10 }}>
                    <div>
                      <p className={styles.panelTitle} style={{ marginBottom: 4 }}>บันทึกระหว่างเรียน</p>
                      <p className={styles.panelSub}>บันทึกนี้เก็บไว้ในเครื่องนี้เท่านั้น (local) เพื่อช่วยจดประเด็นสำคัญ</p>
                    </div>
                    <label className={p.srOnly} htmlFor="lesson-note">บันทึกบทเรียน</label>
                    <textarea
                      id="lesson-note"
                      className={p.noteArea}
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="จดโน้ต เช่น นาทีที่สำคัญ สิ่งที่ต้องทบทวน หรือคำถาม..."
                      aria-label="บันทึกบทเรียน"
                    />
                    <p className={styles.muted} style={{ fontSize: 12, margin: 0 }}>
                      ตำแหน่งเล่นปัจจุบัน: {formatPos(position)} · บันทึกอัตโนมัติในเบราว์เซอร์
                    </p>
                  </div>
                )}

                {tab === 'details' && (
                  <div className={styles.stack} style={{ gap: 12 }}>
                    <div>
                      <p className={styles.panelTitle} style={{ marginBottom: 4 }}>รายละเอียดและการปฏิบัติตาม</p>
                      <p className={styles.panelSub}>ลิงก์นี้ไปยังหน้าที่มีอยู่จริงในระบบ</p>
                    </div>
                    <div className={styles.stack} style={{ gap: 8 }}>
                      <div className={styles.note}>
                        การเล่นบทเรียนนี้ใช้การตรวจสอบอุปกรณ์, playback ticket และ heartbeat ทุก 5 วินาที เพื่อป้องกันการรับชมซ้อนผิดปกติ
                      </div>
                      <div className={`${styles.note} ${styles.noteGold}`}>
                        หากคำสั่งซื้อยังไม่ผ่านเงื่อนไขที่ระบบกำหนด หรือมีข้อพิพาท ให้ตรวจสอบสถานะคำสั่งซื้อและติดต่อทีมงานผ่านหน้าที่เกี่ยวข้อง
                      </div>
                    </div>
                    <div className={styles.linkRow} style={{ marginTop: 0 }}>
                      <Link className={styles.navLink} href="/library">คลังของฉัน</Link>
                      <Link className={styles.navLink} href="/orders">คำสั่งซื้อ</Link>
                      <Link className={styles.navLink} href="/support">ศูนย์ช่วยเหลือ</Link>
                      <Link className={styles.navLink} href="/dispute">แจ้งข้อพิพาท</Link>
                      <Link className={styles.navLink} href="/consent">PDPA</Link>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className={styles.panel}>
              <div className={styles.panelPad}>
                <p className={styles.panelTitle} style={{ marginBottom: 6 }}>ขั้นตอนถัดไป</p>
                <p className={styles.muted} style={{ fontSize: 12, lineHeight: 1.7, margin: '0 0 12px' }}>
                  กลับไปเลือกบทเรียนอื่นในคลัง หรือดูคำสั่งซื้อที่เกี่ยวข้องได้จากลิงก์ด้านล่าง
                </p>
                <div className={styles.stack} style={{ gap: 8 }}>
                  <Link className={`${styles.btn} ${styles.btnGhost}`} href="/library" style={{ minHeight: 44, justifyContent: 'center' }}>
                    กลับไปคลังของฉัน
                  </Link>
                  <Link className={`${styles.btn} ${styles.btnGhost}`} href="/orders" style={{ minHeight: 44, justifyContent: 'center' }}>
                    ดูคำสั่งซื้อ
                  </Link>
                </div>
              </div>
            </div>
          </aside>
        </div>

        <div className={p.mobileActionBar} aria-label="แถบควบคุมมือถือ">
          <Link className={p.mobileActionBtn} href="/library">คลัง</Link>
          <button type="button" className={p.mobileActionBtn} onClick={() => void start()}>รีเฟรช</button>
          {state === 'IDLE' && src ? (
            <button type="button" className={`${p.mobileActionBtn} ${p.mobileActionPrimary}`} onClick={handlePlay} data-testid="play-button-mobile">
              เล่น
            </button>
          ) : (
            <Link className={`${p.mobileActionBtn} ${p.mobileActionPrimary}`} href="/support">ช่วยเหลือ</Link>
          )}
        </div>
      </div>

      <p data-testid="playback-ticket" hidden>{ticket}</p>

      {evicted !== undefined && (
        <DeviceEvictionModal
          evictedDeviceId={evicted}
          busy={busy}
          error={error}
          onKickOther={kickOther}
          onRequestOtp={() => setLocked(true)}
          onClose={() => setEvicted(undefined)}
        />
      )}
    </main>
  );
}
