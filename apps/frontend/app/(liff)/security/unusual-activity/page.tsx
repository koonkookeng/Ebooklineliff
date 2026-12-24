// SSOT Phase 120 §6/Tasks 7-8 — unusual-activity center (5-state)
// Canonical: apps/frontend/app/(liff)/security/unusual-activity/page.tsx
'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { LoginHistoryModal, UnusualActivitySheet, type LoginHistoryEntry } from '@/components/security/login-history-modal';
import styles from '../../group5.module.css';

type SecurityUiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

interface VerdictView {
  actionRequired: 'ALLOW' | 'REQUIRE_MFA' | 'BLOCK';
  riskScore: number;
  riskLevel: string;
  anomalyType: string;
  ipAddress: string;
  city: string | null;
  countryCode: string | null;
}

async function postAnomaly<T>(tenant: string, operation: string, params: Record<string, unknown>): Promise<T> {
  const res = await fetch(`/api/v1/security/anomaly?tenant=${encodeURIComponent(tenant)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ operation, params }),
  });
  if (!res.ok) throw new Error(`security ${res.status}`);
  return (await res.json().catch(() => null)) as T;
}

function SecurityInner() {
  const params = useSearchParams();
  const tenant = params.get('tenant') ?? 'default';
  const tenantQ = `?tenant=${encodeURIComponent(tenant)}`;
  const [state, setState] = useState<SecurityUiState>('LIFF_INIT');
  const [history, setHistory] = useState<LoginHistoryEntry[]>([]);
  const [verdict, setVerdict] = useState<VerdictView | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const loadGen = useRef(0);

  const load = useCallback(async () => {
    const gen = ++loadGen.current;
    try {
      const rows = await postAnomaly<LoginHistoryEntry[]>(tenant, 'history', { limit: 20 });
      if (gen !== loadGen.current) return;
      setHistory(rows);
      setState('IDLE');
    } catch (e) {
      if (gen !== loadGen.current) return;
      setError(e instanceof Error ? e.message : 'โหลดประวัติไม่สำเร็จ');
      setState('ERROR');
    }
  }, [tenant]);

  useEffect(() => {
    void load();
    return () => {
      loadGen.current += 1;
    };
  }, [load]);

  async function checkCurrent() {
    setState('LOADING');
    setError(null);
    try {
      const out = await postAnomaly<VerdictView>(tenant, 'report', {});
      setVerdict(out);
      setState(out.actionRequired === 'ALLOW' ? 'IDLE' : 'SUCCESS');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'ตรวจสอบไม่สำเร็จ');
      setState('ERROR');
    }
  }

  async function blockSelf() {
    setState('LOADING');
    try {
      await postAnomaly<boolean>(tenant, 'block', {});
      setToast('บล็อกเซสชันที่ผิดปกติเรียบร้อยแล้ว');
      try {
        const rows = await postAnomaly<LoginHistoryEntry[]>(tenant, 'history', { limit: 20 });
        setHistory(rows);
      } catch {
        // history refresh is best-effort after a successful block
      }
      setState('SUCCESS');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'บล็อกไม่สำเร็จ');
      setState('ERROR');
    }
  }

  if (state === 'LIFF_INIT') {
    return (
      <main className={styles.page}>
        <div className={styles.shell}>
          <div className={styles.stateCard}>
            <div className={styles.spinner} aria-hidden="true" />
            <p className={styles.stateTitle}>กำลังโหลดศูนย์ความปลอดภัย</p>
            <p className={styles.stateDesc}>กำลังตรวจสอบประวัติการเข้าใช้งานล่าสุด</p>
          </div>
        </div>
      </main>
    );
  }

  const showSheet = verdict !== null && verdict.actionRequired !== 'ALLOW';

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb}>
              <Link href={`/profile${tenantQ}`}>โปรไฟล์</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <span>ความปลอดภัย</span>
            </div>
            <p className={styles.kicker}><span className={styles.kickerDot} aria-hidden="true" />Account Security</p>
            <h1 className={styles.title}>กิจกรรมที่ผิดปกติ & ความปลอดภัยบัญชี</h1>
            <p className={styles.subtitle}>ตรวจสอบเซสชันปัจจุบัน ดูประวัติการเข้าใช้งาน และดำเนินการเมื่อพบความเสี่ยง</p>
          </div>
          <div className={styles.badgeRow}>
            <span className={`${styles.badge} ${state === 'ERROR' ? styles.badgeDanger : styles.badgeEmerald}`}>
              {state === 'ERROR' ? 'ต้องตรวจสอบ' : 'ระบบเฝ้าระวังทำงาน'}
            </span>
            <span className={styles.badge}>{history.length} รายการล่าสุด</span>
          </div>
        </header>

        {state === 'LOADING' && <div className={styles.note}>กำลังตรวจสอบความเสี่ยงของเซสชัน…</div>}
        {state === 'SUCCESS' && toast && <div className={styles.note} role="status">{toast}</div>}
        {state === 'SUCCESS' && verdict && (
          <div className={`${styles.note} ${verdict.riskLevel === 'CRITICAL' ? styles.noteDanger : styles.noteWarn}`} role="status" data-testid="verdict-line">
            <strong>ผลการตรวจสอบ:</strong> {verdict.anomalyType} · ความเสี่ยง {verdict.riskScore} ({verdict.riskLevel}) · {verdict.actionRequired}
          </div>
        )}
        {state === 'ERROR' && (
          <div className={`${styles.note} ${styles.noteDanger}`} role="alert">
            {error ?? 'เกิดข้อผิดพลาด'}{' '}
            <div className={styles.actionRow}>
              <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => void load()}>ลองใหม่</button>
              <Link href={`/support${tenantQ}`} className={`${styles.btn} ${styles.btnGhost}`}>ติดต่อฝ่ายซัพพอร์ต</Link>
            </div>
          </div>
        )}

        <div className={styles.grid2}>
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.cardTitle}>ตรวจสอบเซสชันปัจจุบัน</h2>
                <p className={styles.cardDesc}>ระบบจะประเมินความเสี่ยงจากสัญญาณการเข้าใช้งานล่าสุด</p>
              </div>
            </div>
            <div className={styles.actionRow}>
              <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => void checkCurrent()} disabled={state === 'LOADING'}>
                {state === 'LOADING' ? 'กำลังตรวจสอบ…' : 'ตรวจสอบเซสชันปัจจุบัน'}
              </button>
              <button type="button" className={`${styles.btn} ${styles.btnGhost}`} onClick={() => setShowHistory(true)}>
                ดูประวัติการเข้าใช้งาน ({history.length})
              </button>
            </div>

            <div className={styles.cardDivider} />
            <div className={styles.statRow}>
              <div className={styles.stat}>
                <span className={styles.statValue}>{history.length}</span>
                <span className={styles.statLabel}>เหตุการณ์ล่าสุด</span>
              </div>
              <div className={styles.stat}>
                <span className={`${styles.statValue} ${verdict && verdict.riskScore > 50 ? styles.statValueGold : ''}`}>{verdict ? verdict.riskScore : '—'}</span>
                <span className={styles.statLabel}>คะแนนความเสี่ยงล่าสุด</span>
              </div>
              <div className={styles.stat}>
                <span className={styles.statValue} style={{ fontSize: 16 }}>{verdict?.riskLevel ?? 'N/A'}</span>
                <span className={styles.statLabel}>ระดับความเสี่ยง</span>
              </div>
            </div>
          </section>

          <div className={styles.stack}>
            <section className={styles.card}>
              <h2 className={styles.cardTitle}>คำแนะนำด้านความปลอดภัย</h2>
              <ul className={styles.list} style={{ marginTop: 12 }}>
                <li className={styles.listRow}><span className={styles.listRowMain}><span className={styles.listRowTitle}>อย่าแชร์ OTP/รหัสผ่าน</span><span className={styles.listRowMeta}>ทีมงานจะไม่ขอรหัสผ่านหรือ OTP</span></span><span className={`${styles.badge} ${styles.badgeWarn}`}>สำคัญ</span></li>
                <li className={styles.listRow}><span className={styles.listRowMain}><span className={styles.listRowTitle}>พบความผิดปกติให้บล็อกทันที</span><span className={styles.listRowMeta}>จากนั้นเปลี่ยนรหัสผ่านและติดต่อซัพพอร์ต</span></span></li>
                <li className={styles.listRow}><span className={styles.listRowMain}><span className={styles.listRowTitle}>ตรวจสอบอุปกรณ์ที่ใช้งาน</span><span className={styles.listRowMeta}>ดูประวัติการเข้าใช้งานเป็นระยะ</span></span></li>
              </ul>
            </section>

            <section className={styles.card}>
              <h2 className={styles.cardTitle}>ลิงก์ที่เกี่ยวข้อง</h2>
              <div className={styles.stack} style={{ marginTop: 12 }}>
                <Link href={`/support${tenantQ}`} className={styles.navCard}>
                  <span className={styles.navIcon} aria-hidden="true">💬</span>
                  <span><span className={styles.navLabel}>ติดต่อซัพพอร์ต</span><span className={styles.navMeta}>รายงานปัญหาความปลอดภัย</span></span>
                </Link>
                <Link href={`/profile${tenantQ}`} className={styles.navCard}>
                  <span className={styles.navIcon} aria-hidden="true">👤</span>
                  <span><span className={styles.navLabel}>กลับโปรไฟล์</span><span className={styles.navMeta}>จัดการข้อมูลบัญชี</span></span>
                </Link>
              </div>
            </section>
          </div>
        </div>

        {showHistory && <LoginHistoryModal entries={history} onClose={() => setShowHistory(false)} />}
        {showSheet && verdict && (
          <UnusualActivitySheet
            activity={{
              location: `${verdict.city ?? '—'}, ${verdict.countryCode ?? '—'}`,
              ipAddress: verdict.ipAddress,
              device: typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown device',
              riskLevel: (verdict.riskLevel === 'CRITICAL' ? 'CRITICAL' : 'HIGH') as 'HIGH' | 'CRITICAL',
            }}
            busy={state === 'LOADING'}
            onBlockSession={blockSelf}
            onVerifySelf={() => {
              setVerdict(null);
              setToast('ยืนยันตัวตนสำเร็จ');
              setState('SUCCESS');
            }}
          />
        )}
      </div>
    </main>
  );
}

export default function UnusualActivityPage() {
  return (
    <Suspense fallback={<main className={styles.page}><div className={styles.shell}><div className={styles.stateCard}><div className={styles.spinner} aria-hidden="true" /><p className={styles.stateTitle}>กำลังโหลดศูนย์ความปลอดภัย…</p></div></div></main>}>
      <SecurityInner />
    </Suspense>
  );
}
