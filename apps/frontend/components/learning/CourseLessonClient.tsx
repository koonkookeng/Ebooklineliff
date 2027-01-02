'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { HlsVideoPlayer } from '../stream/HlsVideoPlayer';
import { InVideoNoteEngine } from '../video/InVideoNoteEngine';
import { HlsQuizPlayer, type QuizCheckpointProp } from '../player/HlsQuizPlayer';
import { VideoScrubbingBar } from '../player/video-scrubbing-bar';
import { fetchLessonState, reportLessonHeartbeat } from '../../lib/stream/lesson-stream-client';
import { fetchScrubbingManifest } from '../../lib/stream/scrubbing-client';
import type { VideoSpriteManifest } from '@repo/shared';
import { useReadWatchTracker } from '../../hooks/useReadWatchTracker';
import { fetchCheckpoints } from '../../lib/quiz/quiz-client';
import type { LessonStreamPayload } from '@repo/shared';
import { broadcastMiniPlayerState } from '../../presentation/client-pwa/StickyMiniVideoPlayer';
import styles from './course-lesson.module.css';

type LessonPageState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

interface CourseLessonClientProps {
  courseId: string;
  lessonId: string;
}

function formatDuration(totalSec: number): string {
  if (!Number.isFinite(totalSec) || totalSec <= 0) return '—';
  const sec = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function CourseLessonClient({ courseId, lessonId }: CourseLessonClientProps) {
  const params = useSearchParams();
  const accent = params.get('color') ?? 'var(--primary-color, #10b981)';
  const [state, setState] = useState<LessonPageState>('LIFF_INIT');
  const [payload, setPayload] = useState<LessonStreamPayload | null>(null);
  const [quizzes, setQuizzes] = useState<QuizCheckpointProp[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [scrubManifest, setScrubManifest] = useState<VideoSpriteManifest | null>(null);
  const [scrubWatermark, setScrubWatermark] = useState('');
  const [scrubNow, setScrubNow] = useState(0);
  const { trackVideoPulse } = useReadWatchTracker({ userId: null, contentId: lessonId, contentType: 'WATCH' });

  useEffect(() => {
    let cancelled = false;
    setState('LOADING');
    setError(null);
    fetchScrubbingManifest(lessonId)
      .then((s) => {
        if (cancelled) return;
        setScrubManifest(s.manifest);
        setScrubWatermark(s.watermarkText);
      })
      .catch(() => undefined);
    Promise.all([fetchLessonState(lessonId), fetchCheckpoints(lessonId).catch(() => [])])
      .then(([data, checkpoints]) => {
        if (cancelled) return;
        setPayload(data);
        setQuizzes(
          (checkpoints as Array<{ id: string; timestampSec: number; question: string; quizType: string; options: Array<{ id: string; optionText: string; optionOrder: number }> }>).map((q) => ({
            id: q.id,
            timestampSec: q.timestampSec,
            question: q.question,
            quizType: q.quizType,
            options: q.options,
          })),
        );
        setState('SUCCESS');
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : 'โหลดบทเรียนไม่สำเร็จ');
        setState('ERROR');
      });
    return () => {
      cancelled = true;
    };
  }, [lessonId, attempt]);

  const handleProgress = useCallback(
    (watchedSec: number, isCompleted: boolean = false) => {
      if (!payload) return;
      trackVideoPulse(watchedSec, payload.durationSec);
      reportLessonHeartbeat({ lessonId: payload.lessonId, watchedSec, durationSec: payload.durationSec, isCompleted }).catch(() => undefined);
      broadcastMiniPlayerState({
        active: true,
        tenantId: typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('tenant') ?? 'default' : 'default',
        lessonId: payload.lessonId,
        productId: courseId,
        title: `บทเรียน ${payload.lessonId}`,
        currentTime: Math.floor(watchedSec),
        duration: Math.floor(payload.durationSec),
        playing: true,
        returnUrl: `/course/${courseId}/lesson/${payload.lessonId}`,
      });
    },
    [payload, trackVideoPulse, courseId],
  );

  const handleScrubSeek = useCallback((targetTimeSec: number) => {
    setScrubNow(targetTimeSec);
    const video = document.querySelector('video');
    if (video && payload) {
      try {
        video.currentTime = Math.max(0, Math.min(payload.durationSec, targetTimeSec));
      } catch {
        // seek is best-effort; tooltip preview already rendered
      }
    }
  }, [payload]);

  const getNoteTime = useCallback(() => {
    const video = document.querySelector('video');
    return video ? Math.floor(video.currentTime) : 0;
  }, []);

  const pauseNoteVideo = useCallback(() => {
    const video = document.querySelector('video');
    try {
      video?.pause();
    } catch {
      // pause best-effort
    }
  }, []);

  const isReady = state === 'SUCCESS' || state === 'IDLE';
  const showLoading = state === 'LIFF_INIT' || state === 'LOADING';
  const showError = state === 'ERROR' || (isReady && !payload);
  const courseLabel = courseId ? `คอร์ส ${courseId.slice(0, 8)}` : 'คอร์สเรียน';

  return (
    <main className={styles.page} data-ui-state={state} style={{ ['--cl-accent' as string]: accent }}>
      <div className={styles.shell}>
        <div className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb} aria-label="เส้นทางนำทาง">
              <Link href="/library">คลังของฉัน</Link>
              <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
              <span>{courseLabel}</span>
              <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
              <span>บทเรียน</span>
            </div>
            <div className={styles.titleRow}>
              <div className={styles.crest} aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 10 12 5 2 10l10 5 10-5Z" />
                  <path d="M6 12v5c0 0 2.5 2 6 2s6-2 6-2v-5" />
                </svg>
              </div>
              <div>
                <p className={styles.badge} style={{ marginBottom: 8 }}>
                  <span className={styles.liveDot} aria-hidden="true" />
                  LESSON PLAYER
                </p>
                <h1 className={styles.title}>บทเรียนคอร์ส</h1>
                <p className={styles.subtitle}>เรียนรู้ต่อเนื่อง พร้อมบันทึกความคืบหน้า โน้ต และ checkpoint อัตโนมัติ</p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            <span className={`${styles.badge} ${styles.badgeEmerald}`}>COURSE</span>
            <Link className={`${styles.btn} ${styles.btnGhost}`} href={`/quiz/${lessonId}`}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="m9 12 2 2 4-5" />
              </svg>
              ทำแบบทดสอบ
            </Link>
            <Link className={`${styles.btn} ${styles.btnGhost}`} href="/library">
              กลับคลัง
            </Link>
          </div>
        </div>

        {showLoading ? (
          <section className={styles.workspace} aria-label="กำลังโหลดบทเรียน" aria-busy="true">
            <div className={styles.stageCol}>
              <div className={styles.skeletonFrame}>
                <div className={styles.skeletonVideo} style={{ borderTop: `3px solid ${accent}` }} />
                <div className={styles.skeletonBar} />
              </div>
            </div>
            <div className={styles.sideCol}>
              <div className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <h2 className={styles.panelTitle}>กำลังเตรียมบทเรียน</h2>
                    <p className={styles.panelSub}>ระบบกำลังตรวจสอบสิทธิ์และโหลดข้อมูลวิดีโอ</p>
                  </div>
                </div>
                <div className={styles.panelBody}>
                  <div className={styles.stateCard} style={{ minHeight: 180 }}>
                    <div className={styles.spinner} aria-hidden="true" />
                    <p className={styles.stateTitle}>กำลังโหลด...</p>
                    <p className={styles.stateText}>กรุณารอสักครู่ ระหว่างเชื่อมต่อบทเรียนและความคืบหน้าของคุณ</p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {showError ? (
          <section className={styles.workspace} aria-label="เกิดข้อผิดพลาด">
            <div className={styles.stageCol}>
              <div className={styles.stateCard} role="alert">
                <div className={`${styles.stateIcon} ${styles.stateIconError}`} aria-hidden="true">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path d="M12 8v5" />
                    <path d="M12 16h.01" />
                    <path d="M10.3 4.5 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3l-7.9-13.5a2 2 0 0 0-3.4 0Z" />
                  </svg>
                </div>
                <p className={styles.stateTitle}>ไม่สามารถโหลดบทเรียนได้</p>
                <p className={styles.stateText}>{error ?? 'ไม่พบสิทธิ์การเข้าถึงหรือการเชื่อมต่อขัดข้อง กรุณาลองใหม่อีกครั้ง'}</p>
                <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setAttempt((a) => a + 1)}>
                  ลองอีกครั้ง
                </button>
              </div>
            </div>
            <div className={styles.sideCol}>
              <div className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <h2 className={styles.panelTitle}>ตัวเลือก</h2>
                    <p className={styles.panelSub}>คุณสามารถกลับไปคลังหรือเปิดแบบทดสอบได้</p>
                  </div>
                </div>
                <div className={styles.panelBody}>
                  <div className={styles.statusRow}>
                    <Link className={`${styles.btn} ${styles.btnGhost}`} href="/library">กลับคลังของฉัน</Link>
                    <Link className={`${styles.btn} ${styles.btnGhost}`} href={`/quiz/${lessonId}`}>ไปหน้าแบบทดสอบ</Link>
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : null}

        {isReady && payload ? (
          <section className={styles.workspace} aria-label="พื้นที่เรียนบทเรียน">
            <div className={styles.stageCol}>
              <div className={styles.playerFrame}>
                <div className={styles.playerTopBar}>
                  <div className={styles.playerTopLeft}>
                    <span className={styles.liveDot} aria-hidden="true" />
                    <span className={styles.playerLabel}>บทเรียน: {payload.lessonId.slice(0, 12)}…</span>
                  </div>
                  <div className={styles.playerMeta}>
                    {formatDuration(payload.durationSec)} นาทีรวม • เริ่มที่ {formatDuration(payload.lastWatchedSec)}
                  </div>
                </div>

                {quizzes.length > 0 ? (
                  <div className={styles.playerArea}>
                    {(() => {
                      const authed = `${payload.hlsManifestUrl}${payload.hlsManifestUrl.includes('?') ? '&' : '?'}token=${encodeURIComponent(payload.signedEdgeToken)}`;
                      return <HlsQuizPlayer hlsStreamUrl={authed} lessonId={payload.lessonId} quizzes={quizzes} />;
                    })()}
                  </div>
                ) : (
                  <>
                    <div className={styles.playerArea}>
                      <HlsVideoPlayer
                        masterManifestUrl={payload.hlsManifestUrl}
                        securityToken={payload.signedEdgeToken}
                        watermarkText={`${payload.forensicWatermark.displayName} | ${payload.forensicWatermark.userIdHash.slice(0, 12)}`}
                        onProgressSync={handleProgress}
                        initialTime={payload.lastWatchedSec}
                        durationSec={payload.durationSec}
                        autoPlay={false}
                      />
                    </div>
                    <div className={styles.scrubWrap}>
                      <VideoScrubbingBar
                        durationSec={payload.durationSec}
                        currentTimeSec={scrubNow}
                        manifest={scrubManifest}
                        watermarkText={scrubWatermark || `${payload.forensicWatermark.displayName} | ${payload.forensicWatermark.userIdHash.slice(0, 12)}`}
                        lessonId={payload.lessonId}
                        onSeek={handleScrubSeek}
                      />
                    </div>
                  </>
                )}
              </div>

              <p className={styles.footerNote}>
                ระบบบันทึกความคืบหน้าอัตโนมัติทุก 5 วินาที และรองรับการกลับมาเรียนต่อจากตำแหน่งล่าสุดเมื่อคุณกลับเข้ามาใหม่
              </p>
            </div>

            <div className={styles.sideCol}>
              <div className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <h2 className={styles.panelTitle}>รายละเอียดบทเรียน</h2>
                    <p className={styles.panelSub}>ข้อมูลการเล่นและความคืบหน้าของคุณ</p>
                  </div>
                  <span className={`${styles.badge} ${styles.badgeGold}`}>SYNC</span>
                </div>
                <div className={styles.panelBody}>
                  <div className={styles.metaGrid}>
                    <div className={styles.metaCard}>
                      <div className={styles.metaLabel}>ความยาว</div>
                      <div className={styles.metaValue}>{formatDuration(payload.durationSec)}</div>
                    </div>
                    <div className={styles.metaCard}>
                      <div className={styles.metaLabel}>ดูล่าสุดที่</div>
                      <div className={`${styles.metaValue} ${styles.metaValueEmerald}`}>{formatDuration(payload.lastWatchedSec)}</div>
                    </div>
                    <div className={styles.metaCard}>
                      <div className={styles.metaLabel}>รหัสบทเรียน</div>
                      <div className={styles.metaValue}>{payload.lessonId.slice(0, 16)}</div>
                    </div>
                    <div className={styles.metaCard}>
                      <div className={styles.metaLabel}>Checkpoint</div>
                      <div className={styles.metaValue}>{quizzes.length > 0 ? `${quizzes.length} จุด` : 'ไม่มี'}</div>
                    </div>
                  </div>
                  <div className={styles.statusRow} style={{ marginTop: 14 }}>
                    <span className={styles.statusPill}><strong>สถานะ</strong> พร้อมเรียน</span>
                    <span className={styles.statusPill}><strong>โหมด</strong> {quizzes.length > 0 ? 'Quiz Player' : 'Video Player'}</span>
                  </div>
                </div>
              </div>

              <div className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <h2 className={styles.panelTitle}>โน้ตระหว่างเรียน</h2>
                    <p className={styles.panelSub}>บันทึกไอเดียสำคัญและกดกลับไปยังช่วงเวลาที่ต้องการ</p>
                  </div>
                </div>
                <div className={styles.panelBody}>
                  <p className={styles.noteHint}>กดปุ่ม “เพิ่มโน้ต” หรือกดปุ่ม N เพื่อบันทึกเวลาปัจจุบันโดยอัตโนมัติ</p>
                  <div className={styles.noteBlock}>
                    <InVideoNoteEngine
                      lessonId={payload.lessonId}
                      getCurrentTimeSec={getNoteTime}
                      seekToSeconds={handleScrubSeek}
                      pauseVideo={pauseNoteVideo}
                    />
                  </div>
                </div>
              </div>

              <div className={styles.panel}>
                <div className={styles.panelHeader}>
                  <div>
                    <h2 className={styles.panelTitle}>การนำทาง</h2>
                    <p className={styles.panelSub}>ไปยังหน้าที่เกี่ยวข้องได้ทันที</p>
                  </div>
                </div>
                <div className={styles.panelBody}>
                  <div className={styles.statusRow}>
                    <Link className={`${styles.btn} ${styles.btnGhost}`} href="/library">คลังของฉัน</Link>
                    <Link className={`${styles.btn} ${styles.btnPrimary}`} href={`/quiz/${lessonId}`}>ทำแบบทดสอบ</Link>
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
