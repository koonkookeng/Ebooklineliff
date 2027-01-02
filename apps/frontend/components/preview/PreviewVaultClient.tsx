'use client';

import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PREVIEW_EBOOK_DEFAULT_PAGES, remainingQuotaLabel } from '@repo/shared';
import { PaywallModal } from '../checkout/PaywallModal';
import { getPreviewPage, savePreviewPage } from '../../infrastructure/client-pwa/idb-client';
import { buildContextHeaders } from '../../lib/context-headers';
import styles from './preview.module.css';

type UiState = 'LIFF_INIT' | 'IDLE' | 'LOADING' | 'SUCCESS' | 'ERROR';

interface ChunkResponse {
  vectorSvgContent: string;
  forensicWatermarkData: { watermarkText: string };
}

function BookIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M12 3 20 6v6c0 5-3.5 7.5-8 9-4.5-1.5-8-4-8-9V6l8-3Z" />
      <path d="m9 12 2 2 4-5" />
    </svg>
  );
}

function SparkIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z" />
      <path d="M19 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />
    </svg>
  );
}

export function PreviewVaultClient() {
  const params = useParams<{ productId: string }>();
  const search = useSearchParams();
  const rawProductId = params?.productId;
  const productId = Array.isArray(rawProductId) ? rawProductId[0] : rawProductId;
  const title = search.get('title') ?? 'เนื้อหาตัวอย่าง';
  const price = Number(search.get('price') ?? 0);
  const discountRaw = search.get('discount');
  const discount = discountRaw ? Number(discountRaw) : undefined;
  const cover = search.get('cover') ?? '/covers/default.png';
  const tenantId = search.get('tenant') ?? 'default';
  const maxPreviewPages = PREVIEW_EBOOK_DEFAULT_PAGES;

  const [ui, setUi] = useState<UiState>('LIFF_INIT');
  const [currentPage, setCurrentPage] = useState(1);
  const [retryNonce, setRetryNonce] = useState(0);
  const [svgContent, setSvgContent] = useState<string | null>(null);
  const [watermark, setWatermark] = useState('');
  const [isPaywallOpen, setIsPaywallOpen] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const blobUrlRef = useRef<string | null>(null);

  const revokeBlob = useCallback(() => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  }, []);

  const openPaywall = useCallback(() => {
    setIsPaywallOpen(true);
  }, []);

  // Transition LIFF_INIT -> IDLE once mounted (real LIFF shell would initialize here).
  useEffect(() => {
    setUi((prev) => (prev === 'LIFF_INIT' ? 'IDLE' : prev));
  }, []);

  // Real backend wiring: fetch preview chunk from server, render to canvas, emit page-view event.
  useEffect(() => {
    if (!productId) {
      setUi('ERROR');
      return;
    }
    let mounted = true;
    setUi('LOADING');
    const load = async () => {
      const cacheKey = `${tenantId}:${productId}:p${currentPage}`;
      const applyData = (data: ChunkResponse) => {
        revokeBlob();
        setSvgContent(data.vectorSvgContent);
        setWatermark(data.forensicWatermarkData.watermarkText);
        setUi('SUCCESS');
      };
      try {
        const res = await fetch(
          `/api/v1/preview/ebook/chunk?productId=${encodeURIComponent(productId)}&page=${currentPage}`,
        );
        if (!mounted) return;
        if (res.status === 403) {
          openPaywall();
          setUi('SUCCESS');
          return;
        }
        if (!res.ok) {
          // Offline preview: fall back to cached page 1..previewLimit (TTL 24h).
          if (currentPage <= maxPreviewPages) {
            const cached = await getPreviewPage(cacheKey).catch(() => null);
            if (cached && mounted) {
              try {
                const data = JSON.parse(await cached.text()) as ChunkResponse;
                if (mounted) {
                  applyData(data);
                  return;
                }
              } catch {
                // corrupt cached page: fall through to ERROR state
              }
            }
          }
          setUi('ERROR');
          return;
        }
        const data = (await res.json()) as ChunkResponse;
        applyData(data);
        if (currentPage <= maxPreviewPages) {
          const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
          await savePreviewPage(cacheKey, blob, 86_400_000).catch(() => undefined);
        }
        // Engagement tick (fail-open; preserves existing preview wiring).
        fetch('/api/v1/preview/ebook/events', {
          method: 'POST',
          headers: { 'content-type': 'application/json', ...buildContextHeaders() },
          body: JSON.stringify({ productId, contentType: 'EBOOK', reachedValue: currentPage, action: 'PAGE_VIEW' }),
        }).catch(() => undefined);
      } catch {
        if (!mounted) return;
        if (currentPage <= maxPreviewPages) {
          const cached = await getPreviewPage(cacheKey).catch(() => null);
          if (cached) {
            try {
              const data = JSON.parse(await cached.text()) as ChunkResponse;
              applyData(data);
              return;
            } catch {
              // fall through
            }
          }
        }
        setUi('ERROR');
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, [currentPage, retryNonce, productId, openPaywall, revokeBlob, tenantId, maxPreviewPages]);

  // Render page to canvas + forensic watermark layer; revoke blob instantly.
  useEffect(() => {
    if (!svgContent || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const blob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    blobUrlRef.current = url;
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      ctx.font = '16px sans-serif';
      ctx.fillStyle = 'rgba(150, 150, 150, 0.25)';
      ctx.rotate((-20 * Math.PI) / 180);
      ctx.fillText(`PREVIEW MODE - ${watermark}`, 50, 300);
      ctx.rotate((20 * Math.PI) / 180);
      URL.revokeObjectURL(url);
      if (blobUrlRef.current === url) blobUrlRef.current = null;
    };
    img.src = url;
    return () => {
      URL.revokeObjectURL(url);
      if (blobUrlRef.current === url) blobUrlRef.current = null;
    };
  }, [svgContent, watermark]);

  useEffect(() => {
    return () => {
      revokeBlob();
      const canvas = canvasRef.current;
      canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [revokeBlob]);

  const safePrice = Number.isFinite(price) ? price : 0;
  const safeDiscount = discount && Number.isFinite(discount) ? discount : undefined;
  const effectivePrice = safeDiscount ?? safePrice;
  const missingProduct = !productId;

  const onPrev = () => setCurrentPage((p) => Math.max(1, p - 1));
  const onNext = () => {
    if (currentPage >= maxPreviewPages) {
      openPaywall();
      return;
    }
    setCurrentPage((p) => p + 1);
  };

  return (
    <div className={styles.page} data-ui-state={ui}>
      <a className={styles.skipLink} href="#preview-main">ข้ามไปยังเนื้อหาหลัก</a>
      <div className={styles.shell}>
        <header className={styles.topBar}>
          <div>
            <nav className={styles.breadcrumb} aria-label="เส้นทางนำทาง">
              <Link href="/storefront">ร้านค้า</Link>
              <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
              {productId ? <Link href={`/pdp/${productId}`}>รายละเอียดสินค้า</Link> : <span>รายละเอียดสินค้า</span>}
              <span className={styles.breadcrumbSep} aria-hidden="true">/</span>
              <span aria-current="page">ตัวอย่างเนื้อหา</span>
            </nav>
            <div className={styles.titleRow}>
              <div className={styles.crest} aria-hidden="true"><BookIcon /></div>
              <div>
                <p className={styles.kicker}>Preview Vault</p>
                <h1 className={styles.title}>ทดลองอ่านก่อนซื้อ</h1>
                <p className={styles.subtitle}>
                  {title} • ตัวอย่างเนื้อหาถูกจำกัดตามสิทธิ์ของเซิร์ฟเวอร์ พร้อมลายน้ำเพื่อความปลอดภัยของเนื้อหา
                </p>
              </div>
            </div>
          </div>
          <div className={styles.topActions}>
            <span className={`${styles.badge} ${styles.badgeGold}`}>PREVIEW ONLY</span>
            {productId ? (
              <Link className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} href={`/pdp/${productId}`}>ดูรายละเอียดสินค้า</Link>
            ) : null}
            <Link className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} href="/cart">ไปตะกร้า</Link>
          </div>
        </header>

        <main id="preview-main" className={styles.workbench}>
          <section className={styles.stageCol} aria-label="พื้นที่ตัวอย่างเนื้อหา">
            <div className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <h2 className={styles.panelTitle}>Sample Pages</h2>
                  <p className={styles.panelSub}>แสดงตัวอย่างจริงจากระบบ พร้อมลายน้ำและขอบเขตหน้าที่อนุญาต</p>
                </div>
                <div className={styles.stageMetaLeft}>
                  <span className={`${styles.badge} ${styles.badgeEmerald}`}>SERVER-GATED</span>
                  <span className={styles.quotaText}>{remainingQuotaLabel('EBOOK', currentPage, maxPreviewPages)}</span>
                </div>
              </div>

              {(ui === 'LIFF_INIT' || ui === 'IDLE' || ui === 'LOADING') ? (
                <div className={styles.stageFrame} aria-busy="true" aria-live="polite">
                  <div className={styles.stateBox}>
                    <div className={`${styles.stateIcon} ${styles.stateIconLoading}`}>
                      <div className={styles.spinner} aria-hidden="true" />
                    </div>
                    <p className={styles.stateTitle}>
                      {ui === 'IDLE' ? 'พร้อมเปิดตัวอย่างเนื้อหา' : 'กำลังเตรียมตัวอย่างเนื้อหา'}
                    </p>
                    <p className={styles.stateText}>
                      {ui === 'IDLE'
                        ? 'ระบบพร้อมตรวจสอบสิทธิ์และโหลดหน้าตัวอย่างอย่างปลอดภัยจากเซิร์ฟเวอร์'
                        : 'ระบบกำลังตรวจสอบสิทธิ์ตัวอย่างและโหลดหน้าตัวอย่างอย่างปลอดภัย โปรดรอสักครู่'}
                    </p>
                  </div>
                  <div className={styles.skeletonStage} aria-hidden="true" />
                </div>
              ) : null}

              {ui === 'ERROR' ? (
                <div className={styles.stageFrame}>
                  <div className={styles.stateBox} role="alert">
                    <div className={`${styles.stateIcon} ${styles.stateIconError}`} aria-hidden="true">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/></svg>
                    </div>
                    <p className={styles.stateTitle}>{missingProduct ? 'ไม่พบสินค้าที่ต้องการทดลองอ่าน' : 'ไม่สามารถโหลดตัวอย่างได้'}</p>
                    <p className={styles.stateText}>
                      {missingProduct
                        ? 'ลิงก์ตัวอย่างนี้ไม่สมบูรณ์หรือไม่พบรหัสสินค้า กรุณากลับไปเลือกสินค้าจากหน้าร้านค้าอีกครั้ง'
                        : 'เกิดปัญหาระหว่างโหลดหน้าตัวอย่าง คุณสามารถลองใหม่ได้ หรือกลับไปดูรายละเอียดสินค้า'}
                    </p>
                    <div className={styles.stateActions}>
                      {!missingProduct ? (
                        <button type="button" className={`${styles.btn} ${styles.btnPrimary}`} onClick={() => setRetryNonce((n) => n + 1)}>ลองใหม่</button>
                      ) : null}
                      <Link className={`${styles.btn} ${styles.btnGhost}`} href="/storefront">กลับหน้าร้านค้า</Link>
                    </div>
                  </div>
                </div>
              ) : null}

              {ui === 'SUCCESS' ? (
                <>
                  <div className={styles.stageFrame}>
                    <div className={styles.canvasWrap}>
                      <canvas
                        ref={canvasRef}
                        width={800}
                        height={1200}
                        className={styles.canvas}
                        aria-label={`ตัวอย่างเนื้อหาหน้า ${currentPage}`}
                      />
                    </div>
                    <p className={styles.watermarkNote}>
                      ตัวอย่างนี้มีลายน้ำและจำกัดจำนวนหน้า ระบบจะไม่เปิดเผยเนื้อหาฉบับเต็มก่อนปลดล็อกสิทธิ์ตามเงื่อนไขที่เซิร์ฟเวอร์กำหนด
                    </p>
                  </div>
                  <div className={styles.controls}>
                    <div className={styles.controlsLeft}>
                      <button type="button" className={`${styles.btn} ${styles.btnGhost} ${styles.btnSm}`} onClick={onPrev} disabled={currentPage === 1}>
                        ย้อนกลับ
                      </button>
                    </div>
                    <div className={styles.pageIndicator} aria-live="polite">
                      หน้า <strong>{currentPage}</strong> / {maxPreviewPages}
                    </div>
                    <div className={styles.controlsRight}>
                      <button type="button" className={`${styles.btn} ${styles.btnPrimary} ${styles.btnSm}`} onClick={onNext}>
                        {currentPage === maxPreviewPages ? 'ดูเงื่อนไขการปลดล็อก' : 'หน้าถัดไป'}
                      </button>
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          </section>

          <aside className={styles.railCol} aria-label="ข้อมูลสินค้าและการซื้อ">
            <div className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <h2 className={styles.panelTitle}>ปลดล็อกเนื้อหาเต็ม</h2>
                  <p className={styles.panelSub}>ดูตัวอย่างก่อนตัดสินใจ แล้วซื้อเมื่อพร้อม</p>
                </div>
              </div>
              <div className={styles.panelBody}>
                <div className={styles.priceBlock}>
                  <div className={styles.priceLabel}>ราคาปัจจุบัน</div>
                  <div className={styles.priceRow}>
                    <span className={styles.priceMain}>฿{effectivePrice.toLocaleString('th-TH')}</span>
                    {safeDiscount ? <span className={styles.priceOld}>฿{safePrice.toLocaleString('th-TH')}</span> : null}
                  </div>
                  <p className={styles.priceNote}>
                    ราคาส่วนลดและสิทธิ์การเข้าถึงจริงยึดตามข้อมูลจากระบบ ณ เวลาชำระเงิน
                  </p>
                </div>
                <div className={styles.actionStack}>
                  {productId ? (
                    <Link className={`${styles.btn} ${styles.btnPrimary}`} href={`/pdp/${productId}`}>ไปหน้ารายละเอียดสินค้า</Link>
                  ) : null}
                  <Link className={`${styles.btn} ${styles.btnGold}`} href={productId ? `/cart?add=${encodeURIComponent(productId)}` : '/cart'}>
                    เพิ่มลงตะกร้า
                  </Link>
                  <Link className={`${styles.btn} ${styles.btnGhost}`} href="/checkout">ไปหน้าชำระเงิน</Link>
                </div>
                <div className={styles.divider} />
                <ul className={styles.infoList}>
                  <li className={styles.infoItem}>
                    <span className={styles.infoIcon} aria-hidden="true"><ShieldIcon /></span>
                    <span>ตัวอย่างถูกควบคุมโดยเซิร์ฟเวอร์ พร้อมลายน้ำและขีดจำกัดหน้า เพื่อปกป้องเนื้อหา</span>
                  </li>
                  <li className={styles.infoItem}>
                    <span className={`${styles.infoIcon} ${styles.infoIconGold}`} aria-hidden="true"><SparkIcon /></span>
                    <span>เมื่อคำสั่งซื้อผ่านเงื่อนไขที่ระบบกำหนด จะปลดล็อกสิทธิ์อ่านฉบับเต็มในคลังของคุณ</span>
                  </li>
                </ul>
              </div>
            </div>

            <div className={styles.panel}>
              <div className={styles.panelHeader}>
                <div>
                  <h2 className={styles.panelTitle}>ทางลัดที่เกี่ยวข้อง</h2>
                  <p className={styles.panelSub}>ไปต่อได้โดยไม่หลุดจากเส้นทางการซื้อ</p>
                </div>
              </div>
              <div className={styles.panelBody}>
                <div className={styles.miniLinks}>
                  <Link className={styles.miniLink} href="/share"><span>แชร์สินค้าให้เพื่อน</span><span aria-hidden="true">→</span></Link>
                  <Link className={styles.miniLink} href="/library"><span>ไปคลังของฉัน</span><span aria-hidden="true">→</span></Link>
                  <Link className={styles.miniLink} href="/support"><span>ติดต่อช่วยเหลือ</span><span aria-hidden="true">→</span></Link>
                  <Link className={styles.miniLink} href="/dispute"><span>แจ้งปัญหา/โต้แย้งคำสั่งซื้อ</span><span aria-hidden="true">→</span></Link>
                </div>
              </div>
            </div>
          </aside>
        </main>

        <footer className={styles.footerLinks} aria-label="ลิงก์เพิ่มเติม">
          <Link className={styles.footerLink} href="/library">คลังของฉัน</Link>
          <Link className={styles.footerLink} href="/storefront">ร้านค้า</Link>
          <Link className={styles.footerLink} href="/share">แชร์สินค้า</Link>
          <Link className={styles.footerLink} href="/dispute">แจ้งปัญหา/โต้แย้ง</Link>
          <Link className={styles.footerLink} href="/support">ช่วยเหลือ</Link>
          <Link className={styles.footerLink} href="/consent">ความเป็นส่วนตัว</Link>
        </footer>
      </div>

      <div className={styles.mobileBar} aria-label="แถบดำเนินการด่วน">
        {productId ? (
          <Link className={`${styles.btn} ${styles.btnGhost}`} href={`/pdp/${productId}`}>ดูรายละเอียด</Link>
        ) : (
          <Link className={`${styles.btn} ${styles.btnGhost}`} href="/storefront">หน้าร้าน</Link>
        )}
        <Link className={`${styles.btn} ${styles.btnPrimary}`} href="/checkout">ซื้อเลย</Link>
      </div>

      <PaywallModal
        isOpen={isPaywallOpen}
        onClose={() => setIsPaywallOpen(false)}
        productTitle={title}
        price={safePrice}
        discountPrice={safeDiscount}
        coverImageUrl={cover}
        productId={productId ?? ''}
        reachedMessage={`คุณอ่านตัวอย่างฟรีครบ ${maxPreviewPages} หน้าแล้ว`}
        shareContentType="EBOOK_SUMMARY"
      />
    </div>
  );
}

export default PreviewVaultClient;
