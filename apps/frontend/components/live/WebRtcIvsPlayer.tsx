// SSOT Phase 099 Task 4 + Phase 162 Task 3 — low-latency live player
// Canonical: apps/frontend/components/live/WebRtcIvsPlayer.tsx
// - Native <video> plays the HLS/IVS URL (no vendor WASM SDK in LIFF).
// - Phase 162: explicit state machine with exponential-backoff reconnect and a
//   manual retry, so a network blip never leaves a dead black frame.
// - Forensic watermark rides a DOM overlay (rAF Lissajous drift, torn down on
//   unmount). Zero-dep (React).
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

export type LivePlayerState = 'CONNECTING' | 'PLAYING' | 'RECONNECTING' | 'ERROR';

const MAX_RECONNECT_ATTEMPTS = 3;
const RECONNECT_BASE_MS = 1000;
const RECONNECT_CAP_MS = 8000;

export function WebRtcIvsPlayer(props: { playbackUrl: string; playbackToken?: string; watermarkText: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const markRef = useRef<HTMLDivElement>(null);
  const retryRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [state, setState] = useState<LivePlayerState>('CONNECTING');

  const attach = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    const src = props.playbackToken
      ? `${props.playbackUrl}?token=${encodeURIComponent(props.playbackToken)}`
      : props.playbackUrl;
    video.src = src;
    video.load();
    void video.play().catch(() => undefined);
  }, [props.playbackUrl, props.playbackToken]);

  const retryNow = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    retryRef.current = 0;
    setState('CONNECTING');
    attach();
  }, [attach]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    setState('CONNECTING');
    attach();

    const onPlaying = () => {
      retryRef.current = 0;
      setState('PLAYING');
    };
    const onWaiting = () => setState((prev) => (prev === 'PLAYING' ? 'RECONNECTING' : prev));
    const reconnect = () => {
      if (retryRef.current >= MAX_RECONNECT_ATTEMPTS) {
        setState('ERROR');
        return;
      }
      setState('RECONNECTING');
      const delay = Math.min(RECONNECT_CAP_MS, RECONNECT_BASE_MS * 2 ** retryRef.current);
      retryRef.current += 1;
      timerRef.current = setTimeout(attach, delay);
    };
    const onError = () => reconnect();

    video.addEventListener('playing', onPlaying);
    video.addEventListener('waiting', onWaiting);
    video.addEventListener('error', onError);
    video.addEventListener('ended', onError);

    // Forensic watermark drift (Lissajous, GPU-composited transform only).
    let raf = 0;
    const drift = () => {
      if (markRef.current) {
        const t = Date.now() / 2000;
        markRef.current.style.transform = `translate(${Math.sin(t) * 15}px, ${Math.cos(t) * 15}px)`;
      }
      raf = requestAnimationFrame(drift);
    };
    raf = requestAnimationFrame(drift);

    return () => {
      cancelAnimationFrame(raf);
      if (timerRef.current) clearTimeout(timerRef.current);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('waiting', onWaiting);
      video.removeEventListener('error', onError);
      video.removeEventListener('ended', onError);
      video.pause();
      video.removeAttribute('src');
      video.load();
    };
  }, [attach]);

  const overlayText =
    state === 'PLAYING' ? null : state === 'ERROR' ? 'เชื่อมต่อสตรีมสดไม่สำเร็จ' : 'กำลังเชื่อมต่อสตรีมสด...';

  return (
    <div style={{ position: 'relative', width: '100%', aspectRatio: '16/9', background: '#000' }}>
      <video ref={videoRef} playsInline autoPlay muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      <div
        ref={markRef}
        aria-hidden="true"
        style={{
          position: 'absolute', left: 20, top: 50, pointerEvents: 'none', zIndex: 10,
          font: '12px monospace', color: 'rgba(255,255,255,0.25)', whiteSpace: 'pre',
        }}
      >
        {props.watermarkText}
        {'\n'}
        {new Date().toISOString()}
      </div>
      {overlayText && (
        <div
          role="status"
          aria-live="polite"
          style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.6)', color: '#fff' }}
        >
          <span>{overlayText}</span>
          {state === 'ERROR' && (
            <button
              type="button"
              onClick={retryNow}
              style={{ borderRadius: 999, border: '1px solid rgba(255,255,255,0.4)', background: 'transparent', color: '#fff', padding: '6px 16px', cursor: 'pointer' }}
            >
              ลองเชื่อมต่อใหม่
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default WebRtcIvsPlayer;
