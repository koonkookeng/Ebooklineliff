// SSOT Phase 041 §6 — LIFF reader route with immersive controls (RAM < 30MB)
// Canonical: apps/frontend/app/(liff)/reader/[productId]/page.tsx
'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CanvasReaderEngine } from '../../../../components/reader/CanvasReaderEngine';
import { OfflineCanvasReader } from '../../../../components/reader/OfflineCanvasReader';
import { ReaderGestureMapper } from '../../../../components/reader/ReaderGestureMapper';
import { ReaderKeyboardHandler } from '../../../../components/reader/ReaderKeyboardHandler';
import { CrossDeviceHandoff } from '../../../../components/sync/CrossDeviceHandoff';
import { HandshakeQrButton } from '../../../../components/sync/HandshakeQrButton';
import { UniversalViewportRouter } from '../../../../components/viewport/UniversalViewportRouter';
import { useViewportEnvironment } from '../../../../hooks/useViewportEnvironment';
import { ReaderControlBar } from '../../../../components/reader/ReaderControlBar';
import { BookmarkManager } from '../../../../components/reader/BookmarkManager';
import { hydrateReaderPreferences, useReaderStore, type ReaderUiState } from '../../../../stores/useReaderStore';
import { useReadWatchTracker } from '../../../../hooks/useReadWatchTracker';
import { Skeleton } from '../../../../components/ui';
import Link from 'next/link';
import styles from '../../../../components/learning/learning.module.css';

function LiffReaderInner({ productId }: { productId: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const { capabilities } = useViewportEnvironment();
  // Single canonical /reader/[productId] route serves LIFF and Web: Web gets
  // keyboard shortcuts + desktop QR handoff issuer once the viewport is known.
  const isWebEnvironment = capabilities !== null && !capabilities.isLiff;
  const [ui, setUi] = useState<ReaderUiState>('LIFF_INIT');
  const currentPage = useReaderStore((s) => s.currentPage);
  const totalPages = useReaderStore((s) => s.totalPages);
  const bookmarks = useReaderStore((s) => s.bookmarks);
  const { trackPageDwell } = useReadWatchTracker({
    userId: null,
    productId,
    contentId: productId,
    contentType: 'READ',
  });
  const page = Number.parseInt(params.get('page') ?? '1', 10) || 1;
  const color = params.get('color') ?? '#059669';
  const isVideo = params.get('type') === 'video';
  const offline = params.get('offline') === '1';
  const initialLessonId = params.get('lessonId') ?? undefined;
  // Display-only forensic reference; the authoritative hash is server-stamped
  // on every chunk response by the reader service.
  const userIdHash = Array.from({ length: 16 }, (_, i) =>
    ((productId.charCodeAt(i % productId.length) * 31 + i * 17) & 0xff).toString(16).padStart(2, '0'),
  ).join('');

  useEffect(() => {
    // Restores theme / bookmarks from the local vault before the canvas mounts
    // so the first paint never flashes the wrong reader background.
    hydrateReaderPreferences();
    useReaderStore.setCurrentPage(page);
    trackPageDwell(page);
    setUi('IDLE');
  }, [page, trackPageDwell]);

  const jump = useCallback(
    (next: number) => {
      useReaderStore.setCurrentPage(next);
      router.replace(`/reader/${productId}?page=${next}`);
    },
    [productId, router],
  );

  return (
    <main
      className={styles.page}
      style={{ '--reader-bg': 'var(--background)', '--primary-color': color, minHeight: '100dvh' } as React.CSSProperties}
      data-ui-state={ui}
    >
      <div className={styles.shellWide} style={{ paddingBottom: 8 }}>
        <div className={styles.topBar} style={{ marginBottom: 10 }}>
          <div>
            <div className={styles.breadcrumb}>
              <Link href="/library">คลังของฉัน</Link>
              <span className={styles.breadcrumbSep}>/</span>
              <span>Reader</span>
            </div>
            <div className={styles.titleRow}>
              <div className={styles.crest} aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
              </div>
              <div>
                <h1 className={styles.title} style={{ fontSize: 20 }}>เครื่องอ่านหนังสือ</h1>
                <p className={styles.subtitle}>โหมดอ่านแบบปกป้องสิทธิ์ พร้อมซิงก์ตำแหน่งล่าสุด</p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            <span className={`${styles.badge} ${styles.badgeEmerald}`}>PROTECTED</span>
            <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} href={`/reader/${productId}/social?page=${currentPage}`}>Social Notes</Link>
            <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} href={`/ai-chat/${productId}?page=${currentPage}`}>AI ผู้ช่วย</Link>
          </div>
        </div>
      </div>
      <div style={{ maxWidth: 1440, margin: '0 auto', padding: '0 16px 24px' }}>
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
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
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
      <BookmarkManager
        productId={productId}
        isLoading={ui === 'LOADING'}
        onJumpToPage={jump}
        onRemoveBookmark={(p) => useReaderStore.removeBookmarkLocal(p)}
      />
      <div className={styles.panel} style={{ marginTop: 16 }}>
        <div className={styles.panelPad} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
          <p className={styles.muted} style={{ margin: 0, fontSize: 12, lineHeight: 1.7 }}>
            หากพบปัญหาไฟล์เสีย สิทธิ์เข้าใช้งาน หรือเนื้อหาไม่ตรง สามารถติดต่อทีมสนับสนุนได้ทันที
          </p>
          <div className={styles.linkRow} style={{ marginTop: 0 }}>
            <Link className={styles.navLink} href="/share">แชร์</Link>
            <Link className={styles.navLink} href="/checkout/status">สถานะคำสั่งซื้อ</Link>
            <Link className={styles.navLink} href="/dispute">โต้แย้ง/แจ้งปัญหา</Link>
            <Link className={styles.navLink} href="/support">ช่วยเหลือ</Link>
            <Link className={styles.navLink} href="/consent">ความเป็นส่วนตัว</Link>
          </div>
        </div>
      </div>
      <span className="sr-only">{totalPages}</span>
      </div>
    </main>
  );
}

export default function LiffReaderPage({ params }: { params: Promise<{ productId: string }> }) {
  return (
    <Suspense
      fallback={
        <main className="p-4" aria-busy="true">
          <Skeleton variant="card" count={2} />
        </main>
      }
    >
      <LiffReaderParams params={params} />
    </Suspense>
  );
}

function LiffReaderParams({ params }: { params: Promise<{ productId: string }> }) {
  const [productId, setProductId] = useState('');
  useEffect(() => {
    void params.then((p) => setProductId(p.productId));
  }, [params]);
  if (!productId) {
    return (
      <main className="p-4" aria-busy="true">
        <Skeleton variant="card" count={2} />
      </main>
    );
  }
  return <LiffReaderInner productId={productId} />;
}
