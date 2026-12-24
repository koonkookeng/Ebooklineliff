// SSOT Phase 018 §6 — MyLibraryView (5-state, tabs + debounced search, tenant theme)
// Canonical: apps/frontend/components/library/MyLibraryView.tsx
// Redesigned: Sovereign Apex dark theme (Group 4 spec) while preserving logic.
'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
    <div className={gridClass ?? styles.libraryGrid} aria-busy="true" data-library-grid="skeleton">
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

function ShellBadge() {
  const [label, setLabel] = useState('Web Portal');
  useEffect(() => {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const inLine = /Line\//i.test(ua) || typeof (window as unknown as { liff?: unknown }).liff !== 'undefined';
    setLabel(inLine ? 'LINE Mini App' : 'Web Portal');
  }, []);
  return <span className={`${styles.badge} ${styles.badgeGold}`}>{label}</span>;
}

function ResumeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M5 3l14 9-14 9V3z" />
    </svg>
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

  const resumeAsset = useMemo(() => {
    const assets = payload?.assets ?? [];
    const inProgress = assets.find((a) => a.progressPercentage > 0 && a.progressPercentage < 100);
    return inProgress ?? assets[0] ?? null;
  }, [payload]);

  const resumeHref = useMemo(() => {
    if (!resumeAsset) return null;
    if (resumeAsset.assetType === 'EBOOK') return `/reader/${resumeAsset.productId}?page=${resumeAsset.lastAccessedPage ?? 1}`;
    if (resumeAsset.assetType === 'ELEARNING_COURSE') {
      const t = resumeAsset.lastAccessedTimeSec && resumeAsset.lastAccessedTimeSec > 0 ? `?t=${resumeAsset.lastAccessedTimeSec}` : '';
      return `/course/${resumeAsset.productId}/play${t}`;
    }
    return `/catalog?query=${encodeURIComponent(resumeAsset.title)}`;
  }, [resumeAsset]);

  return (
    <main
      className={styles.page}
      style={{ ['--primary-color' as string]: accent, ['--accent-color' as string]: '#f5c451' }}
      data-ui-state={uiState}
      aria-label="คลังความรู้ของฉัน"
    >
      <div className={styles.shell}>
        <header className={styles.topBar} data-library-shell="true">
          <div>
            <div className={styles.breadcrumb} aria-label="เส้นทางนำทาง">
              <Link href="/">Hub</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <span aria-current="page">/library</span>
            </div>
            <div className={styles.titleRow}>
              <div className={styles.crest} aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>
              </div>
              <div>
                <p className={styles.kicker}>คลังส่วนตัว • Personal Library</p>
                <h1 className={styles.title}>คลังความรู้ของฉัน</h1>
                <p className={styles.subtitle}>รวม E-Book คอร์สเรียน และแพ็กเกจที่ปลดล็อกแล้ว พร้อมอ่านต่อหรือเรียนต่อจากจุดล่าสุด</p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            {tenantLogo && <img src={tenantLogo} alt="" style={{ height: 28, objectFit: 'contain' }} />}
            <ShellBadge />
            <span className={`${styles.badge} ${styles.badgeEmerald}`}>ENTITLEMENT SYNCED</span>
            <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} href="/storefront">กลับหน้าร้าน</Link>
            <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} href="/catalog">แคตตาล็อก</Link>
          </div>
        </header>

        <div className={styles.stats} aria-label="สรุปคลัง">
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

        <div className={styles.libraryLayout}>
          <div className={styles.libraryMain}>
            {resumeAsset && resumeHref && (uiState === 'SUCCESS' || uiState === 'IDLE' || (uiState === 'LOADING' && payload)) && (
              <section className={styles.resumeBanner} aria-label="อ่านต่อหรือเรียนต่อ" data-library-continue="true">
                <div className={styles.resumeBannerInner}>
                  <div className={styles.resumeBannerCover}>
                    <img src={resumeAsset.coverImageUrl} alt="" loading="lazy" decoding="async" />
                  </div>
                  <div className={styles.resumeBannerBody}>
                    <p className={styles.kicker}>อ่านต่อ / เรียนต่อจากจุดล่าสุด</p>
                    <h2 className={styles.resumeBannerTitle}>{resumeAsset.title}</h2>
                    <p className={styles.muted} style={{ fontSize: 13, margin: '6px 0 0' }}>
                      ความคืบหน้า {resumeAsset.progressPercentage}% • สิทธิ์ปลดล็อกแล้ว
                    </p>
                    <div className={styles.progressTrack} style={{ marginTop: 12, maxWidth: 420 }}>
                      <div className={styles.progressFill} style={{ width: `${Math.max(0, Math.min(100, resumeAsset.progressPercentage))}%` }} />
                    </div>
                    <div className={styles.linkRow} style={{ marginTop: 14 }}>
                      <a className={`${styles.btn} ${styles.btnPrimary}`} href={resumeHref}>
                        <ResumeIcon />
                        {resumeAsset.assetType === 'EBOOK' ? `อ่านต่อหน้า ${resumeAsset.lastAccessedPage ?? 1}` : 'เรียนต่อทันที'}
                      </a>
                      <Link className={`${styles.btn} ${styles.btnGhost}`} href={`/preview/${resumeAsset.productId}`}>ดูรายละเอียด</Link>
                    </div>
                  </div>
                </div>
              </section>
            )}

            <section className={styles.panel} style={{ marginBottom: 18 }} aria-label="ค้นหาและกรองคลัง">
              <div className={styles.panelPad}>
                <div className={styles.filterBar} data-library-filters="true">
                  <div className={styles.searchWrap}>
                    <label className={styles.srOnly} htmlFor="library-search">ค้นหาในคลัง</label>
                    <span className={styles.searchIcon} aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
                    </span>
                    <input
                      id="library-search"
                      type="text"
                      placeholder="ค้นหาหนังสือ หรือคอร์สเรียนในคลัง..."
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      className={`${styles.input} ${styles.searchInput}`}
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
                        aria-pressed={tab === t.key}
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
            </section>

            {stale && (
              <div className={`${styles.note} ${styles.noteGold}`} style={{ marginBottom: 16 }} role="status">
                ออฟไลน์ — แสดงข้อมูลล่าสุดที่บันทึกไว้ในเครื่อง (Offline Snapshot). เมื่อกลับมาออนไลน์ระบบจะซิงก์สิทธิ์และความคืบหน้าอัตโนมัติ
              </div>
            )}

            {(uiState === 'LIFF_INIT' || (uiState === 'LOADING' && !payload)) && <SkeletonGrid gridClass={gridClass} />}

            {uiState === 'ERROR' && (
              <div className={styles.panel}>
                <div className={styles.stateBox}>
                  <div className={styles.stateIcon} style={{ color: '#fca5a5', borderColor: 'rgba(248,113,113,.25)', background: 'rgba(248,113,113,.08)' }} aria-hidden="true">!</div>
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
                    <div className={styles.stateIcon} aria-hidden="true">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>
                    </div>
                    <h2 className={styles.stateTitle}>ยังไม่มีรายการในคลัง</h2>
                    <p className={styles.stateText}>เมื่อคำสั่งซื้อได้รับการยืนยันตามเงื่อนไขแล้ว เนื้อหาจะปลดล็อกที่นี่อัตโนมัติ</p>
                    <div className={styles.linkRow} style={{ justifyContent: 'center' }}>
                      <Link className={`${styles.btn} ${styles.btnPrimary}`} href="/storefront">เลือกซื้อเนื้อหา</Link>
                      <Link className={`${styles.btn} ${styles.btnGhost}`} href="/recommendations">ดูคำแนะนำ</Link>
                    </div>
                  </div>
                </div>
              ) : (
                <div className={gridClass ?? styles.libraryGrid} data-library-grid="true">
                  {payload.assets.map((a) => (
                    <LibraryAssetCard key={a.id} asset={a} accent={accent} />
                  ))}
                </div>
              )
            )}
          </div>

          <aside className={styles.librarySide} aria-label="แผงเครื่องมือคลัง">
            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <h2 className={styles.panelTitle}>สถานะการซิงก์</h2>
                  <p className={styles.panelSub}>สิทธิ์และความคืบหน้าจากเซิร์ฟเวอร์</p>
                </div>
              </div>
              <div className={styles.panelPad}>
                <div className={styles.statusList}>
                  <div className={styles.statusRow}><span className={styles.dim}>UI State</span><span className={`${styles.badge} ${uiState === 'ERROR' ? styles.badgeDanger : styles.badgeEmerald}`}>{uiState}</span></div>
                  <div className={styles.statusRow}><span className={styles.dim}>โหมดข้อมูล</span><span className={styles.muted}>{stale ? 'Offline Snapshot' : 'Live Sync'}</span></div>
                  <div className={styles.statusRow}><span className={styles.dim}>รายการในคลัง</span><span className={styles.muted}>{counts.all} รายการ</span></div>
                </div>
                <p className={styles.muted} style={{ fontSize: 12, lineHeight: 1.7, margin: '12px 0 0' }}>
                  เมื่อกลับมาออนไลน์ ระบบจะซิงก์สิทธิ์และความคืบหน้าอัตโนมัติจากแหล่งข้อมูลจริง
                </p>
              </div>
            </section>

            <section className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <h2 className={styles.panelTitle}>ทางลัด</h2>
                  <p className={styles.panelSub}>ไปต่อที่หน้าที่เกี่ยวข้อง</p>
                </div>
              </div>
              <div className={styles.panelPad}>
                <div className={styles.quickLinks}>
                  <Link className={styles.navLink} href="/orders">คำสั่งซื้อ</Link>
                  <Link className={styles.navLink} href="/storefront">ร้านค้า</Link>
                  <Link className={styles.navLink} href="/search">ค้นหา</Link>
                  <Link className={styles.navLink} href="/recommendations">แนะนำสำหรับคุณ</Link>
                  <Link className={styles.navLink} href="/flash-sale">Flash Sale</Link>
                  <Link className={styles.navLink} href="/support">ช่วยเหลือ</Link>
                </div>
              </div>
            </section>
          </aside>
        </div>
      </div>

      <nav className={styles.mobileBar} aria-label="เมนูด่วนคลัง" data-library-mobile-bar="true">
        <Link className={`${styles.mobileBarItem} ${styles.mobileBarItemActive}`} href="/library" aria-current="page">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>
          <span>คลัง</span>
        </Link>
        <Link className={styles.mobileBarItem} href="/storefront">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 9l1-5h16l1 5" /><path d="M3 9v10h18V9" /><path d="M9 19v-6h6v6" /></svg>
          <span>ร้านค้า</span>
        </Link>
        <Link className={styles.mobileBarItem} href="/search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <span>ค้นหา</span>
        </Link>
        <Link className={styles.mobileBarItem} href="/share">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" /><path d="M12 16V3" /><path d="m8 7 4-4 4 4" /></svg>
          <span>แชร์</span>
        </Link>
      </nav>
    </main>
  );
}

export default MyLibraryView;
