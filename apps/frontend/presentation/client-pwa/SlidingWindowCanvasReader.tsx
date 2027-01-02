'use client';

// SSOT Phase 168 — Sliding Window Canvas Reader (N-1, N, N+1 + Watermark + Offline Preview)
// Canonical: apps/frontend/presentation/client-pwa/SlidingWindowCanvasReader.tsx
// - At most three canvases exist at once: one visible host canvas for page N
//   and up to two offscreen canvases for the N-1 / N+1 neighbours.
// - On slide, out-of-window entries (including the previous host page that was
//   pre-rendered offscreen) revoke their Blob URL and zero both canvas
//   dimensions before being dropped from the window map.
// - Watermark is drawn directly into each canvas (masked user/email + trace/time).

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  getPreviewPage,
  savePreviewPage,
} from '../../infrastructure/client-pwa/idb-client';
import styles from './client-pwa.module.css';

export interface SlidingWindowCanvasReaderProps {
  tenantId: string;
  productId: string;
  totalPages: number;
  previewLimit: number;
  pageUrls?: Record<number, string>;
  userId?: string;
  email?: string;
  traceId?: string;
  onPageChange?: (page: number) => void;
}

interface WindowEntry {
  page: number;
  canvas: HTMLCanvasElement;
  blobUrl: string | null;
}

interface LoadedSource {
  image: CanvasImageSource | null;
  blobUrl: string | null;
  releaseImage: () => void;
}

const PAGE_WIDTH = 720;
const PAGE_HEIGHT = 1024;
const EMPTY_PAGE_URLS: Record<number, string> = {};

function maskEmail(email?: string): string {
  if (!email) return 'u***@***';
  const [name, domain] = email.split('@');
  const maskedName = name ? `${name[0]}***` : '***';
  return `${maskedName}@${domain ?? '***'}`;
}

function maskUserId(userId?: string): string {
  if (!userId) return 'user-***';
  if (userId.length <= 4) return `${userId[0]}***`;
  return `${userId.slice(0, 2)}***${userId.slice(-2)}`;
}

function drawWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  userId: string,
  email: string,
  trace: string,
) {
  ctx.save();
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = '#0b1220';
  ctx.font = '600 16px sans-serif';
  ctx.translate(width / 2, height / 2);
  ctx.rotate(-Math.PI / 6);
  const label = `${maskUserId(userId)} · ${maskEmail(email)} · ${trace}`;
  for (let y = -height; y < height; y += 120) {
    for (let x = -width; x < width; x += 320) {
      ctx.fillText(label, x, y);
    }
  }
  ctx.restore();
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image decode failed'));
    img.src = src;
  });
}

function releaseUrl(url: string | null): void {
  if (!url) return;
  try {
    URL.revokeObjectURL(url);
  } catch {
    // ignore
  }
}

export function SlidingWindowCanvasReader({
  tenantId,
  productId,
  totalPages,
  previewLimit,
  pageUrls = EMPTY_PAGE_URLS,
  userId,
  email,
  traceId,
  onPageChange,
}: SlidingWindowCanvasReaderProps) {
  const [currentPage, setCurrentPage] = useState(1);
  const windowRef = useRef<Map<number, WindowEntry>>(new Map());
  const activeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const hostBlobUrlRef = useRef<string | null>(null);
  const renderSeqRef = useRef(0);
  const fallbackTraceRef = useRef<string>(`tr-${Date.now().toString(36)}`);
  const pageUrlsRef = useRef(pageUrls);
  const onPageChangeRef = useRef(onPageChange);
  pageUrlsRef.current = pageUrls;
  onPageChangeRef.current = onPageChange;
  const traceValue = traceId ?? fallbackTraceRef.current;

  const releaseEntry = useCallback((entry: WindowEntry) => {
    releaseUrl(entry.blobUrl);
    entry.canvas.width = 0;
    entry.canvas.height = 0;
  }, []);

  /**
   * Keep only the pre-rendered N-1 / N+1 neighbours. Page N itself lives on the
   * visible host canvas, so any cached offscreen copy of it is released too.
   */
  const cleanupOutsideWindow = useCallback(
    (center: number) => {
      const keep = new Set([center - 1, center + 1]);
      for (const [page, entry] of windowRef.current.entries()) {
        if (!keep.has(page)) {
          releaseEntry(entry);
          windowRef.current.delete(page);
        }
      }
    },
    [releaseEntry],
  );

  const maxPage = Math.max(1, Math.min(totalPages, Math.max(1, previewLimit)));

  const loadSource = useCallback(
    async (pageNo: number): Promise<LoadedSource> => {
      const key = `${tenantId}:${productId}:p${pageNo}`;
      let blob: Blob | null = null;
      try {
        blob = await getPreviewPage(key);
      } catch {
        blob = null;
      }

      const sourceUrl = pageUrlsRef.current[pageNo];
      // Offline preview cache: only pages 1..previewLimit are persisted for 24h.
      if (!blob && sourceUrl && pageNo <= previewLimit) {
        try {
          const resp = await fetch(sourceUrl);
          if (resp.ok) {
            blob = await resp.blob();
            void savePreviewPage(key, blob, 86_400_000).catch(() => undefined);
          }
        } catch {
          // offline / network error: render whatever is available
        }
      }

      if (blob) {
        const blobUrl = URL.createObjectURL(blob);
        if (typeof createImageBitmap === 'function') {
          try {
            const bitmap = await createImageBitmap(blob);
            return {
              image: bitmap,
              blobUrl,
              releaseImage: () => {
                try {
                  bitmap.close();
                } catch {
                  // ignore
                }
              },
            };
          } catch {
            // fall through to <img> decode using the same Blob URL
          }
        }
        try {
          const img = await loadImageElement(blobUrl);
          return { image: img, blobUrl, releaseImage: () => undefined };
        } catch {
          releaseUrl(blobUrl);
          // fall through to direct URL source if a cached blob was undecodable
        }
      }

      if (sourceUrl) {
        try {
          const img = await loadImageElement(sourceUrl);
          return { image: img, blobUrl: null, releaseImage: () => undefined };
        } catch {
          // no image available: keep blank page + watermark
        }
      }
      return { image: null, blobUrl: null, releaseImage: () => undefined };
    },
    [tenantId, productId, previewLimit],
  );

  const paintCanvas = useCallback(
    (
      canvas: HTMLCanvasElement,
      pageNo: number,
      image: CanvasImageSource | null,
    ): void => {
      canvas.width = PAGE_WIDTH;
      canvas.height = PAGE_HEIGHT;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (image) {
        try {
          ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        } catch {
          // keep blank page rather than failing the reader
        }
      }
      drawWatermark(
        ctx,
        canvas.width,
        canvas.height,
        userId ?? '',
        email ?? '',
        `${traceValue}/${new Date().toISOString()}`,
      );
      void pageNo;
    },
    [userId, email, traceValue],
  );

  useEffect(() => {
    if (currentPage > maxPage) setCurrentPage(maxPage);
  }, [currentPage, maxPage]);

  useEffect(() => {
    const seq = ++renderSeqRef.current;
    let cancelled = false;
    const isStale = () => cancelled || seq !== renderSeqRef.current;

    cleanupOutsideWindow(currentPage);
    const host = activeCanvasRef.current;
    if (host) {
      host.width = PAGE_WIDTH;
      host.height = PAGE_HEIGHT;
      const ctx = host.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);
      }
    }

    const neighbours = [currentPage - 1, currentPage + 1].filter(
      (p) => p >= 1 && p <= maxPage,
    );

    (async () => {
      // Current page is rendered directly into the single visible host canvas.
      const currentSource = await loadSource(currentPage);
      if (isStale()) {
        currentSource.releaseImage();
        releaseUrl(currentSource.blobUrl);
        return;
      }
      releaseUrl(hostBlobUrlRef.current);
      hostBlobUrlRef.current = currentSource.blobUrl;
      if (host) {
        paintCanvas(host, currentPage, currentSource.image);
      }
      currentSource.releaseImage();

      // N-1 / N+1 are pre-rendered into at most two offscreen canvases.
      for (const p of neighbours) {
        if (isStale()) return;
        if (windowRef.current.has(p)) continue;
        const source = await loadSource(p);
        if (isStale()) {
          source.releaseImage();
          releaseUrl(source.blobUrl);
          return;
        }
        const canvas = document.createElement('canvas');
        paintCanvas(canvas, p, source.image);
        source.releaseImage();
        windowRef.current.set(p, {
          page: p,
          canvas,
          blobUrl: source.blobUrl,
        });
      }
    })();

    onPageChangeRef.current?.(currentPage);

    return () => {
      cancelled = true;
    };
  }, [
    currentPage,
    maxPage,
    cleanupOutsideWindow,
    loadSource,
    paintCanvas,
  ]);

  useEffect(() => {
    const map = windowRef.current;
    return () => {
      renderSeqRef.current += 1;
      for (const entry of map.values()) {
        releaseEntry(entry);
      }
      map.clear();
      releaseUrl(hostBlobUrlRef.current);
      hostBlobUrlRef.current = null;
      const host = activeCanvasRef.current;
      if (host) {
        host.width = 0;
        host.height = 0;
      }
    };
  }, [releaseEntry]);

  return (
    <div className={styles.readerWrap} data-sliding-window-reader="true" data-window-size="3">
      <canvas
        ref={activeCanvasRef}
        className={styles.readerCanvas}
        width={PAGE_WIDTH}
        height={PAGE_HEIGHT}
        aria-label={`หน้า ${currentPage}`}
      />
      <div className={styles.readerControls}>
        <button
          type="button"
          className={styles.readerBtn}
          disabled={currentPage <= 1}
          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
        >
          ก่อนหน้า
        </button>
        <span>
          หน้า {currentPage}/{maxPage}
        </span>
        <button
          type="button"
          className={styles.readerBtn}
          disabled={currentPage >= maxPage}
          onClick={() => setCurrentPage((p) => Math.min(maxPage, p + 1))}
        >
          ถัดไป
        </button>
      </div>
    </div>
  );
}

export default SlidingWindowCanvasReader;
