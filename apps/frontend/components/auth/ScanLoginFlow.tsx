// SSOT screenshot/5_scanlogin/5_scanlogin.md + allpage.md หน้า 5/92 (Phase 166 design system).
// Canonical: apps/frontend/components/auth/ScanLoginFlow.tsx
// - 5 mandatory states: LIFF_INIT -> IDLE -> LOADING -> SUCCESS | ERROR.
// - Mobile: camera viewport (emerald corner frame), flash/switch, upload bottom sheet.
// - Tablet: post-scan approval card (device, masked IP, session id, approve/deny).
// - Desktop: explainer + /auth/qr-login shortcut + webcam test box.
// - Real intents kept: qrToken/e/tenant deep link, scan notify, GraphQL
//   confirmQrSessionAuth / rejectQrSessionAuth (PIN step-up stays on REST, the
//   GraphQL input has no pin field). Camera degrades to the upload fallback.
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { LiffAuthProvider, useLiffAuth } from '../../providers/LiffAuthProvider';
import styles from './scan-login.module.css';

export type ScanStatus = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';
type Phase = 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';
type CameraStatus = 'IDLE' | 'STARTING' | 'LIVE' | 'UNSUPPORTED' | 'ERROR';

interface ScanLoginFlowProps {
  qrToken: string;
  envelope: string | null;
  tenant: string;
  liffId: string;
  clientIp: string | null;
  primaryColor: string;
}

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

function randomId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `fp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  }
}

function fingerprint(): string {
  try {
    const existing = localStorage.getItem('liff_device_fp');
    if (existing) return existing;
    const value = `liff-${randomId()}`;
    localStorage.setItem('liff_device_fp', value);
    return value;
  } catch {
    return `liff-${randomId()}`;
  }
}

/** Never print a full QR token or IP: the UI only ever shows the masked form. */
function maskToken(token: string): string {
  if (!token) return '••••••••';
  if (token.length <= 12) return `${token.slice(0, 3)}••••`;
  return `${token.slice(0, 8)}…${token.slice(-4)}`;
}

function sessionLabel(token: string): string {
  if (!token) return 'REG-SCAN-••••';
  return `REG-SCAN-${token.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
}

function maskIp(ip: string | null): string {
  if (!ip) return '•••.•••.•••.•••';
  const clean = ip.split(',')[0]?.trim().replace(/^::ffff:/, '') ?? '';
  const parts = clean.split('.');
  if (parts.length === 4) return `${parts[0]}.${parts[1]}.•••.•••`;
  return `${clean.slice(0, 4)}••••`;
}

function describeDevice(userAgent: string): { browser: string; os: string } {
  const browser = /Edg\//.test(userAgent)
    ? 'Microsoft Edge'
    : /Firefox\//.test(userAgent)
      ? 'Mozilla Firefox'
      : /Chrome\//.test(userAgent) && !/Chromium/.test(userAgent)
        ? 'Google Chrome'
        : /Safari\//.test(userAgent) && !/Chrome/.test(userAgent)
          ? 'Safari'
          : 'Web Browser';
  const os = /Windows/.test(userAgent)
    ? 'Windows'
    : /Android/.test(userAgent)
      ? 'Android'
      : /iPhone|iPad|iPod/.test(userAgent)
        ? 'iOS'
        : /Mac OS X|Macintosh/.test(userAgent)
          ? 'macOS'
          : /Linux/.test(userAgent)
            ? 'Linux'
            : 'Unknown OS';
  return { browser, os };
}

function extractQrPayload(raw: string): { qrToken: string | null; envelope: string | null; tenant: string | null } {
  const decode = (value: string | null): string | null => {
    if (!value) return null;
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  };
  const qrToken = raw.match(/[?&]qrToken=([^&]+)/)?.[1] ?? null;
  if (!qrToken) return { qrToken: null, envelope: null, tenant: null };
  return {
    qrToken: decode(qrToken),
    envelope: decode(raw.match(/[?&]e=([^&]+)/)?.[1] ?? null),
    tenant: decode(raw.match(/[?&]tenant=([^&]+)/)?.[1] ?? null),
  };
}

interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
}
interface BarcodeDetectorConstructor {
  new (options?: { formats?: string[] }): BarcodeDetectorLike;
}

/** Native BarcodeDetector when the browser has it: zero new dependencies. */
function getBarcodeDetector(): BarcodeDetectorLike | null {
  if (typeof window === 'undefined') return null;
  const Constructor = (window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }).BarcodeDetector;
  if (!Constructor) return null;
  try {
    return new Constructor({ formats: ['qr_code'] });
  } catch {
    try {
      return new Constructor();
    } catch {
      return null;
    }
  }
}

interface TorchCapabilities {
  torch?: boolean;
}

async function gqlRequest<T>(query: string, variables: Record<string, unknown>, accessToken: string): Promise<T> {
  const response = await fetch('/api/graphql', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ query, variables }),
  });
  const body = (await response.json()) as { errors?: Array<{ message: string }>; data?: T };
  if (body.errors?.length) throw new Error(body.errors[0]?.message ?? 'GraphQL error');
  if (!body.data) throw new Error('ไม่ได้รับข้อมูลจากเซิร์ฟเวอร์');
  return body.data;
}

/* ------------------------------------------------------------------ */
/* camera preview hook                                                 */
/* ------------------------------------------------------------------ */

function useCameraPreview() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<CameraStatus>('IDLE');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [torchOn, setTorchOn] = useState(false);
  const [torchAvailable, setTorchAvailable] = useState(false);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setTorchOn(false);
    setTorchAvailable(false);
    setStatus('IDLE');
  }, []);

  const start = useCallback(
    async (mode: 'environment' | 'user' = facingMode) => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setStatus('UNSUPPORTED');
        return;
      }
      setStatus('STARTING');
      try {
        streamRef.current?.getTracks().forEach((track) => track.stop());
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: mode } },
          audio: false,
        });
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => undefined);
        }
        const track = stream.getVideoTracks()[0];
        const capabilities = track?.getCapabilities?.() as (MediaTrackCapabilities & TorchCapabilities) | undefined;
        setTorchAvailable(Boolean(capabilities?.torch));
        setStatus('LIVE');
      } catch {
        setStatus('ERROR');
      }
    },
    [facingMode],
  );

  useEffect(() => stop, [stop]);

  const flip = useCallback(() => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    void start(next);
  }, [facingMode, start]);

  const toggleTorch = useCallback(async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !torchOn }] } as unknown as MediaTrackConstraints);
      setTorchOn((on) => !on);
    } catch {
      setTorchAvailable(false);
    }
  }, [torchOn]);

  return { videoRef, status, facingMode, torchOn, torchAvailable, start, stop, flip, toggleTorch };
}

const statusCopy: Record<ScanStatus, { th: string; en: string }> = {
  LIFF_INIT: { th: 'กำลังเชื่อมต่อ LINE LIFF…', en: 'LIFF session initialising' },
  IDLE: { th: 'พร้อมสแกน QR เพื่ออนุมัติเข้าสู่ระบบ', en: 'Ready to scan' },
  LOADING: { th: 'กำลังยืนยันความปลอดภัย…', en: 'Securing the handoff' },
  SUCCESS: { th: 'อนุมัติเข้าสู่ระบบสำเร็จ', en: 'Login approved' },
  ERROR: { th: 'ไม่ได้อนุมัติคำขอ', en: 'Action failed' },
};

/* ------------------------------------------------------------------ */
/* inline icons (no icon package)                                      */
/* ------------------------------------------------------------------ */

function CrestIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2l8 4v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10V6z" />
      <path d="M8.5 12l2.4 2.4 4.6-5" />
    </svg>
  );
}
function CameraIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8h3l2-2h6l2 2h3v10H4z" />
      <circle cx="12" cy="13" r="3.2" />
    </svg>
  );
}
function FlashIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13 2L4 14h6l-1 8 9-12h-6z" />
    </svg>
  );
}
function SwitchCameraIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8V5h3M20 16v3h-3" />
      <path d="M20 8a8 8 0 0 0-14-2M4 16a8 8 0 0 0 14 2" />
    </svg>
  );
}
function UploadIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 16V4m0 0L7 9m5-5l5 5" />
      <path d="M4 16v3h16v-3" />
    </svg>
  );
}
function DesktopIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M9 20h6M12 16v4" />
    </svg>
  );
}
function PhoneIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="7" y="2" width="10" height="20" rx="2.4" />
      <path d="M11 18h2" />
    </svg>
  );
}
function LockIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="10" width="16" height="10" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3" />
    </svg>
  );
}
function QrIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="6" height="6" rx="1" />
      <rect x="15" y="3" width="6" height="6" rx="1" />
      <rect x="3" y="15" width="6" height="6" rx="1" />
      <path d="M15 15h2v2h-2zM19 19h2v2h-2zM19 15h2M15 19v2" />
    </svg>
  );
}
function MailIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M3 7l9 6 9-6" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* frame shared by every state                                         */
/* ------------------------------------------------------------------ */

function PageFrame({
  status,
  error,
  primaryColor,
  inLine,
  notice,
  children,
}: {
  status: ScanStatus;
  error: string | null;
  primaryColor: string;
  inLine: boolean;
  notice?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const copy = statusCopy[status];
  return (
    <main
      className={styles.page}
      style={{ ['--primary-color' as string]: primaryColor }}
      aria-busy={status === 'LIFF_INIT' || status === 'LOADING'}
    >
      <div className={styles.aurora} aria-hidden="true" />

      <header className={styles.header}>
        <a className={styles.brand} href="/">
          <span className={styles.brandMark}>
            <CrestIcon />
          </span>
          <span className={styles.brandText}>
            Sovereign Apex
            <small>Scan Login</small>
          </span>
          <span className={styles.region}>TH</span>
        </a>
        <span className={styles.shellBadge}>
          <span className={styles.shellDot} aria-hidden="true" />
          {inLine ? 'LINE Mini App · Safe-Area' : 'Mobile Web · Safe-Area'}
        </span>
      </header>

      <div className={styles.intro}>
        <h1 className={styles.title}>
          สแกน QR <span>เพื่อเข้าสู่ระบบ</span>
        </h1>
        <p className={styles.subtitle}>Cross-Device Approval · อนุมัติการเข้าสู่ระบบจากมือถือของคุณ</p>
      </div>

      <div className={styles.statusBar} data-status={status} role="status" aria-live="polite">
        <span className={styles.statusDot} aria-hidden="true" />
        <span className={styles.statusText}>{error ?? copy.th}</span>
        <span className={styles.statusEn} aria-hidden="true">
          {copy.en}
        </span>
      </div>

      {notice}
      {children}
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* actions (approve / deny / login / PIN)                               */
/* ------------------------------------------------------------------ */

function SessionActions({
  idPrefix,
  status,
  isAuthenticated,
  requirePin,
  pin,
  onPinChange,
  onApprove,
  onReject,
  onLogin,
  compact,
}: {
  idPrefix: string;
  status: ScanStatus;
  isAuthenticated: boolean;
  requirePin: boolean;
  pin: string;
  onPinChange: (value: string) => void;
  onApprove: () => void;
  onReject: () => void;
  onLogin: () => void;
  compact?: boolean;
}) {
  const busy = status === 'LOADING';
  const done = status === 'SUCCESS';
  return (
    <div className={compact ? styles.sheetActions : styles.cardActions}>
      {requirePin && !done ? (
        <div className={styles.pinBox}>
          <label className={styles.pinLabel} htmlFor={`${idPrefix}-pin`}>
            PIN 6 หลักที่แสดงบนหน้าจอ Desktop
          </label>
          <input
            id={`${idPrefix}-pin`}
            className={styles.pinInput}
            value={pin}
            onChange={(event) => onPinChange(event.target.value.replace(/\D/g, '').slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            placeholder="••••••"
            aria-describedby={`${idPrefix}-pin-hint`}
          />
          <p className={styles.pinHint} id={`${idPrefix}-pin-hint`}>
            ใช้เฉพาะเมื่อระบบขอการยืนยันเพิ่มเติมจากอุปกรณ์อื่น
          </p>
        </div>
      ) : null}

      {done ? (
        <p className={styles.successNote} role="status">
          อนุมัติสำเร็จแล้ว — คอมพิวเตอร์กำลังเข้าสู่ระบบ ปิดหน้านี้ได้เลย
        </p>
      ) : !isAuthenticated ? (
        <button type="button" className={styles.primary} onClick={onLogin} disabled={busy}>
          เข้าสู่ระบบด้วย LINE เพื่ออนุมัติ
        </button>
      ) : (
        <button
          type="button"
          className={styles.primary}
          onClick={onApprove}
          disabled={busy || (requirePin && pin.length !== 6)}
        >
          {busy ? 'กำลังอนุมัติ…' : 'อนุมัติเข้าสู่ระบบ'}
        </button>
      )}

      <button type="button" className={styles.ghost} onClick={onReject} disabled={busy || done || !isAuthenticated}>
        ปฏิเสธคำขอ
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* mobile camera + upload sheet                                        */
/* ------------------------------------------------------------------ */

function CameraViewport({
  camera,
  onFile,
  note,
  children,
}: {
  camera: ReturnType<typeof useCameraPreview>;
  onFile: (event: React.ChangeEvent<HTMLInputElement>) => void;
  note: string;
  children?: React.ReactNode;
}) {
  const hint =
    camera.status === 'STARTING'
      ? 'กำลังขอสิทธิ์ใช้กล้อง…'
      : camera.status === 'UNSUPPORTED'
        ? 'เบราว์เซอร์นี้ไม่รองรับกล้องหน้าเว็บ — อัปโหลดรูป QR ด้านล่างแทนได้'
        : camera.status === 'ERROR'
          ? 'เปิดกล้องไม่สำเร็จ — อนุญาตสิทธิ์กล้องหรืออัปโหลดรูป QR ด้านล่าง'
          : 'เปิดกล้องเพื่อสแกน QR จากหน้าจอคอมพิวเตอร์';

  return (
    <>
      <div className={styles.viewport} data-camera={camera.status}>
        <video
          ref={camera.videoRef}
          className={styles.video}
          muted
          playsInline
          aria-label="ภาพจากกล้องสำหรับสแกน QR Code"
        />
        <div className={styles.frame} aria-hidden="true">
          <span className={styles.corner} data-corner="tl" />
          <span className={styles.corner} data-corner="tr" />
          <span className={styles.corner} data-corner="bl" />
          <span className={styles.corner} data-corner="br" />
        </div>
        {camera.status === 'LIVE' ? <span className={styles.scanLine} aria-hidden="true" /> : null}

        {camera.status !== 'LIVE' ? (
          <div className={styles.viewportHint}>
            <span className={styles.hintIcon}>
              <CameraIcon />
            </span>
            <p className={styles.hintText}>{hint}</p>
            {camera.status === 'IDLE' || camera.status === 'ERROR' ? (
              <button type="button" className={styles.hintButton} onClick={() => void camera.start()}>
                เปิดกล้องสแกน
              </button>
            ) : null}
          </div>
        ) : null}

        <div className={styles.viewportControls}>
          <button
            type="button"
            className={`${styles.controlBtn} ${camera.torchOn ? styles.controlBtnActive : ''}`}
            onClick={() => void camera.toggleTorch()}
            disabled={camera.status !== 'LIVE' || !camera.torchAvailable}
            aria-label="เปิดหรือปิดแฟลช"
            aria-pressed={camera.torchOn}
          >
            <FlashIcon />
          </button>
          <button
            type="button"
            className={styles.controlBtn}
            onClick={camera.flip}
            disabled={camera.status !== 'LIVE'}
            aria-label="สลับกล้องหน้าและกล้องหลัง"
          >
            <SwitchCameraIcon />
          </button>
        </div>
      </div>

      <div className={styles.sheet}>
        <span className={styles.sheetHandle} aria-hidden="true" />
        <div className={styles.sheetHead}>
          <strong className={styles.sheetTitle}>อัปโหลดรูป QR</strong>
          <span className={styles.sheetSub}>Upload QR Image</span>
        </div>
        <label className={styles.uploadBtn}>
          <span className={styles.uploadIcon}>
            <UploadIcon />
          </span>
          เลือกรูป QR จากคลังภาพ
          <input
            className={styles.fileInput}
            type="file"
            accept="image/*"
            onChange={onFile}
            aria-label="อัปโหลดรูป QR จากคลังภาพ"
          />
        </label>
        <p className={styles.note} role="status" aria-live="polite">
          {note}
        </p>
        {children}
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* desktop webcam test                                                 */
/* ------------------------------------------------------------------ */

function WebcamTest() {
  const camera = useCameraPreview();
  return (
    <div className={styles.webcamBox}>
      <div className={styles.webcamHead}>
        <span>
          Webcam Scan Preview
          <small>ทดสอบกล้องเว็บแคม</small>
        </span>
        <button
          type="button"
          className={styles.webcamTestBtn}
          onClick={() => (camera.status === 'LIVE' ? camera.stop() : void camera.start('user'))}
        >
          {camera.status === 'LIVE' ? 'หยุดกล้อง' : 'ทดสอบกล้อง'}
        </button>
      </div>
      <div className={styles.webcamStage}>
        <video ref={camera.videoRef} className={styles.webcamVideo} muted playsInline aria-label="ภาพทดสอบจากกล้องเว็บแคม" />
        {camera.status !== 'LIVE' ? (
          <div className={styles.webcamHint}>
            <CameraIcon />
            <span>
              {camera.status === 'UNSUPPORTED'
                ? 'เบราว์เซอร์นี้ไม่รองรับกล้อง'
                : camera.status === 'ERROR'
                  ? 'เปิดกล้องไม่สำเร็จ'
                  : 'Waiting for webcam permissions'}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* inner: authenticated (or not) scan experience                       */
/* ------------------------------------------------------------------ */

function ScanLoginInner({ qrToken, envelope, tenant, clientIp, primaryColor }: ScanLoginFlowProps) {
  const liff = useLiffAuth();
  const camera = useCameraPreview();
  const [phase, setPhase] = useState<Phase>('IDLE');
  const [activeToken, setActiveToken] = useState(qrToken);
  const [activeEnvelope, setActiveEnvelope] = useState<string | null>(envelope);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [pin, setPin] = useState('');
  const [requirePin, setRequirePin] = useState(false);
  const [device, setDevice] = useState({ browser: 'Web Browser', os: 'Unknown OS' });
  const [inLine, setInLine] = useState(false);
  const scannedRef = useRef<string | null>(null);

  useEffect(() => {
    setActiveToken(qrToken);
    setActiveEnvelope(envelope);
  }, [qrToken, envelope]);

  useEffect(() => {
    setInLine(/Line\/|LIFF\//i.test(navigator.userAgent));
    setDevice(describeDevice(navigator.userAgent));
  }, []);

  const status: ScanStatus =
    liff.status === 'LIFF_INIT'
      ? 'LIFF_INIT'
      : phase === 'LOADING'
        ? 'LOADING'
        : phase === 'SUCCESS'
          ? 'SUCCESS'
          : phase === 'ERROR' || liff.status === 'ERROR'
            ? 'ERROR'
            : 'IDLE';

  // Tell the desktop tab that the QR was scanned (real intent already used by the page).
  useEffect(() => {
    if (!liff.isAuthenticated || !activeToken || scannedRef.current === activeToken) return;
    const accessToken = liff.getAccessToken();
    if (!accessToken) return;
    scannedRef.current = activeToken;
    void fetch(`/auth/qr/${encodeURIComponent(activeToken)}/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accessToken }),
    }).catch(() => undefined);
  }, [liff, activeToken]);

  const applyScanned = useCallback((raw: string) => {
    const payload = extractQrPayload(raw);
    if (!payload.qrToken) {
      setNote('QR นี้ไม่ใช่ลิงก์เข้าสู่ระบบ Sovereign Apex');
      return;
    }
    setActiveToken(payload.qrToken);
    if (payload.envelope) setActiveEnvelope(payload.envelope);
    setNote('อ่าน QR สำเร็จ — ตรวจสอบคำขอก่อนอนุมัติ');
  }, []);

  // Live camera decode with the native BarcodeDetector (no library).
  useEffect(() => {
    if (camera.status !== 'LIVE') return;
    const detector = getBarcodeDetector();
    const video = camera.videoRef.current;
    if (!detector || !video) return;
    const timer = window.setInterval(() => {
      if (video.readyState < 2) return;
      detector
        .detect(video)
        .then((codes) => {
          const value = codes[0]?.rawValue;
          if (value) applyScanned(value);
        })
        .catch(() => undefined);
    }, 700);
    return () => window.clearInterval(timer);
  }, [camera.status, camera.videoRef, applyScanned]);

  const onFile = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      setNote('กำลังอ่านรูปภาพ…');
      const detector = getBarcodeDetector();
      if (!detector) {
        setNote('เบราว์เซอร์นี้ถอดรหัส QR จากภาพไม่ได้ — เปิดลิงก์นี้จากมือถือแทน');
        return;
      }
      try {
        const bitmap = await createImageBitmap(file);
        const codes = await detector.detect(bitmap);
        bitmap.close();
        const value = codes[0]?.rawValue;
        if (value) applyScanned(value);
        else setNote('ไม่พบ QR Code ในภาพนี้');
      } catch {
        setNote('อ่านไฟล์ภาพไม่สำเร็จ');
      }
    },
    [applyScanned],
  );

  const confirm = useCallback(async () => {
    const accessToken = liff.getAccessToken();
    if (!accessToken) {
      setError('ไม่พบเซสชัน LINE กรุณาเข้าสู่ระบบก่อน');
      setPhase('ERROR');
      return;
    }
    setPhase('LOADING');
    setError(null);
    try {
      if (requirePin) {
        // GraphQL ConfirmQrAuthInput has no pin field: finish the step-up through the
        // REST intent backed by the same AuthorizeQrSessionUseCase.
        const response = await fetch(`/auth/qr/${encodeURIComponent(activeToken)}/confirm`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userAccessToken: accessToken,
            deviceFingerprint: fingerprint(),
            envelope: activeEnvelope,
            pin,
          }),
        });
        if (!response.ok) throw new Error('PIN ไม่ถูกต้องหรือเซสชันหมดอายุ');
        setPhase('SUCCESS');
        return;
      }
      const data = await gqlRequest<{ confirmQrSessionAuth: { success: boolean } }>(
        `mutation ConfirmQrSessionAuth($input: ConfirmQrAuthInput!) {
           confirmQrSessionAuth(input: $input) { success authorizedAt deviceInfo }
         }`,
        { input: { qrToken: activeToken, deviceFingerprint: fingerprint() } },
        accessToken,
      );
      if (data.confirmQrSessionAuth.success) {
        setPhase('SUCCESS');
      } else {
        setRequirePin(true);
        setPhase('IDLE');
        setError('ต้องยืนยันด้วย PIN 6 หลักที่แสดงบนหน้าจอ Desktop');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'อนุมัติไม่สำเร็จ');
      setPhase('ERROR');
    }
  }, [activeEnvelope, activeToken, liff, pin, requirePin]);

  const reject = useCallback(async () => {
    const accessToken = liff.getAccessToken();
    if (!accessToken) {
      setError('ไม่พบเซสชัน LINE');
      setPhase('ERROR');
      return;
    }
    setPhase('LOADING');
    setError(null);
    try {
      await gqlRequest<{ rejectQrSessionAuth: boolean }>(
        `mutation RejectQrSessionAuth($qrToken: String!) { rejectQrSessionAuth(qrToken: $qrToken) }`,
        { qrToken: activeToken },
        accessToken,
      );
      setPhase('ERROR');
      setError('ปฏิเสธคำขอเข้าสู่ระบบแล้ว ปิดหน้านี้ได้เลย');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ปฏิเสธไม่สำเร็จ');
      setPhase('ERROR');
    }
  }, [activeToken, liff]);

  const session = sessionLabel(activeToken);

  const actions = (prefix: string, compact: boolean) => (
    <SessionActions
      idPrefix={prefix}
      status={status}
      isAuthenticated={liff.isAuthenticated}
      requirePin={requirePin}
      pin={pin}
      onPinChange={setPin}
      onApprove={() => void confirm()}
      onReject={() => void reject()}
      onLogin={liff.login}
      compact={compact}
    />
  );

  return (
    <PageFrame
      status={status}
      error={error}
      primaryColor={primaryColor}
      inLine={inLine}
      notice={
        liff.status === 'ERROR' ? (
          <div className={styles.notice} role="alert">
            <p>{liff.error ?? 'เชื่อมต่อ LINE ไม่สำเร็จ'}</p>
            <button type="button" className={styles.retryBtn} onClick={liff.retry}>
              ลองอีกครั้ง
            </button>
          </div>
        ) : null
      }
    >
      {status === 'LIFF_INIT' ? (
        <div className={styles.splash} role="status" aria-live="polite">
          <span className={styles.spinner} aria-hidden="true" />
          <p className={styles.splashTitle}>กำลังโหลดระบบ LINE Mini App…</p>
          <p className={styles.splashText}>ตรวจสอบ Token ความปลอดภัยกับ LINE Platform (tenant: {tenant})</p>
        </div>
      ) : (
        <>
          {/* ---------------- MOBILE ---------------- */}
          <section className={styles.mobileStage} aria-label="สแกน QR ด้วยกล้องมือถือ">
            <CameraViewport camera={camera} onFile={onFile} note={note}>
              <div className={styles.sessionMini}>
                <span className={styles.sessionLabel}>Session</span>
                <span className={styles.monoToken}>{session}</span>
              </div>
              {actions('mobile', true)}
            </CameraViewport>
          </section>

          {/* ---------------- TABLET ---------------- */}
          <section className={styles.tabletCard} aria-labelledby="approval-title">
            <div className={styles.cardHead}>
              <span className={styles.deviceIcon}>
                <DesktopIcon />
              </span>
              <div>
                <h2 id="approval-title" className={styles.cardTitle}>
                  พบคำขอเข้าสู่ระบบจาก Desktop
                </h2>
                <p className={styles.cardSub}>Desktop Login Request Detected</p>
              </div>
            </div>

            <dl className={styles.metaList}>
              <div>
                <dt>อุปกรณ์</dt>
                <dd>
                  {device.browser} • {device.os}
                </dd>
              </div>
              <div>
                <dt>IP / ตำแหน่ง</dt>
                <dd>
                  <span className={styles.monoToken}>{maskIp(clientIp)}</span> • ไม่เปิดเผยตำแหน่ง
                </dd>
              </div>
              <div>
                <dt>Session ID</dt>
                <dd>
                  <span className={styles.monoToken}>{session}</span>
                </dd>
              </div>
              <div>
                <dt>Token</dt>
                <dd>
                  <span className={styles.monoToken}>{maskToken(activeToken)}</span>
                </dd>
              </div>
            </dl>

            <p className={styles.encrypted}>
              <LockIcon /> เข้ารหัสแบบ End-to-End Encryption
            </p>

            {actions('tablet', false)}
            <p className={styles.expiry}>คำขอหมดอายุอัตโนมัติใน 60 วินาที</p>
          </section>

          {/* ---------------- DESKTOP ---------------- */}
          <section className={styles.desktopCard} aria-labelledby="desktop-title">
            <div className={styles.desktopIntro}>
              <span className={styles.desktopIcon}>
                <PhoneIcon />
              </span>
              <div>
                <h2 id="desktop-title" className={styles.cardTitle}>
                  หน้านี้สำหรับสแกนจากกล้องมือถือ
                </h2>
                <p className={styles.cardSub}>Designed for Mobile Scan</p>
                <p className={styles.desktopText}>
                  เปิดลิงก์นี้บนมือถือหรือ LINE Mini App แล้วสแกน QR Code จากหน้าจอคอมพิวเตอร์
                  เพื่ออนุมัติเข้าสู่ระบบอย่างปลอดภัย (หรือทดสอบกล้องเว็บแคมด้านขวา)
                </p>
              </div>
            </div>

            <div className={styles.desktopSplit}>
              <div className={styles.desktopCol}>
                <a className={styles.primary} href="/auth/qr-login">
                  <QrIcon /> กลับไปหน้า QR Login (/auth/qr-login)
                </a>
                <a className={styles.secondary} href="/login">
                  <MailIcon /> เข้าสู่ระบบด้วยอีเมล / OTP
                </a>
                <p className={styles.encrypted}>
                  <LockIcon /> เข้ารหัสแบบ End-to-End Encryption
                </p>
              </div>
              <WebcamTest />
            </div>
          </section>
        </>
      )}
    </PageFrame>
  );
}

/* ------------------------------------------------------------------ */
/* entry: thin guard + LIFF provider                                    */
/* ------------------------------------------------------------------ */

export function ScanLoginFlow(props: ScanLoginFlowProps) {
  if (!props.qrToken) {
    return (
      <PageFrame status="ERROR" error="ลิงก์สแกนไม่ถูกต้อง (ไม่พบ qrToken)" primaryColor={props.primaryColor} inLine={false}>
        <div className={styles.splash}>
          <p className={styles.splashTitle}>ไม่พบรหัส QR ในลิงก์</p>
          <p className={styles.splashText}>เปิดลิงก์สแกนจากหน้าจอ QR Login ของคอมพิวเตอร์อีกครั้ง</p>
          <a className={styles.secondary} href="/auth/qr-login">
            กลับไปหน้า QR Login
          </a>
        </div>
      </PageFrame>
    );
  }
  if (!props.liffId) {
    return (
      <PageFrame status="ERROR" error="LIFF ยังไม่ถูกตั้งค่า (missing liffId)" primaryColor={props.primaryColor} inLine={false}>
        <div className={styles.splash}>
          <p className={styles.splashTitle}>ยังเปิดใช้งาน LINE LIFF ไม่ได้</p>
          <p className={styles.splashText}>กรุณาเข้าสู่ระบบด้วยวิธีอื่นหรือติดต่อผู้ดูแลระบบ</p>
          <a className={styles.secondary} href="/login">
            เข้าสู่ระบบด้วยวิธีอื่น
          </a>
        </div>
      </PageFrame>
    );
  }
  return (
    <LiffAuthProvider liffId={props.liffId} tenantId={props.tenant}>
      <ScanLoginInner {...props} />
    </LiffAuthProvider>
  );
}

export default ScanLoginFlow;
