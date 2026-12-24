'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { CanvasReaderEngine } from './CanvasReaderEngine';
import { OfflineCanvasReader } from './OfflineCanvasReader';
import { ReaderGestureMapper } from './ReaderGestureMapper';
import { ReaderKeyboardHandler } from './ReaderKeyboardHandler';
import { CrossDeviceHandoff } from '../sync/CrossDeviceHandoff';
import { HandshakeQrButton } from '../sync/HandshakeQrButton';
import { UniversalViewportRouter } from '../viewport/UniversalViewportRouter';
import { useViewportEnvironment } from '../../hooks/useViewportEnvironment';
import { ReaderControlBar } from './ReaderControlBar';
import { BookmarkManager } from './BookmarkManager';
import { hydrateReaderPreferences, useReaderStore, type ReaderUiState } from '../../stores/useReaderStore';
import { useReadWatchTracker } from '../../hooks/useReadWatchTracker';
import styles from './reader.module.css';

type Props = {
  productId: string;
};

function statusLabel(ui: ReaderUiState): string {
  switch (ui) {
    case 'LIFF_INIT':
      return 'กำลังเตรียม LIFF';
    case 'IDLE':
      return 'พร้อมอ่าน';
    case 'LOADING':
      return 'กำลังซิงก์ข้อมูล';
    case 'SUCCESS':
      return 'ซิงก์แล้ว';
    case 'ERROR':
      return 'มีปัญหา';
    default:
      return 'พร้อมอ่าน';
  }
}

function statusTone(ui: ReaderUiState): 'emerald' | 'gold' | 'danger' | 'neutral' {
  if (ui === 'ERROR') return 'danger';
  if (ui === 'LOADING' || ui === 'LIFF_INIT') return 'gold';
  if (ui === 'SUCCESS' || ui === 'IDLE') return 'emerald';
  return 'neutral';
}

function IconBack() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconBook() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  );
}

function IconList() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" strokeLinecap="round" />
    </svg>
  );
}

function IconShield() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 3 20 6v6c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V6l8-3Z" />
      <path d="m9 12 2 2 4-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function IconSettings() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" strokeLinecap="round" />
    </svg>
  );
}

function IconAlert() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" strokeLinecap="round" />
    </svg>
  );
}

function IconError() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 3 22 20H2L12 3Z" />
      <path d="M12 9v4M12 16h.01" strokeLinecap="round" />
    </svg>
  );
}

function ReaderInner({ productId }: Props) {
  const params = useSearchParams();
  const router = useRouter();
  const { capabilities } = useViewportEnvironment();
  const isWebEnvironment = capabilities !== null && !capabilities.isLiff;

  const uiState = useReaderStore((s) => s.uiState);
  const currentPage = useReaderStore((s) => s.currentPage);
  const totalPages = useReaderStore((s) => s.totalPages);
  const bookmarks = useReaderStore((s) => s.bookmarks);
  const error = useReaderStore((s) => s.error);

  const [tocOpen, setTocOpen] = useState(false);
  const [railOpen, setRailOpen] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const { trackPageDwell } = useReadWatchTracker({
    userId: null,
    productId,
    contentId: productId,
    contentType: 'READ',
  });

  const page = Number.parseInt(params.get('page') ?? '1', 10) || 1;
  const color = params.get('color') ?? 'var(--primary-color, #10b981)';
  const isVideo = params.get('type') === 'video';
  const offline = params.get('offline') === '1';
  const initialLessonId = params.get('lessonId') ?? undefined;
  const userIdHash = Array.from({ length: 16 }, (_, i) =>
    ((productId.charCodeAt(i % productId.length) * 31 + i * 17) & 0xff).toString(16).padStart(2, '0'),
  ).join('');

  useEffect(() => {
    try {
      hydrateReaderPreferences();
      useReaderStore.setCurrentPage(page);
      trackPageDwell(page);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'ไม่สามารถเตรียมเครื่องอ่านได้';
      setLocalError(message);
      useReaderStore.setAnnotationsError(message);
    }
  }, [page, trackPageDwell]);

  const jump = useCallback(
    (next: number) => {
      useReaderStore.setCurrentPage(next);
      trackPageDwell(next);
      router.replace(`/reader/${productId}?page=${next}`);
    },
    [productId, router, trackPageDwell],
  );

  const retry = useCallback(() => {
    setLocalError(null);
    useReaderStore.setAnnotationsLoading();
    try {
      hydrateReaderPreferences();
      useReaderStore.setCurrentPage(page);
      useReaderStore.setAnnotations([], useReaderStore.getState().highlights);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ';
      setLocalError(msg);
      useReaderStore.setAnnotationsError(msg);
    }
  }, [page]);

  const ui: ReaderUiState = localError ? 'ERROR' : uiState;
  const tone = statusTone(ui);
  const progressPct = totalPages > 0 ? Math.max(0, Math.min(100, Math.round((currentPage / totalPages) * 100))) : 0;
  const pageLabel = `${currentPage}${totalPages > 1 ? ` / ${totalPages}` : ''}`;
  const canPrev = currentPage > 1;
  const canNext = totalPages > 1 ? currentPage < totalPages : true;

  const quickPages: number[] = [];
  const maxQuick = Math.max(totalPages, currentPage, 1);
  const upper = Math.min(maxQuick, 8);
  for (let i = 1; i <= upper; i += 1) quickPages.push(i);
  if (currentPage > upper && !quickPages.includes(currentPage)) quickPages.push(currentPage);

  return (
    <main className={styles.page} data-ui-state={ui} style={{ ['--reader-accent' as string]: color }}>
      <a className={styles.skipLink} href="#reader-stage">ข้ามไปยังพื้นที่อ่าน</a>

      <header className={styles.topBar}>
        <div className={styles.topLeft}>
          <Link className={styles.backLink} href="/library">
            <IconBack />
            <span className="backLabel">กลับคลัง</span>
          </Link>
          <div className={styles.titleBlock}>
            <div className={styles.breadcrumb}>
              <Link href="/library">คลังของฉัน</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <span>Reader</span>
            </div>
            <div className={styles.titleRow}>
              <div className={styles.crest}><IconBook /></div>
              <div style={{ minWidth: 0 }}>
                <h1 className={styles.title}>เครื่องอ่านหนังสือ</h1>
                <p className={styles.titleMeta}>
                  {isVideo ? 'โหมดวิดีโอ/บทเรียน' : offline ? 'โหมดออฟไลน์' : 'โหมดอ่านแบบปกป้องสิทธิ์'} · รหัสสินค้า {productId}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.topRight}>
          <span className={`${styles.badge} ${tone === 'emerald' ? styles.badgeEmerald : tone === 'gold' ? styles.badgeGold : tone === 'danger' ? styles.badgeDanger : ''}`}>
            {statusLabel(ui)}
          </span>
          <span className={`${styles.badge} ${styles.badgeEmerald}`}>PROTECTED</span>
          <button
            type="button"
            className={styles.iconBtn}
            data-active={tocOpen}
            aria-pressed={tocOpen}
            aria-controls="reader-toc"
            onClick={() => setTocOpen((v) => !v)}
          >
            <IconList />
            <span className={styles.iconBtnLabel}>สารบัญ</span>
          </button>
          <button
            type="button"
            className={styles.iconBtn}
            data-active={railOpen}
            aria-pressed={railOpen}
            aria-controls="reader-rail"
            onClick={() => setRailOpen((v) => !v)}
          >
            <IconShield />
            <span className={styles.iconBtnLabel}>สิทธิ์/ลิงก์</span>
          </button>
          <button
            type="button"
            className={styles.iconBtn}
            aria-label="เปิดการตั้งค่าการอ่าน"
            onClick={() => useReaderStore.setShowControls(true)}
          >
            <IconSettings />
            <span className={styles.iconBtnLabel}>ตั้งค่า</span>
          </button>
        </div>
      </header>

      <div className={styles.progressStrip} aria-label="ความคืบหน้าการอ่าน">
        <span className={styles.progressMeta}>หน้า {pageLabel}</span>
        <div className={styles.progressTrack} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progressPct} aria-label="เปอร์เซ็นต์ความคืบหน้า">
          <div className={styles.progressFill} style={{ width: `${progressPct}%` }} />
        </div>
        <span className={styles.progressPct}>{progressPct}%</span>
      </div>
      <div className={styles.workspace}>
        <aside id="reader-toc" className={`${styles.panel} ${styles.drawer}`} data-open={tocOpen} aria-label="สารบัญและบุ๊กมาร์ก">
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle}>สารบัญและหน้าที่บันทึก</h2>
              <p className={styles.panelSub}>ข้ามไปหน้าที่ต้องการ หรือกลับไปจุดที่คั่นไว้</p>
            </div>
            <button type="button" className={`${styles.iconBtn} ${styles.drawerClose}`} onClick={() => setTocOpen(false)} aria-label="ปิดสารบัญ">
              ปิด
            </button>
          </div>
          <div className={styles.panelBody}>
            <p className={styles.railLabel}>ไปยังหน้า</p>
            {quickPages.length > 0 ? (
              <ul className={styles.tocList}>
                {quickPages.map((p) => (
                  <li key={p}>
                    <button
                      type="button"
                      className={styles.tocItem}
                      data-active={p === currentPage}
                      onClick={() => jump(p)}
                      aria-label={`ไปหน้า ${p}`}
                      aria-current={p === currentPage ? 'page' : undefined}
                    >
                      <span className={styles.tocDot} aria-hidden="true" />
                      <span>หน้า {p}</span>
                      <span className={styles.tocPage}>{p === currentPage ? 'กำลังอ่าน' : ''}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.emptyNote}>ยังไม่มีข้อมูลจำนวนหน้า ระบบจะแสดงตำแหน่งเมื่อโหลดเนื้อหาแล้ว</p>
            )}

            <div style={{ marginTop: 14 }}>
              <p className={styles.railLabel}>บุ๊กมาร์ก</p>
              {bookmarks.length === 0 ? (
                <p className={styles.emptyNote}>ยังไม่มีที่คั่นหน้า แตะไอคอนคั่นในแถบควบคุมเพื่อบันทึกหน้าปัจจุบัน</p>
              ) : (
                <ul className={styles.tocList}>
                  {bookmarks
                    .slice()
                    .sort((a, b) => a.pageNumber - b.pageNumber)
                    .map((b) => (
                      <li key={`${b.id}-${b.pageNumber}`}>
                        <button type="button" className={styles.tocItem} data-active={b.pageNumber === currentPage} onClick={() => jump(b.pageNumber)}>
                          <span className={styles.tocDot} aria-hidden="true" />
                          <span>หน้า {b.pageNumber}</span>
                          <span className={styles.tocPage}>บุ๊กมาร์ก</span>
                        </button>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </div>
        </aside>

        <section className={styles.stageCol} aria-label="พื้นที่อ่านเนื้อหา">
          <div className={styles.stageCard} id="reader-stage">
            <div className={styles.stageHeader}>
              <div className={styles.stageHeaderLeft}>
                <span className={`${styles.badge} ${styles.badgeGold}`}>{isVideo ? 'COURSE / VIDEO' : 'EBOOK / DIGITAL'}</span>
                <span className={styles.stageLabel}>พื้นที่เรนเดอร์แบบปกป้องสิทธิ์</span>
              </div>
              <span className={styles.stageHint}>แตะกลางจอเพื่อแสดงแถบควบคุม · ซ้าย/ขวาเพื่อเปลี่ยนหน้า</span>
            </div>

            <div className={styles.canvasWrap}>
              <div className={styles.canvasInner}>
                {ui === 'LIFF_INIT' || ui === 'LOADING' ? (
                  <div className={styles.statePanel} role="status" aria-live="polite">
                    <div className={styles.stateIcon} data-tone="gold"><IconAlert /></div>
                    <h2 className={styles.stateTitle}>{ui === 'LIFF_INIT' ? 'กำลังเตรียมเครื่องอ่าน' : 'กำลังโหลดเนื้อหา'}</h2>
                    <p className={styles.stateText}>
                      ระบบกำลังตรวจสอบสิทธิ์และเตรียมเซสชันการอ่านอย่างปลอดภัย กรุณารอสักครู่
                    </p>
                    <div className={styles.skeleton} />
                    <div className={`${styles.skeleton} ${styles.skeletonTall}`} />
                    <div className={styles.skeleton} style={{ maxWidth: 420 }} />
                  </div>
                ) : ui === 'ERROR' ? (
                  <div className={styles.statePanel} role="alert">
                    <div className={styles.stateIcon} data-tone="error"><IconError /></div>
                    <h2 className={styles.stateTitle}>ไม่สามารถเปิดเนื้อหานี้ได้</h2>
                    <p className={styles.stateText}>
                      อาจเกิดจากเซสชันหมดอายุ สิทธิ์ยังไม่ปลดล็อก หรือเนื้อหาถูกระงับชั่วคราว กรุณาลองใหม่หรือตรวจสอบสถานะคำสั่งซื้อ
                    </p>
                    {(error || localError) ? (
                      <p className={styles.stateText} style={{ fontSize: 11 }}>
                        รายละเอียด: <span className={styles.mono}>{localError || error}</span>
                      </p>
                    ) : null}
                    <div className={styles.stateActions}>
                      <button type="button" className={`${styles.navBtn} ${styles.navBtnPrimary}`} onClick={retry}>ลองอีกครั้ง</button>
                      <Link className={styles.navBtn} href="/checkout/status">ตรวจสอบสถานะคำสั่งซื้อ</Link>
                      <Link className={styles.navBtn} href="/library">กลับคลัง</Link>
                    </div>
                  </div>
                ) : (
                  <>
                    {!isVideo && !offline && isWebEnvironment && (
                      <ReaderKeyboardHandler productId={productId} totalPages={totalPages || 1} />
                    )}
                    {isVideo ? (
                      <UniversalViewportRouter
                        productId={productId}
                        contentType="COURSE_VIDEO"
                        initialPage={page}
                        initialLessonId={initialLessonId}
                        tenantColor={color}
                      />
                    ) : offline ? (
                      <OfflineCanvasReader
                        productId={productId}
                        initialPage={page}
                        watermarkText={`Offline | ${userIdHash}`}
                      />
                    ) : (
                      <ReaderGestureMapper productId={productId} totalPages={totalPages || 1}>
                        <CanvasReaderEngine productId={productId} userIdHash={userIdHash} />
                      </ReaderGestureMapper>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className={styles.controlsPanel} aria-label="ตัวควบคุมการอ่าน">
              <div className={styles.controlsGrid}>
                <div className={styles.controlActions}>
                  <button type="button" className={styles.navBtn} onClick={() => jump(Math.max(1, currentPage - 1))} disabled={!canPrev} aria-label="หน้าก่อนหน้า">
                    หน้าก่อนหน้า
                  </button>
                  <span className={styles.pageIndicator} aria-live="polite">หน้า {pageLabel}</span>
                  <button type="button" className={`${styles.navBtn} ${styles.navBtnPrimary}`} onClick={() => jump(currentPage + 1)} disabled={!canNext} aria-label="หน้าถัดไป">
                    หน้าถัดไป
                  </button>
                </div>
              </div>

              <div className={styles.bookmarkBlock}>
                <BookmarkManager
                  productId={productId}
                  isLoading={ui === 'LOADING'}
                  onJumpToPage={jump}
                  onRemoveBookmark={(p) => useReaderStore.removeBookmarkLocal(p)}
                />
              </div>
            </div>
          </div>
        </section>
        <aside id="reader-rail" className={`${styles.panel} ${styles.drawer} ${styles.railDrawer}`} data-open={railOpen} aria-label="สิทธิ์การเข้าถึงและการช่วยเหลือ">
          <div className={styles.panelHeader}>
            <div>
              <h2 className={styles.panelTitle}>สิทธิ์และการเชื่อมต่อ</h2>
              <p className={styles.panelSub}>ตรวจสอบสถานะ อ่านข้ามอุปกรณ์ หรือขอความช่วยเหลือ</p>
            </div>
            <button type="button" className={`${styles.iconBtn} ${styles.drawerClose}`} onClick={() => setRailOpen(false)} aria-label="ปิดแผงสิทธิ์">
              ปิด
            </button>
          </div>

          <div className={styles.railSection}>
            <span className={styles.railLabel}>สถานะการอ่าน</span>
            <dl className={styles.kvList}>
              <div className={styles.kvRow}>
                <dt>สถานะหน้า</dt>
                <dd>{statusLabel(ui)}</dd>
              </div>
              <div className={styles.kvRow}>
                <dt>ตำแหน่งล่าสุด</dt>
                <dd className={styles.mono}>หน้า {currentPage}</dd>
              </div>
              <div className={styles.kvRow}>
                <dt>ประเภทเนื้อหา</dt>
                <dd>{isVideo ? 'วิดีโอ/คอร์ส' : 'อีบุ๊ก/เอกสาร'}</dd>
              </div>
              <div className={styles.kvRow}>
                <dt>โหมด</dt>
                <dd>{offline ? 'ออฟไลน์' : 'ออนไลน์'}</dd>
              </div>
            </dl>
          </div>

          <div className={styles.railSection}>
            <span className={styles.railLabel}>เชื่อมต่อข้ามอุปกรณ์</span>
            <div className={styles.handoffRow}>
              <CrossDeviceHandoff
                productId={productId}
                contentType="EBOOK_PAGE"
                contentId={productId}
                deviceType="LINE_LIFF_MOBILE"
                position={{ pageNumber: currentPage }}
                onJump={(pos) => {
                  if (pos.pageNumber !== undefined) jump(pos.pageNumber);
                }}
                enableScan
              />
              {isWebEnvironment && <HandshakeQrButton productId={productId} />}
            </div>
            <p className={styles.panelSub} style={{ marginTop: 10 }}>
              สแกนหรือสร้าง QR เพื่ออ่านต่อบนอุปกรณ์อื่นโดยใช้ตำแหน่งล่าสุด
            </p>
          </div>

          <div className={styles.railSection}>
            <span className={styles.railLabel}>การดำเนินการ</span>
            <div className={styles.linkList}>
              <Link className={styles.actionLink} href={`/preview/${productId}`}>
                <span>ดูตัวอย่างสินค้า</span>
                <span className={styles.actionLinkArrow} aria-hidden="true">→</span>
              </Link>
              <Link className={styles.actionLink} href={`/reader/${productId}/social?page=${currentPage}`}>
                <span>Social Notes</span>
                <span className={styles.actionLinkArrow} aria-hidden="true">→</span>
              </Link>
              <Link className={styles.actionLink} href={`/ai-chat/${productId}?page=${currentPage}`}>
                <span>AI ผู้ช่วย</span>
                <span className={styles.actionLinkArrow} aria-hidden="true">→</span>
              </Link>
              <Link className={styles.actionLink} href="/share">
                <span>แชร์ลิงก์</span>
                <span className={styles.actionLinkArrow} aria-hidden="true">→</span>
              </Link>
              <Link className={styles.actionLink} href="/checkout/status">
                <span>ตรวจสอบสถานะคำสั่งซื้อ</span>
                <span className={styles.actionLinkArrow} aria-hidden="true">→</span>
              </Link>
              <Link className={styles.actionLink} href="/dispute">
                <span>แจ้งปัญหา/โต้แย้ง</span>
                <span className={styles.actionLinkArrow} aria-hidden="true">→</span>
              </Link>
              <Link className={styles.actionLink} href="/support">
                <span>ติดต่อทีมช่วยเหลือ</span>
                <span className={styles.actionLinkArrow} aria-hidden="true">→</span>
              </Link>
              <Link className={styles.actionLink} href="/consent">
                <span>นโยบายความเป็นส่วนตัว</span>
                <span className={styles.actionLinkArrow} aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </aside>
      </div>
      <div className={styles.footerNote}>
        <div className={styles.footerCard}>
          <p className={styles.footerText}>
            หากพบไฟล์เสีย สิทธิ์เข้าใช้งานไม่ถูกต้อง หรือเนื้อหาไม่ตรง สามารถแจ้งทีมสนับสนุนได้ทันที ระบบจะอ้างอิงสถานะสิทธิ์จากเซิร์ฟเวอร์เท่านั้น
          </p>
          <div className={styles.footerLinks}>
            <Link href="/library">คลังของฉัน</Link>
            <Link href="/checkout/status">สถานะคำสั่งซื้อ</Link>
            <Link href="/support">ช่วยเหลือ</Link>
            <Link href="/dispute">โต้แย้ง/แจ้งปัญหา</Link>
          </div>
        </div>
      </div>

      <nav className={styles.mobileStrip} aria-label="แถบควบคุมอ่านบนมือถือ">
        <button type="button" className={styles.mobileStripBtn} data-active={tocOpen} onClick={() => setTocOpen((v) => !v)} aria-pressed={tocOpen} aria-label="สารบัญ">
          <IconList />
          <span>สารบัญ</span>
        </button>
        <button type="button" className={styles.mobileStripBtn} onClick={() => jump(Math.max(1, currentPage - 1))} aria-label="หน้าก่อนหน้า">
          <IconBack />
          <span>ก่อนหน้า</span>
        </button>
        <button type="button" className={styles.mobileStripBtn} onClick={() => useReaderStore.setShowControls(true)} aria-label="ตั้งค่าการอ่าน">
          <IconSettings />
          <span>ตั้งค่า</span>
        </button>
        <Link className={styles.mobileStripBtn} href="/library" aria-label="กลับคลัง">
          <IconBook />
          <span>คลัง</span>
        </Link>
      </nav>

      <ReaderControlBar
        productId={productId}
        bookTitle={productId}
        onBack={() => router.back()}
        onToggleBookmark={() => {
          if (bookmarks.some((b) => b.pageNumber === currentPage)) {
            useReaderStore.removeBookmarkLocal(currentPage);
          } else {
            useReaderStore.addBookmarkLocal({ id: `${productId}:${currentPage}`, pageNumber: currentPage });
          }
        }}
      />
      <span className={styles.srOnly} data-total-pages={totalPages}>หน้าทั้งหมด {totalPages}</span>
    </main>
  );
}

export function ReaderPageClient({ productId }: Props) {
  return <ReaderInner productId={productId} />;
}

export default ReaderPageClient;
