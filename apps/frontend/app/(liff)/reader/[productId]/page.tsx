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
      className="min-h-screen"
      style={{ '--reader-bg': 'var(--background)', '--primary-color': color } as React.CSSProperties}
      data-ui-state={ui}
    >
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
      <span className="sr-only">{totalPages}</span>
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
