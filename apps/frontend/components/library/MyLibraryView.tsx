// SSOT Phase 018 §6 — MyLibraryView (5-state, tabs + debounced search, tenant theme)
// Canonical: apps/frontend/components/library/MyLibraryView.tsx
// Redesigned: Sovereign Apex dark theme (Group 4 spec) while preserving logic.
'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  fetchLibraryAssets,
  loadLibrarySnapshot,
  saveLibrarySnapshot,
  type AssetType,
  type MyLibraryPayload,
} from '../../lib/library';
import { LibraryAssetCard } from './LibraryAssetCard';
import styles from '../learning/learning.module.css';

export type LibraryUiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

const TABS: Array<{ key: 'ALL' | AssetType; label: string }> = [
  { key: 'ALL', label: 'ทั้งหมด' },
  { key: 'EBOOK', label: 'E-Books' },
  { key: 'ELEARNING_COURSE', label: 'คอร์สเรียน' },
  { key: 'HYBRID_BUNDLE', label: 'แพ็กเกจชุด' },
];

interface Props {
  accent?: string;
  tenantLogo?: string;
  gridClass?: string;
}

function SkeletonGrid({ gridClass }: { gridClass?: string }) {
  return (
    <div className={gridClass ?? styles.libraryGrid} aria-busy="true">
      {[...Array(6)].map((_, i) => (
        <div key={i} className={styles.panel} style={{ padding: 14 }}>
          <div className={styles.skeleton} style={{ width: '100%', aspectRatio: '3 / 4', borderRadius: 12, marginBottom: 12 }} />
          <div className={styles.skeleton} style={{ height: 14, width: '75%', marginBottom: 8 }} />
          <div className={styles.skeleton} style={{ height: 8, width: '100%' }} />
        </div>
      ))}
    </div>
  );
}

export function MyLibraryView({ accent = '#10b981', tenantLogo, gridClass }: Props) {
  const [uiState, setUiState] = useState<LibraryUiState>('LIFF_INIT');
  const [tab, setTab] = useState<'ALL' | AssetType>('ALL');
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [payload, setPayload] = useState<MyLibraryPayload | null>(null);
  const [stale, setStale] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const firstLoad = useRef(true);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // SUCCESS is the fresh-data flash; IDLE is the settled state (both render the grid).
  const settle = useCallback(() => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => setUiState((s) => (s === 'SUCCESS' ? 'IDLE' : s)), 600);
  }, []);

  useEffect(() => () => {
    if (settleTimer.current) clearTimeout(settleTimer.current);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);

  const load = useCallback(async (assetType: 'ALL' | AssetType, searchQuery: string) => {
    setError(null);
    setStale(false);
    setUiState(firstLoad.current ? 'LIFF_INIT' : 'LOADING');
    try {
      const data = await fetchLibraryAssets({
        ...(assetType !== 'ALL' ? { assetType } : {}),
        ...(searchQuery ? { searchQuery } : {}),
      });
      setPayload(data);
      setUiState('SUCCESS');
      settle();
      firstLoad.current = false;
      void saveLibrarySnapshot(data);
    } catch (e) {
      const snapshot = await loadLibrarySnapshot();
      if (snapshot) {
        setPayload(snapshot);
        setStale(true);
        setUiState('SUCCESS');
        settle();
      } else {
        setError((e as Error).message || 'โหลดคลังไม่สำเร็จ');
        setUiState('ERROR');
      }
      firstLoad.current = false;
    }
  }, [settle]);

  useEffect(() => {
    void load(tab, debounced);
  }, [tab, debounced, load]);

  const retry = useCallback(() => {
    firstLoad.current = payload === null;
    void load(tab, debounced);
  }, [tab, debounced, payload, load]);

  const counts = {
    all: payload?.assets.length ?? 0,
    done: payload?.assets.filter((a) => a.progressPercentage >= 100).length ?? 0,
    inProgress: payload?.assets.filter((a) => a.progressPercentage > 0 && a.progressPercentage < 100).length ?? 0,
  };

  return (
    <div
      className={styles.page}
      style={{ ['--primary-color' as string]: accent, ['--accent-color' as string]: '#f5c451' }}
      data-ui-state={uiState}
    >
      <div className={styles.shell}>
        <div className={styles.topBar}>
          <div>
            <div className={styles.breadcrumb}>
              <Link href="/">Hub</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <span>คลังของฉัน</span>
            </div>
            <div className={styles.titleRow}>
              <div className={styles.crest} aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>
              </div>
              <div>
                <h1 className={styles.title}>คลังความรู้ของฉัน</h1>
                <p className={styles.subtitle}>รวม E-Book คอร์สเรียน และแพ็กเกจที่ปลดล็อกแล้ว พร้อมอ่านต่อจากจุดล่าสุด</p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            {tenantLogo && <img src={tenantLogo} alt="" style={{ height: 28, objectFit: 'contain' }} />}
            <span className={`${styles.badge} ${styles.badgeEmerald}`}>ENTITLEMENT SYNCED</span>
            <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} href="/storefront">ไปหน้าร้าน</Link>
          </div>
        </div>

        <div className={styles.stats}>
          <div className={styles.stat}>
            <div className={styles.statLabel}>รายการทั้งหมด</div>
            <div className={styles.statValue}>{counts.all}</div>
          </div>
          <div className={styles.stat}>
            <div className={styles.statLabel}>กำลังเรียน/อ่าน</div>
            <div className={`${styles.statValue} ${styles.statValueEmerald}`}>{counts.inProgress}</div>
          </div>
          <div className={styles.stat}>
            <div className={styles.statLabel}>สำเร็จแล้ว</div>
            <div className={`${styles.statValue} ${styles.statValueGold}`}>{counts.done}</div>
          </div>
          <div className={styles.stat}>
            <div className={styles.statLabel}>สถานะระบบ</div>
            <div style={{ marginTop: 10 }}>
              <span className={`${styles.badge} ${uiState === 'ERROR' ? styles.badgeDanger : styles.badgeEmerald}`}>
                {uiState}
              </span>
            </div>
          </div>
        </div>

        <div className={styles.panel} style={{ marginBottom: 18 }}>
          <div className={styles.panelPad}>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ flex: '1 1 260px', maxWidth: 420 }}>
                <input
                  type="text"
                  placeholder="ค้นหาหนังสือ หรือคอร์สเรียนในคลัง..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className={styles.input}
                  aria-label="ค้นหาในคลัง"
                />
              </div>
              <div className={styles.pills} aria-label="ตัวกรองประเภท">
                {TABS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTab(t.key)}
                    className={`${styles.pill} ${tab === t.key ? styles.pillActive : ''}`}
                  >
                    {t.label}
                  </button>
                ))}
                {uiState === 'LOADING' && payload && (
                  <span className={styles.muted} style={{ fontSize: 12, alignSelf: 'center' }} aria-live="polite">กำลังโหลด...</span>
                )}
              </div>
            </div>
          </div>
        </div>

        {stale && (
          <div className={`${styles.note} ${styles.noteGold}`} style={{ marginBottom: 16 }} role="status">
            ออฟไลน์ — แสดงข้อมูลล่าสุดที่บันทึกไว้ในเครื่อง (Offline Snapshot). เมื่อกลับมาออนไลน์ระบบจะซิงก์สิทธิ์และความคืบหน้าอัตโนมัติ
          </div>
        )}

        {(uiState === 'LIFF_INIT' || (uiState === 'LOADING' && !payload)) && <SkeletonGrid gridClass={gridClass} />}

        {uiState === 'ERROR' && (
          <div className={styles.panel}>
            <div className={styles.stateBox}>
              <div className={styles.stateIcon} style={{ color: '#fca5a5', borderColor: 'rgba(248,113,113,.25)', background: 'rgba(248,113,113,.08)' }}>!</div>
              <h2 className={styles.stateTitle}>โหลดคลังไม่สำเร็จ</h2>
              <p className={styles.stateText}>{error ?? 'เกิดข้อผิดพลาดชั่วคราว กรุณาลองใหม่อีกครั้ง'}</p>
              <button type="button" onClick={retry} className={`${styles.btn} ${styles.btnPrimary}`} style={{ marginTop: 16 }}>
                ลองอีกครั้ง
              </button>
            </div>
          </div>
        )}

        {(uiState === 'SUCCESS' || uiState === 'IDLE' || (uiState === 'LOADING' && payload)) && payload && (
          payload.assets.length === 0 ? (
            <div className={styles.panel}>
              <div className={styles.stateBox}>
                <div className={styles.stateIcon}>📚</div>
                <h2 className={styles.stateTitle}>ยังไม่มีรายการในคลัง</h2>
                <p className={styles.stateText}>เมื่อคำสั่งซื้อได้รับการยืนยันตามเงื่อนไขแล้ว เนื้อหาจะปลดล็อกที่นี่อัตโนมัติ</p>
                <div className={styles.linkRow} style={{ justifyContent: 'center' }}>
                  <Link className={`${styles.btn} ${styles.btnPrimary}`} href="/storefront">เลือกซื้อเนื้อหา</Link>
                  <Link className={`${styles.btn} ${styles.btnGhost}`} href="/recommendations">ดูคำแนะนำ</Link>
                </div>
              </div>
            </div>
          ) : (
            <div className={gridClass ?? styles.libraryGrid}>
              {payload.assets.map((a) => (
                <LibraryAssetCard key={a.id} asset={a} accent={accent} />
              ))}
            </div>
          )
        )}

        <div className={styles.panel} style={{ marginTop: 20 }}>
          <div className={styles.panelPad}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>ทางลัดที่เกี่ยวข้อง</div>
                <div className={styles.muted} style={{ fontSize: 12 }}>ไปต่อที่ตัวอ่าน บทเรียน การสั่งซื้อ หรือใบรับรอง</div>
              </div>
              <div className={styles.linkRow} style={{ marginTop: 0 }}>
                <Link className={styles.navLink} href="/orders">คำสั่งซื้อ</Link>
                <Link className={styles.navLink} href="/recommendations">แนะนำสำหรับคุณ</Link>
                <Link className={styles.navLink} href="/flash-sale">Flash Sale</Link>
                <Link className={styles.navLink} href="/support">ช่วยเหลือ</Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default MyLibraryView;
