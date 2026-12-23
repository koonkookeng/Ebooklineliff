// SSOT screenshot/7_maintain/maintainance.md (page 7/92) + design.md §3 tokens.
// Canonical: apps/frontend/components/maintenance/MaintenanceStatus.tsx
// - Sovereign Apex maintenance surface: deep navy slate, emerald primary,
//   gold accent. Desktop = notice + live feed, tablet = centred card with
//   progress, mobile = safe-area shell with full-width CTAs.
// - The feed is the REAL public readiness BFF (/api/v1/infra/golive →
//   /api/v1/healthz/readiness): database / redis / r2 / status only.
// - No fabricated ETA. A countdown renders ONLY when the backend envelope
//   carries a documented `maintenanceWindow { startsAt, endsAt }`; the current
//   probe has no such field, so the honest copy is "ไม่ทราบเวลาสิ้นสุด".
// - Five states: LIFF_INIT → IDLE → LOADING → SUCCESS | ERROR (refreshable).
// - Never white-screens: cached pages stay readable from the ERROR state.
// - Zero new deps: inline SVG, CSS module, React only.
'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ProductionHealthStatus } from '@repo/shared';
import styles from './maintenance.module.css';

type MaintenanceState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';
/** Gate-3 resilience modes rendered on top of the 5-state machine. */
type ResilienceMode = 'NORMAL' | 'SECURITY_ALERT' | 'DR_FAILOVER_MODE';

interface Probe {
  /** null when the envelope omitted the verdict (never guessed as healthy). */
  up: boolean | null;
  elapsedMs: number;
}

interface MaintenanceWindow {
  startsAt: number;
  endsAt: number;
}

interface ReadinessSnapshot {
  status: ProductionHealthStatus;
  database: Probe;
  redis: Probe;
  r2: Probe;
  elapsedMs: number;
  checkedAt: string;
  /** Only ever sourced from the backend envelope, never synthesised. */
  window: MaintenanceWindow | null;
}

interface CachedPage {
  productId: string;
  pageNumber: number;
}

type Tone = 'ok' | 'warn' | 'maint' | 'danger' | 'idle';

const STATUSES: readonly ProductionHealthStatus[] = [
  'HEALTHY',
  'DEGRADED',
  'MAINTENANCE',
  'CRITICAL_FAILURE',
];

const STATUS_COPY: Record<ProductionHealthStatus, { label: string; title: string; lead: string }> = {
  HEALTHY: {
    label: 'ระบบทำงานปกติ',
    title: 'ระบบให้บริการตามปกติ',
    lead: 'ทุกบริการตอบสนองดี ไม่พบการปิดปรับปรุงที่ส่งผลต่อการอ่านหนังสือหรือการชำระเงิน',
  },
  DEGRADED: {
    label: 'ให้บริการแบบจำกัด',
    title: 'ระบบให้บริการแบบจำกัด',
    lead: 'บางบริการตอบสนองช้ากว่าปกติ ระบบยังเปิดให้อ่านและทำรายการที่จำเป็นได้',
  },
  MAINTENANCE: {
    label: 'อยู่ระหว่างปรับปรุง',
    title: 'อยู่ระหว่างปิดปรับปรุงระบบ',
    lead: 'บริการตรวจสลิปหรือบริการภายนอกปิดปรับปรุงชั่วคราว ระบบจะกลับมาทำงานอัตโนมัติเมื่อพร้อม',
  },
  CRITICAL_FAILURE: {
    label: 'ระบบขัดข้องวิกฤต',
    title: 'ระบบขัดข้อง กำลังกู้คืน',
    lead: 'ฐานข้อมูลหลักไม่ตอบสนอง ทีมวิศวกรได้รับแจ้งเตือนแล้ว กรุณางดทำรายการที่ต้องบันทึก',
  },
};

const STATE_LABEL: Record<MaintenanceState, string> = {
  LIFF_INIT: 'กำลังเริ่มต้น',
  IDLE: 'พร้อมตรวจสอบ',
  LOADING: 'กำลังตรวจสอบ',
  SUCCESS: 'อัปเดตล่าสุด',
  ERROR: 'เชื่อมต่อไม่ได้',
};

const STATUS_CODE: Record<ProductionHealthStatus, string> = {
  HEALTHY: 'OK',
  DEGRADED: 'DEGRADED',
  MAINTENANCE: 'MAINT',
  CRITICAL_FAILURE: 'CRITICAL',
};

const ENV_OA_URL = process.env.NEXT_PUBLIC_LINE_OA_URL;
const OA_BASIC_ID = /^@[A-Za-z0-9._-]+$/;

function toneFor(status: ProductionHealthStatus | null): Tone {
  if (status === 'HEALTHY') return 'ok';
  if (status === 'DEGRADED') return 'warn';
  if (status === 'MAINTENANCE') return 'maint';
  if (status === 'CRITICAL_FAILURE') return 'danger';
  return 'idle';
}

function probeFrom(value: unknown): Probe {
  if (!value || typeof value !== 'object') return { up: null, elapsedMs: 0 };
  const record = value as Record<string, unknown>;
  return {
    up: typeof record.up === 'boolean' ? record.up : null,
    elapsedMs: typeof record.elapsedMs === 'number' && Number.isFinite(record.elapsedMs) ? record.elapsedMs : 0,
  };
}

/**
 * The only accepted countdown source. The readiness probe does not emit this
 * today, so the UI must not pretend it knows an end time.
 */
function maintenanceWindowFrom(payload: unknown): MaintenanceWindow | null {
  if (!payload || typeof payload !== 'object') return null;
  const raw = (payload as Record<string, unknown>).maintenanceWindow;
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const startsAt = typeof record.startsAt === 'string' ? Date.parse(record.startsAt) : Number.NaN;
  const endsAt = typeof record.endsAt === 'string' ? Date.parse(record.endsAt) : Number.NaN;
  if (!Number.isFinite(startsAt) || !Number.isFinite(endsAt) || endsAt <= startsAt) return null;
  return { startsAt, endsAt };
}

function snapshotFrom(payload: unknown, checkedAt: string): ReadinessSnapshot | null {
  if (!payload || typeof payload !== 'object') return null;
  const record = payload as Record<string, unknown>;
  const status = record.status;
  if (typeof status !== 'string' || !STATUSES.includes(status as ProductionHealthStatus)) return null;
  return {
    status: status as ProductionHealthStatus,
    database: probeFrom(record.database),
    redis: probeFrom(record.redis),
    r2: probeFrom(record.r2),
    elapsedMs: typeof record.elapsedMs === 'number' && Number.isFinite(record.elapsedMs) ? record.elapsedMs : 0,
    checkedAt:
      typeof record.checkedAt === 'string' && Number.isFinite(Date.parse(record.checkedAt))
        ? record.checkedAt
        : checkedAt,
    window: maintenanceWindowFrom(payload),
  };
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((part) => String(part).padStart(2, '0')).join(':');
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'ไม่ทราบเวลา';
  try {
    return new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  } catch {
    return `${date.toISOString().slice(0, 16).replace('T', ' ')} UTC`;
  }
}

function formatClock(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  try {
    return `${new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(date)} น.`;
  } catch {
    return `${date.toISOString().slice(11, 19)} UTC`;
  }
}

/** Safe, secret-free reference derived from the status + probe date only. */
function incidentReference(status: ProductionHealthStatus | null, checkedAt: string | null): string {
  if (!checkedAt) return 'REF-MNT-รอตรวจสอบ';
  const day = checkedAt.slice(0, 10).replace(/-/g, '');
  return `REF-MNT-${day}-${status ? STATUS_CODE[status] : 'UNREACH'}`;
}

interface ModuleChip {
  id: string;
  label: string;
  state: 'affected' | 'safe' | 'unknown';
}

function affectedModules(snapshot: ReadinessSnapshot | null): ModuleChip[] {
  if (!snapshot) return [{ id: 'core', label: 'รอผลตรวจสอบ', state: 'unknown' }];
  const chips: ModuleChip[] = [];
  if (snapshot.status === 'MAINTENANCE' || snapshot.status === 'CRITICAL_FAILURE') {
    chips.push({ id: 'slip', label: 'Slip Engine v2', state: 'affected' });
  }
  if (snapshot.database.up === false) chips.push({ id: 'ledger', label: 'Ledger Sync', state: 'affected' });
  if (snapshot.redis.up === false) chips.push({ id: 'cache', label: 'Redis Edge', state: 'affected' });
  if (snapshot.r2.up === false) chips.push({ id: 'r2', label: 'Cloudflare R2', state: 'affected' });
  if (chips.length === 0) chips.push({ id: 'all', label: 'ไม่พบโมดูลที่ได้รับผลกระทบ', state: 'safe' });
  return chips;
}

/** Client-only clock; 0 until mounted so SSR never renders a moving time. */
function useNow(active: boolean): number {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now;
}

async function readCachedPages(): Promise<CachedPage[]> {
  if (typeof indexedDB === 'undefined') return [];
  return new Promise((resolve) => {
    try {
      const open = indexedDB.open('offline-chunk-cache', 1);
      open.onerror = () => resolve([]);
      open.onupgradeneeded = () => {
        try {
          open.result.close();
        } catch {
          /* noop */
        }
        resolve([]);
      };
      open.onsuccess = () => {
        try {
          const db = open.result;
          if (!db.objectStoreNames.contains('chunks')) {
            db.close();
            resolve([]);
            return;
          }
          const request = db.transaction('chunks', 'readonly').objectStore('chunks').getAllKeys();
          request.onsuccess = () => {
            const keys = (request.result as unknown[]) ?? [];
            db.close();
            resolve(
              keys.slice(0, 20).map((key, index) => ({
                productId: String(key).split(':')[0] ?? String(key),
                pageNumber: index + 1,
              })),
            );
          };
          request.onerror = () => {
            db.close();
            resolve([]);
          };
        } catch {
          resolve([]);
        }
      };
    } catch {
      resolve([]);
    }
  });
}

function CrestIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <path
        d="M12 2.5 4.5 5.5v5.2c0 4.6 3.1 8.6 7.5 10.3 4.4-1.7 7.5-5.7 7.5-10.3V5.5L12 2.5Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <path d="m12 7 1.4 2.9 3.1.4-2.3 2.2.6 3.1L12 14l-2.8 1.6.6-3.1-2.3-2.2 3.1-.4L12 7Z" fill="currentColor" />
    </svg>
  );
}

function ShieldWrenchIcon() {
  return (
    <svg width="58" height="58" viewBox="0 0 64 64" fill="none" aria-hidden="true" focusable="false">
      <path
        d="M32 6 12 13v14c0 12.4 8.4 23.2 20 27 11.6-3.8 20-14.6 20-27V13L32 6Z"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M39.4 22.6a7.4 7.4 0 0 0-9.6 9.2l-8.6 8.6a3.1 3.1 0 0 0 4.4 4.4l8.6-8.6a7.4 7.4 0 0 0 9.2-9.6l-4.3 4.3-3.7-3.7 4-4.6Z"
        fill="currentColor"
      />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <path
        d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function BellIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
      <path
        d="M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6M10 20a2 2 0 0 0 4 0"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function FeedRow({ label, detail, probe }: { label: string; detail: string; probe: Probe | null }) {
  const up = probe?.up ?? null;
  const dataUp = up === null ? 'unknown' : up ? 'true' : 'false';
  return (
    <li className={styles.feedRow}>
      <span className={styles.statusDot} data-up={dataUp} aria-hidden="true" />
      <span className={styles.feedRowBody}>
        <strong>{label}</strong>
        <small>{detail}</small>
      </span>
      <span className={styles.feedRowStatus} data-up={dataUp}>
        {up === null ? 'รอข้อมูล' : up ? 'พร้อมใช้งาน' : 'ไม่ตอบสนอง'}
        {probe && up !== null ? ` · ${probe.elapsedMs} ms` : ''}
      </span>
    </li>
  );
}

export function MaintenanceStatus() {
  const [state, setState] = useState<MaintenanceState>('LIFF_INIT');
  const [snapshot, setSnapshot] = useState<ReadinessSnapshot | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [httpStatus, setHttpStatus] = useState<number | null>(null);
  const [errorKind, setErrorKind] = useState<'offline' | 'forbidden' | 'invalid'>('offline');
  const [cached, setCached] = useState<CachedPage[]>([]);
  const [notifyHref, setNotifyHref] = useState(ENV_OA_URL || '/support');
  const mounted = useRef(true);
  const generation = useRef(0);
  const abort = useRef<AbortController | null>(null);

  const probe = useCallback(async () => {
    const current = ++generation.current;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setState('LOADING');
    let timedOut = false;
    const timer = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 8000);
    try {
      const res = await fetch('/api/v1/infra/golive', { cache: 'no-store', signal: controller.signal });
      const payload: unknown = await res.json().catch(() => null);
      if (!mounted.current || current !== generation.current) return;
      const checkedAt = new Date().toISOString();
      setLastCheckedAt(checkedAt);
      setHttpStatus(res.status);
      const next = snapshotFrom(payload, checkedAt);
      if (next) {
        setSnapshot(next);
        setState('SUCCESS');
      } else {
        setSnapshot(null);
        setErrorKind(res.status === 401 || res.status === 403 ? 'forbidden' : 'invalid');
        setState('ERROR');
      }
    } catch {
      // An abort from unmount/newer probe is silent; a timeout is an error.
      if (!mounted.current || current !== generation.current) return;
      if (controller.signal.aborted && !timedOut) return;
      setSnapshot(null);
      setLastCheckedAt(new Date().toISOString());
      setHttpStatus(null);
      setErrorKind('offline');
      setState('ERROR');
    } finally {
      window.clearTimeout(timer);
    }
  }, []);

  // LIFF_INIT → IDLE after the SDK warm-up window (400ms, same as the old page).
  useEffect(() => {
    mounted.current = true;
    const timer = window.setTimeout(() => {
      setState((current) => (current === 'LIFF_INIT' ? 'IDLE' : current));
    }, 400);
    return () => {
      mounted.current = false;
      window.clearTimeout(timer);
      abort.current?.abort();
    };
  }, []);

  // IDLE is the single entry point to a probe: refresh and retry just re-enter it.
  useEffect(() => {
    if (state === 'IDLE') void probe();
  }, [state, probe]);

  // Online again → retry only when the last probe failed.
  useEffect(() => {
    const onOnline = () => setState((current) => (current === 'ERROR' ? 'IDLE' : current));
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  // Preserve the offline-first invariant: cached pages stay readable on ERROR.
  useEffect(() => {
    if (state !== 'ERROR') return;
    let cancelled = false;
    void readCachedPages().then((pages) => {
      if (!cancelled) setCached(pages);
    });
    return () => {
      cancelled = true;
    };
  }, [state]);

  // Public OA config → real LINE OA link; /support when it is unavailable.
  useEffect(() => {
    if (ENV_OA_URL) return;
    let cancelled = false;
    void fetch('/api/v1/line-oa/config', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => {
        if (cancelled || !data || typeof data !== 'object') return;
        const basicId = (data as Record<string, unknown>).lineOaBasicId;
        if (typeof basicId === 'string' && OA_BASIC_ID.test(basicId)) {
          setNotifyHref(`https://line.me/R/ti/p/${basicId}`);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const snapshotWindow = snapshot?.window ?? null;
  const now = useNow(Boolean(snapshotWindow));
  const clock = now || Date.now();
  const remainingMs = snapshotWindow ? Math.max(0, snapshotWindow.endsAt - clock) : null;
  const progressPct = snapshotWindow
    ? (() => {
        const total = snapshotWindow.endsAt - snapshotWindow.startsAt;
        if (total <= 0) return null;
        const done = clock - snapshotWindow.startsAt;
        return Math.min(100, Math.max(0, Math.round((done / total) * 100)));
      })()
    : null;

  const busy = state === 'LIFF_INIT' || state === 'LOADING';
  const status = snapshot?.status ?? null;
  // Resilience mode on top of the 5-state machine:
  // - SECURITY_ALERT: the status feed refused us (401/403).
  // - DR_FAILOVER_MODE: the primary database is critical OR we fell back to
  //   the IndexedDB cache because the feed is unreachable.
  const resilienceMode: ResilienceMode =
    httpStatus === 401 || httpStatus === 403
      ? 'SECURITY_ALERT'
      : status === 'CRITICAL_FAILURE' || (state === 'ERROR' && cached.length > 0)
        ? 'DR_FAILOVER_MODE'
        : 'NORMAL';
  const tone: Tone = state === 'ERROR' ? 'danger' : toneFor(status);
  const incidentId = incidentReference(status, lastCheckedAt);
  const modules = affectedModules(snapshot);
  const externalNotify = /^https?:\/\//.test(notifyHref);

  const announcement = useMemo(() => {
    if (state === 'LIFF_INIT') return 'กำลังเริ่มต้นศูนย์สถานะระบบ';
    if (state === 'IDLE') return 'พร้อมตรวจสอบสถานะระบบ';
    if (state === 'LOADING') return 'กำลังตรวจสอบสถานะระบบ';
    if (state === 'ERROR') return 'เชื่อมต่อศูนย์สถานะไม่ได้ กรุณาลองอีกครั้ง';
    return snapshot ? `สถานะล่าสุด: ${STATUS_COPY[snapshot.status].label}` : 'ได้รับข้อมูลสถานะล่าสุด';
  }, [state, snapshot]);

  const heroTitle =
    state === 'SUCCESS' && snapshot
      ? STATUS_COPY[snapshot.status].title
      : state === 'ERROR'
        ? 'เชื่อมต่อศูนย์สถานะไม่ได้'
        : state === 'LOADING'
          ? 'กำลังตรวจสอบสถานะระบบ…'
          : state === 'IDLE'
            ? 'พร้อมตรวจสอบสถานะ'
            : 'กำลังเริ่มต้นระบบ…';

  const heroLead =
    state === 'SUCCESS' && snapshot
      ? STATUS_COPY[snapshot.status].lead
      : state === 'ERROR'
        ? 'ตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง หน้าที่อ่านไว้ในเครื่องยังเปิดได้ตามปกติ'
        : 'กำลังเชื่อมต่อกับช่องทางตรวจสอบความพร้อมของระบบแบบเรียลไทม์';

  const refresh = useCallback(() => {
    setState((current) => (current === 'LOADING' || current === 'LIFF_INIT' ? current : 'IDLE'));
  }, []);

  return (
    <main id="maintenance-main" className={styles.page} data-state={state} aria-busy={busy}>
      <div className={styles.shell}>
        <header className={styles.brandBar}>
          <span className={styles.brandMark}>
            <CrestIcon />
          </span>
          <span className={styles.brandText}>
            <span className={styles.brandName}>Sovereign Apex</span>
            <span className={styles.brandSub}>ศูนย์สถานะระบบ</span>
          </span>
          <span className={styles.envBadge}>LINE MINI App · Safe Area</span>
        </header>

        <div className={styles.headingBlock}>
          <h1 className={styles.title}>
            สถานะระบบ<span className={styles.titleAccent}> และการปิดปรับปรุง</span>
          </h1>
          <p className={styles.subtitle}>
            ตรวจสอบความพร้อมของฐานข้อมูล, Redis และ Cloudflare R2 แบบเรียลไทม์
          </p>
        </div>

        {resilienceMode !== 'NORMAL' && (
          <div className={styles.modeBanner} data-mode={resilienceMode} role="status">
            <strong>{resilienceMode}</strong>
            <span>
              {resilienceMode === 'DR_FAILOVER_MODE'
                ? 'โหมดกู้คืนฉุกเฉิน: แสดงข้อมูลที่แคชไว้ในเครื่อง (IndexedDB) ระหว่างระบบหลักไม่พร้อมใช้งาน'
                : 'ตรวจพบข้อจำกัดด้านสิทธิ์การเข้าถึงศูนย์สถานะ กรุณายืนยันตัวตนหรือติดต่อผู้ดูแลระบบ'}
            </span>
          </div>
        )}

        <div className={styles.layout}>
          <section className={styles.heroCard} aria-labelledby="maintenance-summary">
            <div className={styles.heroIcon} data-tone={tone} aria-hidden="true">
              <ShieldWrenchIcon />
            </div>

            <span className={styles.statusPill} data-tone={tone}>
              <span className={styles.statusPillDot} aria-hidden="true" />
              {state === 'SUCCESS' && snapshot ? STATUS_COPY[snapshot.status].label : STATE_LABEL[state]}
            </span>

            <h2 id="maintenance-summary" className={styles.heroTitle}>
              {heroTitle}
            </h2>
            <p className={styles.heroLead}>{heroLead}</p>

            <div className={styles.countdownBlock}>
              <span className={styles.countdownLabel}>เวลานับถอยหลังถึงเปิดใช้งาน</span>
              {remainingMs === null ? (
                <span className={styles.countdownUnknown}>ไม่ทราบเวลาสิ้นสุด</span>
              ) : (
                <span className={styles.countdownValue}>{formatCountdown(remainingMs)}</span>
              )}
              <span className={styles.countdownHint}>
                {snapshotWindow
                  ? `คาดว่าจะเปิดใช้งาน ${formatDateTime(new Date(snapshotWindow.endsAt).toISOString())}`
                  : 'ยังไม่มีประกาศหน้าต่างปิดปรับปรุงจากเซิร์ฟเวอร์ ระบบจะอัปเดตเมื่อมีการประกาศ'}
              </span>
            </div>

            <dl className={styles.metaList}>
              <div>
                <dt>ตรวจสอบล่าสุด</dt>
                <dd>
                  {lastCheckedAt ? (
                    <time dateTime={lastCheckedAt}>{formatClock(lastCheckedAt)}</time>
                  ) : (
                    'รอการตรวจสอบครั้งแรก'
                  )}
                </dd>
              </div>
              <div>
                <dt>สถานะโดยรวม</dt>
                <dd>{snapshot ? STATUS_COPY[snapshot.status].label : STATE_LABEL[state]}</dd>
              </div>
            </dl>

            <div className={styles.chipsBlock}>
              <span className={styles.chipsLabel}>โมดูลที่ได้รับผลกระทบ</span>
              <ul className={styles.chips}>
                {modules.map((module) => (
                  <li key={module.id} className={styles.chip} data-state={module.state}>
                    {module.label}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className={styles.feedCard} aria-labelledby="live-feed-title">
            <div className={styles.feedHead}>
              <div>
                <h2 id="live-feed-title" className={styles.feedTitle}>
                  Live Status Feed
                </h2>
                <p className={styles.feedSub}>ข้อมูลจริงจาก /api/v1/infra/golive</p>
              </div>
              <span className={styles.liveDot} data-tone={tone} aria-hidden="true" />
            </div>

            <p className={styles.srOnly} role="status" aria-live="polite" aria-atomic="true">
              {announcement}
            </p>

            {state === 'ERROR' ? (
              <div className={styles.errorBox} role="alert">
                <strong>ไม่สามารถดึงสถานะล่าสุดได้</strong>
                <span>
                  {errorKind === 'forbidden'
                    ? 'เซิร์ฟเวอร์ปฏิเสธการเข้าถึงศูนย์สถานะ กรุณายืนยันตัวตนอีกครั้ง'
                    : errorKind === 'invalid'
                      ? 'เซิร์ฟเวอร์ตอบกลับด้วยข้อมูลสถานะที่ไม่สมบูรณ์'
                      : 'กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองอีกครั้ง'}
                </span>
                {httpStatus !== null ? <small>HTTP {httpStatus}</small> : null}
              </div>
            ) : null}

            {state === 'SUCCESS' && snapshot ? (
              <ul className={styles.feedList}>
                <FeedRow label="ฐานข้อมูลหลัก" detail="Database · PITR" probe={snapshot.database} />
                <FeedRow label="Redis Edge" detail="Cache &amp; Queue" probe={snapshot.redis} />
                <FeedRow label="Cloudflare R2" detail="Object Storage" probe={snapshot.r2} />
              </ul>
            ) : (
              <div className={styles.feedSkeleton} aria-hidden="true">
                <span className={styles.skeletonRow} />
                <span className={styles.skeletonRow} />
                <span className={styles.skeletonRow} />
              </div>
            )}

            {state === 'ERROR' ? (
              cached.length > 0 ? (
                <details className={styles.offlineBox}>
                  <summary>อ่านต่อจากหน้าที่บันทึกไว้ในเครื่อง ({cached.length})</summary>
                  <ul>
                    {cached.map((page) => (
                      <li key={`${page.productId}-${page.pageNumber}`}>
                        <a href={`/reader/${encodeURIComponent(page.productId)}?page=${page.pageNumber}`}>
                          อ่านต่อหน้า {page.pageNumber}
                        </a>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : (
                <p className={styles.offlineHint}>ยังไม่มีหน้าที่แคชไว้ในเครื่อง — กลับมาอ่านต่อได้ที่คลังของฉัน</p>
              )
            ) : null}

            <div className={styles.incidentRow}>
              รหัสอ้างอิงเหตุการณ์: <code>{incidentId}</code>
            </div>

            <div className={styles.progressBlock}>
              <div className={styles.progressHead}>
                <span>ความคืบหน้าการกู้คืน</span>
                <span>{progressPct === null ? 'ไม่ทราบ' : `${progressPct}%`}</span>
              </div>
              <div
                className={styles.progressTrack}
                role="progressbar"
                aria-label="ความคืบหน้าการกู้คืน"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progressPct ?? undefined}
                aria-valuetext={progressPct === null ? 'ไม่ทราบความคืบหน้า' : `${progressPct} เปอร์เซ็นต์`}
              >
                <span
                  className={styles.progressFill}
                  data-known={progressPct === null ? 'false' : 'true'}
                  style={progressPct === null ? undefined : { width: `${progressPct}%` }}
                />
              </div>
              <a className={styles.supportLink} href="/support">
                ติดต่อฝ่ายสนับสนุน →
              </a>
            </div>

            <div className={styles.actions}>
              <button
                type="button"
                className={styles.primaryCta}
                onClick={refresh}
                disabled={busy}
                aria-busy={state === 'LOADING'}
              >
                <RefreshIcon />
                ตรวจสอบสถานะอีกครั้ง
              </button>
              <a
                className={styles.secondaryCta}
                href={notifyHref}
                {...(externalNotify ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
              >
                <BellIcon />
                สมัครรับแจ้งเตือนเมื่อเปิดใช้งาน
              </a>
            </div>

            <p className={styles.footnote}>
              {snapshot?.database.up === true
                ? 'หน้านี้แสดงเฉพาะสถานะที่ไม่มีข้อมูลลับ: Append-Only Ledger และ Database PITR ยังคงปลอดภัย'
                : 'หน้านี้ไม่แสดงข้อมูลลับใด ๆ สถานะความปลอดภัยของ Ledger/PITR จะยืนยันได้เมื่อฐานข้อมูลกลับมาตอบสนอง'}
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}

export default MaintenanceStatus;
