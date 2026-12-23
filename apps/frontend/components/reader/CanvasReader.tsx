'use client';
/**
 * Phase 000 — Memory-safe Canvas reader (<30MB): window [N-1,N,N+1], GC N-2, forensic watermark.
 * States: LIFF_INIT -> IDLE -> LOADING -> SUCCESS / ERROR (retry).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { readerWindowPages } from '@repo/shared';
import { useReaderStore } from '../../stores/useReaderStore';
import { useViewportKeepAlive } from '../keep-alive/useKeepAlive';
import { releaseBlobUrls } from '../../lib/keep-alive/keep-alive-client';
import { ForensicWatermark } from './watermark/ForensicWatermark';

type UiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

interface ChunkWire {
  vectorSvgContent: string;
  forensicWatermark?: { watermarkText: string; userIdHash: string };
}

export default function CanvasReader({ productId, userIdHash }: { productId: string; userIdHash: string }) {
  const [page, setPage] = useState(1);
  // Atomic Phase 059: adopt store-driven navigation (gesture mapper /
  // slider / keyboard) as the single paging bus; local buttons write back.
  const storePage = useReaderStore((s) => s.currentPage);
  useEffect(() => {
    if (storePage !== pageRef.current) setPage(storePage);
  }, [storePage]);
  const turnTo = useCallback((next: number) => {
    setPage(next);
    try {
      useReaderStore.setCurrentPageExact(next);
    } catch {
      // store sync is best-effort; canvas already turned
    }
  }, []);
  const [ui, setUi] = useState<UiState>('IDLE');
  const [error, setError] = useState<string | null>(null);
  const [watermark, setWatermark] = useState<{ watermarkText: string; userIdHash: string } | null>(null);
  const cache = useRef(new Map<number, string>());
  const blobUrls = useRef(new Map<number, string>());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pageRef = useRef(page);
  pageRef.current = page;

  // Phase 031 Task 5: viewport keep-alive (page + scroll survive LINE chat
  // switches; blob/canvas RAM released on hidden, reloaded by sliding window).
  const keepAlive = useViewportKeepAlive({
    viewportType: 'EBOOK_READER',
    resourceId: productId,
    snapshot: () => ({
      productId,
      currentPage: pageRef.current,
      scrollOffsetTop: typeof window !== 'undefined' ? window.scrollY : 0,
      zoomScale: 1,
    }),
    rehydrate: (s) => {
      if (s.currentPage !== pageRef.current) {
        setPage(s.currentPage);
        try {
          useReaderStore.setCurrentPageExact(s.currentPage);
        } catch {
          // store sync best-effort
        }
      }
      if (s.scrollOffsetTop > 0 && typeof window !== 'undefined') window.scrollTo(0, s.scrollOffsetTop);
    },
    release: () => {
      releaseBlobUrls(blobUrls.current);
      const canvas = canvasRef.current;
      canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    },
  });

  const drawPage = useCallback((pageNumber: number, svg: string, isActive: () => boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // One blob URL per window page: kept for N-1/N/N+1, revoked on eviction.
    let url = blobUrls.current.get(pageNumber);
    if (!url) {
      url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
      blobUrls.current.set(pageNumber, url);
    }
    const img = new Image();
    img.onload = () => {
      // Staleness guard: never paint a page the reader already left.
      if (!isActive() || pageRef.current !== pageNumber) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    };
    img.onerror = () => {
      if (blobUrls.current.get(pageNumber) === url) {
        URL.revokeObjectURL(url);
        blobUrls.current.delete(pageNumber);
      }
    };
    img.src = url;
  }, []);

  const loadSlidingWindow = useCallback(
    async (currentPage: number, isActive: () => boolean = () => true) => {
      setUi('LOADING');
      setError(null);
      setWatermark(null);
      try {
        const targets = readerWindowPages(currentPage);
        const next = new Map<number, string>();
        for (const p of targets) {
          if (cache.current.has(p)) {
            next.set(p, cache.current.get(p)!);
            continue;
          }
          const res = await fetch(`/api/reader/chunk?productId=${productId}&page=${p}`);
          if (!res.ok) throw new Error(`chunk ${p}: ${res.status}`);
          const data = (await res.json()) as ChunkWire;
          next.set(p, data.vectorSvgContent as string);
          // Phase 040: entitled payloads carry the dynamic forensic watermark
          // (v1 route); legacy edge payloads omit it and keep the data-attr div.
          if (
            p === currentPage &&
            isActive() &&
            pageRef.current === currentPage &&
            data.forensicWatermark?.watermarkText &&
            data.forensicWatermark?.userIdHash
          ) {
            setWatermark({
              watermarkText: data.forensicWatermark.watermarkText,
              userIdHash: data.forensicWatermark.userIdHash,
            });
          }
        }
        // Staleness guard: superseded/older fetches must not overwrite the
        // cache or UI of the page the reader is currently showing.
        if (!isActive() || pageRef.current !== currentPage) return;
        // GC N-2: revoke blob URL + clear canvas (RAM < 30MB)
        for (const [p, url] of blobUrls.current) {
          if (!next.has(p)) {
            URL.revokeObjectURL(url);
            blobUrls.current.delete(p);
          }
        }
        cache.current = next;
        const currentSvg = next.get(currentPage);
        if (currentSvg) drawPage(currentPage, currentSvg, isActive);
        setUi('SUCCESS');
      } catch (e) {
        if (!isActive() || pageRef.current !== currentPage) return;
        setError(e instanceof Error ? e.message : 'load failed');
        setUi('ERROR');
      }
    },
    [productId, drawPage],
  );

  useEffect(() => {
    let active = true;
    void loadSlidingWindow(page, () => active);
    return () => {
      active = false;
    };
  }, [page, loadSlidingWindow]);

  // Unmount sweep: release every window blob URL + cached SVG (RAM < 30MB).
  useEffect(
    () => () => {
      releaseBlobUrls(blobUrls.current);
      cache.current.clear();
    },
    [],
  );

  return (
    <div>
      {keepAlive.status === 'HYDRATING' && <div aria-busy>Skeleton restoring page…</div>}
      {keepAlive.status === 'ERROR_FALLBACK' && <div role="status">กู้คืนหน้าจอล่าสุดสำเร็จ</div>}
      {ui === 'LOADING' && <div aria-busy>Skeleton loading page {page}…</div>}
      {ui === 'ERROR' && (
        <div role="alert">
          {error} <button onClick={() => void loadSlidingWindow(page)}>Retry</button>
        </div>
      )}
      <div className="relative">
        {/* Atomic Phase 066 Task 7: theme filter rides the --canvas-filter
            CSS var (ThemeProvider-owned) — GPU-composited, no canvas
            re-render loop, RAM-neutral (<30MB). */}
        <canvas ref={canvasRef} width={390} height={844} aria-label={`ebook page ${page}`} style={{ filter: 'var(--canvas-filter, none)' }} />
        {watermark && (
          <ForensicWatermark watermarkText={watermark.watermarkText} userIdHash={watermark.userIdHash} />
        )}
      </div>
      <div
        aria-hidden
        style={{ pointerEvents: 'none' }}
        data-watermark={userIdHash}
      />
      <nav>
        <button disabled={page <= 1} onClick={() => turnTo(Math.max(1, page - 1))}>Prev</button>
        <span>{page}</span>
        <button onClick={() => turnTo(page + 1)}>Next</button>
      </nav>
    </div>
  );
}
